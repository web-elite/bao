import { api, type Rules, errorText } from "./api";
import { useEffect, useState } from "react";
import { Picker } from "./Picker";
import { Toggle } from "./Surface";
const defaults: Rules = {
  group: "",
  icon: "",
  color: "#7272bf",
  order: 100,
  vision: true,
  files: false,
  plus: false,
  healthy: true,
  speed: 0,
  priorities: [0, 0, 0, 0, 0],
  daily: 0,
  monthly: 0,
  daily_cents: 0,
  monthly_cents: 0,
};
const tasks = ["روزمره", "تصمیم‌گیری", "کدنویسی", "تصویر", "درد دل"];
export function Capabilities({
  value = defaults,
  change,
  busy,
}: {
  value?: Rules;
  change: (r: Rules) => void;
  busy: boolean;
}) {
  const patch = (p: Partial<Rules>) => change({ ...value, ...p });
  return (
    <fieldset className="model-prices" disabled={busy}>
      <legend>انتخاب هوشمند بائو</legend>
      <label>
        گروه
        <input
          maxLength={40}
          value={value.group}
          onChange={(e) => patch({ group: e.target.value })}
        />
      </label>
      <label>
        آیکون
        <input
          maxLength={6}
          value={value.icon}
          onChange={(e) => patch({ icon: e.target.value })}
        />
      </label>
      <label>
        رنگ
        <input
          type="color"
          value={value.color}
          onChange={(e) => patch({ color: e.target.value })}
        />
      </label>
      {(
        [
          ["order", "ترتیب"],
          ["speed", "زمان معمول (میلی‌ثانیه)"],
          ["daily", "درخواست در ۲۴ ساعت"],
          ["monthly", "درخواست در ۳۰ روز"],
          ["daily_cents", "سقف ۲۴ ساعت (سنت)"],
          ["monthly_cents", "سقف ۳۰ روز (سنت)"],
        ] as const
      ).map(([k, label]) => (
        <label key={k}>
          {label}
          <input
            type="number"
            min={0}
            max={k === "speed" || k === "order" ? 65535 : 1000000000}
            value={value[k]}
            onChange={(e) => patch({ [k]: Number(e.target.value) })}
          />
        </label>
      ))}
      <small>
        صفر یعنی بدون سقف. سقف هزینه به تعرفه نیاز داره و برای هر پیام، هزینهٔ
        احتمالی پیش از ارسال رزرو می‌شه. در اولویت برابر، ترتیب کمتر و بعد زمان
        کمتر برنده‌ست.
      </small>
      {(
        [
          ["vision", "تصویر"],
          ["files", "متن فایل"],
          ["healthy", "سالم و آماده"],
          ["plus", "فقط با اشتراک"],
        ] as const
      ).map(([k, label]) => (
        <Toggle
          key={k}
          label={label}
          checked={value[k]}
          onChange={(v) => patch({ [k]: v })}
        />
      ))}
      {tasks.map((task, i) => (
        <label key={task}>
          {task}
          <Picker
            label={task}
            options={[
              ["0", "عادی"],
              ["1", "اصلی"],
              ["2", "جایگزین"],
            ]}
            value={String(value.priorities[i])}
            onChange={(v) =>
              patch({
                priorities: value.priorities.map((n, j) =>
                  i === j ? Number(v) : n,
                ),
              })
            }
          />
        </label>
      ))}
    </fieldset>
  );
}
type Trace = {
  model: string;
  started: number;
  reason: string;
  warning: number;
  ms: number;
  success: number;
  cost: number;
};
export function Traces({ token }: { token: string }) {
  const [rows, set] = useState<Trace[]>([]),
    [error, fail] = useState(""),
    [version, reload] = useState(0);
  useEffect(() => {
    let mounted = true;
    fail("");
    api<Trace[]>("/admin/routes", "GET", undefined, token)
      .then((r) => {
        if (mounted) set(r);
      })
      .catch((e) => {
        if (mounted) fail(errorText(e, false));
      });
    return () => {
      mounted = false;
    };
  }, [token, version]);
  return (
    <article className="integration">
      <header>
        <h3>مسیر و سلامت پاسخ‌ها</h3>
        <button onClick={() => reload((v) => v + 1)}>بازخوانی مسیرها</button>
      </header>
      {error && <p role="alert">{error}</p>}
      {rows[0]?.warning === 1 && (
        <p role="alert">مصرف مدل آخر به ۸۰٪ سقف رسیده.</p>
      )}
      {rows[0]?.success === 0 && (
        <p role="alert">آخرین درخواست ناموفق بود. اتصال مدل رو بررسی کن.</p>
      )}
      <details>
        <summary>آخرین تلاش‌ها ({rows.length.toLocaleString("fa")})</summary>
        {rows.map((r, i) => (
          <p key={i}>
            <bdi>{r.model}</bdi> ·{" "}
            {tasks[
              ["daily", "decision", "code", "image", "support"].indexOf(
                r.reason,
              )
            ] || "انتخاب دستی"}{" "}
            · {new Date(r.started).toLocaleString("fa")} ·{" "}
            {r.success === 1 ? "موفق" : r.success === 0 ? "خطا" : "بدون نتیجه"}{" "}
            {r.ms >= 0 && r.ms + " ms"} ·{" "}
            {r.cost < 0 ? "هزینه نامعلوم" : r.cost / 1e9 + " $"}{" "}
            {r.warning === 1 && " · نزدیک سقف"}
          </p>
        ))}
      </details>
    </article>
  );
}
