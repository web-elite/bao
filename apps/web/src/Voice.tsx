import { Picker } from "./Picker";
import { useEffect, useRef, useState } from "react";
import "./voice.css";
import { Character } from "./Character";
import { Mic, Square, SlidersHorizontal, X } from "lucide-react";
import type { Translate } from "./Personal";

export function Voice({
  t,
  append,
}: {
  t: Translate;
  append: (s: string) => void;
}) {
  const session = useRef(0),
    timerId = useRef<number | undefined>(undefined),
    dialog = useRef<HTMLDialogElement>(null);
  const [heard, write] = useState(""),
    [cached, cache] = useState(false);
  const [open, show] = useState(false);
  const [lang, choose] = useState(
    localStorage.getItem("bao.asr") === "en" ? "en" : "fa",
  );
  const [phase, set] = useState<
    "idle" | "review" | "error" | "asking" | "recording" | "processing"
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
      session.current++;
      clearTimeout(timerId.current);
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

  function release() {
    session.current++;
    clearTimeout(timerId.current);
    const r = rec.current;
    rec.current = null;
    if (r) {
      r.onstop = null;
      r.onerror = null;
      if (r.state === "recording") r.stop();
      r.stream.getTracks().forEach((track) => track.stop());
    }
    worker.current?.terminate();
    worker.current = null;
    cache(false);
    meter(0);
  }
  function close() {
    release();
    set("idle");
    write("");
    say("");
    dialog.current?.close();
  }
  function fail(message: string) {
    release();
    set("error");
    say(message);
  }
  function prepare(id: number) {
    const failed = () => {
      if (id === session.current)
        fail(
          t(
            "نتونستم صداتو به متن تبدیل کنم. اینترنت و فضای خالی دستگاهت رو چک کن.",
            "Check your connection and free storage.",
          ),
        );
    };
    try {
      const w = new Worker(new URL("./asr.worker.ts", import.meta.url), {
        type: "module",
      });
      worker.current = w;
      w.onerror = failed;
      w.onmessage = ({ data }) => {
        if (id !== session.current) return;
        if (data.error) return failed();
        if (data.ready) {
          cache(true);
          return;
        }
        if (!data.text?.trim())
          return fail(
            t(
              "صداتو واضح نشنیدم. یه بار دیگه بگو.",
              "I couldn't hear you clearly. Try again.",
            ),
          );
        write(data.text.trim());
        set("review");
      };
      w.postMessage({ lang });
    } catch {
      failed();
    }
  }
  async function start() {
    release();
    const id = session.current;
    show(false);
    say("");
    write("");
    set("asking");
    dialog.current?.showModal();
    window.speechSynthesis?.cancel();
    let stream: MediaStream | undefined;
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
        throw Error();
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (session.current !== id) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const r = new MediaRecorder(stream);
      r.onerror = () => {
        if (session.current === id)
          fail(
            t("ضبط قطع شد، یه بار دیگه امتحان کن.", "Recording interrupted."),
          );
      };
      rec.current = r;
      const parts: Blob[] = [];
      r.ondataavailable = (e) => parts.push(e.data);
      const timer = (timerId.current = window.setTimeout(() => {
        if (r.state === "recording") r.stop();
      }, 60000));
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
          if (session.current !== id) return;
          worker.current?.postMessage({ pcm }, [pcm.buffer]);
        } catch {
          if (session.current !== id) return;
          fail(
            t(
              "نتونستم این ضبط رو بخونم. دوباره ضبط کن.",
              "Recording could not be decoded.",
            ),
          );
        }
      };
      r.start();
      set("recording");
      prepare(id);
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop());
      if (session.current !== id) return;
      const name = e instanceof DOMException ? e.name : "";
      fail(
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

  const recording = phase === "recording",
    reviewing = phase === "review";
  return (
    <>
      <button
        type="button"
        aria-label={t("گفتار", "Dictate")}
        aria-haspopup="dialog"
        onClick={start}
      >
        <Mic size={18} />
      </button>
      <button
        type="button"
        aria-label={t("تنظیمات صدا", "Voice settings")}
        aria-expanded={open}
        onClick={() => show(!open)}
      >
        <SlidersHorizontal size={16} />
      </button>
      {open && (
        <div className="voice-panel">
          {" "}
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
                localStorage.setItem("bao.asr", next);
                choose(next);
                set("idle");
                say("");
              }}
            />
          </label>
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
          <span role="status">{note}</span>
          <button type="button" onClick={() => show(false)}>
            {t("بستن", "Close")}
          </button>
        </div>
      )}
      <dialog
        className="bao-ear"
        ref={dialog}
        aria-labelledby="ear-title"
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
      >
        <button
          className="ear-close"
          type="button"
          aria-label={t("بستن", "Close")}
          onClick={close}
        >
          <X size={18} />
        </button>
        <div className="ear-stage" data-live={recording}>
          <div
            style={{
              transform: recording
                ? "translateY(" +
                  -volume * 9 +
                  "px) rotate(" +
                  -volume * 6 +
                  "deg)"
                : undefined,
            }}
          >
            <Character
              large
              pose={
                recording
                  ? "listening"
                  : reviewing
                    ? "positive"
                    : phase === "error"
                      ? "error"
                      : "thinking"
              }
            />
          </div>
        </div>
        <h3 id="ear-title" role="status">
          {recording
            ? t("گوشم با توئه…", "I’m listening…")
            : reviewing
              ? t("من این‌طوری شنیدم، درسته؟", "Did I hear you right?")
              : phase === "asking"
                ? t("اجازه می‌دی صدات رو بشنوم؟", "May I use your microphone?")
                : phase === "error"
                  ? note
                  : t("دارم حرفات رو می‌نویسم…", "Writing down what I heard…")}
        </h3>
        {(recording || phase === "processing") && (
          <>
            <div className="ear-wave" aria-hidden="true">
              {Array.from({ length: 35 }, (_, i) => (
                <i
                  key={i}
                  style={{
                    height:
                      4 +
                      Math.sin((Math.PI * i) / 34) *
                        (5 +
                          (recording ? volume : 0.4) *
                            (14 + 28 * Math.abs(Math.sin(i * 1.73)))) +
                      "px",
                    animationDelay: -i * 0.075 + "s",
                  }}
                />
              ))}
            </div>
            <small>
              {!cached
                ? t(
                    "بار اول حدود ۴۰ مگ دانلود می‌شه. صدات روی همین دستگاه می‌مونه.",
                    "First download is about 40 MB. Audio stays on this device.",
                  )
                : recording
                  ? t(
                      "تا یه دقیقه حرف بزن. بعد از مکثت، خودم می‌نویسم.",
                      "Speak for up to a minute. Pause to finish.",
                    )
                  : t("یه لحظه…", "One moment…")}
            </small>
          </>
        )}
        {reviewing && (
          <textarea
            dir="auto"
            aria-label={t("حرفی که بائو شنید", "What BAO heard")}
            value={heard}
            onChange={(e) => write(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
            rows={4}
          />
        )}
        <div className="ear-options">
          {recording && (
            <button
              type="button"
              onClick={() => {
                if (rec.current?.state === "recording") rec.current.stop();
              }}
            >
              <Square size={14} />
              {t("تموم شد", "Done")}
            </button>
          )}
          {reviewing && (
            <button
              type="button"
              disabled={!heard.trim()}
              onClick={() => {
                current.current(heard.trim());
                close();
              }}
            >
              {t("بذار توی پیام", "Add to message")}
            </button>
          )}
          {(reviewing || phase === "error") && (
            <button type="button" onClick={start}>
              {t("دوباره می‌گم", "Try again")}
            </button>
          )}
        </div>
      </dialog>
    </>
  );
}
