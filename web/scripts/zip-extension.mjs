// Packs the extension into dist/offline-key-blocker.zip. The same files always give the same zip,
// so the one in the app and the one in the release can be compared.
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, rmSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const out = resolve("dist/offline-key-blocker.zip");
const folder = mkdtempSync(join(tmpdir(), "offline-key-zip-"));
cpSync("../extension", folder, { recursive: true, filter: (path) => !/\/\.[^./]/.test(path.replace("../extension", "")) });
const files = readdirSync(folder, { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
  .map((f) => join(f.parentPath, f.name).slice(folder.length + 1)).sort();
const time = new Date("2026-01-01T00:00:00Z");
for (const file of files) utimesSync(join(folder, file), time, time);
rmSync(out, { force: true });
execFileSync("zip", ["-qX", out, "-@"], { cwd: folder, input: files.join("\n"), env: { ...process.env, TZ: "UTC" } });
rmSync(folder, { recursive: true });
