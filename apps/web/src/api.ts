export type Settings = {
  mode: number;
  tones: number[][];
  introduced: boolean;
  name: string;
  city: string;
  email: string;
  bio: string;
  outfit: string;
  theme:
    | "system"
    | "light"
    | "dark"
    | "gothic"
    | "programming"
    | "frost"
    | "jungle"
    | "rain"
    | "sunset";
  language: "fa" | "en";
  memory: boolean;
  style: string;
  achievements: boolean;
};
export type Rules = {
  group: string;
  order: number;
  icon: string;
  color: string;
  vision: boolean;
  files: boolean;
  plus: boolean;
  healthy: boolean;
  speed: number;
  priorities: number[];
  daily: number;
  monthly: number;
  daily_cents: number;
  monthly_cents: number;
};
export type ModelPreference = {
  rules?: Rules;
  enabled: boolean;
  name: string;
  badge: string;
};
export type Profile = {
  username: string;
  settings: Settings;
  models: string[];
  modelSettings: Record<string, ModelPreference>;
  ready: boolean;
};
export type Chat = {
  expires?: number;
  folder?: string;
  pinned?: boolean;
  archived?: boolean;
  id: string;
  title: string;
  summary: string;
};
export type Turn = {
  file?: boolean;
  id: string;
  prompt: string;
  image: string;
  answer: string;
  created: number;
  feedback: number;
};
export type Entry = {
  id: string;
  kind: "goal" | "progress" | "memory";
  parent: string;
  created: number;
  done: boolean;
  reminder: string;
  content: string;
};
const origin = import.meta.env.VITE_BAO_ORIGIN || "";
if (origin && !/^https:\/\/[a-zA-Z0-9.-]+(:\d+)?$/.test(origin))
  throw Error("Invalid API origin");
let token = "";
export function session(value: string) {
  token = value;
}
async function request(
  path: string,
  method: string,
  body?: unknown,
  signal?: AbortSignal,
  adminToken?: string,
) {
  const r = await fetch(origin + "/api/v1" + path, {
    method,
    signal,
    credentials: origin ? "omit" : "same-origin",
    headers: {
      "X-BAO": "1",
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(adminToken ? { "X-BAO-Admin": adminToken } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) {
    if (
      r.status === 401 &&
      !path.startsWith("/auth") &&
      path !== "/me" &&
      !adminToken
    )
      window.dispatchEvent(new Event("expired"));
    throw Error((await r.json().catch(() => null))?.error?.code || "network");
  }
  return r;
}
export async function api<T = unknown>(
  path: string,
  method = "GET",
  body?: unknown,
  adminToken?: string,
): Promise<T> {
  return (await request(path, method, body, undefined, adminToken)).json();
}
export async function stream(
  chat: string,
  turn: Turn,
  model: string,
  signal: AbortSignal,
  update: (text: string) => void,
) {
  const { id, prompt, image } = turn;
  const r = await request(
    "/conversations/" + chat + "/messages",
    "POST",
    { id, prompt, image, model, file: turn.file },
    signal,
  );
  const reader = r.body!.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "",
    text = "";
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) throw Error("incomplete");
      pending += part.value;
      pending = pending.replaceAll("\r\n", "\n");
      let split;
      while ((split = pending.indexOf("\n\n")) >= 0) {
        const frame = pending.slice(0, split);
        pending = pending.slice(split + 2);
        const type = frame.match(/^event:\s*(.+)$/m)?.[1];
        const raw = frame.match(/^data:\s*(.+)$/m)?.[1];
        if (!raw) continue;
        const message = JSON.parse(raw);
        if (message.id !== id) throw Error("incomplete");
        if (type === "message.failed") throw Error(message.data);
        if (type === "message.delta") {
          text += message.data;
          update(text);
        }
        if (type === "message.completed") {
          update(message.data);
          return;
        }
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}
export function errorText(e: unknown, en: boolean) {
  const key = e instanceof Error ? e.message : "";
  const messages: Record<string, string[]> = {
    out_of_stock: [
      "موجودی یا قیمت عوض شده. فروشگاه رو دوباره باز کن.",
      "Stock or price changed. Refresh the store.",
    ],
    bad_file: [
      "فایل خونده نشد. عکس، PDF متنی یا TXT تا ۱٫۵ مگابایت انتخاب کن.",
      "Choose an image, text PDF or TXT up to 1.5 MB.",
    ],
    model_budget: [
      "فعلاً نمی‌تونم جواب بدم. کمی بعد دوباره امتحان کن.",
      "I can’t reply right now. Try again later.",
    ],
    no_model: [
      "الان نمی‌تونم به این پیام جواب بدم. اگه فایلی فرستادی، یه بار هم فقط با متن امتحان کن.",
      "I can’t answer this right now. If you attached a file, try text only.",
    ],
    free_time_over: [
      "وقت رایگان امروزت تموم شد. برای ادامه اشتراک بگیر.",
      "Daily time used. Subscribe to continue.",
    ],
    models_unavailable: [
      "نتونستم مدل‌ها رو بگیرم. آدرس و کلید OmniRoute رو چک کن.",
      "Check OmniRoute URL and API key.",
    ],
    models_empty: ["OmniRoute مدلی برنگرداند.", "No models returned."],
    key_required: [
      "برای تغییر آدرس، کلید رو دوباره وارد کن.",
      "Enter the key for the new URL.",
    ],
    conflict: ["این مورد رو قبلاً ثبت کردی.", "This item already exists."],
    verification_failed: [
      "کد معتبر نیست یا زمان تأیید تمام شده. دوباره شروع کن.",
      "Invalid or expired verification. Please start again.",
    ],
    login_provider_failed: [
      "سرویس ورود درخواستت رو قبول نکرد. کمی بعد دوباره امتحان کن.",
      "Sign-in provider unavailable. Please try again later.",
    ],
    login_disabled: [
      "این روش ورود فعلاً غیرفعاله.",
      "This sign-in method is disabled.",
    ],
    settings_key_required: [
      "کلید رمزگذاری سرور رو چک کن.",
      "Check the server encryption key.",
    ],
    unauthorized: [
      "نام کاربری یا رمز درست نیست یا نام قبلاً گرفته شده.",
      "Invalid credentials or name already taken.",
    ],
    provider_unconfigured: [
      "هنوز وصل نیستم. بعداً می‌تونی پیامت رو دوباره بفرستی.",
      "I can’t reply right now. You can retry later.",
    ],
    limit_exceeded: [
      "به سقف درخواست رسیدی. بعداً دوباره امتحان کن.",
      "Request limit reached. Try later.",
    ],
    response_blocked: [
      "پاسخ به دلیل ملاحظات ایمنی متوقف شد.",
      "Response stopped for safety.",
    ],
    invalid_request: ["اطلاعات وارد شده معتبر نیست.", "Invalid input."],
    in_progress: [
      "درخواست قبلی هنوز در حال پردازشه.",
      "Still processing the previous request.",
    ],

    stopped: ["پاسخ متوقف شد.", "Response stopped."],
    image: [
      "تصویر PNG، JPEG یا WebP تا ۱٫۵ مگابایت انتخاب کن.",
      "Choose a PNG, JPEG or WebP up to 1.5 MB.",
    ],
  };
  return (
    messages[key]?.[Number(en)] ??
    (en
      ? "Could not complete the request. Try again."
      : "درخواست کامل نشد. دوباره امتحان کن.")
  );
}
