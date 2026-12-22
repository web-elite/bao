import { SaveButton, ThemePreview } from "./farsify/preferences";
import SpringCheck from "./farsify/spring-check";
import ProfileCard from "./farsify/profile-card";
import { Recovery } from "./Access";
import { Sessions } from "./Library";
import { Picker } from "./Picker";
import LatticeLoader from "./farsify/lattice-loader";
import { PageTitle, Toggle } from "./Surface";
import { Character } from "./Character";
import { Jalali } from "./Jalali";
import { lazy, Suspense } from "react";
const Store = lazy(() => import("./Store").then((m) => ({ default: m.Store })));
import { useState } from "react";
import { api, type Settings, type Entry } from "./api";
export type Translate = (fa: string, en: string) => string;
export function Personal({
  username,
  renamed,
  path,
  p,
  save,
  entries,
  refresh,
  logout,
  t,
  report,
}: {
  username: string;
  renamed: (name: string) => void;
  path: string;
  p: Settings;
  save: (patch: Partial<Settings>) => Promise<void>;
  entries: Entry[];
  refresh: () => Promise<void>;
  logout: () => void;
  t: Translate;
  report: (e: unknown) => void;
}) {
  const [draftName, renameDraft] = useState<string>();
  const [reset, clearDate] = useState(0);
  const [changed, done] = useState(false);
  const [content, set] = useState("");
  const [date, schedule] = useState("");
  const [busy, lock] = useState(false);
  const goals = path === "/goals";
  const kind = goals ? "goal" : "memory";
  const rows = entries.filter((e) => e.kind === kind);

  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    lock(true);
    try {
      await action();
    } catch (e) {
      report(e);
    } finally {
      lock(false);
    }
  };
  const write = (suffix: string, method: string, data?: unknown) =>
    run(async () => {
      await api("/records" + suffix, method, data);
      await refresh();
      if (method !== "POST" || suffix || (data as Entry)?.kind === "progress")
        return;
      set("");
      schedule("");
      clearDate((x) => x + 1);
    });
  const update = (row: Entry, patch: Partial<Entry>) =>
    write("/" + row.id, "PATCH", { ...row, ...patch });
  const showDate = (value: number) =>
    new Date(value).toLocaleString(p.language + "-u-ca-persian");
  if (path === "/shop" || path === "/subscription")
    return (
      <Suspense
        fallback={
          <div className="panel-loading">
            <LatticeLoader
              label={t("یک لحظه…", "One moment…")}
              showTimer={false}
              color="var(--accent)"
            />
          </div>
        }
      >
        <Store plus={path === "/subscription"} {...{ p, t, save }} />
      </Suspense>
    );
  if (path === "/settings")
    return (
      <section className="page settings-page">
        <PageTitle kind="settings">{t("تنظیمات", "Settings")}</PageTitle>
        <ProfileCard
          className="bao-id"
          avatarUrl="/bao-assets/stickers/01-wave.webp"
          name={(draftName ?? p.name).trim() || username}
          title={
            (draftName ?? p.name)?.trim()
              ? "@" + username
              : t("حساب من", "My account")
          }
          showUserInfo={false}
          theme={
            document.documentElement.classList.contains("dark")
              ? "dark"
              : "light"
          }
          radius={20}
          autoPreview={false}
          enableMobileTilt={false}
          tiltStrength={4}
          glare={0.28}
          holo={0.28}
        />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const data = Object.fromEntries(new FormData(e.currentTarget));
            void run(async () => {
              await save(data);
              renameDraft(undefined);
            });
          }}
        >
          <label>
            {t("نام دلخواه", "Preferred name")}
            <input
              name="name"
              onChange={(e) => renameDraft(e.target.value)}
              defaultValue={p.name}
              maxLength={40}
            />
          </label>
          <label>
            {t("ایمیل تماس", "Contact email")}
            <input
              dir="ltr"
              type="email"
              name="email"
              defaultValue={p.email}
              maxLength={254}
            />
          </label>
          <label>
            {t("شهر", "City")}
            <input name="city" defaultValue={p.city} maxLength={40} />
          </label>
          <label>
            {t("درباره من", "About me")}
            <textarea name="bio" defaultValue={p.bio} maxLength={350} />
          </label>
          <label>
            {" "}
            {t("زبان", "Language")}
            <Picker
              label={t("زبان", "Language")}
              name="language"
              defaultValue={p.language}
              options={[
                ["fa", "فارسی"],
                ["en", "English"],
              ]}
            />
          </label>
          <fieldset className="theme-picker">
            <legend>{t("حالت و رنگ‌وبوی برنامه", "Choose a mood")}</legend>
            {(
              [
                ["system", "همراه سیستم", "System"],
                ["light", "سپیده", "Dawn"],
                ["dark", "شب", "Night"],
                ["gothic", "گوتیک", "Gothic"],
                ["programming", "کدنویسی", "Code"],
                ["frost", "یخبندان", "Frost"],
                ["jungle", "جنگل", "Jungle"],
                ["rain", "باران آبی", "Rain blue"],
                ["sunset", "غروب", "Sunset"],
              ] as const
            ).map(([id, fa, en]) => (
              <label
                className={"theme-option " + (p.theme === id ? "selected" : "")}
                key={id}
              >
                <input
                  type="radio"
                  name="theme"
                  value={id}
                  checked={p.theme === id}
                  disabled={busy}
                  onChange={() => void run(() => save({ theme: id }))}
                />
                <ThemePreview id={id} />
                <span>{t(fa, en)}</span>
                {p.theme === id && (
                  <span className="theme-check" aria-hidden="true">
                    ✓
                  </span>
                )}
              </label>
            ))}
          </fieldset>
          <label>
            {t("طول پاسخ", "Response length")}
            <Picker
              label={t("طول پاسخ", "Response length")}
              name="style"
              defaultValue={p.style}
              options={[
                ["adaptive", t("متناسب با گفتگو", "Adaptive")],
                ["brief", t("کوتاه", "Brief")],
                ["detailed", t("مفصل", "Detailed")],
              ]}
            />
          </label>
          <SaveButton busy={busy}>{t("ذخیره", "Save")}</SaveButton>
        </form>
        <h3 className="group-heading">{t("امنیت حساب", "Account security")}</h3>
        <Sessions t={t} />
        <Recovery t={t} create />{" "}
        <details className="integration">
          <summary>
            {t("نام کاربری و تغییر رمز", "Username and password")} ·{" "}
            <bdi>{username}</bdi>
          </summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const data = Object.fromEntries(new FormData(form));
              done(false);
              void run(async () => {
                await api("/me/credentials", "POST", data);
                renamed(String(data.username).trim().toLowerCase());
                form.reset();
                done(true);
              });
            }}
          >
            <label>
              {t("نام کاربری", "Username")}
              <input
                name="username"
                required
                minLength={3}
                maxLength={64}
                autoComplete="username"
                defaultValue={username}
              />
            </label>
            <label>
              {t("رمز فعلی", "Current password")}
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
                maxLength={256}
              />
            </label>
            <label>
              {t("رمز جدید", "New password")}
              <input
                name="new_password"
                type="password"
                autoComplete="new-password"
                required
                minLength={10}
                maxLength={256}
              />
            </label>
            <button className="primary" disabled={busy}>
              {t(
                "تغییر و خروج از دستگاه‌های دیگر",
                "Update and sign out other devices",
              )}
            </button>
            {changed && (
              <span role="status">
                {t("اطلاعات ورود تغییر کرد", "Credentials updated")}
              </span>
            )}
          </form>
        </details>
        <button className="logout" onClick={logout}>
          {t("خروج از حساب", "Sign out")}
        </button>
      </section>
    );
  return (
    <section className={goals ? "page journey-page" : "page privacy-page"}>
      <PageTitle kind={goals ? "goals" : "privacy"}>
        {goals
          ? t("مسیر من", "My journey")
          : t("حریم خصوصی و حافظه", "Privacy and memory")}
      </PageTitle>
      {goals ? (
        <>
          <p>
            {t(
              "هدفت رو بنویس و با قدم‌های کوچیک شروع کن. اگه بخوای، همین‌جا بهت یادآوری می‌کنم.",
              "Record your goals and steps. Optional reminders appear only inside the app.",
            )}
          </p>
          <Toggle
            checked={p.achievements}
            disabled={busy}
            onChange={(next) => void run(() => save({ achievements: next }))}
            label={t("نمایش دستاوردهای من", "Show my achievements")}
          />
          {p.achievements && (
            <p>
              {t("هدف‌های انجام‌شده", "Completed goals")} ·{" "}
              {rows.filter((r) => r.done).length}
            </p>
          )}
        </>
      ) : (
        <>
          <details className="privacy-info">
            <summary>
              {t("پیام‌هام کجا می‌مونن؟", "How are my messages stored?")}
            </summary>
            <p>
              {t(
                "گفتگوها، عکس‌ها و یادداشت‌هات تا وقتی پاکشون نکنی توی حسابت می‌مونن. برای جواب دادن، پیام و عکست رو با بخشی از گفتگو و تنظیماتت برای پردازش به یه سرویس بیرون از بائو می‌فرستیم. اگه اون سرویس نسخه‌ای نگه داشته باشه، با پاک کردن اینجا از بین نمی‌ره.",
                "Chats, images and notes stay on the server until deleted. Your message, image, recent context and preferences go to an external service. Deletion here does not erase copies held by that service.",
              )}
            </p>
          </details>
          <Toggle
            checked={p.memory}
            disabled={busy}
            onChange={(next) => void run(() => save({ memory: next }))}
            label={t("استفاده از حافظه", "Use memory")}
          />
          <p>
            {t(
              "فقط از یادداشت‌هایی استفاده می‌کنم که اینجا نوشتی و به حرفت ربط دارن. اگه حافظه رو خاموش کنی، یادداشت‌هات پاک نمی‌شن.",
              "Only relevant notes added here are used. Disabling memory keeps saved notes.",
            )}
          </p>
        </>
      )}
      {(goals || p.memory) && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            write("", "POST", {
              kind,
              content,
              reminder: date ? String(Date.parse(date)) : "",
            });
          }}
        >
          <label>
            {goals
              ? t("هدف جدید", "New goal")
              : t("یادداشت برای بائو", "Memory for BAO")}
            <input
              required
              maxLength={500}
              value={content}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          {goals && <Jalali key={reset} change={schedule} t={t} />}
          <button className="primary" disabled={busy || !content.trim()}>
            {t("افزودن", "Add")}
          </button>
        </form>
      )}
      {!goals && (
        <h3>{t("بائو چی از من می‌دونه؟", "What does BAO know about me?")}</h3>
      )}
      {!rows.length && (
        <p>{t("هنوز چیزی اینجا ننوشتی.", "Nothing saved yet.")}</p>
      )}
      {rows.map((r) => (
        <article key={r.id}>
          <strong>
            {p.achievements && goals && r.done && <Character pose="success" />}
            {r.done ? "✓ " : ""}
            {r.content}
          </strong>
          <small>
            {!goals &&
              (r.content.startsWith("[از گفتگو · ")
                ? t(
                    "منبع · گفتگو با تأیید تو · ",
                    "Source · Approved in chat · ",
                  )
                : t("منبع · خودت نوشتی · ", "Source · Added by you · "))}
            {showDate(r.created)}
          </small>
          {goals && (
            <>
              {r.reminder && (
                <button onClick={() => update(r, { reminder: "" })}>
                  {t("لغو یادآوری", "Remove reminder")} ·{" "}
                  {showDate(+r.reminder)}
                </button>
              )}
              <SpringCheck
                label={
                  r.done ? t("بازگشایی", "Reopen") : t("انجام شد", "Complete")
                }
                checked={!!r.done}
                strike="none"
                disabled={busy}
                onChange={(done) => update(r, { done })}
                fillColor="var(--brand)"
                checkColor="var(--on-brand)"
                color="var(--ink)"
              />
              <button
                onClick={() => {
                  const note = prompt(t("قدم جدید", "New step"));
                  if (note?.trim())
                    write("", "POST", {
                      kind: "progress",
                      parent: r.id,
                      content: note,
                    });
                }}
              >
                {t("ثبت پیشرفت", "Log progress")}
              </button>
              {entries
                .filter((x) => x.parent === r.id)
                .map((x) => (
                  <p key={x.id}>
                    {x.content} · {showDate(x.created)}{" "}
                    <button onClick={() => write("/" + x.id, "DELETE")}>
                      {t("حذف قدم", "Remove step")}
                    </button>
                  </p>
                ))}
            </>
          )}
          <button
            onClick={() => {
              const content = prompt(t("ویرایش", "Edit"), r.content);
              if (content?.trim()) update(r, { content });
            }}
          >
            {t("ویرایش", "Edit")}
          </button>
          <button
            onClick={() =>
              confirm(
                t(
                  "این مورد و موارد وابسته پاک بشن؟",
                  "Delete this item and its steps?",
                ),
              ) && write("/" + r.id, "DELETE")
            }
          >
            {t("حذف", "Delete")}
          </button>
        </article>
      ))}
      {!goals && (
        <>
          <button
            disabled={!rows.length}
            onClick={() =>
              confirm(t("همه یادداشت‌ها پاک بشن؟", "Clear all memories?")) &&
              write("", "DELETE")
            }
          >
            {t("پاک کردن حافظه", "Clear memories")}
          </button>
          <hr />
          <button
            onClick={() =>
              run(async () => {
                const blob = new Blob(
                  [JSON.stringify(await api("/me/export"))],
                  { type: "application/json" },
                );
                const a = document.createElement("a");
                a.download = "bao.json";
                a.href = URL.createObjectURL(blob);
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 10000);
              })
            }
          >
            {t("دریافت نسخه اطلاعات", "Export data")}
          </button>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const password = new FormData(e.currentTarget).get("password");
              if (
                confirm(
                  t(
                    "حساب، گفتگوها، اهداف و حافظه برای همیشه پاک بشن؟",
                    "Permanently delete account, chats, goals and memories?",
                  ),
                )
              )
                void run(async () => {
                  await api("/me", "DELETE", { password });
                  location.replace("/");
                });
            }}
          >
            <label>
              {t("برای حذف حساب رمز رو وارد کن", "Password to delete account")}
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
              />
            </label>
            <button className="danger" disabled={busy}>
              {t("حذف دائمی حساب", "Delete account permanently")}
            </button>
          </form>
        </>
      )}
    </section>
  );
}
