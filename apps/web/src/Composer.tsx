import BorderGlow from "./farsify/border-glow";
import { readAttachment } from "./attachments";
import { useRef, useState, useEffect } from "react";
import { ArrowUp, Square, ImagePlus, X } from "lucide-react";
import type { Translate } from "./Personal";
import { Voice } from "./Voice";
export type Draft = { excerpt?: string; prompt: string; image: string };
export default function Composer({
  inputRef,
  t,
  draft,
  change,
  send,
  stop,
  report,
}: {
  t: Translate;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  draft: Draft;
  change: (d: Draft) => void;
  send: (speech?: string) => void;
  stop?: () => void;
  report: (e: Error) => void;
}) {
  const latest = useRef(draft);
  latest.current = draft;
  const [online, connect] = useState(navigator.onLine),
    [reading, load] = useState(false);
  useEffect(() => {
    const sync = () => connect(navigator.onLine);
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  async function attach(file?: File) {
    if (!file || reading) return;
    load(true);
    try {
      const data = await readAttachment(file);
      change({ ...latest.current, ...data });
    } catch {
      report(Error("bad_file"));
    } finally {
      load(false);
    }
  }
  return (
    <footer className="composer-area">
      <BorderGlow
        className="composer-glow"
        backgroundColor="var(--paper)"
        colors={["var(--brand)", "var(--accent)", "var(--selected)"]}
        borderRadius={23}
        glowRadius={12}
        glowIntensity={0.45}
        fillOpacity={0.04}
      >
        <form
          className="composer"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void attach(e.dataTransfer.files[0]);
          }}
          onPaste={(e) => {
            if (e.clipboardData.files.length) {
              e.preventDefault();
              void attach(e.clipboardData.files[0]);
            }
          }}
          onSubmit={(e) => {
            e.preventDefault();
            if (!stop && online && !reading) send();
          }}
        >
          {!online && (
            <small role="status">
              {t(
                "آفلاینی. پیام رو بعد از اتصال بفرست.",
                "Offline. Send once reconnected.",
              )}
            </small>
          )}
          {reading && <small role="status">دارم فایل رو می‌خونم…</small>}
          {draft.excerpt && (
            <details>
              <summary>
                متن فایل · فقط این بخش فرستاده می‌شه (حداکثر ۵۰۰۰ نویسه)
              </summary>
              <p style={{ maxHeight: 100, overflow: "auto" }}>
                {draft.excerpt}
              </p>
              <button
                type="button"
                onClick={() => change({ ...draft, excerpt: undefined })}
              >
                حذف فایل
              </button>
            </details>
          )}
          {draft.image && (
            <div className="actions">
              <img
                src={draft.image}
                width="64"
                alt={t("پیوست", "Attachment")}
              />
              <button
                type="button"
                aria-label={t("حذف تصویر", "Remove image")}
                onClick={() => change({ ...draft, image: "" })}
              >
                <X size={16} />
              </button>
            </div>
          )}
          <textarea
            ref={inputRef}
            aria-label={t("پیام", "Message")}
            rows={1}
            maxLength={draft.excerpt ? 950 : 6000}
            value={draft.prompt}
            placeholder={t("چی توی ذهنته؟", "What’s on your mind?")}
            onChange={(e) => change({ ...draft, prompt: e.target.value })}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                if (!stop && online && !reading) send();
              }
            }}
          />
          <div className="composer-bottom">
            <div className="actions">
              <label className="attach">
                <ImagePlus size={19} />
                <input
                  aria-label={t(
                    "تصویر، فایل متنی یا PDF",
                    "Image, text or PDF",
                  )}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,.txt,.pdf"
                  title="تصویر، TXT یا PDF تا ۱٫۵ مگابایت"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    void attach(file);
                  }}
                />
              </label>
              <Voice
                t={t}
                disabled={!!stop || reading || !online}
                onSpeech={send}
              />
            </div>

            {stop ? (
              <button
                type="button"
                key="stop"
                className="send-button"
                aria-label={t("توقف", "Stop")}
                onClick={stop}
              >
                <Square size={16} />
              </button>
            ) : (
              <button
                key="send"
                className="send-button"
                aria-label={t("ارسال", "Send")}
                disabled={
                  !draft.prompt.trim() ||
                  reading ||
                  !online ||
                  (!!draft.excerpt && draft.prompt.length > 950)
                }
              >
                <ArrowUp size={20} />
              </button>
            )}
          </div>
        </form>
      </BorderGlow>
      <div className="composer-caption">
        {t(
          "بائو ممکنه اشتباه کنه. برای تصمیم‌های مهم با متخصص مشورت کن.",
          "BAO can make mistakes. It cannot replace professional or emergency help.",
        )}
      </div>
    </footer>
  );
}
