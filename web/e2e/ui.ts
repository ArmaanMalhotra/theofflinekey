import type { Page } from "@playwright/test";

const profiles = async (page: Page) => {
  await page.getByRole("button", { name: /, change profile$/ }).click();
  return page.getByRole("dialog", { name: "Profiles" });
};
export const pickProfile = async (page: Page, name: string) =>
  (await profiles(page)).getByRole("button", { name: new RegExp(`^${name}`) }).click();
export const editProfile = async (page: Page, name: string) =>
  (await profiles(page)).getByRole("button", { name: `Edit ${name}`, exact: true }).click();
export const newProfile = async (page: Page) =>
  (await profiles(page)).getByRole("button", { name: "New profile" }).click();
/** Opens what's tucked under "More". */
export const more = async (page: Page) => {
  if (!(await page.locator("details.more[open]").count())) await page.getByText("More", { exact: true }).click();
};
