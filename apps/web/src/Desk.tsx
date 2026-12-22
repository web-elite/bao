import { useEffect, useState } from "react";
import { api, errorText } from "./api";
import { Picker } from "./Picker";
type Ticket = {
  id: string;
  kind: string;
  body: string;
  reply: string;
  created: number;
};
const kinds: [string, string][] = [
  ["help", "درخواست پشتیبانی"],
  ["bug", "گزارش مشکل"],
  ["idea", "پیشنهاد"],
];
export function Tickets({ token }: { token?: string }) {
  const url = token ? "/admin/tickets" : "/tickets";
  const [rows, list] = useState<Ticket[]>([]),
    [message, say] = useState(""),
    [busy, lock] = useState(false),
    [kind, choose] = useState("help");
  const load = () =>
    api<Ticket[]>(url, "GET", undefined, token)
      .then(list)
      .catch((e) => say(errorText(e, false)));
  useEffect(() => {
    void load();
  }, [token]);
  async function send(form: HTMLFormElement, id?: string) {
    lock(true);
    say("");
    try {
      const text = new FormData(form).get("text");
      await api(url, "POST", id ? { id, reply: text } : { kind, text }, token);
      form.reset();
      say("پیام ثبت شد.");
      await load();
    } catch (e) {
      say(errorText(e, false));
    } finally {
      lock(false);
    }
  }
  return (
    <article className="bao-stack">
      <h3>پشتیبانی و پیشنهادها</h3>
      {!token && (
        <form
          className="bao-stack"
          onSubmit={(e) => {
            e.preventDefault();
            void send(e.currentTarget);
          }}
        >
          <Picker
            value={kind}
            label="موضوع پیام"
            options={kinds}
            onChange={choose}
          />
          <label>
            پیام برای تیم بائو
            <textarea name="text" required maxLength={1500} />
          </label>
          <small>
            فقط چیزی که اینجا می‌نویسی برای پشتیبانی فرستاده می‌شه. رمز، کد ورود
            و متن خصوصی چت رو ننویس.
          </small>
          <button className="primary" disabled={busy}>
            ارسال تیکت
          </button>
        </form>
      )}
      <button onClick={load}>بازخوانی تیکت‌ها</button>
      <small role="status">{message}</small>
      {rows.map((r) => (
        <details key={r.id}>
          <summary>
            {kinds.find(([k]) => k === r.kind)?.[1]} ·{" "}
            {new Date(r.created).toLocaleString("fa")} ·{" "}
            {r.reply ? "پاسخ داده شد" : "در انتظار"}
          </summary>
          <p>{r.body}</p>
          <strong>{r.reply}</strong>
          {token && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send(e.currentTarget, r.id);
              }}
            >
              <textarea
                aria-label="پاسخ پشتیبانی"
                name="text"
                required
                maxLength={1500}
              />
              <button disabled={busy}>ثبت پاسخ</button>
            </form>
          )}
        </details>
      ))}
    </article>
  );
}
type Content = {
  title: string;
  description: string;
  notice: string;
  changes: string;
  prompts: string[];
};
export function useContent() {
  const [content, set] = useState<Content>();
  useEffect(() => {
    api<Content>("/content")
      .then(set)
      .catch(() => {});
  }, []);
  return content;
}
type Style = { temperature: number; prompt: string };
export function Publishing({ token }: { token: string }) {
  const c = useContent();
  const [log, set] = useState<[string, string, number][]>([]),
    [history, versions] = useState<[number, string][]>([]),
    [style, edit] = useState<Style>({ temperature: 70, prompt: "" }),
    [message, say] = useState("");
  const error = (e: unknown) => say(errorText(e, false));
  async function load() {
    const rows = await api<typeof history>(
      "/admin/instructions",
      "GET",
      undefined,
      token,
    );
    versions(rows);
    if (rows[0]) edit(JSON.parse(rows[0][1]));
    set(await api<typeof log>("/admin/audit", "GET", undefined, token));
  }
  useEffect(() => {
    void load().catch(error);
  }, [token]);
  async function save(path: string, v: unknown) {
    say("");
    try {
      await api("/admin/" + path, "POST", v, token);
      await load();
      say("تغییرات ثبت شد.");
    } catch (e) {
      error(e);
    }
  }
  return (
    <article className="bao-stack">
      <h3>محتوای عمومی</h3>
      {c && (
        <form
          className="bao-stack"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void save("content", {
              ...Object.fromEntries(f),
              prompts: [0, 1, 2].map((i) => f.get("p" + i)),
            });
          }}
        >
          {(
            [
              ["title", "عنوان صفحه"],
              ["description", "توضیحات جستجو"],
              ["notice", "اطلاعیه"],
              ["changes", "تاریخچهٔ تغییرات"],
            ] as const
          ).map(([k, label]) => (
            <label key={k}>
              {label}
              <textarea
                name={k}
                defaultValue={c[k]}
                maxLength={
                  k === "title"
                    ? 60
                    : k === "description"
                      ? 200
                      : k === "notice"
                        ? 350
                        : 1400
                }
              />
            </label>
          ))}
          {c.prompts.map((v, i) => (
            <label key={i}>
              پیام آماده {i + 1}
              <input name={"p" + i} maxLength={80} defaultValue={v} />
            </label>
          ))}
          <button className="primary">انتشار محتوا</button>
        </form>
      )}
      <h3>دستور تکمیلی بائو</h3>
      <small>
        این متن همراه درخواست برای سرویس مدل می‌ره. کلید یا داده شخصی وارد نکن.
        سقف توکن در فروشگاه و محدودیت‌ها تنظیم می‌شه.
      </small>
      <label>
        دما · {style.temperature / 100}
        <input
          type="range"
          min={0}
          max={200}
          value={style.temperature}
          onChange={(e) =>
            edit({ ...style, temperature: Number(e.target.value) })
          }
        />
      </label>
      <textarea
        aria-label="دستور تکمیلی"
        maxLength={1000}
        value={style.prompt}
        onChange={(e) => edit({ ...style, prompt: e.target.value })}
      />
      <button onClick={() => save("instructions", style)}>ذخیره نسخه</button>
      <small role="status">{message}</small>
      <details>
        <summary>نسخه‌های قبلی</summary>
        {history.map(([date, raw], i) => {
          const v: Style = JSON.parse(raw);
          return (
            <p key={i}>
              {new Date(date).toLocaleString("fa")} · {v.prompt} ·{" "}
              {v.temperature / 100}{" "}
              <button onClick={() => save("instructions", v)}>
                بازگردانی با ثبت نسخه جدید
              </button>
            </p>
          );
        })}
      </details>
      <details>
        <summary>تغییرات مدیریتی</summary>
        <button onClick={() => load().catch(error)}>به‌روزرسانی</button>
        {log.map(([role, k, date], i) => (
          <p key={i}>
            {role} · {k} · {new Date(date).toLocaleString("fa")}
          </p>
        ))}
      </details>
    </article>
  );
}
