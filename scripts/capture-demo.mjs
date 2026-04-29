import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import net from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const artifactsDir = join(root, "artifacts");
const viteBin = join(root, "node_modules", "vite", "bin", "vite.js");

function findFreePort(start = 5173) {
  return new Promise((resolve) => {
    const tryPort = (port) => {
      const server = net.createServer();
      server.once("error", () => tryPort(port + 1));
      server.once("listening", () => {
        server.close(() => resolve(port));
      });
      server.listen(port, "127.0.0.1");
    };
    tryPort(start);
  });
}

async function waitForServer(url) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  }
  throw new Error(`Timed out waiting for ${url}`);
}

const port = await findFreePort();
const url = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, [viteBin, "--host", "127.0.0.1", "--port", String(port)], {
  cwd: root,
  stdio: ["ignore", "pipe", "pipe"],
  windowsHide: true,
});

let serverOutput = "";
server.stdout.on("data", (chunk) => {
  serverOutput += chunk.toString();
});
server.stderr.on("data", (chunk) => {
  serverOutput += chunk.toString();
});

try {
  await mkdir(artifactsDir, { recursive: true });
  await waitForServer(url);

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 1 });
  await page.goto(url, { waitUntil: "networkidle" });
  await page.screenshot({ path: join(artifactsDir, "workflow-dashboard.png"), fullPage: true });

  await page.getByRole("button", { name: /运行工作流/ }).click();
  await page.waitForTimeout(2400);
  await page.screenshot({ path: join(artifactsDir, "workflow-running.png"), fullPage: true });

  const mobile = await browser.newPage({ viewport: { width: 390, height: 1200 }, isMobile: true });
  await mobile.goto(url, { waitUntil: "networkidle" });
  await mobile.screenshot({ path: join(artifactsDir, "workflow-mobile.png"), fullPage: true });

  await browser.close();
  console.log(`captured: ${join(artifactsDir, "workflow-dashboard.png")}`);
  console.log(`captured: ${join(artifactsDir, "workflow-running.png")}`);
  console.log(`captured: ${join(artifactsDir, "workflow-mobile.png")}`);
} catch (error) {
  console.error(serverOutput);
  throw error;
} finally {
  if (server.exitCode === null) {
    server.kill();
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, 2_000);
      server.once("exit", () => {
        clearTimeout(timer);
        resolve();
      });
    });
  }
}
