import { useEffect, useRef, useState } from "react";
import { Download, X } from "lucide-react";
import type { Translate } from "./Personal";
type Prompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};
let pending: Prompt | undefined;
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  pending = event as Prompt;
});
export function Install({ t }: { t: Translate }) {
  const [installed, set] = useState(
    matchMedia("(display-mode: standalone)").matches ||
      !!(navigator as Navigator & { standalone?: boolean }).standalone,
  );
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const done = () => {
      pending = undefined;
      set(true);
    };
    window.addEventListener("appinstalled", done);
    return () => window.removeEventListener("appinstalled", done);
  }, []);
  if (installed) return null;
  async function install() {
    if (pending) {
      const request = pending;
      pending = undefined;
      try {
        await request.prompt();
        if ((await request.userChoice).outcome === "accepted") set(true);
        return;
      } catch {}
    }
    dialog.current?.showModal();
  }
  return (
    <>
      <button className="profile-button install" onClick={install}>
        <Download size={18} />
        {t("نصب بائو", "Install BAO")}
      </button>
      <dialog className="install-guide" ref={dialog}>
        <button
          onClick={() => dialog.current?.close()}
          aria-label={t("بستن", "Close")}
        >
          <X />
        </button>
        <img width={72} alt="" src="/bao-assets/head.svg" />
        <h2>{t("نصب بائو", "Install BAO")}</h2>
        <p>
          {t(
            "در آیفون و آیپد، بائو رو در Safari باز کن. در منوی اشتراک‌گذاری، «افزودن به صفحه اصلی» رو بزن.",
            "On iPhone or iPad, open in Safari and select Share → Add to Home Screen.",
          )}
        </p>
        <p>
          {t(
            "در Chrome یا Edge از منوی مرورگر گزینهٔ نصب برنامه یا افزودن به صفحه اصلی رو انتخاب کن.",
            "In Chrome or Edge, open the browser menu and select Install app or Add to Home screen.",
          )}
        </p>
        <small>
          {t(
            "برای گفتگو به اتصال اینترنت نیاز داری.",
            "Chat requires a connection.",
          )}
        </small>
      </dialog>
    </>
  );
}
