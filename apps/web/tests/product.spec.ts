import { execFileSync } from "node:child_process";
import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
const headers = { "X-BAO": "1" };
const admin = { ...headers, "X-BAO-Admin": "test-only-admin".repeat(3) };
async function register(page: Page) {
  const result = await page.request.post("/api/v1/auth/register", {
    headers,
    data: { username: randomUUID(), password: randomUUID() },
  });
  expect(result.ok()).toBeTruthy();
}
test("home, onboarding, personality, private journal and planner", async ({
  page,
}) => {
  await register(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/home");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await page.getByLabel("چی صدات کنم؟").fill("بهار");
  await page.getByLabel("دوست داری روی چی کار کنی؟").fill("تمرین فارسی");
  await click("ذخیره و شروع");
  await expect(page.locator(".bao-room")).toContainText("بهار");
  await expect(page.locator(".bao-space")).toContainText("تمرین فارسی");
  await click("لحن بائو");
  await expect(page.getByRole("slider")).toHaveCount(5);
  await page.getByRole("slider").first().press("End");
  await click("ذخیره لحن");
  await expect(page.getByText("لحن ذخیره شد.")).toBeVisible();
  await click("دفترچه");
  await page.getByLabel("نوشتهٔ خصوصی").fill("خاطره آزمایشی");
  await click("ثبت یادداشت");
  await expect(page.getByText("خاطره آزمایشی", { exact: true })).toBeVisible();
  await click("کارگاه");
  await page.getByLabel("ردیف 1 ستون 2").fill("گیتار");
  await click("ذخیره برنامه");
  await expect(page.locator(".bao-plan").getByRole("status")).toBeVisible();
  await click("به مسیر من");
  await expect(
    page.locator(".bao-plan").getByText("به مسیر من اضافه شد."),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  await click("برگشت به چت");
  await expect(page.locator(".composer")).toBeVisible();
});
test("Markdown, library, draft, branch, sharing and revocation", async ({
  page,
}) => {
  await register(page);
  await page.goto("/");
  const box = page.locator("textarea");
  await box.fill("markdown");
  await box.press("Enter");
  await expect(page.locator(".bao-prose table")).toContainText("2");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "کپی کد" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("const x");
  await page.getByRole("button", { name: "پیش‌نمایش HTML" }).click();
  await expect(page.locator("iframe")).toHaveAttribute("sandbox", "");
  await expect(page.locator(".hljs-keyword")).toContainText("const");
  await expect(page.locator(".bao-prose img")).toHaveCount(0);
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await click("محبوب");
  await expect(
    page.getByRole("button", { name: "محبوب", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await click("اشتراک پاسخ");
  await click("ساخت لینک");
  const link = await page.locator("input[readonly]").inputValue();
  const visitor = await page.context().browser()!.newPage();
  await visitor.goto(link);
  await expect(visitor.getByText(/فارسی/)).toBeVisible();
  await expect(visitor.getByText("markdown", { exact: true })).toHaveCount(0);
  await click("لغو دسترسی");
  await expect(page.getByText("دسترسی لغو شد.")).toBeVisible();
  await visitor.reload();
  await expect(visitor.getByText(/لینک معتبر نیست/)).toBeVisible();
  await visitor.close();
  const saved = page.waitForResponse(
    (r) =>
      r.url().endsWith("/me/notes/draft") && r.request().method() === "POST",
  );
  await box.fill("نوشته ناتمام");
  expect((await saved).ok()).toBeTruthy();
  await page.reload();
  await expect(box).toHaveValue("نوشته ناتمام");
  await click("ویرایش در شاخهٔ تازه");
  await expect(box).toHaveValue("markdown");
  await page.keyboard.press("Control+k");
  await page.getByRole("searchbox").fill("فارسی");
  await expect(page.locator(".history-page article")).toHaveCount(1);
  await click("پین");
  await expect(page.getByText("برداشتن پین")).toBeVisible();
  await page.locator("input[name=folder]").fill("کار");
  await click("ذخیره پوشه");
  await click("آرشیو کن");
  await expect(page.locator(".history-page article")).toHaveCount(0);
  await page.getByRole("switch", { name: "آرشیو" }).click();
  await expect(page.getByText("برگردوندن")).toBeVisible();
});
test("isolation, locked letters, temporary chats and smart routing", async ({
  page,
  browser,
}) => {
  await register(page);
  const other = await browser.newPage();
  await register(other);
  const post = (path: string, data: unknown, h = headers) =>
    page.request.post("/api/v1/" + path, { headers: h, data });
  const get = async (path: string, h = headers) =>
    (await page.request.get("/api/v1/" + path, { headers: h })).json();
  const item = randomUUID();
  expect(
    (
      await post("me/notes/letter", {
        item,
        unlock: Date.now() + 60000,
        zone: "Asia/Tehran",
        body: "private",
      })
    ).ok(),
  ).toBeTruthy();
  expect((await get("me/notes/letter"))[0].body).toBe("");
  expect(
    await (
      await other.request.get("/api/v1/me/notes/letter", { headers })
    ).json(),
  ).toEqual([]);
  expect(
    (
      await page.request.delete("/api/v1/me/notes/letter/" + item, { headers })
    ).ok(),
  ).toBeTruthy();
  const chat = async () =>
    (
      await (
        await post("conversations", { title: "private", temporary: true })
      ).json()
    ).id;
  const id = await chat(),
    mid = randomUUID();
  const send = (cid: string, model: string, id = randomUUID()) =>
    post("conversations/" + cid + "/messages", { id, prompt: "python", model });
  expect(await (await send(id, "@bao", mid)).text()).toContain(
    "message.completed",
  );
  expect(
    (await post("shares", { turn: mid, hours: 1, prompt: false })).status(),
  ).toBe(404);
  expect(await get("conversations")).toEqual([]);
  expect((await get("me/export")).messages).toEqual([]);
  expect((await get("admin/routes", admin))[0].reason).toBe("code");
  expect(
    (
      await other.request.post("/api/v1/messages/" + mid + "/favorite", {
        headers,
        data: { favorite: true },
      })
    ).status(),
  ).toBe(404);
  await other.close();
  const { source, settings } = await get("admin/models", admin);
  const pref = settings.fixture || { enabled: true, name: "", badge: "" };
  const set = async (rules: object) =>
    expect(
      (
        await post(
          "admin/models",
          { source, id: "fixture", settings: { ...pref, rules } },
          admin,
        )
      ).ok(),
    ).toBeTruthy();
  try {
    await set({ plus: true });
    expect((await send(id, "fixture")).status()).toBe(422);
    await set({ healthy: false });
    expect((await send(id, "fixture")).status()).toBe(422);
    const n = (await get("admin/usage", admin)).find(
      (r: string[]) => r[0] === "fixture",
    )[1];
    await set({ daily: n + 1 });
    const ids = await Promise.all([chat(), chat()]);
    const results = await Promise.all(ids.map((i) => send(i, "fixture")));
    expect(results.map((r) => r.status()).sort()).toEqual([200, 429]);
    expect((await get("admin/routes", admin))[0].warning).toBe(1);
    await set({ monthly_cents: 1 });
    expect((await send(id, "fixture")).status()).toBe(429);
  } finally {
    await set(pref.rules || {});
  }
});

test("support separation, admin changes and public notices", async ({
  page,
}) => {
  await register(page);
  const support = { ...headers, "X-BAO-Admin": "support-test".repeat(4) };
  const post = async (path: string, data: unknown, h = headers) => {
    const r = await page.request.post("/api/v1/" + path, { headers: h, data });
    expect(r.ok(), path).toBeTruthy();
  };
  const get = async (path: string, h = headers) =>
    (await page.request.get("/api/v1/" + path, { headers: h })).json();
  await post("tickets", { kind: "idea", text: "test suggestion" });
  const ticket = (await get("admin/tickets", support))[0];
  expect(ticket.body).toBe("test suggestion");
  expect(
    (
      await page.request.get("/api/v1/admin/manage", { headers: support })
    ).status(),
  ).toBe(401);
  await post("admin/tickets", { id: ticket.id, reply: "reply!" }, support);
  expect((await get("tickets"))[0].reply).toBe("reply!");
  await post(
    "admin/content",
    {
      title: "Bao",
      description: "description",
      notice: "تغییر آزمایشی",
      changes: "نسخه تست",
      prompts: ["", "", ""],
    },
    admin,
  );
  await post(
    "admin/instructions",
    { temperature: 60, prompt: "short replies" },
    admin,
  );
  const log = await get("admin/audit", admin);
  expect(
    log.some(([role, k]: string[]) => role === "support" && k === "tickets"),
  ).toBeTruthy();
  expect(JSON.stringify(log)).not.toContain("short replies");
  await page.goto("/");
  await expect(page.getByText("تغییر آزمایشی")).toBeVisible();
  await page.goto("/home");
  await page.getByRole("button", { name: "پشتیبانی", exact: true }).click();
  await expect(page.getByText("نسخه تست")).toBeVisible();
});

test("gift and discount codes are single use, subscription extends once", async ({
  page,
}) => {
  await register(page);
  const post = (path: string, data: unknown, h = headers) =>
    page.request.post("/api/v1/" + path, { headers: h, data });
  const issue = async (days: number, percent: number) =>
    (await (await post("admin/coupon", { days, percent }, admin)).json()).code;
  const shop = async () =>
    await (await page.request.get("/api/v1/shop", { headers })).json();
  const before = await shop();
  const code = await issue(10, 0);
  const results = await Promise.all([
    post("redeem", { code }),
    post("redeem", { code }),
  ]);
  expect(results.filter((r) => r.ok())).toHaveLength(1);
  const after = await shop();
  expect(after.paid - Date.now()).toBeGreaterThan(9 * 86400000);
  expect(after.paid - Date.now()).toBeLessThan(11 * 86400000);
  const discount = await issue(0, 20);
  expect((await post("redeem", { code: discount })).ok()).toBeTruthy();
  expect((await shop()).config.plus).toBe(Math.floor(before.config.plus * 0.8));
  expect((await post("redeem", { code: discount })).status()).toBe(400);
});

test("recovery resets password and revokes sessions", async ({ page }) => {
  const password = randomUUID(),
    username = randomUUID();
  const post = (path: string, data: unknown) =>
    page.request.post("/api/v1/" + path, { headers, data });
  expect(
    (await post("auth/register", { username, password })).ok(),
  ).toBeTruthy();
  const { code } = await (await post("me/recovery", { password })).json();
  const next = randomUUID();
  expect(
    (await post("auth/recover", { password: next, code })).ok(),
  ).toBeTruthy();
  expect(
    (await page.request.get("/api/v1/me/settings", { headers })).status(),
  ).toBe(401);
  expect((await post("auth/recover", { password, code })).status()).toBe(400);
  expect(
    (await post("auth/login", { username, password: next })).ok(),
  ).toBeTruthy();
});
test("attachment preview, offline indicator, planner downloads", async ({
  page,
  context,
}) => {
  await register(page);
  await page.goto("/");
  const input = page.locator("input[type=file]").first();
  await input.setInputFiles({
    name: "test.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("نمونه پیوست"),
  });
  await page.locator(".composer details summary").click();
  await expect(page.getByText("نمونه پیوست", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "حذف فایل" }).click();
  const source = await context.newPage();
  await source.setContent("<h1>Sample document 1234</h1>");
  const pdf = await source.pdf();
  await source.close();
  await input.setInputFiles({
    name: "test.pdf",
    mimeType: "application/pdf",
    buffer: pdf,
  });
  await page.locator(".composer details summary").click();
  await expect(page.locator(".composer details")).toContainText(
    "Sample document",
  );
  await page.getByRole("button", { name: "حذف فایل" }).click();
  await context.setOffline(true);
  await expect(page.getByText(/آفلاینی/)).toBeVisible();
  await context.setOffline(false);
  await page.goto("/home");
  await page.getByRole("button", { name: "کارگاه" }).click();
  await page.getByLabel("ردیف 1 ستون 2").fill("سلام ۱۲۳");
  await page.emulateMedia({ media: "print" });
  const output = page.locator(".plan-output");
  await expect(output).toHaveCSS("direction", "rtl");
  await expect(output).toContainText("سلام ۱۲۳");
  expect(
    await output.evaluate((el) => getComputedStyle(el).fontFamily),
  ).toContain("Vazirmatn");
  expect((await page.pdf()).length).toBeGreaterThan(1000);
  await page.emulateMedia({ media: "screen" });
  for (const label of ["Word", "Excel"]) {
    const download = page.waitForEvent("download", { timeout: 12000 });
    await page.getByRole("button", { name: label, exact: true }).click();
    const file = await download;
    expect(await file.failure()).toBeNull();
    expect(file.suggestedFilename()).toMatch(/bao\.(docx|xlsx)/);
    const xml = execFileSync(
      process.platform === "win32" ? "python" : "python3",
      [
        "-X",
        "utf8",
        "-c",
        "import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); print(' '.join(z.read(k).decode() for k in z.namelist() if k.endswith('.xml')))",
        await file.path()!,
      ],
      { encoding: "utf8" },
    );
    expect(xml).toContain("سلام ۱۲۳");
    expect(xml).toContain(label === "Word" ? "w:bidi" : "rightToLeft");
    expect(xml).toContain(label === "Word" ? "Tahoma" : "Calibri");
  }
});

test("regeneration, quote, partial continuation and attachment rejection", async ({
  page,
}) => {
  await register(page);
  await page.goto("/");
  const box = page.locator(".composer textarea");
  const send = async (text: string) => {
    await box.fill(text);
    await box.press("Enter");
  };
  await send("hello");
  const again = page.getByRole("button", { name: "پاسخ تازه در شاخهٔ جدید" });
  await expect(again).toBeVisible();
  const original = page.url();
  await again.click();
  await expect(page).not.toHaveURL(original);
  await expect(again).toBeVisible();
  await expect(page.locator(".user-bubble")).toHaveCount(1);
  await page.getByRole("button", { name: "نقل‌قول" }).click();
  await expect(box).toHaveValue(/پایان/);
  await send("long-partial");
  await page.getByText("بخش دریافت‌شده").click();
  await page.getByRole("button", { name: "ادامه در پیام تازه" }).click();
  await expect(box).toHaveValue(/long-partial/);
  await page.goto(original);
  await expect(page.locator(".user-bubble")).toHaveCount(1);
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "broken.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("not pdf"),
    });
  await expect(page.locator(".bao-toasts")).toContainText("فایل خونده نشد");
});

test("home scenes, eight presets, Persian capsule and planner types", async ({
  page,
}) => {
  await register(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/home");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const choose = async (label: string, name: string) => {
    await page.getByRole("combobox", { name: label, exact: true }).click();
    await page.getByRole("option", { name, exact: true }).click();
  };
  await expect(page.locator(".bao-room")).toHaveAttribute(
    "data-static",
    "true",
  );
  await page.getByRole("switch", { name: "نسخهٔ سبک" }).click();
  await expect(page.locator(".bao-window i")).toHaveCount(18);
  await click("سلام بائو");
  await expect(page.locator(".bao-room img")).toHaveAttribute(
    "data-pose",
    "success",
  );
  await click("فعلاً رد شو");
  await click("لحن بائو");
  for (const mode of [
    "حرفای شبونه",
    "اتاق فکر",
    "دوراهی",
    "یه قدم جلوتر",
    "با هم یاد بگیریم",
    "فقط گوش بده",
    "میز کار",
    "گپ خودمونی",
  ]) {
    await choose("حالت گفتگو", mode);
    await page.getByRole("slider").nth(1).press("Home");
    await expect(page.getByRole("slider").nth(1)).toHaveAttribute(
      "aria-valuenow",
      "0",
    );
  }
  await click("پیش‌فرض این حالت");
  await expect(page.getByRole("slider").nth(1)).toHaveAttribute(
    "aria-valuenow",
    "3",
  );
  await click("ذخیره لحن");
  await expect(page.getByText("لحن ذخیره شد.")).toBeVisible();
  await click("نامه به آینده");
  await page.evaluate(() => {
    const audio = new AudioContext(),
      oscillator = audio.createOscillator(),
      out = audio.createMediaStreamDestination();
    oscillator.connect(out);
    oscillator.start();
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: async () => out.stream,
    });
  });
  await click("ضبط نامهٔ صوتی · ۳۰ ثانیه");
  await page.waitForTimeout(600);
  await click("پایان ضبط");
  await expect(page.locator("audio")).toHaveAttribute("src", /^data:audio\//);

  await page.getByRole("switch", { name: "یادآوری شمسی" }).click();
  await page.getByRole("combobox", { name: "سال" }).click();
  await page.getByRole("option").nth(1).click();
  await page.getByLabel("نوشتهٔ خصوصی").fill("برای سال بعد");
  await click("بستن نامه");
  await expect(page.getByText("هنوز وقت باز شدنش نشده.")).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await click("لغو و حذف نامه");
  await expect(page.getByText("هنوز وقت باز شدنش نشده.")).toHaveCount(0);
  await click("کارگاه");
  for (const kind of ["چک‌لیست", "جدول مقایسه", "نمودار", "نقشهٔ ذهنی"]) {
    await choose("نوع برنامه", kind);
    await page.getByLabel("ردیف 1 ستون 1").fill("تمرین");
    await expect(page.locator(".plan-output")).toContainText("تمرین");
    await click("به مسیر من");
    await expect(page.locator(".bao-plan").getByRole("status")).toContainText(
      "به مسیر من",
    );
  }
});

test("admin per-model rules, fallback priority, version rollback and reporting", async ({
  page,
}) => {
  await register(page);
  const get = async (path: string) =>
    (
      await page.request.get("/api/v1/admin/" + path, { headers: admin })
    ).json();
  const post = async (path: string, data: unknown) => {
    const r = await page.request.post("/api/v1/admin/" + path, {
      headers: admin,
      data,
    });
    expect(r.ok(), path).toBeTruthy();
  };
  const { source, settings, models } = await get("models");
  await page.goto("/admin?lang=en");
  await page.getByLabel("Admin token").fill(admin["X-BAO-Admin"]);
  await page.getByRole("button", { name: "Open admin" }).click();
  await page.locator(".model-summary").first().click();
  const editor = page.locator(".model-editor");
  await editor.getByLabel("گروه").fill("زبان");
  await editor.getByLabel("آیکون").fill("B");
  await editor.getByLabel("ترتیب").fill("3");
  await editor.getByLabel("زمان معمول (میلی‌ثانیه)").fill("400");
  const filesSwitch = editor.getByRole("switch", { name: "متن فایل" });
  await filesSwitch.press("Space");
  await expect(filesSwitch).toBeChecked();
  await editor.getByRole("combobox", { name: "کدنویسی" }).click();
  await page.getByRole("option", { name: "جایگزین" }).click();
  await editor.getByRole("button", { name: "ذخیره مدل" }).click();
  await expect(editor.getByRole("status")).toContainText("ذخیره شد");
  const first = (await get("models")).settings.fixture.rules;
  expect(first).toMatchObject({
    group: "زبان",
    icon: "B",
    order: 3,
    speed: 400,
    files: true,
    priorities: [0, 0, 2, 0, 0],
  });
  if (models.includes("fixture-two")) {
    const set = async (healthy: boolean) =>
      post("models", {
        source,
        id: "fixture-two",
        settings: {
          enabled: true,
          name: "",
          badge: "",
          rules: { priorities: [0, 0, 1, 0, 0], healthy },
        },
      });
    try {
      const id = (
        await (
          await page.request.post("/api/v1/conversations", {
            headers,
            data: { title: "fallback" },
          })
        ).json()
      ).id;
      const send = async () =>
        await (
          await page.request.post("/api/v1/conversations/" + id + "/messages", {
            headers,
            data: { model: "@bao", prompt: "python", id: randomUUID() },
          })
        ).text();
      await set(true);
      expect(await send()).toContain("message.failed");
      expect((await get("routes"))[0].model).toBe("fixture-two");
      await set(false);
      expect(await send()).toContain("message.completed");
      expect((await get("routes"))[0].model).toBe("fixture");
    } finally {
      await post("models", {
        source,
        id: "fixture-two",
        settings: settings["fixture-two"] || {
          enabled: true,
          name: "",
          badge: "",
        },
      });
    }
  }
  await post("instructions", { prompt: "first", temperature: 40 });
  await post("instructions", { prompt: "second", temperature: 75 });
  await page.getByRole("button", { name: "پشتیبانی و محتوا" }).click();
  await expect(page.getByLabel("دستور تکمیلی", { exact: true })).toHaveValue(
    "second",
  );
  await page.getByText("نسخه‌های قبلی", { exact: true }).click();
  await page
    .locator("p")
    .filter({ hasText: "first" })
    .getByRole("button")
    .click();
  await expect(page.getByLabel("دستور تکمیلی", { exact: true })).toHaveValue(
    "first",
  );
  expect(Array.isArray((await get("margin")).costs)).toBeTruthy();
});

test("memory source, opt out, goals and weekly recap", async ({ page }) => {
  await register(page);
  const add = async (data: object) =>
    await (
      await page.request.post("/api/v1/records", { headers, data })
    ).json();
  await add({ kind: "memory", content: "گیتار کوبه‌ای" });
  const { id } = await add({
    kind: "goal",
    content: "ورزش",
    reminder: String(Date.now()),
  });
  await add({ kind: "progress", content: "قدم اول", parent: id });
  await page.request.patch("/api/v1/me/settings", {
    headers,
    data: { achievements: true },
  });
  await page.goto("/privacy");
  await expect(page.getByText(/منبع · خودت نوشتی/)).toBeVisible();
  page.once("dialog", (d) => d.accept("گیتار کلاسیک"));
  await page.getByRole("button", { name: "ویرایش", exact: true }).click();
  await expect(page.getByText("گیتار کلاسیک")).toBeVisible();
  await page.getByRole("switch", { name: "استفاده از حافظه" }).click();
  await expect(page.getByLabel("یادداشت برای بائو")).toHaveCount(0);
  await page.goto("/home");
  await expect(
    page.locator(".bao-space").getByText("ورزش", { exact: true }),
  ).toHaveCount(2);
  await expect(page.getByText(/هدف‌های انجام‌شده/)).toBeVisible();
  await page.getByRole("button", { name: "دفترچه" }).click();
  await page.getByText("مرور هفت روز گذشته").click();
  await expect(page.getByText(/این هفته 1 قدم/)).toBeVisible();
});
test("temporary chat, image paste and drop, protected file capability", async ({
  page,
}) => {
  await register(page);
  await page.goto("/");
  await page.getByText("گزینه‌های گفتگو", { exact: true }).click();
  await page.getByRole("switch", { name: /چت موقت/ }).click();
  const box = page.locator(".composer textarea");
  for (const kind of ["drop", "paste"]) {
    await page.evaluate(async (k) => {
      const blob = await (
        await fetch("/bao-assets/app/bao-avatar-32.png")
      ).blob();
      const dt = new DataTransfer();
      dt.items.add(new File([blob], "a.png", { type: "image/png" }));
      document
        .querySelector(".composer")!
        .dispatchEvent(
          k === "drop"
            ? new DragEvent("drop", { dataTransfer: dt, bubbles: true })
            : new ClipboardEvent("paste", { clipboardData: dt, bubbles: true }),
        );
    }, kind);
    await expect(page.getByRole("img", { name: "پیوست" })).toBeVisible();
    await page.getByRole("button", { name: "حذف تصویر" }).click();
  }
  await box.fill("private temp");
  await box.press("Enter");
  await expect(page.locator(".assistant-bubble")).toBeVisible();
  await expect(page.getByRole("button", { name: "اشتراک پاسخ" })).toHaveCount(
    0,
  );
  await page.reload();
  await expect(
    page.locator(".notice").filter({ hasText: /چت موقت/ }),
  ).toBeVisible();
  await page.goto("/history");
  await expect(page.locator(".history-page article")).toHaveCount(0);
});

test("wardrobe capacity follows reservations and rejected orders", async ({
  page,
}) => {
  await register(page);
  const get = async () =>
    await (
      await page.request.get("/api/v1/admin/manage", { headers: admin })
    ).json();
  const manage = (data: object) =>
    page.request.post("/api/v1/admin/manage", { headers: admin, data });
  const { config } = await get();
  try {
    expect(
      (
        await manage({
          config: { ...config, payment: "manual", scarf_stock: 1 },
        })
      ).ok(),
    ).toBeTruthy();
    const submit = () =>
      page.request.post("/api/v1/shop", {
        headers,
        data: {
          item: "scarf",
          price: config.scarf,
          days: config.days,
          reference: randomUUID(),
        },
      });
    const attempts = await Promise.all([submit(), submit()]);
    expect(attempts.map((r) => r.status()).sort()).toEqual([200, 409]);
    const read = async () =>
      await (await page.request.get("/api/v1/shop", { headers })).json();
    expect((await read()).config.scarf_stock).toBe(0);
    const order = (await get()).orders.find(
      (o: { item: string }) => o.item === "scarf",
    );
    expect((await manage({ id: order.id, approve: false })).ok()).toBeTruthy();
    expect((await read()).config.scarf_stock).toBe(1);
  } finally {
    await manage({ config });
  }
});

test("one-tap Persian dictation auto-sends only speech and respects cancellation", async ({
  page,
}) => {
  await register(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  await page.evaluate(() => {
    const audio = new AudioContext(),
      tone = audio.createOscillator(),
      out = audio.createMediaStreamDestination();
    tone.connect(out);
    tone.start();
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: async () => out.stream.clone(),
    });
    const original = window.Worker;
    window.Worker = class extends original {
      constructor() {
        super(
          URL.createObjectURL(
            new Blob(
              [
                'onmessage=({data})=>{if(data.lang)postMessage(data.lang==="fa"?{ready:true}:{error:true});else postMessage({text:data.pcm.length?"سلام بائو":""})}',
              ],
              { type: "text/javascript" },
            ),
          ),
        );
      }
    };
  });
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const draft = page.locator(".composer textarea").first();
  await draft.fill("اول");
  await click("گفتار");
  await expect(page.locator(".ear-stage img")).toHaveAttribute(
    "data-pose",
    "listening",
  );
  await page.waitForTimeout(650);
  const saved = page.waitForResponse(
    (r) =>
      r.request().method() === "POST" &&
      r.url().endsWith("/notes/draft") &&
      r.request().postDataJSON().item !== "new",
  );
  const post = page.waitForRequest(
    (r) => r.method() === "POST" && r.url().endsWith("/messages"),
  );
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "ارسال", exact: true })
    .click();
  expect((await post).postDataJSON().prompt).toBe("سلام بائو");
  await expect(page.locator(".assistant-bubble")).toContainText("پایان");
  await expect(draft).toHaveValue("اول");
  await click("گفتار");
  await page.keyboard.press("Escape");
  await expect(page.locator(".bao-ear")).not.toBeVisible();
  await expect(draft).toHaveValue("اول");
  await expect(page.locator(".assistant-bubble")).toHaveCount(1);
  expect((await saved).ok()).toBeTruthy();
  await page.reload();
  await expect(draft).toHaveValue("اول");
});
