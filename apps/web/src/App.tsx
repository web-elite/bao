import BounceSidebar from "./farsify/bounce-sidebar";
import ThoughtLine from "./farsify/thought-line";
import Magnet from "./farsify/magnet";
import ToastStack from "./farsify/toast-stack";
import LatticeLoader from "./farsify/lattice-loader";
import NotificationBell from "./farsify/notification-bell";
import { PageTitle } from "./Surface";
import { Install } from "./Install";
import { lazy, Suspense } from "react";
const Admin = lazy(() => import("./Admin").then((m) => ({ default: m.Admin })));
import { useEffect, useRef, useState } from "react";
import {
  UserRound,
  Plus,
  Menu,
  X,
  Settings2,
  History,
  Target,
  Shield,
  ShoppingBag,
  Crown,
  PenLine,
  Trash2,
  Copy,
  Volume2,
  ThumbsUp,
  ThumbsDown,
  MessageCircle,
  Compass,
  Heart,
  Lightbulb,
} from "lucide-react";
import {
  api,
  session,
  stream,
  errorText,
  type Chat,
  type Turn,
  type Entry,
  type Profile,
  type Settings,
} from "./api";
import { Access, Brand, type IdentityResult, googleCallback } from "./Access";
import { Personal } from "./Personal";
import { Welcome, ReplyPose } from "./Character";
import Composer, { type Draft } from "./Composer";
import "@fontsource-variable/vazirmatn";
const empty = { prompt: "", image: "" };
const base = "/conversations";
type Notice = {
  type: "success" | "info" | "warning" | "error";
  title: string;
  body?: string;
};

function useTheme(p?: Settings) {
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      document.documentElement.classList.toggle(
        "dark",
        p?.theme === "dark" ||
          p?.theme === "gothic" ||
          p?.theme === "programming" ||
          p?.theme === "rain" ||
          (p?.theme === "system" && media.matches),
      );
      document.documentElement.dataset.theme =
        p?.theme === "system"
          ? media.matches
            ? "dark"
            : "light"
          : p?.theme || "light";
    };
    apply();
    media.addEventListener("change", apply);
    document.documentElement.lang = p?.language || "fa";
    document.documentElement.dir = p?.language === "en" ? "ltr" : "rtl";
    return () => media.removeEventListener("change", apply);
  }, [p]);
}
export default function App() {
  if (location.pathname === "/admin") {
    const en = location.search === "?lang=en";
    return (
      <main className="standalone" dir={en ? "ltr" : "rtl"}>
        <Suspense fallback={<div className="loading">بائو …</div>}>
          <Admin t={(fa, eng) => (en ? eng : fa)} en={en} />
        </Suspense>
      </main>
    );
  }
  return <Client />;
}
function Client() {
  const [profile, setProfile] = useState<Profile>();
  const [loading, load] = useState(true);
  const [register, signUp] = useState(false);
  const [enrollment, enroll] = useState("");
  const initialized = useRef(false);
  const [error, fail] = useState("");
  const [guestEn, language] = useState(false);
  const [busy, lock] = useState(false);
  const en = profile ? profile.settings.language === "en" : guestEn;
  useEffect(() => {
    if (profile) language(profile.settings.language === "en");
  }, [profile?.settings.language]);
  const t = (fa: string, eng: string) => (en ? eng : fa);
  useTheme(profile?.settings);
  async function init() {
    try {
      setProfile(await api<Profile>("/me/settings"));
    } catch (e) {
      if ((e as Error).message !== "unauthorized") fail(errorText(e, en));
    } finally {
      load(false);
    }
  }
  async function identified(result: IdentityResult) {
    if ("token" in result) {
      session(result.token);
      enroll("");
      await init();
    } else {
      enroll(result.enrollment);
      signUp(true);
      load(false);
    }
  }
  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true;
      if (location.pathname === "/auth/google/callback") {
        const english = sessionStorage.getItem("bao.google.language") === "en";
        language(english);
        googleCallback()
          .then(identified)
          .catch((e) => {
            fail(errorText(e, english));
            load(false);
          });
      } else void init();
    }
    const end = () => {
      session("");
      setProfile(undefined);
      enroll("");
      signUp(false);
      fail("");
      history.replaceState(null, "", "/");
    };
    window.addEventListener("expired", end);
    return () => window.removeEventListener("expired", end);
  }, []);
  if (loading)
    return (
      <div className="loading">
        <LatticeLoader
          label={
            document.documentElement.lang === "en"
              ? "BAO is getting ready"
              : "بائو دارد آماده می‌شود"
          }
          showTimer={false}
          color="var(--accent)"
          fontSize={16}
        />
      </div>
    );
  if (!profile)
    return (
      <Access
        {...{ t, en, register, busy, error, identified, fail, lock }}
        enrolling={!!enrollment}
        toggle={() => {
          enroll("");
          signUp(!register);
          fail("");
        }}
        language={() => language(!en)}
        submit={async (e) => {
          e.preventDefault();
          if (busy) return;
          lock(true);
          fail("");
          const values = Object.fromEntries(new FormData(e.currentTarget));
          try {
            const r = await api<{ token: string }>(
              "/auth/" + (register ? "register" : "login"),
              "POST",
              enrollment ? { ...values, enrollment } : values,
            );
            session(r.token);
            enroll("");
            if (register && en)
              await api("/me/settings", "PATCH", { language: "en" });
            await init();
          } catch (e) {
            const key = (e as Error).message;
            if (
              enrollment &&
              (key === "verification_failed" || key === "conflict")
            ) {
              enroll("");
              signUp(false);
            }
            fail(
              register && key === "unauthorized"
                ? t(
                    "این اسم قبلاً گرفته شده. یه اسم دیگه امتحان کن.",
                    "This username is already taken.",
                  )
                : errorText(e, en),
            );
          } finally {
            lock(false);
          }
        }}
      />
    );
  return (
    <Workspace
      profile={profile}
      change={setProfile}
      logout={() => {
        session("");
        setProfile(undefined);
        signUp(false);
        fail("");
        history.replaceState(null, "", "/");
      }}
    />
  );
}
function Workspace({
  profile,
  change,
  logout,
}: {
  profile: Profile;
  change: (p: Profile) => void;
  logout: () => void;
}) {
  const p = profile.settings,
    en = p.language === "en";
  const t = (fa: string, eng: string) => (en ? eng : fa);
  const [path, route] = useState(location.pathname);
  const [open, menu] = useState(false);
  const [chats, list] = useState<Chat[]>([]);
  const [entries, records] = useState<Entry[]>([]);
  const [query, search] = useState("");
  const [unavailable, unavailableChat] = useState("");
  const [attempt, refreshHistory] = useState(0);
  const [notice, notify] = useState<Notice | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(
      () => notify(null),
      notice.type === "error" ? 6500 : 4200,
    );
    return () => clearTimeout(timer);
  }, [notice]);
  const [loading, load] = useState(true);
  const [turns, setTurns] = useState<Record<string, Turn[]>>({});
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [active, start] = useState("");
  const [failed, setFailed] = useState<Record<string, string>>({});
  const [catalog, setCatalog] = useState({
    models: profile.models,
    modelSettings: profile.modelSettings,
    ready: profile.ready,
  });
  const [model, choose] = useState(profile.models[0] || "");
  useEffect(() => {
    let live = true,
      pending = false;
    async function sync() {
      if (document.hidden || pending) return;
      pending = true;
      try {
        const next = await api<typeof catalog>("/me/models");
        if (live) {
          setCatalog(next);
          choose((old) =>
            next.models.includes(old) ? old : next.models[0] || "",
          );
        }
      } catch {
      } finally {
        pending = false;
      }
    }
    const timer = setInterval(sync, 60000);
    window.addEventListener("focus", sync);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("focus", sync);
    };
  }, []);
  const [clock, tick] = useState(Date.now());
  const abort = useRef<AbortController | null>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const scroller = useRef<HTMLElement>(null);
  const following = useRef(true);
  const cid = path.match(/^\/chat\/([a-f0-9-]{36})$/)?.[1] || "";
  const current = chats.find((c) => c.id === cid);
  const rows = turns[cid] || [];
  const draft = drafts[cid] || empty;
  const report = (e: unknown) =>
    notify({ type: "error", title: errorText(e, en) });
  const refresh = async () => records(await api<Entry[]>("/records"));
  const recent = async () => list(await api<Chat[]>(base));
  function go(url: string) {
    window.speechSynthesis?.cancel();
    history.pushState(null, "", url);
    route(url);
    menu(false);
    notify(null);
    search("");
  }
  useEffect(() => {
    const pop = () => {
      window.speechSynthesis?.cancel();
      route(location.pathname);
      menu(false);
    };
    const keys = (e: KeyboardEvent) => {
      if (e.key === "Escape") menu(false);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        go("/");
      }
    };
    const timer = setInterval(() => tick(Date.now()), 30000);
    window.addEventListener("popstate", pop);
    window.addEventListener("keydown", keys);
    Promise.all([recent(), refresh()])
      .catch(report)
      .finally(() => load(false));
    return () => {
      abort.current?.abort();
      window.speechSynthesis?.cancel();
      clearInterval(timer);
      window.removeEventListener("popstate", pop);
      window.removeEventListener("keydown", keys);
    };
  }, []);
  useEffect(() => {
    if (!cid || turns[cid]) return;
    let alive = true;
    api<Turn[]>(base + "/" + cid + "/messages")
      .then((data) => {
        if (alive)
          setTurns((prev) => (prev[cid] ? prev : { ...prev, [cid]: data }));
      })
      .catch((e) => {
        if (alive) {
          unavailableChat(cid);
          report(e);
        }
      });
    return () => {
      alive = false;
    };
  }, [cid, attempt]);
  const last = rows.at(-1);
  const [generating, setGenerating] = useState("");
  useEffect(() => {
    following.current = true;
  }, [cid, last?.id]);
  useEffect(() => {
    const el = scroller.current;
    if (el && following.current) el.scrollTop = el.scrollHeight;
  }, [cid, last?.id, last?.answer, active]);
  const modify = (chat: string, fn: (old: Turn[]) => Turn[]) =>
    setTurns((prev) => ({ ...prev, [chat]: fn(prev[chat] || []) }));
  async function send(retry?: Turn) {
    if (
      (cid && !turns[cid]) ||
      abort.current ||
      (!retry && !draft.prompt.trim())
    )
      return;
    const controller = new AbortController();
    abort.current = controller;
    const chat = cid || crypto.randomUUID();
    const msg = retry || {
      ...draft,
      id: crypto.randomUUID(),
      created: Date.now(),
      answer: "",
      feedback: 0,
    };
    const title = Array.from(msg.prompt.trim()).slice(0, 52).join("");
    start(chat);
    setGenerating(msg.id);
    notify(null);
    if (!retry) {
      modify(chat, (old) => [...old, msg]);
      setDrafts((old) => ({ ...old, [cid]: empty }));
      if (!cid) {
        list((old) => [{ id: chat, title, summary: "" }, ...old]);
        go("/chat/" + chat);
      }
    }
    const update = (answer: string) =>
      modify(chat, (old) =>
        old.map((m) => (m.id === msg.id ? { ...m, answer } : m)),
      );
    setFailed((old) => ({ ...old, [msg.id]: "" }));
    update("");
    try {
      if (!cid || retry) await api(base, "POST", { id: chat, title });
      await stream(chat, msg, model, controller.signal, update);
      void recent().catch(report);
    } catch (e) {
      update("");
      setFailed((old) => ({
        ...old,
        [msg.id]: errorText(
          controller.signal.aborted ? Error("stopped") : e,
          en,
        ),
      }));
    } finally {
      abort.current = null;
      start("");
    }
  }
  async function manage(c: Chat, remove = false) {
    try {
      if (remove) {
        if (
          !confirm(
            t(
              "این گفتگو رو با همهٔ پیام‌ها، عکس‌ها و خلاصه‌ش پاک کنم؟",
              "Delete this chat with all messages, images and its summary?",
            ),
          )
        )
          return;
        if (active === c.id) abort.current?.abort();
        await api(base + "/" + c.id, "DELETE");
        if (cid === c.id) go("/");
        setTurns((old) => {
          const next = { ...old };
          delete next[c.id];
          return next;
        });
        setDrafts((old) => {
          const next = { ...old };
          delete next[c.id];
          return next;
        });
      } else {
        const title = prompt(t("عنوان گفتگو", "Chat title"), c.title)?.trim();
        if (!title) return;
        await api(base + "/" + c.id, "PATCH", { title });
      }
      await recent();
    } catch (e) {
      report(e);
    }
  }
  const save = async (patch: Partial<Settings>) => {
    const settings = await api<Settings>("/me/settings", "PATCH", patch);
    change({ ...profile, settings });
    notify({ type: "success", title: t("ذخیره شد.", "Saved.") });
  };
  const nav = [
    ["/history", History, t("تاریخچه", "History")],
    ["/goals", Target, t("مسیر من", "My journey")],
    ["/privacy", Shield, t("حریم خصوصی و حافظه", "Privacy and memory")],
    ["/shop", ShoppingBag, t("فروشگاه", "Shop")],
    ["/subscription", Crown, t("اشتراک", "Subscription")],
    ["/settings", Settings2, t("تنظیمات", "Settings")],
  ] as const;
  const section = nav.find((item) => item[0] === path);
  const chatItem = (c: Chat) => (
    <div
      key={c.id}
      className={"conversation-item " + (c.id === cid ? "active" : "")}
    >
      <button
        className="conversation-link"
        aria-current={c.id === cid ? "page" : undefined}
        onClick={() => go("/chat/" + c.id)}
      >
        <MessageCircle size={16} />
        <span>{c.title}</span>
      </button>
      <button
        className="icon-button"
        aria-label={t("تغییر عنوان", "Rename")}
        onClick={() => manage(c)}
      >
        <PenLine size={15} />
      </button>
      <button
        aria-label={t("حذف گفتگو", "Delete chat")}
        className="icon-button"
        onClick={() => manage(c, true)}
      >
        <Trash2 size={15} />
      </button>
    </div>
  );
  const filtered = chats.filter((c) =>
    (c.title + " " + c.summary).toLowerCase().includes(query.toLowerCase()),
  );
  const dueList = entries.filter(
    (r) => !r.done && r.reminder && +r.reminder <= clock,
  );
  const due = dueList[0];
  const prompts = [
    [Heart, t("فقط می‌خوام حرف بزنم", "I just want to talk")],
    [Compass, t("بین دو انتخاب موندم", "I’m weighing two choices")],
    [Lightbulb, t("کمکم کن برنامه بریزم", "Help me make a plan")],
  ] as const;
  return (
    <div className="app-shell" data-outfit={p.outfit}>
      {open && (
        <button
          className="mobile-scrim"
          aria-label={t("بستن", "Close")}
          onClick={() => menu(false)}
        />
      )}
      <aside className={"sidebar " + (open ? "sidebar-open" : "")}>
        <div className="sidebar-top">
          <Brand t={t} />
          <button
            className="icon-button mobile-close"
            aria-label={t("بستن منو", "Close menu")}
            onClick={() => menu(false)}
          >
            <X />
          </button>
        </div>
        <button className="new-chat-button" onClick={() => go("/")}>
          <Plus size={18} />
          {t("گفتگوی تازه", "New chat")}
          <span className="shortcut">Ctrl K</span>
        </button>
        <nav>
          <BounceSidebar
            ariaLabel={t("بخش‌های بائو", "BAO navigation")}
            items={nav.map((item) => item[2])}
            icons={nav.map(([url, Icon]) => (
              <Icon key={url} size={19} />
            ))}
            value={nav.findIndex(([url]) => url === path)}
            onChange={(i) => go(nav[i][0])}
            itemHeight={45}
            radius={14}
            fontSize={15}
            dotColor="var(--accent)"
          />
        </nav>
        <div className="section-heading">
          {t("گفتگوهای اخیر", "Recent chats")}
        </div>
        <div className="conversation-list">
          {chats.map(chatItem)}
          {!loading && !chats.length && (
            <p className="empty-list">
              {t(
                "گفتگوهات رو اینجا می‌بینی.",
                "Your conversations will appear here.",
              )}
            </p>
          )}
        </div>
        <div className="sidebar-bottom">
          <Install t={t} />
          <button className="profile-button" onClick={() => go("/settings")}>
            <span className="profile-icon">
              <UserRound size={19} />
            </span>
            {p.name || t("حساب کاربری", "Account")}
          </button>
        </div>
      </aside>
      <main
        className={"main-panel" + (!section && !rows.length ? " fresh" : "")}
        inert={open}
      >
        <header className="topbar">
          <div className="topbar-start">
            <button
              className="icon-button menu-button"
              aria-expanded={open}
              aria-label={t("منو", "Menu")}
              onClick={() => menu(true)}
            >
              <Menu />
            </button>
            <div className="breadcrumb">
              <h1>
                {section?.[2] || current?.title || t("گفتگوی تازه", "New chat")}
              </h1>
            </div>
          </div>
          <div className="actions">
            <NotificationBell
              className="reminder-bell"
              count={dueList.length}
              size={40}
              color="orange"
              badgeColor="var(--brand)"
              ariaLabel={t("یادآوری‌ها", "Reminders")}
              labels={{
                idle: t("یادآوری‌ها", "Reminders"),
                unread: t(
                  "یادآوری‌ها، {count} رسیده",
                  "Reminders, {count} due",
                ),
              }}
              onClick={() => go("/goals")}
            />
            {active && active !== cid && (
              <button onClick={() => go("/chat/" + active)}>
                {t("در حال پاسخ…", "Responding…")}
              </button>
            )}
            <button
              aria-label={t("حساب", "Account")}
              onClick={() => go("/settings")}
            >
              <Settings2 size={20} />
            </button>
          </div>
        </header>
        {due && path !== "/goals" && (
          <button className="notice" onClick={() => go("/goals")}>
            {t("یادآوری", "Reminder")} · {due.content}
          </button>
        )}
        {loading ? (
          <div className="panel-loading">
            <LatticeLoader
              label={t("یک لحظه…", "One moment…")}
              showTimer={false}
              color="var(--accent)"
            />
          </div>
        ) : path === "/history" ? (
          <section className="page history-page">
            <PageTitle kind="history">{section?.[2]}</PageTitle>
            <input
              type="search"
              aria-label={t("جستجو", "Search")}
              placeholder={t(
                "جستجو در عنوان و خلاصه",
                "Search titles and summaries",
              )}
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {!filtered.length && (
              <p>
                {t("چیزی با این اسم پیدا نکردم.", "No conversations found.")}
              </p>
            )}
            {filtered.map((c) => (
              <article key={c.id}>
                {chatItem(c)}
                <p>{c.summary}</p>
              </article>
            ))}
          </section>
        ) : section ? (
          <Personal
            username={profile.username}
            renamed={(username) => change({ ...profile, username })}
            key={path}
            {...{ path, p, save, entries, refresh, t, report }}
            logout={() => api("/logout", "POST").then(logout).catch(report)}
          />
        ) : (
          <>
            {!catalog.ready && (
              <div className="notice disconnected">
                {t(
                  "هنوز به مدل وصل نیستم و فعلاً نمی‌تونم جواب بدم.",
                  "AI responses are unavailable until a model is configured.",
                )}
              </div>
            )}
            <section
              ref={scroller}
              onScroll={(e) => {
                const el = e.currentTarget;
                following.current =
                  el.scrollHeight - el.scrollTop - el.clientHeight < 60;
              }}
              className={
                "chat-area " + (rows.length ? "chat-active" : "chat-empty")
              }
            >
              {cid && !turns[cid] && unavailable === cid ? (
                <button
                  className="notice"
                  onClick={() => {
                    unavailableChat("");
                    refreshHistory(attempt + 1);
                  }}
                >
                  {t("بارگیری دوباره", "Reload chat")}
                </button>
              ) : cid && !turns[cid] ? (
                <div className="chat-loading">
                  <LatticeLoader
                    label={t("دارم گفتگو رو باز می‌کنم", "Opening the chat")}
                    showTimer={false}
                    color="var(--accent)"
                    fontSize={14}
                  />
                </div>
              ) : !rows.length ? (
                <div className="welcome-content">
                  <Magnet
                    wrapperClassName="floating-bao"
                    maxOffset={6}
                    padding={25}
                    tilt={2}
                  >
                    <Welcome
                      draft={draft.prompt}
                      theme={p.theme}
                      outfit={p.outfit}
                    />
                  </Magnet>
                  <h1>{t("سلام، من بائوام!", "Hi, I’m BAO.")}</h1>
                  <p className="welcome-description">
                    {t(
                      "از هر جا راحتی شروع کن. عجله‌ای نیست.",
                      "Whatever’s on your mind, we can work through it together.",
                    )}
                  </p>
                  <div className="prompt-grid">
                    {prompts.map(([Icon, text]) => (
                      <button
                        key={text}
                        className="prompt-card"
                        onClick={() => {
                          composer.current?.focus();
                          setDrafts((old) => ({
                            ...old,
                            [cid]: {
                              ...draft,
                              prompt: draft.prompt.includes(text)
                                ? draft.prompt
                                : [draft.prompt.trim(), text]
                                    .filter(Boolean)
                                    .join(" ")
                                    .slice(0, 6000),
                            },
                          }));
                        }}
                      >
                        <span className="prompt-icon">
                          <Icon size={18} />
                        </span>
                        {text}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="messages-wrap">
                  {rows.length % 20 === 0 && (
                    <button
                      onClick={() =>
                        api<Turn[]>(
                          base +
                            "/" +
                            cid +
                            "/messages?before=" +
                            rows[0].created,
                        )
                          .then((data) => {
                            if (data.length)
                              modify(cid, (old) => [
                                ...data.filter(
                                  (x) => !old.some((y) => x.id === y.id),
                                ),
                                ...old,
                              ]);
                            else
                              notify({
                                type: "info",
                                title: t("ابتدای گفتگو", "Start of chat"),
                              });
                          })
                          .catch(report)
                      }
                    >
                      {t("پیام‌های قدیمی‌تر", "Older messages")}
                    </button>
                  )}
                  {rows.map((m) => (
                    <article key={m.id} className="exchange">
                      <div className="message-row user-row">
                        <div className="message-bubble user-bubble">
                          {m.image && (
                            <img
                              className="preview"
                              src={m.image}
                              alt={t("تصویر ارسالی", "Attached image")}
                            />
                          )}
                          <p dir="auto">{m.prompt}</p>
                        </div>
                      </div>
                      <div className="message-row assistant-row">
                        <ReplyPose
                          pending={active === cid && m.id === generating}
                          message={m}
                        />
                        <div
                          className="message-body"
                          data-streaming={active === cid && m.id === generating}
                        >
                          {m.answer && (
                            <div
                              className="message-bubble assistant-bubble"
                              dir="auto"
                            >
                              {m.answer}
                            </div>
                          )}
                          {active === cid && m.id === generating ? (
                            <div role="status" className="typing">
                              <ThoughtLine
                                label={t(
                                  "دارم به حرفت فکر می‌کنم…",
                                  "Receiving response…",
                                )}
                                fontSize={14}
                                glyphColor="var(--accent)"
                              />
                            </div>
                          ) : !m.answer ? (
                            <div className="actions">
                              <span role="alert">
                                {failed[m.id] ||
                                  t("پاسخ کامل نشد.", "Incomplete response.")}
                              </span>
                              <button
                                disabled={!!active}
                                onClick={() => send(m)}
                              >
                                {t("تلاش دوباره", "Retry")}
                              </button>
                            </div>
                          ) : (
                            <div className="actions">
                              <button
                                aria-label={t("کپی", "Copy")}
                                onClick={() =>
                                  navigator.clipboard
                                    .writeText(m.answer)
                                    .then(() =>
                                      notify({
                                        type: "success",
                                        title: t("کپی شد", "Copied"),
                                      }),
                                    )
                                    .catch(report)
                                }
                              >
                                <Copy size={16} />
                              </button>
                              {window.speechSynthesis && (
                                <button
                                  aria-label={t(
                                    "خواندن یا توقف",
                                    "Read or stop",
                                  )}
                                  onClick={() => {
                                    if (speechSynthesis.speaking) {
                                      speechSynthesis.cancel();
                                      return;
                                    }
                                    const voice = new SpeechSynthesisUtterance(
                                      m.answer,
                                    );
                                    voice.voice =
                                      speechSynthesis
                                        .getVoices()
                                        .find(
                                          (v) =>
                                            v.voiceURI ===
                                            localStorage.getItem("bao.voice"),
                                        ) ?? null;
                                    voice.lang =
                                      voice.voice?.lang ?? t("fa-IR", "en-US");
                                    voice.onerror = (e) => {
                                      if (
                                        !["canceled", "interrupted"].includes(
                                          e.error,
                                        )
                                      )
                                        notify({
                                          type: "warning",
                                          title: t(
                                            "نشد جواب رو بخونم. از منوی میکروفون یه صدای دیگه انتخاب کن.",
                                            "Try another voice.",
                                          ),
                                        });
                                    };
                                    speechSynthesis.speak(voice);
                                  }}
                                >
                                  <Volume2 size={16} />
                                </button>
                              )}
                              {([1, -1] as const).map((v) => (
                                <button
                                  key={v}
                                  aria-label={
                                    v === 1
                                      ? t("مفید", "Helpful")
                                      : t("غیرمفید", "Unhelpful")
                                  }
                                  aria-pressed={m.feedback === v}
                                  onClick={() => {
                                    const feedback = m.feedback === v ? 0 : v;
                                    api(
                                      "/messages/" + m.id + "/feedback",
                                      "POST",
                                      { feedback },
                                    )
                                      .then(() =>
                                        modify(cid, (old) =>
                                          old.map((x) =>
                                            x.id === m.id
                                              ? { ...x, feedback }
                                              : x,
                                          ),
                                        ),
                                      )
                                      .catch(report);
                                  }}
                                >
                                  {v === 1 ? (
                                    <ThumbsUp size={16} />
                                  ) : (
                                    <ThumbsDown size={16} />
                                  )}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
            <Composer
              inputRef={composer}
              key={cid}
              {...{ t, draft, model, choose, report }}
              models={catalog.models}
              modelSettings={catalog.modelSettings}
              change={(value) => setDrafts((old) => ({ ...old, [cid]: value }))}
              send={() => send()}
              stop={active ? () => abort.current?.abort() : undefined}
            />
          </>
        )}
      </main>
      <ToastStack
        className="bao-toasts"
        width={380}
        maxVisible={1}
        corner={18}
        toasts={
          notice
            ? [
                {
                  id: notice.title + (notice.body ?? ""),
                  type: notice.type,
                  title: notice.title,
                  body: notice.body ?? "",
                },
              ]
            : []
        }
        surfaceColor="var(--paper)"
        textColor="var(--ink)"
        bodyColor="var(--muted)"
        successColor="var(--brand)"
        infoColor="var(--accent)"
        warningColor="var(--warning)"
        errorColor="var(--danger)"
        ariaLabel={t("اعلان‌ها", "Notifications")}
        dismissLabel={t("بستن اعلان", "Dismiss")}
        onDismiss={() => notify(null)}
      />
    </div>
  );
}
