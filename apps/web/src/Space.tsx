import DiscreteTabs from "./farsify/discrete-tabs";
import {
  House,
  SlidersHorizontal,
  BookOpen,
  Mail,
  LayoutGrid,
  Headphones,
} from "lucide-react";
import ElasticSlider from "./farsify/elastic-slider";
import { Tickets, useContent } from "./Desk";
import { useEffect, useRef, useState } from "react";
import { api, type Entry, type Settings } from "./api";
import { Picker } from "./Picker";
import { Toggle } from "./Surface";
import { Character } from "./Character";
import { Jalali } from "./Jalali";
import type { Translate } from "./Personal";
import { Planner } from "./Planner";
type Props = {
  p: Settings;
  t: Translate;
  entries: Entry[];
  save: (patch: Partial<Settings>) => Promise<void>;
  refresh: () => Promise<void>;
  report: (e: unknown) => void;
  go: (path: string) => void;
};
export type Note = {
  item: string;
  body: string;
  unlock: number;
  updated: number;
  zone: string;
};
const modes = [
  "گپ خودمونی",
  "حرفای شبونه",
  "اتاق فکر",
  "دوراهی",
  "یه قدم جلوتر",
  "با هم یاد بگیریم",
  "فقط گوش بده",
  "میز کار",
];
const normal = [2, 3, 2, 1, 3];
export default function Space(props: Props) {
  const { t, go, p, entries } = props;
  const content = useContent();
  const [tab, open] = useState("home");
  const [awake, wake] = useState(!document.hidden);
  const [light, lite] = useState(
    () =>
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      (navigator.hardwareConcurrency || 4) < 4,
  );
  const [pose, react] = useState(false);
  const [time, tick] = useState(new Date());
  useEffect(() => {
    const update = () => {
      wake(!document.hidden);
      tick(new Date());
    };
    document.addEventListener("visibilitychange", update);
    const timer = setInterval(update, 60000);
    return () => {
      document.removeEventListener("visibilitychange", update);
      clearInterval(timer);
    };
  }, []);
  const night = time.getHours() < 6 || time.getHours() >= 19;
  const goals = entries.filter((e) => e.kind === "goal");
  const today = goals.filter(
    (g) =>
      !g.done &&
      g.reminder &&
      new Date(+g.reminder).toDateString() === time.toDateString(),
  );
  return (
    <section className="page bao-space">
      <header className="bao-tools">
        <h2>{t("خونهٔ بائو", "BAO home")}</h2>
        <button className="primary" onClick={() => go("/")}>
          {t("برگشت به چت", "Back to chat")}
        </button>
      </header>
      <DiscreteTabs
        className="space-tabs"
        ariaLabel={t("بخش‌های خونه", "Home sections")}
        active={tab}
        onChange={open}
        size="sm"
        gap={4}
        radius={14}
        accent="var(--accent)"
        idleColor="var(--muted)"
        tabs={[
          { id: "home", title: t("خونه", "Home"), icon: House },
          {
            id: "tone",
            title: t("لحن بائو", "Personality"),
            icon: SlidersHorizontal,
          },
          { id: "journal", title: t("دفترچه", "Journal"), icon: BookOpen },
          {
            id: "letter",
            title: t("نامه به آینده", "Time capsule"),
            icon: Mail,
          },
          { id: "plan", title: t("کارگاه", "Workshop"), icon: LayoutGrid },
          { id: "desk", title: t("پشتیبانی", "Support"), icon: Headphones },
        ]}
      />
      {tab === "desk" ? (
        <>
          <Tickets />
          {content?.changes && (
            <article className="bao-stack">
              <h3>تازه‌های بائو</h3>
              <p>{content.changes}</p>
            </article>
          )}
        </>
      ) : tab === "home" ? (
        <>
          <div
            className="bao-room"
            data-night={night}
            data-static={!awake || light}
          >
            <div className="bao-window" aria-hidden="true">
              {awake &&
                !light &&
                Array.from({ length: 18 }, (_, i) => (
                  <i
                    key={i}
                    style={{
                      left: ((i * 37) % 100) + "%",
                      animationDelay: -i * 0.13 + "s",
                    }}
                  />
                ))}
            </div>
            <button
              aria-label={t("سلام بائو", "Hello BAO")}
              onMouseEnter={() => react(true)}
              onMouseLeave={() => react(false)}
              onClick={() => react(true)}
            >
              <Character
                large
                pose={pose ? "success" : night ? "peaceful" : "welcome"}
              />
            </button>
            <h2>
              {pose
                ? t("چه خوب که اینجایی!", "Good to see you!")
                : night
                  ? t("شبت آروم", "Good evening")
                  : t("روزت بخیر", "Good day")}{" "}
              {p.name}
            </h2>
          </div>
          <Toggle
            label={t("نسخهٔ سبک", "Lightweight mode")}
            checked={light}
            onChange={lite}
          />
          {!p.introduced && <Intro {...props} />}
          <article className="bao-stack">
            <strong>{t("یادآوری‌های امروز", "Today’s reminders")}</strong>
            {!today.length && (
              <small>
                {t("امروز یادآوری‌ای نداری.", "No reminders today.")}
              </small>
            )}
            {today.map((g) => (
              <p key={g.id}>{g.content}</p>
            ))}
            <strong>{t("هدف‌های باز", "Open goals")}</strong>
            {goals
              .filter((g) => !g.done)
              .map((g) => (
                <div key={g.id}>{g.content}</div>
              ))}
            {p.achievements && (
              <p>
                {t("هدف‌های انجام‌شده", "Completed goals")} ·{" "}
                {goals.filter((g) => g.done).length}
              </p>
            )}
            <button onClick={() => go("/goals")}>
              {t("مسیر من", "My journey")}
            </button>
          </article>
        </>
      ) : tab === "tone" ? (
        <Tone {...props} />
      ) : tab === "plan" ? (
        <Planner {...props} />
      ) : (
        <Notebook key={tab} kind={tab} {...props} />
      )}
    </section>
  );
}
function Intro({ p, save, report, refresh, t }: Props) {
  const [name, set] = useState(p.name),
    [theme, paint] = useState(p.theme),
    [goal, aim] = useState(""),
    [mode, choose] = useState(p.mode),
    [memory, remember] = useState(p.memory),
    [busy, lock] = useState(false);
  async function finish(skip: boolean) {
    lock(true);
    try {
      if (!skip && goal.trim()) {
        await api("/records", "POST", { kind: "goal", content: goal.trim() });
        aim("");
        await refresh();
      }
      await save(
        skip
          ? { introduced: true }
          : { name, theme, mode, memory, introduced: true },
      );
    } catch (e) {
      report(e);
    } finally {
      lock(false);
    }
  }
  return (
    <article className="bao-stack">
      <h3>{t("یه کم با هم آشنا بشیم؟", "Get to know each other?")}</h3>
      <label>
        چی صدات کنم؟
        <input
          maxLength={40}
          value={name}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <label>
        دوست داری روی چی کار کنی؟
        <input
          maxLength={140}
          value={goal}
          onChange={(e) => aim(e.target.value)}
        />
      </label>
      <Picker
        label="لحن"
        value={String(mode)}
        options={modes.map((m, i) => [String(i), m])}
        onChange={(v) => choose(Number(v))}
      />
      <Picker
        label="تم"
        options={[
          ["system", "سیستم"],
          ["light", "روشن"],
          ["dark", "تیره"],
          ["jungle", "جنگل"],
          ["rain", "بارون"],
          ["gothic", "گوتیک"],
          ["frost", "یخبندان"],
          ["programming", "برنامه‌نویسی"],
          ["sunset", "غروب"],
        ]}
        value={theme}
        onChange={(v) => paint(v as Settings["theme"])}
      />
      <Toggle
        label="از خاطراتی که خودم اضافه می‌کنم توی چت استفاده کن"
        checked={memory}
        onChange={remember}
      />
      <div className="bao-tools">
        <button
          disabled={busy}
          className="primary"
          onClick={() => finish(false)}
        >
          ذخیره و شروع
        </button>
        <button disabled={busy} onClick={() => finish(true)}>
          فعلاً رد شو
        </button>
      </div>
    </article>
  );
}
function Tone({ p, save, report }: Props) {
  const [mode, choose] = useState(p.mode),
    [tones, set] = useState(p.tones),
    [message, say] = useState("");
  const values = tones[mode];
  const change = (next: number[]) => {
    say("");
    set(tones.map((v, i) => (i === mode ? next : v)));
  };
  return (
    <article className="bao-stack">
      <h3>چطور باهات حرف بزنم؟</h3>
      <Picker
        label="حالت گفتگو"
        options={modes.map((m, i) => [String(i), m])}
        value={String(mode)}
        onChange={(v) => {
          choose(Number(v));
          say("");
        }}
      />
      {["شوخ‌طبعی", "صمیمیت", "جزئیات", "ایموجی", "صراحت"].map((k, i) => (
        <label key={k}>
          {k} · {values[i].toLocaleString("fa")}
          <ElasticSlider
            ariaLabel={k}
            startingValue={0}
            maxValue={5}
            isStepped
            stepSize={1}
            value={values[i]}
            onChange={(next) =>
              change(values.map((v, j) => (j === i ? next : v)))
            }
          />
        </label>
      ))}
      <blockquote>
        نمونه · {values[1] > 2 ? "کنارت هستم. " : "متوجه‌ام. "}
        {mode === 6
          ? "هرقدر خواستی بگو، گوش می‌دم."
          : values[4] > 2
            ? "از یه قدم کوچیک شروع کن."
            : "دوست داری از یه قدم کوچیک شروع کنیم؟"}{" "}
        {mode !== 6 &&
          values[2] > 2 &&
          "اول فقط پنج دقیقه وقت بذار و چیزی که برات مهمه رو بنویس."}{" "}
        {mode !== 6 && values[0] > 2 && "قرار نیست امروز کوه جابه‌جا کنیم!"}{" "}
        {values[3] > 1 && "🌱"}
      </blockquote>
      <div className="bao-tools">
        <button
          className="primary"
          onClick={() =>
            save({ mode, tones })
              .then(() => say("لحن ذخیره شد."))
              .catch(report)
          }
        >
          ذخیره لحن
        </button>
        <button onClick={() => change(normal)}>پیش‌فرض این حالت</button>
      </div>
      <small role="status">{message}</small>
    </article>
  );
}
function Notebook({ kind, entries, t, report }: Props & { kind: string }) {
  const letter = kind === "letter",
    url = "/me/notes/" + kind;
  const [rows, set] = useState<Note[]>([]),
    [text, write] = useState(""),
    [mood, feel] = useState("آروم"),
    [date, schedule] = useState(""),
    [audio, voice] = useState(""),
    [recording, record] = useState(false),
    [busy, lock] = useState(false),
    [reset, clear] = useState(0);
  const rec = useRef<MediaRecorder | null>(null),
    alive = useRef(true);
  const load = () => api<Note[]>(url).then(set).catch(report);
  useEffect(() => {
    alive.current = true;
    void load();
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, 60000);
    return () => {
      alive.current = false;
      clearInterval(timer);
      rec.current?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);
  async function capture() {
    if (rec.current) {
      rec.current.stop();
      return;
    }
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const r = new MediaRecorder(stream);
      rec.current = r;
      const parts: Blob[] = [];
      r.ondataavailable = (e) => parts.push(e.data);
      r.onstop = () => {
        r.stream.getTracks().forEach((t) => t.stop());
        rec.current = null;
        record(false);
        const reader = new FileReader();
        reader.onload = () => {
          if (String(reader.result).length < 1400000)
            voice(String(reader.result));
          else report(Error("limit_exceeded"));
        };
        reader.readAsDataURL(new Blob(parts, { type: r.mimeType }));
      };
      r.start();
      record(true);
      setTimeout(() => {
        if (r.state === "recording") r.stop();
      }, 30000);
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop());
      report(e);
    }
  }
  async function submit() {
    lock(true);
    try {
      await api(url, "POST", {
        item: crypto.randomUUID(),
        body: JSON.stringify({ text, mood: letter ? "" : mood, audio }),
        unlock: letter ? Date.parse(date) : 0,
        zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      write("");
      voice("");
      schedule("");
      clear((r) => r + 1);
      await load();
    } catch (e) {
      report(e);
    } finally {
      lock(false);
    }
  }
  const week = Date.now() - 604800000;
  const progress = entries.filter((e) => e.kind === "progress");
  return (
    <>
      <article className="bao-stack">
        <h3>{letter ? "برای خودِ آینده‌ات" : "حال امروز من"}</h3>
        <small>
          این نوشته‌ها توی حسابت می‌مونن و برای جواب دادن توی چت استفاده نمی‌شن.
        </small>
        {letter ? (
          <>
            <Jalali key={reset} change={schedule} t={t} />
            <small>
              {Intl.DateTimeFormat().resolvedOptions().timeZone} · زمان آینده رو
              انتخاب کن. نامه همین‌جا باز می‌شه.
            </small>
            <button onClick={capture}>
              {recording ? "پایان ضبط" : "ضبط نامهٔ صوتی · ۳۰ ثانیه"}
            </button>
            {audio && <audio controls src={audio} />}
          </>
        ) : (
          <Picker
            label="حالم"
            value={mood}
            onChange={feel}
            options={["آروم", "شاد", "گرفته", "نگران", "خسته", "پرانرژی"].map(
              (v) => [v, v],
            )}
          />
        )}
        <textarea
          maxLength={2000}
          aria-label="نوشتهٔ خصوصی"
          value={text}
          onChange={(e) => write(e.target.value)}
        />
        <button
          className="primary"
          disabled={
            busy ||
            recording ||
            (!text.trim() && !audio) ||
            (letter && !(Date.parse(date) > Date.now()))
          }
          onClick={submit}
        >
          {letter ? "بستن نامه" : "ثبت یادداشت"}
        </button>
      </article>
      {!letter && (
        <details className="bao-stack">
          <summary>مرور هفت روز گذشته</summary>
          {rows
            .filter((r) => r.updated >= week)
            .map((r) => (
              <p key={r.item}>
                {new Date(r.updated).toLocaleDateString("fa")} ·{" "}
                {parse(r.body).mood}
              </p>
            ))}
          {entries
            .filter((e) => e.kind === "goal")
            .map((g) => {
              const steps = progress.filter((e) => e.parent === g.id);
              return (
                <p key={g.id}>
                  {g.content} · این هفته{" "}
                  {steps.filter((e) => e.created >= week).length} قدم، هفتهٔ پیش{" "}
                  {
                    steps.filter(
                      (e) => e.created < week && e.created >= week - 604800000,
                    ).length
                  }{" "}
                  قدم
                </p>
              );
            })}
        </details>
      )}
      {rows.map((r) => {
        const v = parse(r.body);
        return (
          <article key={r.item} className="bao-stack">
            <small>
              {new Date(r.unlock || r.updated).toLocaleString("fa")} · {r.zone}
            </small>
            <strong>{r.body ? v.mood : "هنوز وقت باز شدنش نشده."}</strong>
            <p>{v.text}</p>
            {v.audio?.startsWith("data:audio/") && (
              <audio controls src={v.audio} />
            )}
            <button
              onClick={() => {
                if (confirm("برای همیشه پاکش کنم؟"))
                  api(url + "/" + r.item, "DELETE")
                    .then(load)
                    .catch(report);
              }}
            >
              {letter ? "لغو و حذف نامه" : "حذف یادداشت"}
            </button>
          </article>
        );
      })}
    </>
  );
}
function parse(body: string) {
  try {
    const value = JSON.parse(body);
    return {
      mood: typeof value?.mood === "string" ? value.mood : "",
      text: typeof value?.text === "string" ? value.text : "",
      audio: typeof value?.audio === "string" ? value.audio : "",
    };
  } catch {
    return {};
  }
}
