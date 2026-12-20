import { Picker } from "./Picker";
import { Toggle } from "./Surface";
import { useState } from "react";
import type { Translate } from "./Personal";
const fmt = new Intl.DateTimeFormat("en-US-u-ca-persian", {
  year: "numeric",
  month: "numeric",
  day: "numeric",
});
function parts(date: Date) {
  const fields = fmt.formatToParts(date);
  const value = (type: string) =>
    Number(fields.find((x) => x.type === type)?.value);
  const m = value("month"),
    d = value("day"),
    y = value("year");
  return { m, d, y };
}
const months =
  "فروردین اردیبهشت خرداد تیر مرداد شهریور مهر آبان آذر دی بهمن اسفند".split(
    " ",
  );
export function Jalali({
  change,
  t,
}: {
  change: (s: string) => void;
  t: Translate;
}) {
  const [state, set] = useState({
    ...parts(new Date()),
    time: "09:00",
    active: false,
  });
  const { m, y, time, active } = state;
  function first(year: number, month: number) {
    const date = new Date(year + 621, 2, 19, 12);
    while (parts(date).y < year) date.setDate(date.getDate() + 1);
    date.setDate(
      date.getDate() +
        Math.min(month - 1, 6) * 31 +
        Math.max(month - 7, 0) * 30,
    );
    return date;
  }
  function length(year: number, month: number) {
    return month <= 6
      ? 31
      : month < 12
        ? 30
        : Math.round((+first(year + 1, 1) - +first(year, 12)) / 86400000);
  }
  function update(p: Partial<typeof state>) {
    const next = { ...state, ...p };
    next.d = Math.min(next.d, length(next.y, next.m));
    set(next);
    const dt = first(next.y, next.m);
    dt.setDate(dt.getDate() + next.d - 1);
    const [h, min] = next.time.split(":").map(Number);
    dt.setHours(h, min, 0, 0);
    change(next.active && next.time ? dt.toISOString() : "");
  }
  return (
    <fieldset className="calendar">
      <Toggle
        label={t("یادآوری شمسی", "Persian calendar reminder")}
        checked={active}
        disabled={false}
        onChange={(active) => update({ active })}
      />
      {active && (
        <div dir="rtl">
          {(["y", "m", "d"] as const).map((k, i) => (
            <Picker
              key={k}
              dir="rtl"
              label={["سال", "ماه", "روز"][i]}
              value={String(state[k])}
              onChange={(n) => update({ [k]: Number(n) })}
              options={Array.from(
                { length: [11, 12, length(y, m)][i] },
                (_, j) => {
                  const n = k === "y" ? parts(new Date()).y + j : j + 1;
                  return [
                    String(n),
                    k === "m"
                      ? months[j]
                      : n.toLocaleString("fa", { useGrouping: false }),
                  ];
                },
              )}
            />
          ))}
          <div className="bao-time" dir="ltr">
            {time.split(":").map((part, i) => (
              <Picker
                key={i}
                label={i ? "دقیقه" : "ساعت"}
                value={part}
                options={Array.from({ length: i ? 60 : 24 }, (_, n) => [
                  String(n).padStart(2, "0"),
                  n.toLocaleString("fa", { minimumIntegerDigits: 2 }),
                ])}
                onChange={(value) => {
                  const parts = time.split(":");
                  parts[i] = value;
                  update({ time: parts.join(":") });
                }}
              />
            ))}
          </div>
        </div>
      )}
    </fieldset>
  );
}
