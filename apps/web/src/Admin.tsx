import type { ModelPreference } from "./api";
import StatusMark from "./farsify/status-mark";
import { Panel, Toggle } from "./Surface";
import Counter from "./farsify/counter";
import { Management } from "./Store";
import { useEffect, useState, type FormEvent } from "react";
import {
  KeyRound,
  Copy,
  Database,
  LayoutDashboard,
  Boxes,
  Receipt,
  Store,
  RefreshCw,
  Search,
  MessagesSquare,
  ShieldCheck,
  Smartphone,
  UsersRound,
  MessageCircle,
  LogOut,
} from "lucide-react";
import { api, errorText } from "./api";
import type { Translate } from "./Personal";

type Config = {
  enabled: boolean;
  login: string;
  hasSecret: boolean;
  sender: string;
  template: string;
  redirect: string;
};
type Provider = "sms" | "google" | "omni";
type Status = {
  users: number;
  conversations: number;
  messages: number;
  writable: boolean;
  ai: { configured: boolean; models: string[] };
  sms: Config;
  omni: Config;
  google: Config;
};
function Integration({
  t,
  en,
  provider,
  cfg,
  save,
  writable,
}: {
  t: Translate;
  en: boolean;
  provider: Provider;
  cfg: Config;
  save: (values: object) => Promise<void>;
  writable: boolean;
}) {
  const omni = provider === "omni";
  const google = provider === "google";
  const Icon = omni ? Boxes : google ? KeyRound : Smartphone;
  const [enabled, toggle] = useState(cfg.enabled);
  const [busy, lock] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const callback = location.origin + "/auth/google/callback";
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    if (google) values.redirect = callback;
    setMessage("");
    setError("");
    lock(true);
    try {
      await save({ ...values, enabled });
      (form.elements.namedItem("secret") as HTMLInputElement).value = "";
      setMessage(t("تنظیمات ذخیره شد.", "Settings saved."));
    } catch (e) {
      setError(
        (e as Error).message === "unauthorized"
          ? t("توکن مدیریت معتبر نیست.", "Invalid admin token.")
          : errorText(e, en),
      );
    } finally {
      lock(false);
    }
  }
  return (
    <article className="integration" id={provider}>
      <header>
        <h3>
          <Icon size={20} />
          {omni
            ? "OmniRoute"
            : google
              ? t("ورود با گوگل", "Google sign-in")
              : t("ملی‌پیامک", "Melipayamak")}
        </h3>
        <span data-ready={cfg.enabled}>
          {cfg.enabled ? t("فعال", "Enabled") : t("غیرفعال", "Disabled")}
        </span>
      </header>
      <small>
        {omni
          ? "آدرس پایه با پسوند ‎/v1 و کلید اتصال رو وارد کن. هنگام فعال‌سازی، مدل‌ها به‌صورت خودکار گرفته می‌شن."
          : google
            ? t(
                "این آدرس از روی دامنهٔ همین صفحه ساخته می‌شه. توی Google Cloud، بخش Authorized redirect URIs، همین آدرس رو ثبت کن.",
                "Register this exact redirect URI in Google Cloud for a web client. Its origin must be allowed by the server.",
              )
            : t(
                "برای ارسال مستقیم شمارهٔ خط رو وارد کن. اگر شناسهٔ الگوی تأییدشده رو وارد کنی، کد با الگوی تک‌متغیره فرستاده می‌شه.",
                "Use a sender number for direct SMS. A single-variable template ID takes precedence when provided.",
              )}
      </small>
      <form
        onSubmit={submit}
        autoComplete="off"
        onChange={() => {
          setMessage("");
          setError("");
        }}
      >
        <Toggle
          checked={enabled}
          onChange={(v) => {
            toggle(v);
            setMessage("");
            setError("");
          }}
          disabled={busy}
          label={
            omni
              ? t("ارسال گفتگوها به OmniRoute", "Route chats through OmniRoute")
              : t("فعال‌سازی ورود و ثبت‌نام", "Enable sign-in and registration")
          }
        />
        {!omni && (
          <label>
            {google
              ? "Google Client ID"
              : t("نام کاربری ملی‌پیامک", "Melipayamak username")}
            <input
              dir="ltr"
              name="login"
              autoCapitalize="none"
              spellCheck={false}
              defaultValue={cfg.login}
              maxLength={256}
              required={enabled}
            />
          </label>
        )}
        <label>
          {omni
            ? "OmniRoute API key"
            : google
              ? "Google Client Secret"
              : t("کلید API یا رمز وب‌سرویس", "API key or service password")}
          <input
            dir="ltr"
            name="secret"
            type="password"
            autoComplete="new-password"
            maxLength={512}
            required={enabled && !cfg.hasSecret}
            placeholder={
              cfg.hasSecret
                ? t("ذخیره شده، برای تغییر وارد کن", "Saved, enter to replace")
                : ""
            }
          />
        </label>
        {google ? (
          <div className="google-callback">
            <label htmlFor="google-callback">
              {t("آدرس بازگشت", "Redirect URI")}
            </label>
            <input
              id="google-callback"
              dir="ltr"
              readOnly
              value={callback}
              onFocus={(event) => event.currentTarget.select()}
            />
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(callback);
                  setMessage(t("آدرس کپی شد.", "Redirect URI copied."));
                } catch {
                  document.getElementById("google-callback")?.focus();
                  setMessage(
                    t(
                      "آدرس رو انتخاب کردم. خودت کپی‌ش کن.",
                      "Copy the selected address manually.",
                    ),
                  );
                }
              }}
            >
              <Copy size={16} />
              {t("کپی آدرس", "Copy URI")}
            </button>
          </div>
        ) : omni ? (
          <label>
            Base URL
            <input
              dir="ltr"
              type="url"
              name="redirect"
              defaultValue={cfg.redirect || "http://127.0.0.1:20128/v1"}
              required={enabled}
            />
          </label>
        ) : (
          <div className="sms-fields">
            <label>
              {t("شماره خط ارسال", "Sender number")}
              <input
                dir="ltr"
                name="sender"
                defaultValue={cfg.sender}
                inputMode="numeric"
                pattern="[0-9]{1,20}"
              />
            </label>
            <label>
              {t("شناسه الگو", "Template ID")}
              <input
                dir="ltr"
                name="template"
                defaultValue={cfg.template}
                inputMode="numeric"
                pattern="[0-9]{1,10}"
              />
            </label>
          </div>
        )}
        {error && <span role="alert">{error}</span>}
        <div className="admin-save">
          <button className="primary" disabled={!writable || busy}>
            {omni
              ? "ذخیره OmniRoute"
              : google
                ? t("ذخیره تنظیمات گوگل", "Save Google")
                : t("ذخیره تنظیمات پیامک", "Save SMS")}
          </button>
          {message && <span role="status">{message}</span>}
        </div>
      </form>
    </article>
  );
}
export function Admin({ t, en }: { t: Translate; en: boolean }) {
  const [tab, go] = useState("home");
  const menu = [
    ["home", "نمای کلی", LayoutDashboard],
    ["omni", "اتصال و مدل‌ها", Boxes],
    ["users", "کاربران و حافظه", UsersRound],
    ["orders", "پرداخت‌ها", Receipt],
    ["catalog", "فروشگاه و محدودیت‌ها", Store],
    ["sms", "ملی‌پیامک", Smartphone],
    ["google", "ورود گوگل", KeyRound],
  ] as const;
  const [key, setKey] = useState("");
  const [data, setData] = useState<Status>();
  const [error, setError] = useState("");
  const [busy, lock] = useState(false);
  async function load(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    lock(true);
    try {
      setData(await api<Status>("/admin/status", "GET", undefined, key));
    } catch (e) {
      setData(undefined);
      setError(
        (e as Error).message === "unauthorized"
          ? t(
              "توکن مدیر معتبر نیست. BAO_ADMIN_TOKEN رو چک کن.",
              "Check BAO_ADMIN_TOKEN and your session.",
            )
          : errorText(e, en),
      );
    } finally {
      lock(false);
    }
  }
  return (
    <section
      className={"page admin-page " + (data ? "console" : "admin-login")}
      data-section={tab}
    >
      <div className="admin-title">
        <h2>
          <span className="admin-emblem">
            <ShieldCheck />
          </span>
          {t("پنل مدیریت بائو", "BAO admin")}
        </h2>
        {data && (
          <button
            onClick={() => {
              setKey("");
              go("home");
              setData(undefined);
            }}
          >
            <LogOut size={17} />
            {t("خروج از پنل", "Close admin panel")}
          </button>
        )}
      </div>
      {!data ? (
        <form onSubmit={load}>
          <label>
            {t("توکن مدیر", "Admin token")}
            <input
              type="password"
              dir="ltr"
              autoComplete="off"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              minLength={32}
              required
            />
          </label>
          <button className="primary" disabled={busy}>
            {t("ورود به پنل", "Open admin")}
          </button>
          {error && <span role="alert">{error}</span>}
        </form>
      ) : (
        <>
          <div className="admin-metrics">
            {(
              [
                [UsersRound, t("کاربران", "Accounts"), data.users],
                [MessagesSquare, t("گفتگوها", "Chats"), data.conversations],
                [MessageCircle, t("پیام‌ها", "Messages"), data.messages],
              ] as const
            ).map(([Icon, label, value]) => (
              <Panel key={label} className="stat-panel">
                <Icon size={19} />
                <span>{label}</span>
                <strong>
                  <Counter
                    duration={0.4}
                    motionBlur={false}
                    value={value}
                    locale={t("fa", "en")}
                    fontSize={29}
                    fontWeight={800}
                  />
                </strong>
              </Panel>
            ))}
          </div>
          <nav className="admin-links" aria-label="بخش‌های مدیریت">
            {menu.map(([id, label, Icon]) => (
              <button
                key={id}
                aria-current={tab === id ? "page" : undefined}
                onClick={() => {
                  go(id);
                  window.scrollTo(0, 0);
                }}
              >
                <Icon size={18} />
                {label}
              </button>
            ))}
          </nav>
          <div className="console-body">
            {tab === "home" && (
              <>
                <section className="admin-activity">
                  <h3>فعالیت بائو</h3>
                  {[
                    [t("گفتگوها", "Chats"), data.conversations],
                    [t("پیام‌ها", "Messages"), data.messages],
                  ].map(([label, count]) => (
                    <div key={label} className="activity-row">
                      <span>{label}</span>
                      <div className="activity-track">
                        <div
                          style={{
                            width:
                              (Number(count) * 100) /
                                Math.max(1, data.conversations, data.messages) +
                              "%",
                          }}
                        />
                      </div>
                      <b>{count.toLocaleString(en ? "en" : "fa")}</b>
                    </div>
                  ))}
                </section>
                <h3>وضعیت سرویس‌ها</h3>
                <div className="service-list">
                  {(["omni", "sms", "google"] as const).map((id, i) => (
                    <button key={id} onClick={() => go(id)}>
                      <strong>
                        {["OmniRoute", "ملی‌پیامک", "ورود گوگل"][i]}
                      </strong>
                      <span data-ready={data[id].enabled}>
                        <span aria-hidden="true">
                          <StatusMark
                            status={data[id].enabled ? "done" : "pending"}
                            size={16}
                            doneColor="var(--accent)"
                          />
                        </span>
                        {data[id].enabled ? "فعال" : "غیرفعال"}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}
            {!data.writable && (
              <p role="alert">
                {t(
                  "برای ذخیره، BAO_SETTINGS_KEY رو روی سرور تنظیم کن.",
                  "Configure BAO_SETTINGS_KEY on the server to save changes.",
                )}
              </p>
            )}
            {(["sms", "google", "omni"] as const).map((provider) => (
              <div key={provider} hidden={tab !== provider}>
                <Integration
                  en={en}
                  key={provider}
                  t={t}
                  provider={provider}
                  cfg={data[provider]}
                  writable={data.writable}
                  save={async (values) => {
                    const next = await api<Config>(
                      "/admin/" + provider,
                      "POST",
                      values,
                      key,
                    );
                    setData((d) => d && { ...d, [provider]: next });
                  }}
                />
              </div>
            ))}
            <Management token={key} section={tab} />
            {(tab === "home" || tab === "omni") && (
              <ModelList token={key} status={data} />
            )}
          </div>
        </>
      )}
    </section>
  );
}

function ModelList({ token, status }: { token: string; status: Status }) {
  const [settings, setSettings] = useState<Record<string, ModelPreference>>({});
  const [source, setSource] = useState("");
  const [editing, edit] = useState("");
  const [list, update] = useState<string[]>([]),
    [busy, lock] = useState(false),
    [error, fail] = useState(""),
    [query, search] = useState("");
  const [version, reload] = useState(0);
  useEffect(() => {
    let live = true;
    fail("");
    update([]);
    lock(false);
    edit("");
    lock(true);
    api<{
      models: string[];
      source: string;
      settings: Record<string, ModelPreference>;
    }>("/admin/models", "GET", undefined, token)
      .then((r) => {
        if (live) {
          update(r.models);
          setSource(r.source);
          setSettings(r.settings);
        }
      })
      .catch((e) => {
        if (live) fail(errorText(e, false));
      })
      .finally(() => {
        if (live) lock(false);
      });
    return () => {
      live = false;
    };
  }, [status.omni, version, token]);
  const visible = list.filter((x) =>
    [x, settings[x]?.name, settings[x]?.badge]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <article className="integration models">
      <header>
        <h3>
          <Database size={18} />
          {status.omni.enabled ? "مدل‌های OmniRoute" : "مدل‌های سرور"} ·{" "}
          {list.length.toLocaleString("fa")}
        </h3>
        {status.omni.enabled && (
          <button disabled={busy} onClick={() => reload((v) => v + 1)}>
            <RefreshCw size={16} className={busy ? "spin" : ""} />
            همگام‌سازی
          </button>
        )}
      </header>
      {busy ? (
        <p role="status">دریافت مدل‌ها…</p>
      ) : error ? (
        <p role="alert">{error}</p>
      ) : list.length ? (
        <>
          <label className="model-search">
            <Search size={16} />
            <input
              aria-label="جستجوی مدل"
              placeholder="جستجوی مدل"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <ul>
            {visible.map((m) => (
              <li key={m}>
                <button
                  className="model-summary"
                  aria-expanded={editing === m}
                  onClick={() => edit(editing === m ? "" : m)}
                >
                  <span>
                    <bdi>{settings[m]?.name || m}</bdi>
                    {settings[m]?.badge && <small>{settings[m].badge}</small>}
                  </span>
                  <span data-enabled={settings[m]?.enabled !== false}>
                    {settings[m]?.enabled === false ? "غیرفعال" : "فعال"} ·
                    ویرایش
                  </span>
                </button>
                {editing === m && (
                  <ModelEditor
                    id={m}
                    initial={
                      Object.hasOwn(settings, m)
                        ? settings[m]
                        : { enabled: true, name: "", badge: "" }
                    }
                    save={async (pref) => {
                      const result = await api<ModelPreference>(
                        "/admin/models",
                        "POST",
                        { source, id: m, settings: pref },
                        token,
                      );
                      setSettings((old) => ({ ...old, [m]: result }));
                      return result;
                    }}
                  />
                )}
              </li>
            ))}
          </ul>
          {!visible.length && <p>مدلی پیدا نشد.</p>}
        </>
      ) : (
        <p>برای دریافت مدل‌ها، اتصال OmniRoute رو فعال کن.</p>
      )}
    </article>
  );
}

function ModelEditor({
  id,
  initial,
  save,
}: {
  id: string;
  initial: ModelPreference;
  save: (value: ModelPreference) => Promise<ModelPreference>;
}) {
  const [value, set] = useState(initial);
  const [busy, lock] = useState(false);
  const [message, notify] = useState("");
  function change(patch: Partial<ModelPreference>) {
    notify("");
    set((old) => ({ ...old, ...patch }));
  }
  return (
    <form
      className="model-editor"
      onSubmit={async (e) => {
        e.preventDefault();
        lock(true);
        notify("");
        try {
          set(await save(value));
          notify("تغییرات مدل ذخیره شد.");
        } catch (e) {
          notify(errorText(e, false));
        } finally {
          lock(false);
        }
      }}
    >
      <bdi dir="ltr">{id}</bdi>
      <Toggle
        checked={value.enabled}
        disabled={busy}
        onChange={(enabled) => change({ enabled })}
        label="فعال برای چت"
      />
      <label>
        نام نمایشی
        <input
          dir="auto"
          placeholder={id}
          disabled={busy}
          maxLength={64}
          value={value.name}
          onChange={(e) => change({ name: e.target.value })}
        />
      </label>
      <label>
        نشان مدل
        <input
          dir="auto"
          placeholder="مثلاً سریع یا پیشنهادی"
          disabled={busy}
          maxLength={20}
          value={value.badge}
          onChange={(e) => change({ badge: e.target.value })}
        />
      </label>
      <button className="primary" disabled={busy}>
        ذخیره مدل
      </button>
      {message && <span role="status">{message}</span>}
    </form>
  );
}
