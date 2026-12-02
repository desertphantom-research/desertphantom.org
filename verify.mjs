import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(root, 'dist');
const outDir = path.join(root, 'private', 'captures');
const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

fs.mkdirSync(outDir, { recursive: true });
const server = http.createServer((req, res) => {
  const reqPath = new URL(req.url, 'http://127.0.0.1').pathname;
  const rel = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
  const filePath = path.resolve(distDir, rel);
  if (!filePath.startsWith(distDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404).end('Not found');
    return;
  }
  const type = mimeTypes[path.extname(filePath)] ?? 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': type });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}/`;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'desertphantom-verify-'));
const chrome = spawn('chromium', [
  '--headless=new',
  '--no-sandbox',
  '--disable-gpu',
  '--remote-debugging-port=0',
  `--user-data-dir=${profile}`,
  'about:blank',
], { stdio: 'ignore' });
const exited = once(chrome, 'exit').catch(() => []);
let socket;
let nextId = 0;
let pageError;
const pending = new Map();

async function until(description, check) {
  for (const deadline = Date.now() + 20000; Date.now() < deadline;) {
    const result = await check();
    if (result) return result;
    await delay(50);
  }
  throw new Error(`Timed out waiting for ${description}`);
}

async function command(method, params = {}) {
  const id = ++nextId;
  const { promise, resolve, reject } = Promise.withResolvers();
  const timer = setTimeout(() => reject(new Error(`${method} timed out`)), 15000);
  pending.set(id, { resolve, reject });
  try {
    socket.send(JSON.stringify({ id, method, params }));
    return await promise;
  } finally {
    clearTimeout(timer);
    pending.delete(id);
  }
}

async function evaluate(expression) {
  const { result, exceptionDetails } = await command('Runtime.evaluate', {
    expression, returnByValue: true,
  });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
}

function inspectLayout(width, height) {
  const check = (cond, msg) => {
    if (!cond) throw new Error(`${width}×${height}: ${msg}`);
  };
  check(innerWidth === width && innerHeight === height, 'incorrect viewport');
  check(document.documentElement.scrollWidth <= width && document.body.scrollWidth <= width, 'horizontal overflow');
  check(!document.querySelector('canvas'), 'unexpected WebGL canvas found');
  const h1 = document.querySelector('h1');
  check(h1 && h1.getBoundingClientRect().top < height * 0.5, 'hero H1 not visible above fold');
  const navLinks = [...document.querySelectorAll('.site-nav .nav-link')];
  check(navLinks.length === 5, 'expected 5 nav links');
  for (const link of navLinks) {
    const rect = link.getBoundingClientRect();
    check(rect.height >= 44 && rect.right <= width + 1, `nav link ${link.textContent} clipped or <44px`);
  }
  const tabs = [...document.querySelectorAll('.tier-tab')];
  check(tabs.length === 3, 'expected 3 deployment tier tabs');
  for (const tab of tabs) {
    const rect = tab.getBoundingClientRect();
    check(rect.height >= 44 && rect.right <= width + 1, `tier tab ${tab.dataset.tier} clipped or <44px`);
  }
  const orcid = document.querySelector('a[href="https://orcid.org/0009-0007-1036-7219"]');
  check(Boolean(orcid), 'missing ORCID link');
  const jsonLd = document.querySelector('script[type="application/ld+json"]')?.textContent || '';
  check(jsonLd.includes('ResearchOrganization') && jsonLd.includes('0009-0007-1036-7219'), 'missing JSON-LD metadata');
}

async function snap(name, width, height, scrollY = 0) {
  pageError = undefined;
  await command('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 768 });
  await command('Page.navigate', { url: `${baseUrl}?v=${name}` });
  await until(`${name} ready`, async () => {
    if (pageError) throw new Error(`${name}: ${pageError}`);
    await command('Page.bringToFront');
    return evaluate(`location.search === '?v=${name}' && window.__siteReady === true && document.readyState === 'complete'`);
  });
  await evaluate(`document.fonts ? document.fonts.ready.then(() => true) : true`);
  await evaluate(`(${inspectLayout})(${width}, ${height})`);
  if (scrollY > 0) {
    await evaluate(`window.scrollTo({ top: ${scrollY}, behavior: 'instant' })`);
    await delay(100);
  }
  const { data } = await command('Page.captureScreenshot', { format: 'png' });
  const outPath = path.join(outDir, name);
  fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
  console.log('Captured:', outPath);
}

try {
  const portFile = path.join(profile, 'DevToolsActivePort');
  const debugPort = await until('Chromium debugging port', () => {
    if (chrome.exitCode !== null || !chrome.pid) throw new Error('Chromium did not start');
    return fs.existsSync(portFile) && parseInt(fs.readFileSync(portFile, 'utf8'), 10);
  });
  const tabs = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
  socket = new WebSocket(tabs.find((tab) => tab.type === 'page').webSocketDebuggerUrl);
  await once(socket, 'open');
  socket.addEventListener('message', ({ data }) => {
    const { id, result, error, method, params } = JSON.parse(data);
    if (method === 'Runtime.exceptionThrown') {
      const { exception, text } = params.exceptionDetails;
      pageError = exception?.description ?? text;
    }
    const request = pending.get(id);
    if (error) request?.reject(new Error(error.message));
    else request?.resolve(result);
  });
  await command('Runtime.enable');

  await snap('desktop-hero.png', 1440, 900, 0);
  await snap('desktop-mid.png', 1440, 900, 920);
  await snap('desktop-ledger.png', 1440, 900, 2150);
  await snap('tablet-hero.png', 768, 1024, 0);
  await snap('mobile-hero.png', 390, 844, 0);

  // Verify interactive Deployment Tier Explorer switching
  await evaluate(`(() => {
    const gpuTab = document.getElementById('tab-consumer-gpu');
    gpuTab.click();
    if (gpuTab.getAttribute('aria-selected') !== 'true' || !document.getElementById('spec-context').textContent.includes('200K')) {
      throw new Error('Consumer GPU tier tab did not update panel');
    }
    const moeTab = document.getElementById('tab-single-node-moe');
    moeTab.click();
    if (moeTab.getAttribute('aria-selected') !== 'true' || document.getElementById('tier-index').textContent !== 'TIER 03 / 03') {
      throw new Error('Single-Node MoE tier tab did not update panel');
    }
  })()`);
  console.log('Verified interactive Deployment Tier Explorer, 44px touch targets, zero overflow, ORCID & JSON-LD.');
} finally {
  socket?.close();
  chrome.kill();
  await exited;
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
  server.close();
}
