import { expect, test } from "@playwright/test";
import { cardCode } from "./camera";
import { more } from "./ui";

for (const detector of ["the browser's own detector", "jsQR"]) {
  test(`a printed card held up to the camera ends the session, using ${detector}`, async ({ page }) => {
    if (detector === "jsQR") await page.addInitScript(() => { delete (window as { BarcodeDetector?: unknown }).BarcodeDetector; });
    await page.goto(`/#key=${cardCode}`);
    await page.getByRole("button", { name: "Just add it" }).click();
    await more(page);
    await page.getByRole("button", { name: "Scan to start" }).click();
    await expect(page.locator(".lock")).toBeVisible();
    // Keys are ignored for a few seconds after they start a session, so one tap can't do both.
    await page.waitForTimeout(5100);
    await page.getByRole("button", { name: "Unlock with key" }).click();
    await expect(page.locator(".lock")).toHaveCount(0);
    await expect(page.getByText("Unlocked with your key")).toBeVisible();
  });
}

test("a code you already own can become a key", async ({ page }) => {
  await page.goto("/#/keys");
  await page.getByRole("button", { name: "Make a key" }).click();
  await page.getByRole("button", { name: /Scan something at home/ }).click();
  await page.getByText("Name it or note where it is").click();
  await page.getByLabel("What is it?").fill("Router");
  await page.getByRole("button", { name: "By the front door" }).click();
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.locator(".list")).toContainText("Router");
});

test("a refused camera explains itself and still lets you type", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("no", "NotAllowedError"));
  });
  await page.goto("/#/keys");
  await page.getByRole("button", { name: "Make a key" }).click();
  await page.getByRole("button", { name: /Scan something at home/ }).click();
  await expect(page.getByText("The camera is blocked")).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await page.getByLabel("Key code").fill("9 780201 379624");
  await page.getByRole("button", { name: "Use" }).click();
  await expect(page.getByRole("dialog", { name: "Your key is ready" })).toBeVisible();
});
