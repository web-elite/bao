import type { Profile } from "./api";
import { Picker } from "./Picker";
import { useRef } from "react";
import { ArrowUp, Square, ImagePlus, X } from "lucide-react";
import type { Translate } from "./Personal";
import { Voice } from "./Voice";
export type Draft = { prompt: string; image: string };
export default function Composer({
  inputRef,
  t,
  draft,
  change,
  send,
  stop,
  report,
  models,
  modelSettings,
  model,
  choose,
}: {
  t: Translate;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  draft: Draft;
  change: (d: Draft) => void;
  send: () => void;
  stop?: () => void;
  report: (e: Error) => void;
  models: string[];
  modelSettings: Profile["modelSettings"];
  model: string;
  choose: (m: string) => void;
}) {
  const latest = useRef(draft);
  latest.current = draft;
  return (
    <footer className="composer-area">
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          if (!stop) send();
        }}
      >
        {draft.image && (
          <div className="actions">
            <img src={draft.image} width="64" alt={t("پیوست", "Attachment")} />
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
          maxLength={6000}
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
              if (!stop) send();
            }
          }}
        />
        <div className="composer-bottom">
          <div className="actions">
            <label className="attach">
              <ImagePlus size={19} />
              <input
                aria-label={t("تصویر", "Image")}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  if (
                    file.size > 1500000 ||
                    !["image/jpeg", "image/png", "image/webp"].includes(
                      file.type,
                    )
                  ) {
                    report(Error("image"));
                    return;
                  }
                  const reader = new FileReader();
                  reader.onerror = () => report(Error("image"));
                  reader.onload = () =>
                    change({ ...latest.current, image: String(reader.result) });
                  reader.readAsDataURL(file);
                }}
              />
            </label>
            <Voice
              t={t}
              append={(text) =>
                change({
                  ...latest.current,
                  prompt: [latest.current.prompt.trim(), text]
                    .filter(Boolean)
                    .join(" ")
                    .slice(0, 6000),
                })
              }
            />
            {models.length > 0 && (
              <Picker
                compact
                label={t("مدل", "Model")}
                value={model}
                dir="ltr"
                onChange={choose}
                options={models.map((m) => [
                  m,
                  modelSettings?.[m]?.name || m,
                  modelSettings?.[m]?.badge,
                ])}
              />
            )}
          </div>
          <span className="keyboard-hint">
            {t("Shift + Enter برای خط جدید", "Shift + Enter for a new line")}
          </span>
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
              disabled={!draft.prompt.trim()}
            >
              <ArrowUp size={20} />
            </button>
          )}
        </div>
      </form>
      <div className="composer-caption">
        {t(
          "من هوش مصنوعی‌ام و ممکنه اشتباه کنم. جای متخصص یا کمک فوری رو نمی‌گیرم.",
          "BAO is AI and may make mistakes. It cannot replace professional or emergency help.",
        )}
      </div>
    </footer>
  );
}
