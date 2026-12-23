// Real local setup, Express, SQLite and renderer; synthetic data in a disposable directory.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, mkdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import playwright from "playwright";

const app = fileURLToPath(new URL("../", import.meta.url));
const dataDir = await mkdtemp(join(tmpdir(), "orbitpage-page-setup-"));
const port = process.env.ORBITPAGE_ONBOARDING_TEST_PORT || "3138";
const base = `http://localhost:${port}`;
const password = "OrbitPageFixture2026!";
const output = join(app, "output/playwright/local-onboarding");
await mkdir(output, { recursive: true });
let logs = "";
const server = spawn(process.execPath, ["server.js"], { cwd: join(app, "server"),
  env: { ...process.env, NODE_ENV: "test", PORT: port, DATA_DIR: dataDir,
    OSS_JWT_SECRET: "isolated-page-onboarding-fixture-0123456789abcdef0123456789abcdef" },
  stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
server.stdout.on("data", chunk => { logs = (logs + chunk).slice(-6000); });
server.stderr.on("data", chunk => { logs = (logs + chunk).slice(-6000); });
let browser;
try {
  const readyBy = Date.now() + 30_000;
  while (true) {
    if (server.exitCode !== null) throw new Error(`Fixture server exited: ${logs}`);
    try { if ((await fetch(`${base}/health`)).ok) break; } catch { /* Wait for Express. */ }
    if (Date.now() >= readyBy) throw new Error(`Fixture server did not start: ${logs}`);
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  const engine = process.env.ONBOARDING_BROWSER || "chromium";
  browser = await playwright[engine].launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    return ["localhost", "127.0.0.1"].includes(url.hostname) || ["data:", "blob:"].includes(url.protocol) ? route.continue() : route.abort();
  });
  await page.goto(`${base}/admin`);
  await page.getByRole("heading", { name: "Make sure the installation is ready." }).waitFor();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password", { exact: true }).fill(password);
  if (await page.locator("#setup-token").count()) await page.locator("#setup-token").fill((await readFile(join(dataDir, ".setup-token"), "utf8")).trim());
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Complete setup", exact: true }).click();
  await page.getByRole("heading", { name: "What should people call you?" }).waitFor();
  assert.equal(await page.locator(".page-onboarding__photo > img").count(), 0, "A hidden default avatar must not become a broken upload preview");
  await page.getByLabel("First name", { exact: true }).fill("Lea");
  await page.getByLabel("Last name", { exact: true }).fill("Bianchi");
  await page.getByLabel("A short introduction", { exact: true }).fill("Illustrations and small editions.");
  const phone = page.locator(".admin-preview-device__hardware");
  const importButton = page.getByRole("button", { name: "Start from an existing page", exact: true });
  await importButton.scrollIntoViewIfNeeded();
  await phone.evaluate(element => Promise.all(element.getAnimations().map(animation => animation.finished.catch(() => undefined))));
  const before = await phone.boundingBox();
  await importButton.click();
  await page.getByRole("dialog").waitFor();
  const after = await phone.boundingBox();
  assert(Math.abs(before.y - after.y) < 1, JSON.stringify({ before, after }));
  await page.keyboard.press("Escape");
  await page.locator(".page-onboarding__socials summary").click();
  await page.getByLabel("Instagram", { exact: true }).fill("@lea");
  await page.screenshot({ path: join(output, `${engine}-profile.png`), fullPage: true });
  await page.locator(".page-onboarding__continue").click();
  await page.getByRole("button", { name: "Show all (19)", exact: true }).click();
  assert.equal(await page.locator(".admin-theme-preset-card").count(), 19);
  await page.locator(".admin-theme-preset-card").filter({ hasText: "Coastal Glass" }).getByRole("button").click();
  await page.locator(".page-onboarding__continue").click();
  await page.getByRole("button", { name: "Add link", exact: true }).click();
  await page.getByLabel("Link title", { exact: true }).fill("My portfolio");
  await page.getByLabel("Destination URL", { exact: true }).fill("https://example.test/portfolio");
  await page.getByRole("button", { name: "Add content", exact: true }).click();
  await page.locator(".admin-block-library-item").filter({ hasText: "Introduce a new section" }).click();
  await page.getByLabel("Heading title", { exact: true }).fill("Selected work");
  await page.locator(".page-onboarding__actions").getByRole("button", { name: "Back", exact: true }).click();
  await page.locator(".page-onboarding__continue").click();
  assert.equal(await page.getByLabel("Heading title", { exact: true }).inputValue(), "Selected work");
  await page.screenshot({ path: join(output, `${engine}-content.png`), fullPage: true });
  await page.locator(".page-onboarding__continue").click();
  await page.locator(".visual-site-editor").waitFor();
  const login = await fetch(`${base}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "admin", password }) });
  assert(login.ok);
  const { token } = await login.json();
  const read = async path => {
    const response = await fetch(`${base}/api/${path}`, { headers: { authorization: `Bearer ${token}` } });
    assert(response.ok); return response.json();
  };
  const profile = await read("profile"), links = await read("links"), theme = await read("theme");
  assert.equal(profile.name, "Lea Bianchi");
  assert.equal(profile.show_avatar, 0);
  assert.equal(profile.social_links.instagram, "@lea");
  assert.equal(links.length, 2);
  assert.equal(links[0].title, "My portfolio");
  assert.equal(links[0].url, "https://example.test/portfolio");
  assert.equal(links[1].type, "heading");
  assert.equal(links[1].title, "Selected work");
  assert.equal(theme.orbitPageAccess.presetId, "coastal-glass");
  await page.reload();
  await page.locator(".visual-site-editor").waitFor();
  await page.goto(base);
  await page.getByRole("heading", { name: "Lea Bianchi", exact: true }).waitFor();
  await page.getByRole("heading", { name: "Selected work", exact: true }).waitFor();
  assert.equal(await page.locator('a[href="https://example.test/portfolio"]').count(), 1);
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: join(output, `${engine}-public-${width}.png`), fullPage: true });
  }
  assert.deepEqual(errors, []);
  console.log(`PASS local onboarding ${engine}: secure initial setup, shared profile/themes/content, draft retention, SQLite persistence, reload and public page`);
} finally {
  await browser?.close();
  if (server.exitCode === null) { server.kill(); await once(server, "close"); }
  const target = resolve(dataDir), temporaryRoot = resolve(tmpdir()) + sep;
  assert(target.startsWith(temporaryRoot) && basename(target).startsWith("orbitpage-page-setup-"));
  await rm(target, { recursive: true, force: true, maxRetries: 3 });
}
