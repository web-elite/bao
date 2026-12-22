import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("mobile workspace fits the screen and admin can switch sections", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const response = await page.request.post("/api/v1/auth/register", {
    headers: { "X-BAO": "1" },
    data: { username: randomUUID(), password: randomUUID() },
  });
  expect(response.ok()).toBeTruthy();
  await page.goto("/");
  await expect(page.locator("[data-aui-thread-root]")).toHaveCount(1);
  const quick = page.getByRole("button", { name: "دسترسی سریع" });
  await quick.click();
  await expect(page.locator(".quick-links li button").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(quick).toHaveAttribute("aria-expanded", "false");
  await page.getByRole("button", { name: "منو", exact: true }).click();
  await page
    .locator(".sidebar nav")
    .getByRole("button", { name: "تنظیمات" })
    .click();
  await expect(page.locator(".settings-page")).toBeVisible();
  for (const path of [
    "settings",
    "home",
    "goals",
    "privacy",
    "shop",
    "subscription",
    "history",
  ]) {
    await page.goto("/" + path);
    await expect(page.locator(".main-panel .page").first()).toBeVisible();
    if (path === "home")
      await expect(page.locator(".bao-room img")).toBeInViewport({
        ratio: 0.9,
      });
    if (path === "shop")
      await expect(page.locator(".offer").first()).toBeVisible();
    if (path === "settings") {
      await page.locator("[name=name]").fill("نیلوفر");
      await expect(page.locator(".bao-id")).toContainText("نیلوفر");
      await expect(page.locator(".miniature")).toHaveCount(9);
    }
    if (path === "shop") {
      const scarf = page.getByRole("button", { name: "پیش‌نمایش شال گردن" });
      await expect
        .poll(() => scarf.locator(".product").evaluate((el) => el.clientWidth))
        .toBeGreaterThan(80);
      await scarf.click();
      const preview = page.getByRole("dialog");
      await preview.getByRole("radio", { name: "کلاه زمستانی" }).click();
      await expect(preview.locator(".product.hat")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(scarf).toBeFocused();
    }
    if (path === "subscription") {
      await page.getByRole("radio", { name: "میانگین روزانه" }).click();
      await expect(page.locator(".offer")).toContainText("مبلغ پرداختی");
      await page.getByRole("radio", { name: "کل دوره" }).click();
      await expect(page.locator(".offer")).not.toContainText("مبلغ پرداختی");
    }
    const clipped = await page
      .locator(".app-shell,.main-panel,.page,.offer")
      .evaluateAll((nodes) =>
        nodes
          .filter((el) => el.scrollWidth > el.clientWidth + 2)
          .map((el) => el.className),
      );
    expect(clipped, path).toEqual([]);
  }
  await page.goto("/admin?lang=en");
  await page.getByLabel("Admin token").fill("test-only-admin".repeat(3));
  await page.getByRole("button", { name: "Open admin" }).click();
  await page.locator(".mobile-admin [role=combobox]").click();
  await page.getByRole("option", { name: "اتصال و مدل‌ها" }).click();
  await expect(page.locator(".model-scroll")).toBeVisible();
  await expect(page.locator(".admin-metrics")).toBeHidden();
});
