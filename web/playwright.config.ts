import { defineConfig, devices } from "@playwright/test";
import { writeBookVideo, writeCardVideo } from "./e2e/camera";

const card = "test-results/card.y4m";
const book = "test-results/book.y4m";
if (!process.env.TEST_WORKER_INDEX) {
  writeCardVideo(card);
  writeBookVideo(book);
}
/** A browser whose camera is looking at this video. */
const looking = (video: string) => ({
  ...devices["Desktop Chrome"], permissions: ["camera"],
  launchOptions: { args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${video}`] },
});

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/old-build.ts",
  outputDir: "test-results/out",
  fullyParallel: true,
  workers: 2,
  retries: process.env.CI ? 1 : 0,
  timeout: 20_000,
  reporter: process.env.CI ? [["github"], ["list"]] : "line",
  use: { baseURL: "http://127.0.0.1:4719/", trace: "retain-on-failure", serviceWorkers: "block" },
  webServer: { command: "npm run preview", url: "http://127.0.0.1:4719/", reuseExistingServer: !process.env.CI },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } }, testMatch: "app.spec.ts" },
    { name: "iphone", use: { ...devices["iPhone 14"] }, testMatch: ["app.spec.ts", "versions.spec.ts", "links.spec.ts", "language.spec.ts"] },
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testMatch: ["app.spec.ts", "offline.spec.ts", "versions.spec.ts", "links.spec.ts"] },
    { name: "access", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } }, testMatch: ["access.spec.ts", "language.spec.ts"] },
    { name: "extension", testMatch: "extension.spec.ts", timeout: 45_000 },
    { name: "camera", testMatch: "camera.spec.ts", use: looking(card) },
    { name: "book", testMatch: "book.spec.ts", use: looking(book) },
  ],
});
