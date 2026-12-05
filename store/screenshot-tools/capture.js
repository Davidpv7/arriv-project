// Step 1: capture raw app screens from the local web app, signed in as Ana (seed data).
// Needs `npx supabase start`, `npx expo start --web` (port 8081) and local-sample-content.sql.
// Usage: npm run store:capture   → store/screenshot-tools/raw/*.png (git-ignored)
//
// Each shot is `name=path`, optionally followed by `>Text` to tap on the way, so the
// right tab is highlighted (opening a URL directly can highlight the wrong tab).
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const BASE = process.env.APP_URL || 'http://localhost:8081';
const CHROME =
  process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = path.join(__dirname, 'raw');

const SHOTS = [
  'home=/home',
  'communities=/communities',
  'convo=/chat>Messages>Perfect, see you there',
  'backpack=/backpack',
  'journey=/home>Journey',
  'profile=/home>Passport',
];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
  const page = await browser.newPage();
  // 430×932 at 3x = 1290×2796, Apple's 6.9" iPhone size.
  await page.setViewport({
    width: 430,
    height: 932,
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  });

  await page.goto(`${BASE}/sign-in`, { waitUntil: 'networkidle0' });
  const [email, password] = await page.$$('input');
  await email.type('ana@arriv.test');
  await password.type('arriv-demo-1');
  await page.keyboard.press('Enter');
  await wait(3000);

  for (const shot of SHOTS) {
    const [name, route] = shot.split('=');
    const [start, ...taps] = route.split('>');
    await page.goto(`${BASE}${start}`, { waitUntil: 'networkidle0' });
    await wait(2500);
    for (const text of taps) {
      const el = await page.waitForSelector(`::-p-text(${text})`, { timeout: 8000 });
      await el.click();
      await wait(2500);
    }
    // Hide the dev server's floating overlay button so it isn't in the store screenshots.
    await page.addStyleTag({ content: '#error-toast { display: none !important; }' });
    await page.screenshot({ path: path.join(OUT, `${name}.png`) });
    console.log('captured', name);
  }
  await browser.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
