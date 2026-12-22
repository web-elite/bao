import RubberSegment from "./farsify/rubber-segment";
import { SaveButton } from "./farsify/preferences";
import { Expand, X } from "lucide-react";
import { MarginReport, Voucher } from "./Voucher";
import SloshGauge from "./farsify/slosh-gauge";
import GlareHover from "./farsify/glare-hover";
import { PageTitle, Panel, Toggle } from "./Surface";
import Counter from "./farsify/counter";
import { useEffect, useState, useRef } from "react";
import { api, errorText, type Settings } from "./api";
import type { Translate } from "./Personal";
import { Crown, Plus, Minus } from "lucide-react";
const labels = {
  hat: "کلاه زمستانی",
  scarf: "شال گردن",
  plus: "اشتراک پلاس",
  tokens: "سقف توکن هر پاسخ",
  minutes: "دقیقه رایگان روزانه",
  days: "مدت اشتراک به روز",
};
type Item = "hat" | "scarf" | "plus";
type Config = Record<keyof typeof labels, number> & {
  hat_stock: number;
  scarf_stock: number;
  payment: string;
};
type Order = {
  created: number;
  item: Item;
  status: string;
  price: number;
  id: string;
  name: string;
  reference: string;
  days: number;
};
type Market = {
  discount: number;
  config: Config;
  paid: number;
  remaining: number;
  orders: Order[];
  hat: boolean;
  scarf: boolean;
};
export function Store({
  p,
  t,
  save,
  plus,
}: {
  p: Settings;
  t: Translate;
  save: (v: Partial<Settings>) => Promise<void>;
  plus: boolean;
}) {
  const preview = useRef<HTMLDialogElement>(null);
  const [look, tryOn] = useState("scarf");
  const [daily, showDaily] = useState(false);
  const [data, set] = useState<Market>(),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  const report = (e: unknown) => fail(errorText(e, p.language === "en"));
  const refresh = () => api<Market>("/shop").then(set);
  useEffect(() => {
    refresh().catch(report);
  }, []);
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    lock(true);
    fail("");
    try {
      await fn();
    } catch (e) {
      report(e);
    } finally {
      lock(false);
    }
  }
  const c = data?.config;
  const entries: Item[] = plus ? ["plus"] : ["scarf", "hat"];
  return (
    <section className="page market">
      <PageTitle kind={plus ? "subscription" : "shop"}>
        {plus ? t("اشتراک بائو", "BAO Plus") : t("کمد بائو", "BAO wardrobe")}
      </PageTitle>
      {error && <p role="alert">{error}</p>}
      {data && c && (
        <>
          {plus && (
            <details className="bao-stack">
              <summary>
                {t("کد هدیه یا تخفیف", "Gift or discount code")}
                {data.discount > 0 && " · " + data.discount + "%"}
              </summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  void run(async () => {
                    await api("/redeem", "POST", {
                      code: new FormData(form).get("code"),
                    });
                    form.reset();
                    await refresh();
                  });
                }}
              >
                <input
                  name="code"
                  dir="ltr"
                  maxLength={50}
                  required
                  aria-label="کد هدیه یا تخفیف"
                />
                <button disabled={busy}>{t("فعال‌سازی", "Redeem")}</button>
              </form>
              <small>
                {t(
                  "تخفیف موقع ثبت اولین سفارش پلاس مصرف می‌شه. قبل از پرداخت قیمت نهایی رو ببین.",
                  "Discount applies when placing the next Plus order.",
                )}
              </small>
            </details>
          )}
          {plus && data.paid <= Date.now() && (
            <div className="quota">
              <SloshGauge
                value={(100 * data.remaining) / c.minutes}
                interactive={false}
                showValue={false}
                height={72}
                width={48}
                radius={14}
                liquidColor="var(--accent)"
                glassColor="var(--soft)"
                ariaLabel={t("زمان باقی‌مانده", "Time remaining")}
              />
              <div>
                <small>{t("وقت گفتگوی امروزت", "Your time today")}</small>
                <strong>
                  {data.remaining.toLocaleString(p.language)}{" "}
                  {t("دقیقه مونده", "minutes left")}
                </strong>
              </div>
            </div>
          )}
          {plus ? (
            <p>
              {data.paid > Date.now()
                ? t("فعال تا ", "Active until ") +
                  new Date(data.paid).toLocaleDateString(p.language)
                : t(
                    "هر پیام تا یه دقیقه از وقتت کم می‌کنه. ساعت ۱۲ شب به وقت تهران، سهمیه‌ت تازه می‌شه.",
                    "Each message starts a minute of activity. Resets at Tehran midnight.",
                  )}
            </p>
          ) : (
            <p>
              {t(
                "برای بائوی خودت یک ظاهر انتخاب کن.",
                "Choose a look for your BAO.",
              )}
            </p>
          )}
          {c.payment ? (
            <p className="instructions">{c.payment}</p>
          ) : (
            <p>
              {t(
                "هنوز روش پرداخت رو تنظیم نکردیم. فعلاً خرید بسته‌ست.",
                "Sales are closed until payment is configured.",
              )}
            </p>
          )}
          {!plus && (
            <dialog
              className="try-on"
              ref={preview}
              aria-label={t("پیش‌نمایش لباس", "Outfit preview")}
              onClick={(e) => {
                if (e.target === e.currentTarget) preview.current?.close();
              }}
            >
              <div>
                <button
                  type="button"
                  aria-label={t("بستن", "Close")}
                  onClick={() => preview.current?.close()}
                >
                  <X size={20} />
                </button>
                <div key={look} className={"product " + look} />
                <RubberSegment
                  draggable={false}
                  size="lg"
                  equalSlots
                  aria-label={t("لباس بائو", "Outfit")}
                  items={[
                    { value: "scarf", label: t(labels.scarf, "Scarf") },
                    { value: "hat", label: t(labels.hat, "Beanie") },
                  ]}
                  value={look}
                  onChange={tryOn}
                  trackColor="var(--soft)"
                  thumbColor="var(--paper)"
                  textColor="var(--muted)"
                  activeTextColor="var(--ink)"
                />
              </div>
            </dialog>
          )}
          <div className="shelf" data-plus={plus}>
            {entries.map((item) => {
              const order = data.orders.find((x) => x.item === item);
              const stock =
                item === "hat"
                  ? c.hat_stock
                  : item === "scarf"
                    ? c.scarf_stock
                    : -1;
              const owned = item !== "plus" && data[item];
              return (
                <Panel className="integration offer" key={item}>
                  <GlareHover
                    width="100%"
                    borderRadius="18px"
                    variant="sheen"
                    mode="follow"
                    glareOpacity={0.18}
                    className={"display-case " + item}
                  >
                    {item === "plus" ? (
                      <Crown size={45} />
                    ) : (
                      <button
                        type="button"
                        className="try-look"
                        aria-label={t(
                          "پیش‌نمایش " + labels[item],
                          "Preview " + item,
                        )}
                        onClick={() => {
                          tryOn(item);
                          preview.current?.showModal();
                        }}
                      >
                        <span className={"product " + item} />
                        <Expand size={16} />
                      </button>
                    )}
                  </GlareHover>
                  <h3>
                    {t(
                      labels[item],
                      { hat: "Beanie", scarf: "Scarf", plus: "BAO Plus" }[item],
                    )}
                  </h3>
                  {plus && (
                    <p>
                      {c.days.toLocaleString(p.language)}{" "}
                      {t(
                        "روز بدون محدودیت زمانی برای گپ زدن. سقف تعداد پیام‌ها همچنان هست.",
                        "days without a time limit. Message limits still apply.",
                      )}
                    </p>
                  )}
                  {plus && c.days > 0 && (
                    <RubberSegment
                      draggable={false}
                      size="lg"
                      equalSlots
                      aria-label={t("نمایش هزینه", "Price view")}
                      items={[
                        { value: "total", label: t("کل دوره", "Total") },
                        {
                          value: "day",
                          label: t("میانگین روزانه", "Daily average"),
                        },
                      ]}
                      value={daily ? "day" : "total"}
                      onChange={(v) => showDaily(v === "day")}
                      trackColor="var(--soft)"
                      thumbColor="var(--paper)"
                      textColor="var(--muted)"
                      activeTextColor="var(--ink)"
                    />
                  )}
                  <p aria-live="polite">
                    <Counter
                      intro={false}
                      motionBlur={false}
                      value={
                        plus && daily && c.days > 0
                          ? Math.round(c[item] / c.days)
                          : c[item]
                      }
                      locale={p.language}
                      fontSize={21}
                      fontWeight={750}
                    />{" "}
                    {t("تومان", "toman")}
                  </p>
                  {plus && daily && (
                    <strong>
                      {t("مبلغ پرداختی", "Total due")} ·{" "}
                      {c.plus.toLocaleString(p.language)} {t("تومان", "toman")}
                    </strong>
                  )}
                  {stock > 0 && !owned && (
                    <small>موجودی · {stock.toLocaleString("fa")}</small>
                  )}
                  {owned ? (
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={() =>
                        run(() =>
                          save({ outfit: p.outfit === item ? "" : item }),
                        )
                      }
                    >
                      {p.outfit === item
                        ? t("برداشتن", "Remove")
                        : t("پوشیدن", "Wear")}
                    </button>
                  ) : order?.status === "pending" ? (
                    <strong>
                      {t("منتظر تأیید مدیر", "Awaiting review")} ·{" "}
                      {order.price.toLocaleString(p.language)}
                    </strong>
                  ) : stock === 0 ? (
                    <strong>{t("فعلاً ناموجود", "Sold out")}</strong>
                  ) : (
                    <>
                      {order?.status === "rejected" && (
                        <small>
                          {t(
                            "پرداخت قبلی تأیید نشد.",
                            "Previous payment declined.",
                          )}
                        </small>
                      )}
                      {c.payment && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const reference = new FormData(e.currentTarget).get(
                              "reference",
                            );
                            void run(async () => {
                              await api("/shop", "POST", {
                                item,
                                reference,
                                price: c[item],
                                days: c.days,
                              });
                              await refresh();
                            });
                          }}
                        >
                          <label>
                            {t("کد پیگیری پرداخت", "Payment reference")}
                            <input name="reference" required maxLength={100} />
                          </label>
                          <SaveButton busy={busy}>
                            {t("ثبت سفارش", "Submit order")}
                          </SaveButton>
                        </form>
                      )}
                    </>
                  )}
                </Panel>
              );
            })}
          </div>
          <details className="bao-stack">
            <summary>{t("تاریخچهٔ پرداخت‌ها", "Payment history")}</summary>
            {data.orders.length === 0 &&
              t("فعلاً سفارشی نداری.", "No orders yet.")}
            {data.orders.map((o, i) => (
              <p key={i}>
                {labels[o.item]} ·{" "}
                {new Date(o.created).toLocaleString(p.language)} ·{" "}
                {o.price.toLocaleString(p.language)} {t("تومان", "toman")} ·{" "}
                {o.reference} ·{" "}
                {o.status === "approved"
                  ? t("تأیید شده", "Approved")
                  : o.status === "rejected"
                    ? t("رد شده", "Declined")
                    : t("در انتظار", "Pending")}
              </p>
            ))}
          </details>
        </>
      )}
    </section>
  );
}
type Dashboard = {
  config: Config;
  orders: Order[];
  users: {
    id: string;
    name: string;
    tokens: number;
    paid: number;
    memory: boolean;
    notes: number;
  }[];
};
export function Management({
  token,
  section,
}: {
  token: string;
  section: string;
}) {
  const [search, filter] = useState("");
  const [data, set] = useState<Dashboard>(),
    [busy, lock] = useState(false),
    [error, fail] = useState(""),
    [message, notify] = useState("");
  const refresh = () =>
    api<Dashboard>("/admin/manage", "GET", undefined, token).then(set);
  useEffect(() => {
    refresh().catch((e) => fail(errorText(e, false)));
  }, [token]);
  async function act(values: object) {
    lock(true);
    fail("");
    notify("");
    try {
      await api("/admin/manage", "POST", values, token);
      await refresh();
      notify("ذخیره شد");
    } catch (e) {
      fail(errorText(e, false));
    } finally {
      lock(false);
    }
  }
  return (
    <>
      <article
        hidden={section !== "catalog"}
        className="integration"
        id="catalog"
      >
        <h3>فروشگاه و محدودیت‌ها</h3>
        <small>
          قیمت‌ها به تومان هستند. برای باز شدن فروش، روش و مشخصات پرداخت دستی را
          وارد کن. کاربرا اطلاعات پرداخت رو می‌بینن.
        </small>
        {data && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const values = Object.fromEntries(new FormData(e.currentTarget));
              void act({
                config: Object.fromEntries(
                  Object.entries(values).map(([k, v]) => [
                    k,
                    k === "payment" ? String(v).trim() : Number(v),
                  ]),
                ),
              });
            }}
          >
            <div className="sms-fields">
              {(Object.keys(labels) as Array<keyof typeof labels>).map((k) => (
                <NumberField
                  key={k}
                  field={k}
                  min={k === "tokens" ? 64 : 1}
                  max={
                    k === "tokens"
                      ? 16384
                      : k === "minutes"
                        ? 1440
                        : k === "days"
                          ? 3650
                          : 999999999
                  }
                  defaultValue={data.config[k]}
                />
              ))}
            </div>
            <div className="sms-fields">
              <label>
                سقف فروش کلاه
                <input
                  name="hat_stock"
                  type="number"
                  min={-1}
                  required
                  defaultValue={data.config.hat_stock}
                />
              </label>
              <label>
                سقف فروش شال
                <input
                  name="scarf_stock"
                  type="number"
                  min={-1}
                  required
                  defaultValue={data.config.scarf_stock}
                />
              </label>
            </div>
            <small>
              برای موجودی نامحدود ۱- و برای بستن فروش صفر بذار. سفارش‌های
              تأییدشده و در انتظار از سقف کم می‌شن.
            </small>
            <label>
              راهنمای پرداخت
              <textarea
                name="payment"
                maxLength={900}
                defaultValue={data.config.payment}
              />
            </label>
            <button disabled={busy} className="primary">
              ذخیره فروشگاه
            </button>
          </form>
        )}
      </article>
      {section === "catalog" && <Voucher token={token} />}
      {section === "orders" && <MarginReport token={token} />}
      {error && <p role="alert">{error}</p>}
      {message && <span role="status">{message}</span>}
      {data && (
        <>
          <article
            hidden={section !== "orders"}
            className="integration"
            id="orders"
          >
            <header>
              <h3>پرداخت‌های در انتظار بررسی</h3>
              <button
                disabled={busy}
                onClick={() =>
                  refresh().catch((e) => fail(errorText(e, false)))
                }
              >
                به‌روزرسانی
              </button>
            </header>
            {!data.orders.length && <p>سفارشی در انتظار تأیید نیست.</p>}
            {data.orders.map((o) => (
              <div className="review" key={o.id}>
                <b>
                  {o.name} · {labels[o.item]}{" "}
                  {o.item === "plus" && o.days + " روز"}
                </b>
                <p>
                  {o.price.toLocaleString("fa")} تومان · پیگیری{" "}
                  <bdi>{o.reference}</bdi>
                </p>
                <button
                  disabled={busy}
                  className="primary"
                  onClick={() =>
                    confirm("واریز رو چک کردی و تأییدش می‌کنی؟") &&
                    act({ id: o.id, approve: true })
                  }
                >
                  تأیید پرداخت
                </button>{" "}
                <button
                  disabled={busy}
                  onClick={() =>
                    confirm("سفارش رد شود؟") &&
                    act({ id: o.id, approve: false })
                  }
                >
                  رد سفارش
                </button>
              </div>
            ))}
          </article>
          <article
            hidden={section !== "users"}
            className="integration"
            id="users"
          >
            <h3>کاربران و حافظه</h3>
            <small>
              مصرف رو با تعداد توکن‌هایی که سرویس گزارش می‌ده حساب می‌کنیم.
            </small>
            <input
              type="search"
              aria-label="جستجوی کاربر"
              placeholder="جستجوی نام کاربری"
              value={search}
              onChange={(e) => filter(e.target.value)}
            />
            {data.users
              .filter((u) =>
                u.name.toLowerCase().includes(search.trim().toLowerCase()),
              )
              .map((u) => (
                <div className="review" key={u.id}>
                  <strong>
                    <bdi>{u.name}</bdi> ·{" "}
                    {u.paid > Date.now()
                      ? "پلاس تا " + new Date(u.paid).toLocaleDateString("fa")
                      : "رایگان"}
                  </strong>
                  <Toggle
                    disabled={busy}
                    checked={u.memory}
                    onChange={(enabled) =>
                      act({ action: "memory", id: u.id, enabled })
                    }
                    label={
                      "حافظه · " +
                      u.notes.toLocaleString("fa") +
                      " یادداشت · " +
                      u.tokens.toLocaleString("fa") +
                      " توکن"
                    }
                  />
                </div>
              ))}
          </article>
        </>
      )}
    </>
  );
}

function NumberField({
  field,
  min,
  max,
  defaultValue,
}: {
  field: keyof typeof labels;
  min: number;
  max: number;
  defaultValue: number;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const label = labels[field];
  function step(up: boolean) {
    const input = ref.current;
    if (!input) return;
    if (up) input.stepUp();
    else input.stepDown();
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }
  return (
    <div>
      <label htmlFor={"limit-" + field}>{label}</label>
      <div className="bao-stepper" dir="ltr">
        <button
          type="button"
          aria-label={"کم کردن " + label}
          onClick={() => step(false)}
        >
          <Minus size={16} />
        </button>
        <input
          id={"limit-" + field}
          ref={ref}
          name={field}
          min={min}
          max={max}
          required
          type="number"
          inputMode="numeric"
          defaultValue={defaultValue}
        />
        <button
          type="button"
          aria-label={"زیاد کردن " + label}
          onClick={() => step(true)}
        >
          <Plus size={16} />
        </button>
      </div>
    </div>
  );
}
