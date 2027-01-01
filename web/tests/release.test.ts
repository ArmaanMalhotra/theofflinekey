import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

test("this version has release notes", () => {
  const { version } = JSON.parse(readFileSync("../extension/manifest.json", "utf8"));
  expect(readFileSync("../CHANGELOG.md", "utf8")).toMatch(new RegExp(`^## ${version.replaceAll(".", "\\.")}\\n\\n\\S`, "m"));
});
