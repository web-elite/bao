import { useEffect, useState } from "react";
import { api, errorText } from "./api";
import { Picker } from "./Picker";
export function Voucher({ token }: { token: string }) {
  const [kind, pick] = useState("days"),
    [code, set] = useState(""),
    [busy, lock] = useState(false),
    [error, fail] = useState("");
  async function issue(form: HTMLFormElement) {
    lock(true);
    fail("");
    set("");
    try {
      const value = Number(new FormData(form).get("value"));
      set(
        (
          await api<{ code: string }>(
            "/admin/coupon",
            "POST",
            { percent: 0, days: 0, [kind]: value },
            token,
          )
        ).code,
      );
    } catch (e) {
      fail(errorText(e, false));
    } finally {
      lock(false);
    }
  }
  return (
    <form
      className="bao-stack"
      onSubmit={(e) => {
        e.preventDefault();
        void issue(e.currentTarget);
      }}
    >
      <h3>کد یک‌بارمصرف پلاس</h3>
      <Picker
        label="نوع کد"
        value={kind}
        onChange={pick}
        options={[
          ["days", "اشتراک هدیه"],
          ["percent", "تخفیف سفارش بعدی"],
        ]}
      />
      <label>
        {kind === "days" ? "تعداد روز" : "درصد تخفیف"}
        <input
          name="value"
          type="number"
          defaultValue={10}
          min={1}
          max={kind === "days" ? 3650 : 99}
          required
        />
      </label>
      <small>
        تا ۳۰ روز برای فعال‌سازی فرصت هست. کد فقط همین یک بار نشون داده می‌شه.
      </small>
      <button disabled={busy}>ساخت کد</button>
      {code && (
        <input
          aria-label="کد ساخته‌شده"
          value={code}
          dir="ltr"
          readOnly
          onFocus={(e) => e.target.select()}
        />
      )}
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
type Margin = { revenue: number; costs: [string, number, number][] };
export function MarginReport({ token }: { token: string }) {
  const [data, set] = useState<Margin>(),
    [rate, change] = useState(""),
    [error, fail] = useState("");
  useEffect(() => {
    api<Margin>("/admin/margin", "GET", undefined, token)
      .then(set)
      .catch((e) => fail(errorText(e, false)));
  }, [token]);
  return (
    <article className="bao-stack">
      <strong>درآمد و هزینهٔ ۳۰ روز اخیر</strong>
      <small>
        درآمد سفارش‌های تأییدشدهٔ اشتراک بر اساس تاریخ ثبت سفارش، منهای هزینهٔ
        شناخته‌شدهٔ مدل‌ها. هزینهٔ سرور، مالیات و درخواست‌های نامعلوم در محاسبه
        نیست. تفکیک پلن از زمان نصب این نسخه شروع می‌شه.
      </small>
      <label>
        قیمت هر دلار به تومان
        <input
          type="number"
          min={1}
          value={rate}
          onChange={(e) => change(e.target.value)}
        />
      </label>
      {data &&
        ["free", "plus"].map((plan) => {
          const row = data.costs.find(([k]) => k === plan),
            income = plan === "plus" ? data.revenue : 0,
            cost = (row?.[1] || 0) / 1e9;
          return (
            <p key={plan}>
              <b>{plan === "free" ? "رایگان" : "پلاس"}</b> · درآمد{" "}
              {income.toLocaleString("fa")} تومان · هزینه{" "}
              {cost.toLocaleString("fa", { maximumFractionDigits: 9 })} دلار ·{" "}
              {row?.[2] || 0} نامعلوم{" "}
              {Number(rate) > 0 &&
                " · سود ناخالص برآوردی " +
                  Math.round(income - cost * Number(rate)).toLocaleString(
                    "fa",
                  ) +
                  " تومان"}
            </p>
          );
        })}
      {error && <p role="alert">{error}</p>}
    </article>
  );
}
