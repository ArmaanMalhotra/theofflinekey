import { expect, test } from "@playwright/test";

// Safari has no built-in barcode reader, so this is what an iPhone uses.
test("the barcode on a book becomes a key, starts a session and ends it", async ({ page }) => {
  await page.addInitScript(() => { delete (window as { BarcodeDetector?: unknown }).BarcodeDetector; });
  await page.goto("/");
  await page.getByRole("button", { name: "With a key" }).click();
  await page.getByRole("button", { name: /Scan something at home/ }).click();
  // Three taps in all: the camera does the rest.
  await page.getByRole("dialog").getByRole("button", { name: "Start Focus" }).click();
  await expect(page.getByText("My barcode (Another room)")).toBeVisible();
  await page.getByRole("button", { name: "Unlock with key" }).click();
  await expect(page.locator(".lock")).toHaveCount(0);
});
