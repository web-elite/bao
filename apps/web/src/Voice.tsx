import { Picker } from "./Picker";
import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import type { Translate } from "./Personal";

export function Voice({
  t,
  append,
}: {
  t: Translate;
  append: (s: string) => void;
}) {
  const [open, show] = useState(false);
  const [lang, choose] = useState(
    localStorage.getItem("bao.asr") === "en" ? "en" : "fa",
  );
  const [phase, set] = useState<
    "idle" | "loading" | "ready" | "asking" | "recording" | "processing"
  >("idle");
  const [note, say] = useState("");
  const [voices, list] = useState<SpeechSynthesisVoice[]>([]);
  const worker = useRef<Worker | null>(null),
    rec = useRef<MediaRecorder | null>(null);
  const current = useRef(append);
  current.current = append;
  useEffect(() => {
    const synth = window.speechSynthesis;
    function refresh() {
      list(synth?.getVoices() ?? []);
    }
    refresh();
    synth?.addEventListener("voiceschanged", refresh);
    return () => {
      synth?.removeEventListener("voiceschanged", refresh);
      worker.current?.terminate();
      worker.current = null;
      const r = rec.current;
      if (r) {
        r.onstop = null;
        r.stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);
  const [volume, meter] = useState(0);
  useEffect(() => {
    if (phase !== "recording" || !rec.current || !window.AudioContext) return;
    const audio = new AudioContext(),
      analyser = audio.createAnalyser();
    audio.createMediaStreamSource(rec.current.stream).connect(analyser);
    const samples = new Uint8Array(analyser.fftSize);
    let last = 0;
    const timer = setInterval(() => {
      analyser.getByteTimeDomainData(samples);
      const level = Math.sqrt(
        samples.reduce((sum, n) => sum + (n - 128) ** 2, 0) / samples.length,
      );
      meter(Math.min(1, level / 25));
      if (level > 4) {
        if (!last) window.speechSynthesis?.cancel();
        last = Date.now();
      }
      if (
        last &&
        Date.now() - last > 1800 &&
        rec.current?.state === "recording"
      )
        rec.current.stop();
    }, 90);
    return () => {
      clearInterval(timer);
      void audio.close();
    };
  }, [phase]);
  function prepare() {
    say("");
    set("loading");
    const fail = () => {
      worker.current?.terminate();
      worker.current = null;
      set("idle");
      say(
        t(
          "تبدیل صدا به متن آماده نشد. اینترنت و فضای خالی مرورگرت رو چک کن.",
          "Check your connection and browser storage.",
        ),
      );
    };
    try {
      const w = new Worker(new URL("./asr.worker.ts", import.meta.url), {
        type: "module",
      });
      worker.current = w;
      w.onerror = fail;
      w.onmessage = ({ data }) => {
        if (data.error) return fail();
        set("ready");
        if (data.ready) {
          localStorage.setItem("bao.asr", lang);
          say(
            t(
              "آماده‌ست. برای شروع و پایان ضبط روی میکروفون بزن.",
              "Ready. Tap the mic to start and stop.",
            ),
          );
        } else if (data.text) {
          current.current(data.text);
          say("");
          show(false);
        } else
          say(
            t(
              "صداتو واضح نشنیدم. یه بار دیگه بگو.",
              "No speech detected. Try again.",
            ),
          );
      };
      w.postMessage({ lang });
    } catch {
      fail();
    }
  }
  async function start() {
    if (phase === "recording") {
      rec.current?.stop();
      return;
    }
    if (phase !== "ready") {
      show(!open);
      return;
    }
    show(true);
    say("");
    set("asking");
    let stream: MediaStream | undefined;
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
        throw Error();
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!worker.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const r = new MediaRecorder(stream);
      rec.current = r;
      const parts: Blob[] = [];
      r.ondataavailable = (e) => parts.push(e.data);
      const timer = setTimeout(() => {
        if (r.state === "recording") r.stop();
      }, 60000);
      r.onstop = async () => {
        clearTimeout(timer);
        r.stream.getTracks().forEach((t) => t.stop());
        rec.current = null;
        set("processing");
        try {
          const ctx = new OfflineAudioContext(1, 1, 16000);
          const buffer = await ctx.decodeAudioData(
            await new Blob(parts).arrayBuffer(),
          );
          const pcm = buffer.getChannelData(0).slice();
          worker.current?.postMessage({ pcm }, [pcm.buffer]);
        } catch {
          set("ready");
          say(
            t(
              "نتونستم این ضبط رو بخونم. دوباره ضبط کن.",
              "Recording could not be decoded.",
            ),
          );
        }
      };
      r.start();
      set("recording");
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop());
      set("ready");
      const name = e instanceof DOMException ? e.name : "";
      say(
        !window.isSecureContext
          ? t("برای ضبط، سایت رو با HTTPS باز کن.", "Open over HTTPS.")
          : name === "NotAllowedError"
            ? t(
                "اجازهٔ میکروفون رو توی تنظیمات سایت و دستگاه روشن کن.",
                "Allow microphone access.",
              )
            : name === "NotFoundError"
              ? t("میکروفونی پیدا نکردم.", "No microphone found.")
              : t(
                  "ضبط شروع نشد. میکروفون یا مرورگرت رو چک کن.",
                  "Could not start recording.",
                ),
      );
    }
  }
  const busy = phase !== "idle" && phase !== "ready";
  return (
    <>
      <button
        type="button"
        aria-label={t("گفتار", "Dictate")}
        aria-expanded={open}
        aria-pressed={phase === "recording"}
        onClick={start}
        disabled={busy && phase !== "recording"}
      >
        {phase === "recording" ? <Square size={17} /> : <Mic size={18} />}
      </button>
      {phase === "ready" && !open && (
        <button type="button" onClick={() => show(true)}>
          {lang === "fa" ? "فا" : "EN"}
        </button>
      )}
      {open && (
        <div className="voice-panel">
          {!busy && (
            <>
              <label>
                {t("زبون ویس", "Dictation language")}{" "}
                <Picker
                  label={t("زبون ویس", "Dictation language")}
                  value={lang}
                  options={[
                    ["fa", "فارسی"],
                    ["en", "English"],
                  ]}
                  onChange={(next) => {
                    worker.current?.terminate();
                    worker.current = null;
                    choose(next);
                    set("idle");
                    say("");
                  }}
                />
              </label>
              {phase === "idle" && (
                <button type="button" onClick={prepare}>
                  {t("آماده‌سازی تایپ صوتی", "Set up voice typing")}
                </button>
              )}
              <small>
                {t(
                  "بار اول حدود ۴۰ مگ دانلود می‌شه. ویس تا یه دقیقه روی دستگاهت به متن تبدیل می‌شه. قبل از فرستادن می‌تونی متن رو عوض کنی.",
                  "About 40 MB on first download. Up to one minute, transcribed locally.",
                )}
              </small>
              {voices.length > 0 && (
                <label>
                  {t("صدای خوندن جواب‌ها", "Read aloud voice")}{" "}
                  <Picker
                    label={t("صدای خوندن جواب‌ها", "Read aloud voice")}
                    defaultValue={
                      voices.find(
                        (v) => v.voiceURI === localStorage.getItem("bao.voice"),
                      )?.voiceURI ?? "auto"
                    }
                    onChange={(id) =>
                      localStorage.setItem("bao.voice", id === "auto" ? "" : id)
                    }
                    options={[
                      ["auto", t("خودکار", "Automatic")],
                      ...voices.map(
                        (v) =>
                          [
                            v.voiceURI,
                            v.name +
                              " (" +
                              v.lang +
                              ") · " +
                              (v.localService
                                ? t("محلی", "Local")
                                : t("آنلاین", "Online")),
                          ] as [string, string],
                      ),
                    ]}
                  />
                </label>
              )}
              <button type="button" onClick={() => show(false)}>
                {t("بستن", "Close")}
              </button>
            </>
          )}
          {phase === "recording" && (
            <meter min={0} max={1} value={volume} aria-label="شدت صدا" />
          )}
          {!busy && (
            <button
              type="button"
              onClick={async () => {
                try {
                  worker.current?.terminate();
                  worker.current = null;
                  set("idle");
                  await caches.delete("bao-asr-v1");
                  say(t("فایل‌های آفلاین حذف شدن.", "Offline files removed."));
                } catch {
                  say(t("حذف نشد.", "Removal failed."));
                }
              }}
            >
              {t("حذف فایل‌های تایپ صوتی", "Remove voice typing downloads")}
            </button>
          )}
          <span role="status">
            {phase === "loading"
              ? t("دارم تبدیل صدا به متن رو آماده می‌کنم…", "Loading…")
              : phase === "asking"
                ? t("منتظر اجازهٔ میکروفونم…", "Waiting for permission…")
                : phase === "recording"
                  ? t(
                      "دارم ضبط می‌کنم. برای پایان روی مربع بزن.",
                      "Recording. Tap stop.",
                    )
                  : phase === "processing"
                    ? t("دارم ویست رو می‌نویسم…", "Transcribing…")
                    : note}
          </span>
        </div>
      )}
    </>
  );
}
