// TinyASR file API. Keep the WASM heap and all PCM off the UI thread.
const base = "https://dkaraush.github.io/tinyasr/";
const assets = {
  "web/tinyasr.wasm":
    "248e159af2ef58c7fbfa7f6258520de76e2c7c246389df0bbe48373ec403c9d3",
  "models/silero_vad.onnx.gz":
    "4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13",
  "models/fa.tzf.gz":
    "aaec798b1752cac92070a21f76ade1eb5773d118990345006f92891978a81514",
  "models/en-ru-uk.tzf.gz":
    "5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53",
};
async function load(path: keyof typeof assets) {
  const cache = await caches.open("bao-asr-v1"),
    url = base + path;
  const hit = await cache.match(url);
  const response =
    hit ??
    (await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer" }));
  if (!response.ok) throw Error("download");
  const bytes = await response.arrayBuffer();
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
  if (hash !== assets[path]) {
    await cache.delete(url);
    throw Error("checksum");
  }
  if (!hit) await cache.put(url, new Response(bytes));
  return path.endsWith(".gz")
    ? new Response(
        new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")),
      ).arrayBuffer()
    : bytes;
}
async function init(lang: string) {
  const [wasm, vad, model] = await Promise.all([
    load("web/tinyasr.wasm"),
    load("models/silero_vad.onnx.gz"),
    load(lang === "fa" ? "models/fa.tzf.gz" : "models/en-ru-uk.tzf.gz"),
  ]);
  const { instance } = await WebAssembly.instantiate(wasm, {
    env: { now: () => performance.now() / 1000 },
  });
  const x = instance.exports as Record<
    string,
    (...args: number[]) => number
  > & { memory: WebAssembly.Memory };
  function put(data: ArrayBuffer) {
    const p = x.tinyasr_alloc(data.byteLength);
    new Uint8Array(x.memory.buffer, p, data.byteLength).set(
      new Uint8Array(data),
    );
    return p;
  }
  const a = put(model),
    b = put(vad),
    err = x.tinyasr_alloc(256);
  const m = x.tinyasr_load(a, model.byteLength, b, vad.byteLength, err, 256);
  x.tinyasr_dealloc(a, model.byteLength);
  x.tinyasr_dealloc(b, vad.byteLength);
  x.tinyasr_dealloc(err, 256);
  if (!m) throw Error("model");
  const language = put(new TextEncoder().encode(lang + "\0").buffer);
  return (pcm: Float32Array) => {
    const file = x.tinyasr_file_new(m, language, 1);
    if (!file) throw Error("session");
    const words: string[] = [];
    function drain() {
      for (let p; (p = x.tinyasr_file_next(file)); ) {
        const mem = new Uint8Array(x.memory.buffer);
        const json = new TextDecoder().decode(
          mem.subarray(p, mem.indexOf(0, p)),
        );
        for (const word of JSON.parse(json))
          words.push((word.join ? "" : " ") + word.text);
      }
    }
    try {
      for (let i = 0; i < pcm.length; i += 80000) {
        const chunk = pcm.slice(i, i + 80000),
          p = put(chunk.buffer);
        x.tinyasr_file_push(file, p, chunk.length);
        x.tinyasr_dealloc(p, chunk.byteLength);
        drain();
      }
      x.tinyasr_file_finish(file);
      drain();
      return words.join("").trim();
    } finally {
      x.tinyasr_file_free(file);
    }
  };
}
let loading: ReturnType<typeof init>;
self.onmessage = async ({ data }) => {
  try {
    if (data.lang) {
      loading = init(data.lang);
      await loading;
      postMessage({ ready: true });
    } else postMessage({ text: (await loading)(data.pcm) });
  } catch {
    postMessage({ error: true });
  }
};
export {};
