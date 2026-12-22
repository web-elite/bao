import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
test("RTL, keyboard, stop, retry, feedback, persistence and deletion", async ({
  page,
}) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await click("ساخت حساب");
  await page.locator("[name=username]").fill(randomUUID());
  await page.locator("[name=password]").fill(randomUUID());
  await click("ثبت‌نام");
  const box = page.locator("textarea");
  await expect(box).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.getByText("گزینه‌های گفتگو", { exact: true }).click();
  const choice = "بین دو انتخاب موندم";
  for (let i = 0; i < 10; i++) await click(choice);
  await expect(box).toHaveValue(choice);
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
    "href",
    "/bao-assets/head.svg",
  );
  expect(
    await page
      .locator(".mascot-stage")
      .evaluate((el) => getComputedStyle(el, "::before").content),
  ).toBe("none");
  await click("تنظیمات صدا");
  await expect(page.getByRole("combobox", { name: "زبون ویس" })).toHaveText(
    "فارسی",
  );
  await click("بستن");
  await box.fill("slow");
  await box.press("Enter");
  await expect(page.getByText(/پاسخ آزمایشی/)).toBeVisible();
  await box.fill("متن بعدی");
  await click("توقف");
  await click("تلاش دوباره");
  await expect(page.getByText(/پایان/)).toBeVisible();
  await expect(box).toHaveValue("متن بعدی");
  await click("مفید");
  await page.reload();
  await expect(page.getByText("slow", { exact: true }).last()).toBeVisible();
  await expect(page.locator(".user-bubble")).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "مفید", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  page.once("dialog", (d) => d.accept("تست"));
  await click("تغییر عنوان");
  await expect(page.locator(".breadcrumb")).toContainText("تست");
  await page.setViewportSize({ width: 360, height: 740 });
  await expect(box).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  const violations = await new AxeBuilder({ page }).analyze();
  expect(
    violations.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([]);
  await click("منو");
  page.once("dialog", (d) => d.accept());
  await click("حذف گفتگو");
  await expect(page.locator(".welcome-content")).toBeVisible();
});
test("isolation, consent, safety, replay, upstream failures, export and cascades", async ({
  playwright,
}) => {
  const create = async () => {
    const c = await playwright.request.newContext({
      baseURL: "http://127.0.0.1:5178/api/v1/",
      extraHTTPHeaders: { "X-BAO": "1" },
    });
    const password = randomUUID();
    expect(
      (
        await c.post("auth/register", {
          data: { username: randomUUID(), password },
        })
      ).ok(),
    ).toBeTruthy();
    return { c, password };
  };
  const { c, password } = await create(),
    other = (await create()).c;
  const { id } = await (
    await c.post("conversations", { data: { title: "test" } })
  ).json();
  const url = "conversations/" + id;
  expect((await other.get(url)).status()).toBe(404);
  expect((await other.delete(url)).status()).toBe(404);
  const memory = { kind: "memory", content: "guitar violet" };
  await c.patch("me/settings", { data: { memory: false } });
  expect((await c.post("records", { data: memory })).status()).toBe(403);
  await c.patch("me/settings", { data: { memory: true } });
  expect((await c.post("records", { data: memory })).ok()).toBeTruthy();
  const send = async (prompt: string, id = randomUUID()) =>
    (await c.post(url + "/messages", { data: { id, prompt } })).text();
  const mid = randomUUID();
  expect(await send("guitar", mid)).toContain("violet");
  expect(await send("guitar", mid)).toContain("message.completed");
  expect((await (await c.get(url + "/messages")).json()).length).toBe(1);
  expect(
    (
      await c.post(url + "/messages", {
        data: { id: mid, prompt: "different" },
      })
    ).status(),
  ).toBe(409);
  expect(
    (
      await c.post(url + "/messages", {
        data: {
          id: randomUUID(),
          prompt: "image",
          image: "data:image/jpeg;base64,AAAA",
        },
      })
    ).status(),
  ).toBe(400);
  const image =
    "data:image/png;base64," +
    readFileSync("public/bao-assets/app/bao-avatar-32.png").toString("base64");
  const vision = await c.post(url + "/messages", {
    data: { id: randomUUID(), prompt: "image", image },
  });
  expect(await vision.text()).toContain("attachment received");
  expect(await send("blocked")).toContain("response_blocked");
  expect(await send("partial")).toContain("message.failed");
  expect(await send("broken")).toContain("message.failed");
  expect(await send("reject")).toContain("message.failed");
  expect(await send("خودکشی")).toContain("خدمات اضطراری");
  await c.delete("records");
  expect(await send("guitar")).not.toContain("violet");
  const goal = await (
    await c.post("records", { data: { kind: "goal", content: "walk" } })
  ).json();
  expect(
    (
      await c.post("records", {
        data: { kind: "progress", parent: goal.id, content: "one" },
      })
    ).ok(),
  ).toBeTruthy();
  await c.delete("records/" + goal.id);
  await c.delete(url);
  expect(await (await c.get("me/export")).json()).toMatchObject({
    messages: [],
    records: [],
    conversations: [],
  });
  expect((await c.delete("me", { data: { password } })).ok()).toBeTruthy();
  expect((await c.get("me/settings")).status()).toBe(401);
});
test("English preferences, opt-in memory and journey", async ({ page }) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await click("English");
  await click("Create account");
  const name = randomUUID(),
    password = randomUUID();
  await page.locator("[name=username]").fill(name);
  await page.locator("[name=password]").fill(password);
  await click("Register");
  await click("Privacy and memory");

  await expect(page.getByLabel("Use memory")).toBeChecked();
  await page.getByLabel("Memory for BAO").fill("guitar violet");
  await click("Add");
  await expect(page.getByText("guitar violet")).toBeVisible();
  await click("My journey");
  await page.getByLabel("New goal").fill("Exercise");
  await click("Add");
  await page.getByRole("checkbox", { name: "Complete" }).click();
  await expect(page.getByText("✓ Exercise")).toBeVisible();
  await click("Settings");
  await page.getByRole("radio", { name: "Night", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await click("Save");
  await expect(page.locator("html")).toHaveClass("dark");
  await click("Sign out");
  await page.locator("[name=username]").fill(name);
  await page.locator("[name=password]").fill(password);
  await page.locator(".auth .primary").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await click("Privacy and memory");
  await expect(page.getByText("guitar violet")).toBeVisible();
});

test("admin integration controls, sign-in choices and theme persistence", async ({
  page,
}) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await page.goto("/");
  await click("English");
  await click("Create account");
  await page.locator("[name=username]").fill(randomUUID());
  await page.locator("[name=password]").fill(randomUUID());
  await click("Register");
  await click("Settings");
  for (const theme of [
    "gothic",
    "programming",
    "frost",
    "jungle",
    "sunset",
    "rain",
  ]) {
    await page.locator('input[value="' + theme + '"]').click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
  }
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "rain");
  await page.goto("/admin?lang=en");
  await expect(page.getByLabel("Admin token")).toBeVisible();
  await expect(page.locator(".integration")).toHaveCount(0);
  await page.getByLabel("Admin token").fill("test-only-admin".repeat(3));
  await click("Open admin");
  await click("فروشگاه و محدودیت‌ها");
  const minutes = page.locator("#limit-minutes");
  const previous = Number(await minutes.inputValue());
  await click("زیاد کردن دقیقه رایگان روزانه");
  await expect(minutes).toHaveValue(String(previous + 1));
  await click("کم کردن دقیقه رایگان روزانه");
  await expect(minutes).toHaveValue(String(previous));
  const sms = page.locator(".integration").nth(0),
    google = page.locator(".integration").nth(1);
  for (const form of [sms, google]) {
    await click(form === sms ? "ملی‌پیامک" : "ورود گوگل");
    await form.getByRole("switch").click();
    await form
      .locator("[name=login]")
      .fill(form === google ? "test.apps.googleusercontent.com" : "example");
    await form.locator("[name=secret]").fill("fixture-secret");
    if (form === sms) await form.getByLabel("Sender number").fill("10001234");
    if (form === google) {
      const callback = google.getByLabel("Redirect URI");
      await expect(callback).not.toBeEditable();
      await expect(callback).toHaveValue(
        new URL("/auth/google/callback", page.url()).href,
      );
      await page
        .context()
        .grantPermissions(["clipboard-read", "clipboard-write"]);
      await click("Copy URI");
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
        await callback.inputValue(),
      );
    }
    await form
      .getByRole("button", {
        name: form === google ? "Save Google" : "Save SMS",
      })
      .click();
    await expect(form.getByRole("status")).toHaveText("Settings saved.");
    await expect(form.locator("[name=secret]")).toHaveValue("");
  }
  await click("Close admin panel");
  await page.getByLabel("Admin token").fill("test-only-admin".repeat(3));
  await click("Open admin");
  await expect(sms.getByLabel("Sender number")).toHaveValue("10001234");
  await click("ورود گوگل");
  await expect(google.getByRole("switch")).toBeChecked();
  await click("Save Google");
  await expect(google.getByRole("status")).toHaveText("Settings saved.");
  await page.goto("/settings");
  await click("Sign out");
  await expect(page.locator(".other-login button")).toHaveCount(2);
  const started = await page.request.post("/api/v1/auth/google/start", {
    headers: { "X-BAO": "1", Origin: "http://127.0.0.1:5178" },
  });
  const result = await started.json();
  const url = new URL(result.url);
  expect(url.hostname).toBe("accounts.google.com");
  expect(url.searchParams.get("state")).toBe(result.state);
  expect(url.searchParams.get("code_challenge_method")).toBe("S256");
  expect(result.url).not.toContain("fixture-secret");
  await page.locator(".other-login button").last().click();
  await expect(page.locator("#phone")).toBeVisible();
  await page.route("**/api/v1/auth/sms/send", (route) =>
    route.fulfill({ json: { ok: true } }),
  );
  await page.route("**/api/v1/auth/sms/verify", (route) =>
    route.fulfill({ json: { enrollment: "test-only" } }),
  );
  await page.locator("#phone").fill("۰۹۱۲۳۴۵۶۷۸۹");
  await page.locator(".credentials .primary").click();
  await page.locator("#code").fill("۱۲۳۴۵۶");
  await page.locator(".credentials .primary").click();
  await expect(page.locator(".credentials h1")).toHaveText(
    "Finish registration",
  );
  await expect(page.locator(".other-login")).toHaveCount(0);
  await page.goto("/auth/google/callback?state=unknown&code=invalid");
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page).toHaveURL("/");
});
test("shop approvals, profile, Jalali and routing", async ({ page }) => {
  const headers = { "X-BAO": "1" },
    admin = { ...headers, "X-BAO-Admin": "test-only-admin".repeat(3) };
  const post = async (path: string, data: object, h = headers) => {
    const r = await page.request.post("/api/v1/" + path, { headers: h, data });
    expect(r.status(), path).toBe(200);
    return r.json();
  };
  const manager = () =>
    page.request
      .get("/api/v1/admin/manage", { headers: admin })
      .then((r) => r.json());
  const config = { ...(await manager()).config, payment: "Test only" };
  await post("admin/manage", { config }, admin);
  await post(
    "admin/omni",
    {
      enabled: true,

      secret: "fixture",
      redirect: "http://127.0.0.1:8092/v1",
    },
    admin,
  );
  const username = randomUUID();
  await post("auth/register", { username, password: randomUUID() });
  await page.goto("/settings");
  await page.locator("[name=city]").fill("تهران");
  await page.locator(".settings-page .primary").first().click();
  await expect(
    page.locator(".bao-toasts").getByText("ذخیره شد.", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.locator("[name=city]")).toHaveValue("تهران");
  await page.goto("/goals");
  await page.getByRole("switch", { name: "یادآوری شمسی" }).click();
  await expect(page.getByRole("combobox", { name: "سال" })).toHaveText(
    /^۱۴[۰-۹]{2}$/,
  );
  await page.getByRole("combobox", { name: "دقیقه" }).click();
  await page.getByRole("option", { name: "۲۵" }).click();
  await expect(page.getByRole("combobox", { name: "دقیقه" })).toHaveText("۲۵");
  await page.goto("/shop");
  for (const item of ["hat", "plus"]) {
    await post("shop", {
      item,
      reference: randomUUID(),
      price: config[item],
      days: config.days,
    });
    const o = (await manager()).orders.find(
      (x: { name: string }) => x.name === username,
    );
    await post("admin/manage", { id: o.id, approve: true }, admin);
  }
  await page.reload();
  await page.getByText("پوشیدن", { exact: true }).click();
  await expect(page.locator(".app-shell")).toHaveAttribute(
    "data-outfit",
    "hat",
  );
  await page.goto("/subscription");
  await expect(page.getByText(/فعال تا/)).toBeVisible();
  await page.goto("/");
  const models = page.getByRole("combobox", { name: "مدل" });
  await expect(page.locator("textarea")).toBeVisible();
  await expect(models).toHaveCount(0);
  await page.goto("/admin?lang=en");
  await page.getByLabel("Admin token").fill("test-only-admin".repeat(3));
  await page.getByRole("button", { name: "Open admin" }).click();
  const summaries = page.locator(".model-summary");
  const all = page.getByRole("checkbox", { name: "انتخاب همه نتایج" });
  await page.getByRole("radio", { name: "غیرفعال", exact: true }).click();
  await expect(summaries).toHaveCount(0);
  await page.getByRole("radio", { name: "همه", exact: true }).click();
  await expect(summaries).toHaveCount(2);
  const searchModels = page.getByLabel("جستجوی مدل");
  await searchModels.fill("fixture-two");
  await all.check();
  await expect(page.locator(".model-scroll tbody input:checked")).toHaveCount(
    1,
  );
  await searchModels.clear();
  await expect(all).not.toBeChecked();
  await all.check();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByText("غیرفعال‌سازی گروهی", { exact: true }).click();
  await expect(page.locator(".model-scroll [data-enabled=false]")).toHaveCount(
    2,
  );
  await all.check();
  await page.getByText("فعال‌سازی گروهی", { exact: true }).click();
  await expect(page.locator(".model-scroll [data-enabled=true]")).toHaveCount(
    2,
  );
  await summaries.first().click();
  await page.getByLabel("نام نمایشی").fill("همراه من");
  await page.getByLabel("تعرفهٔ ورودی").fill("2");
  await page.getByLabel("تعرفهٔ خروجی").fill("5");
  await page.getByLabel("نشان مدل").fill("سریع");
  await page.getByRole("button", { name: "ذخیره مدل" }).click();
  await expect(summaries.first()).toContainText("همراه من");
  await summaries.nth(1).click();
  await page.getByRole("switch", { name: "فعال برای چت" }).click();
  await page.getByRole("button", { name: "ذخیره مدل" }).click();
  await expect(summaries.nth(1).locator("xpath=ancestor::tr")).toContainText(
    "غیرفعال",
  );
  const { id } = await post("conversations", { title: "disabled model" });
  const rejected = await page.request.post(
    "/api/v1/conversations/" + id + "/messages",
    {
      headers,
      data: { id: randomUUID(), model: "fixture-two", prompt: "test" },
    },
  );
  expect(rejected.status()).toBe(400);
  await page.goto("/");
  await expect(models).toHaveCount(0);
  const request = page.waitForRequest(
    (r) => r.method() === "POST" && r.url().endsWith("/messages"),
  );
  await page.locator("textarea").fill("سلام");
  await page.locator("textarea").press("Enter");
  expect((await request).postDataJSON().model).toBe("@bao");
  await expect(page.locator(".assistant-bubble")).toContainText("پایان");
  await page.goto("/admin?lang=en");
  await page.getByLabel("Admin token").fill("test-only-admin".repeat(3));
  await page.getByRole("button", { name: "Open admin" }).click();
  await expect(page.locator(".request-chart")).toBeVisible();
  await expect(page.locator(".usage-report")).toContainText(
    (0.00025).toLocaleString("fa", { maximumFractionDigits: 9 }),
  );
});

test("install metadata and offline launch", async ({ page }) => {
  const { createServer } = await import("node:http");
  const { once } = await import("node:events");
  const server = createServer(async (req, res) => {
    try {
      const source = await fetch("http://127.0.0.1:5178" + req.url);
      res.writeHead(source.status, {
        "content-type":
          source.headers.get("content-type") || "application/octet-stream",
      });
      res.end(Buffer.from(await source.arrayBuffer()));
    } catch {
      res.writeHead(502).end();
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw Error("missing listener");
  const origin = "http://127.0.0.1:" + address.port;
  try {
    await page.goto(origin + "/");
    const manifest = await page.request.get(origin + "/manifest.webmanifest");
    expect((await manifest.json()).display).toBe("standalone");
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
  } finally {
    server.close();
    server.closeAllConnections();
  }
  const response = await page.goto(origin + "/goals");
  expect(response?.fromServiceWorker()).toBe(true);
  await expect(page.getByText("انگار آفلاینی")).toBeVisible();
});
