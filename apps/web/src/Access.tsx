import CodeSlots from "./farsify/code-slots";
import Magnet from "./farsify/magnet";
import { useState, useEffect, type FormEventHandler } from "react";
import { api, errorText } from "./api";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Globe2,
  LockKeyhole,
  UserRound,
  LoaderCircle,
  Smartphone,
} from "lucide-react";
import type { Translate } from "./Personal";
export function Brand({ t }: { t: Translate }) {
  return (
    <span className="brand">
      <svg
        viewBox="0 0 52 44"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M25 4c-2 4-8 5-13 8C5 16 2 23 4 30s9 10 22 10 21-3 22-12c1-8-5-15-12-18-5-2-6-6-11-6Z" />
        <path d="M26 5q1 4-4 8m6-8q5 3 5 7M8 21h4m28 0h4M23 22q3-2 6 0M23 32q3 2 6 0" />
        <rect x="11" y="19" width="12" height="9" rx="3" />
        <rect x="29" y="19" width="12" height="9" rx="3" />
      </svg>
      {t("بائو", "BAO")}
    </span>
  );
}
export type IdentityResult = { token: string } | { enrollment: string };
export async function googleCallback() {
  const params = new URLSearchParams(location.search);
  history.replaceState(null, "", "/");
  const state = sessionStorage.getItem("bao.google.state");
  sessionStorage.removeItem("bao.google.state");
  sessionStorage.removeItem("bao.google.language");
  const code = params.get("code");
  if (!state || params.get("state") !== state || !code)
    throw Error("verification_failed");
  return api<IdentityResult>("/auth/google/finish", "POST", { code, state });
}
type Props = {
  t: Translate;
  en: boolean;
  register: boolean;
  busy: boolean;
  error: string;
  toggle: () => void;
  language: () => void;
  submit: FormEventHandler<HTMLFormElement>;
  identified: (result: IdentityResult) => Promise<void>;
  enrolling: boolean;
  lock: (busy: boolean) => void;
  fail: (error: string) => void;
};
export function Access({
  t,
  en,
  register,
  busy,
  error,
  toggle,
  language,
  submit,
  identified,
  enrolling,
  lock,
  fail,
}: Props) {
  const [visible, show] = useState(false);
  const [providers, options] = useState({ sms: false, google: false });
  const [mobile, byPhone] = useState(false);
  const [phone, number] = useState("");
  const [code, setCode] = useState("");
  const [sent, confirm] = useState(false);
  const [seconds, count] = useState(0);
  useEffect(() => {
    api<typeof providers>("/auth/options")
      .then(options)
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setTimeout(() => count(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  async function run(action: () => Promise<void>) {
    if (busy) return;
    lock(true);
    fail("");
    try {
      await action();
    } catch (e) {
      fail(errorText(e, en));
    } finally {
      lock(false);
    }
  }
  async function google() {
    const { url, state } = await api<{ url: string; state: string }>(
      "/auth/google/start",
      "POST",
    );
    sessionStorage.setItem("bao.google.state", state);
    sessionStorage.setItem("bao.google.language", en ? "en" : "fa");
    location.assign(url);
  }
  async function send() {
    await api("/auth/sms/send", "POST", { phone });
    setCode("");
    confirm(true);
    count(60);
  }
  const verify: FormEventHandler<HTMLFormElement> = (e) => {
    e.preventDefault();
    if (sent && code.length !== 6) return;
    void run(async () => {
      if (!sent) return send();
      const result = await api<IdentityResult>("/auth/sms/verify", "POST", {
        phone,
        code,
      });
      byPhone(false);
      confirm(false);
      await identified(result);
    });
  };
  const Arrow = en ? ArrowRight : ArrowLeft;
  return (
    <main className="auth" lang={en ? "en" : "fa"} dir={en ? "ltr" : "rtl"}>
      <div className="access">
        <header>
          <Brand t={t} />
          <button
            type="button"
            onClick={language}
            className="language"
            lang={en ? "fa" : "en"}
            dir="ltr"
          >
            <Globe2 size={17} />
            {t("English", "فارسی")}
          </button>
        </header>
        <div className="scene">
          <div className="greeting">
            <p>{t("سلام، من بائوام!", "Hi, I’m BAO.")}</p>
            <span>
              {t(
                "از هر جا که دوست داری، شروع کن.",
                "Start wherever you feel comfortable.",
              )}
            </span>
          </div>
          <div className="portrait">
            <Magnet
              maxOffset={9}
              tilt={2}
              padding={20}
              style={{ width: "100%" }}
            >
              <img src="/bao-assets/bao.webp" fetchPriority="high" alt="" />
            </Magnet>
          </div>
        </div>
        {mobile ? (
          <form className="credentials" onSubmit={verify}>
            <h1>
              {sent
                ? t("تأیید شماره", "Verify number")
                : t("ورود با موبایل", "Continue by phone")}
            </h1>
            <p>
              {sent
                ? t(
                    "دو دقیقه وقت داری کد ۶ رقمی رو وارد کنی.",
                    "Your six-digit code expires in two minutes.",
                  )
                : t(
                    "یک کد برای ورود یا ساخت حساب می‌فرستیم.",
                    "We’ll send a code to sign in or register.",
                  )}
            </p>
            <label htmlFor="phone">{t("شماره موبایل", "Mobile number")}</label>
            <div className="field">
              <Smartphone size={19} />
              <input
                autoComplete="tel"
                id="phone"
                type="tel"
                required
                dir="ltr"
                maxLength={20}
                readOnly={sent || busy}
                placeholder="0912 345 6789"
                value={phone}
                onChange={(e) => number(e.target.value)}
              />
            </div>
            {sent && (
              <>
                <label htmlFor="code">
                  {t("کد تأیید", "Verification code")}
                </label>
                <div className="code-entry" dir="ltr">
                  <CodeSlots
                    length={6}
                    value={code}
                    onChange={setCode}
                    ariaLabel={t("کد تأیید", "Verification code")}
                    autoFocus
                    disabled={busy}
                    slotSize={44}
                    gap={6}
                    accentColor="var(--accent)"
                    inkColor="var(--ink)"
                    slotColor="var(--soft)"
                    digitColor="var(--ink)"
                  />
                </div>
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <button
              className="primary"
              disabled={busy || (sent && code.length !== 6)}
            >
              {sent
                ? t("تأیید و ادامه", "Verify and continue")
                : t("ارسال کد", "Send code")}
              <Arrow size={19} />
            </button>
            <div className="switch-mode">
              {sent && (
                <button
                  type="button"
                  disabled={busy || seconds > 0}
                  onClick={() => void run(send)}
                >
                  {t("ارسال دوباره", "Resend")} {seconds || ""}
                </button>
              )}{" "}
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (sent) confirm(false);
                  else byPhone(false);
                  fail("");
                }}
              >
                {sent
                  ? t("ویرایش شماره", "Change number")
                  : t("بازگشت", "Back")}
              </button>
            </div>
          </form>
        ) : (
          <form
            className="credentials"
            onSubmit={submit}
            key={enrolling ? "verified" : "local"}
          >
            <h1>
              {enrolling
                ? t("تکمیل ثبت‌نام", "Finish registration")
                : register
                  ? t("ساخت حساب", "Create an account")
                  : t("خوش برگشتی", "Welcome back")}
            </h1>
            <p>
              {enrolling
                ? t(
                    "تأیید شد. برای بازیابی دسترسی یک نام کاربری و رمز عبور بساز.",
                    "Verified. Choose a username and password for backup access.",
                  )
                : register
                  ? t(
                      "برای شروع، یک نام کاربری و رمز عبور انتخاب کن.",
                      "Choose a username and password to get started.",
                    )
                  : t(
                      "برای ادامه‌ی گفتگو با بائو، وارد حسابت شو.",
                      "Sign in to continue your conversations with BAO.",
                    )}
            </p>
            {!enrolling && (providers.google || providers.sms) && (
              <div className="other-login">
                {providers.google && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void run(google)}
                  >
                    <svg
                      width="19"
                      height="19"
                      viewBox="0 0 24 24"
                      fill="none"
                      strokeWidth="4.3"
                      aria-hidden="true"
                    >
                      <path stroke="#ea4335" d="M4 8a9 9 0 0 1 14.5-2.2" />
                      <path stroke="#fbbc04" d="M4 8a9 9 0 0 0 0 8" />
                      <path stroke="#34a853" d="M4 16a9 9 0 0 0 14.5 2" />
                      <path stroke="#4285f4" d="M18 18.5Q21 16 21 12H12" />
                    </svg>
                    {t("ادامه با گوگل", "Continue with Google")}
                  </button>
                )}
                {providers.sms && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      byPhone(true);
                      fail("");
                    }}
                  >
                    <Smartphone size={18} />
                    {t("ورود با موبایل", "Continue by phone")}
                  </button>
                )}
              </div>
            )}
            <label htmlFor="username">{t("نام کاربری", "Username")}</label>
            <div className="field">
              <UserRound size={20} />
              <input
                name="username"
                id="username"
                required
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                minLength={3}
                maxLength={64}
                placeholder={
                  register
                    ? t("حداقل ۳ کاراکتر", "At least 3 characters")
                    : t("نام کاربری‌ات رو بنویس", "Enter your username")
                }
              />
            </div>
            <label htmlFor="password">{t("رمز عبور", "Password")}</label>
            <div className="field">
              <LockKeyhole size={19} />
              <input
                name="password"
                id="password"
                required
                autoComplete={register ? "new-password" : "current-password"}
                type={visible ? "text" : "password"}
                minLength={10}
                maxLength={256}
                placeholder={t("حداقل ۱۰ کاراکتر", "At least 10 characters")}
              />
              <button
                type="button"
                className="icon-button"
                onClick={() => show(!visible)}
                aria-label={
                  visible
                    ? t("پنهان کردن رمز", "Hide password")
                    : t("نمایش رمز", "Show password")
                }
              >
                {visible ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
            {error && <p role="alert">{error}</p>}
            <button
              type="submit"
              className="primary"
              disabled={busy}
              aria-busy={busy}
            >
              {register ? t("ثبت‌نام", "Register") : t("ورود", "Sign in")}
              {busy ? (
                <LoaderCircle className="spin" size={19} />
              ) : (
                <Arrow size={20} />
              )}
            </button>
            <div className="switch-mode">
              {register
                ? t("حساب داری؟", "Already registered?")
                : t("هنوز حساب نداری؟", "New to BAO?")}{" "}
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  show(false);
                  toggle();
                }}
              >
                {register
                  ? t("ورود", "Sign in")
                  : t("ساخت حساب", "Create account")}
              </button>
            </div>
          </form>
        )}
        {!register && !mobile && !enrolling && <Recovery t={t} />}
      </div>
    </main>
  );
}

export function Recovery({
  t,
  create = false,
}: {
  t: Translate;
  create?: boolean;
}) {
  const [result, set] = useState(""),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  async function run(form: HTMLFormElement) {
    lock(true);
    fail("");
    set("");
    try {
      const values = new FormData(form);
      const data = {
        password: values.get("recoveryPassword"),
        code: values.get("code"),
      };
      const r = await api<{ code: string; username: string }>(
        create ? "/me/recovery" : "/auth/recover",
        "POST",
        data,
      );
      form.reset();
      set(create ? r.code : r.username);
    } catch {
      fail(
        t(
          "رمز یا کد معتبر نیست. دوباره امتحان کن.",
          "Check your password or recovery code.",
        ),
      );
    } finally {
      lock(false);
    }
  }
  return (
    <details className="bao-stack">
      <summary>
        {create
          ? t("ساخت کد بازیابی", "Create recovery code")
          : t("رمزت رو فراموش کردی؟", "Forgot password?")}
      </summary>
      <small>
        {create
          ? t(
              "کد رو جای امن نگه دار. یک بار نشون داده می‌شه و کد قبلی رو باطل می‌کنه.",
              "Keep it safe. A new code invalidates the previous one.",
            )
          : t(
              "کدی که از تنظیمات گرفتی رو وارد کن. همهٔ نشست‌ها بسته می‌شن.",
              "Use your saved recovery code. All sessions will close.",
            )}
      </small>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(e.currentTarget);
        }}
      >
        {!create && (
          <label>
            {t("کد بازیابی", "Recovery code")}
            <input type="password" autoComplete="off" name="code" required />
          </label>
        )}
        <label>
          {create
            ? t("رمز فعلی", "Current password")
            : t("رمز تازه", "New password")}
          <input
            type="password"
            autoComplete={create ? "current-password" : "new-password"}
            name="recoveryPassword"
            required
            minLength={10}
            maxLength={256}
          />
        </label>
        <button disabled={busy}>
          {create
            ? t("دریافت کد", "Get code")
            : t("تغییر رمز", "Reset password")}
        </button>
      </form>
      {result &&
        (create ? (
          <input
            readOnly
            dir="ltr"
            value={result}
            aria-label="کد بازیابی"
            onFocus={(e) => e.target.select()}
          />
        ) : (
          <p>
            {t("با رمز جدید وارد شو · ", "Sign in with your new password · ")}
            {result}
          </p>
        ))}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
