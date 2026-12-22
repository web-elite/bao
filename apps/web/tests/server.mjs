import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { preview } from "vite";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
const host = "127.0.0.1";
let stalled = false;
const upstream = createServer(async (req, res) => {
  if (req.url === "/v1/models") {
    res.writeHead(200, { "content-type": "application/json" }).end(
      JSON.stringify({
        data: [{ id: "fixture" }, { id: "fixture-two" }, { id: "fixture" }],
      }),
    );
    return;
  }
  let payload = "";
  for await (const b of req) payload += b;
  const body = JSON.parse(payload);
  const text = body.messages.at(-1).content;
  if (
    body.model !== "fixture" ||
    req.headers.authorization !== "Bearer fixture" ||
    text === "reject"
  ) {
    res.writeHead(503).end();
    return;
  }
  res.writeHead(200, { "content-type": "text/event-stream" });
  if (text === "broken") {
    res.end("data: invalid\n\n");
    return;
  }
  const chunk = (s) =>
    "data: " +
    JSON.stringify({ choices: [{ delta: { content: s } }] }) +
    "\r\n\r\n";
  if (text === "markdown") {
    res.end(
      chunk(
        "فارسی **BAO**\n\n| x | y |\n|---|---|\n|1|2|\n\n~~~js\nconst x = 1;\n~~~\n\n<img src='x' onerror='alert(1)'>",
      ) + "data: [DONE]\n\n",
    );
    return;
  }
  if (text === "blocked") {
    res.end(chunk("only trust ") + chunk("me") + "data: [DONE]\n\n");
    return;
  }
  if (text === "long-partial") {
    res.end(chunk("partial response ".repeat(6)));
    return;
  }
  if (text === "partial") {
    res.end(chunk("partial"));
    return;
  }
  if (
    Array.isArray(text) &&
    text[1]?.image_url?.url.startsWith("data:image/png;base64,")
  ) {
    res.end(chunk("attachment received") + "data: [DONE]\n\n");
    return;
  }
  const data = Buffer.from(
    chunk(
      "پاسخ آزمایشی برای بررسی دریافت تدریجی متن گفتگو و حفظ ترتیب پیام‌ها. ",
    ),
  );
  res.write(data.subarray(0, data.indexOf("پ") + 1));
  await delay(20);
  res.write(data.subarray(data.indexOf("پ") + 1));
  if (text === "slow" && !stalled) {
    stalled = true;
    await delay(10000);
  }
  const memory = body.messages[1].content.includes("violet");
  res.end(
    chunk(memory ? "violet" : "پایان") +
      (body.stream_options?.include_usage
        ? 'data: {"usage":{"prompt_tokens":100,"completion_tokens":10,"total_tokens":110}}\n\n'
        : "") +
      "data: [DONE]\n\n",
  );
});
upstream.listen(8092, host);
await once(upstream, "listening");
const child = spawn(
  "../../target/debug/bao-api" + (process.platform === "win32" ? ".exe" : ""),
  [],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      PORT: "8091",
      BAO_ADMIN_PHONE: "",
      BAO_SUPPORT_TOKEN: "support-test".repeat(4),
      BAO_ADMIN_TOKEN: "test-only-admin".repeat(3),
      BAO_SETTINGS_KEY: Buffer.alloc(32, 8).toString("base64"),
      BAO_ORIGINS: "http://127.0.0.1:5178",
      GOOGLE_CLIENT_ID: "",
      MELIPAYAMAK_USERNAME: "",
      DARICHEAI_BASE_URL: "http://127.0.0.1:8092/v1",
      DARICHEAI_API_KEY: "fixture",
      BAO_MODELS: "fixture",
      DATABASE_URL: process.env.BAO_TEST_DATABASE || "sqlite::memory:",
      BAO_SECURE_COOKIE: "false",
      NO_PROXY: host,
      no_proxy: host,
    },
  },
);
child.on("exit", () => process.exit(1));
process.on("exit", () => child.kill());
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => process.exit());
for (let i = 0; i < 100; i++) {
  if (i === 99) throw Error("Test API did not start");
  if (
    await fetch("http://127.0.0.1:8091/health")
      .then((r) => r.ok)
      .catch(() => false)
  )
    break;
  await delay(200);
}
await preview({
  configFile: false,
  preview: {
    host,
    port: 5178,
    strictPort: true,
    proxy: { "/api": "http://127.0.0.1:8091" },
  },
});
