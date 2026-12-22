import { test, expect } from "@playwright/test";

test.describe("PADANISA Platform E2E", () => {
  test("displays welcome page with official branding and 4 role cards", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("PADANISA")).toBeVisible();
    await expect(page.getByText("పదనిస")).toBeVisible();
    await expect(page.getByText("Customer")).toBeVisible();
    await expect(page.getByText("Kitchen Partner")).toBeVisible();
    await expect(page.getByText("Delivery Partner")).toBeVisible();
    await expect(page.getByText("Administrator")).toBeVisible();
  });

  test("enforces server-side authorization on protected APIs", async ({ request }) => {
    const health = await request.get("/api/health");
    expect(health.status()).toBe(200);
    const hBody = await health.json();
    expect(hBody.ok).toBe(true);

    const adminRes = await request.get("/api/admin/overview");
    expect(adminRes.status()).toBe(403);

    const kitchenRes = await request.get("/api/kitchen/orders");
    expect(kitchenRes.status()).toBe(403);

    const riderRes = await request.get("/api/rider/assignments");
    expect(riderRes.status()).toBe(403);
  });
});
