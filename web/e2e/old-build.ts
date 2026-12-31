import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, symlinkSync } from "node:fs";
import { resolve } from "node:path";
import type { Page } from "@playwright/test";

/** The first public release, and the last one that didn't track versions. */
export const releases = {
  first: "2de72a980aae4cbc6cf4e8fe4fb950f278e77c07",
  untracked: "5bfb941d75c4cbc58062dee85e7ab026f9da040a",
};
const folder = (commit: string) => resolve("test-results/releases", commit);

/** Builds real past releases from this repo's history, to open beside the current one. */
export default function buildReleases() {
  for (const commit of Object.values(releases)) {
    const out = folder(commit);
    if (existsSync(`${out}/web/dist/index.html`)) continue;
    const git = (...args: string[]) => execFileSync("git", args, { cwd: "..", maxBuffer: 1e8, stdio: ["ignore", "pipe", "ignore"] });
    try {
      git("cat-file", "-e", `${commit}^{commit}`);
    } catch {
      git("fetch", "--depth", "1", "origin", commit);
    }
    mkdirSync(out, { recursive: true });
    execFileSync("tar", ["-x", "-C", out], { input: git("archive", commit, "web") });
    symlinkSync(resolve("node_modules"), `${out}/web/node_modules`);
    execFileSync("npx", ["vite", "build"], { cwd: `${out}/web`, stdio: "ignore" });
  }
}

/** Makes this page load a past release. Its data and address are the same as the current one's. */
export async function useRelease(page: Page, commit: string) {
  const types: Record<string, string> = { html: "text/html", js: "text/javascript", css: "text/css", svg: "image/svg+xml", png: "image/png", webmanifest: "application/json" };
  await page.route("http://127.0.0.1:4719/**", async (route) => {
    const path = new URL(route.request().url()).pathname.slice(1) || "index.html";
    const file = `${folder(commit)}/web/dist/${path}`;
    if (!existsSync(file)) return route.abort();
    await route.fulfill({ body: readFileSync(file), contentType: types[path.split(".").pop()!] });
  });
}
