// Step 2: frame the raw screens with a headline, and draw the Google Play feature graphic.
// Usage: npm run store:frame
//   → store/screenshots/apple/*.png   (1290×2796, Apple's 6.9" iPhone slot)
//   → store/screenshots/apple-6.3/*.png (1206×2622, Apple's 6.3" iPhone slot)
//   → store/screenshots/google/*.png  (1080×1920, plus feature-graphic.png at 1024×500)
// Colours match src/theme/tokens.ts; fonts come from the app's own font packages.
const fs = require('fs');
const os = require('os');
const path = require('path');
const puppeteer = require('puppeteer-core');

const ROOT = path.resolve(__dirname, '../..');
const RAW = path.join(__dirname, 'raw');
const OUT = path.join(ROOT, 'store/screenshots');
const FONTS = path.join(ROOT, 'node_modules/@expo-google-fonts');
const ICON = path.join(ROOT, 'assets/images/icon.png');
const CHROME =
  process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const C = {
  navy: '#1F2A44',
  paper: '#F7F0E1',
  rust: '#B8480C',
  tangerine: '#FF7A2F',
  sunshine: '#FFD15C',
  sky: '#A9D4FF',
  onNavy: '#F7F0E1',
  onNavyMuted: '#C9D0E0',
  airmailRed: '#D64545',
  airmailBlue: '#2E5AA8',
};

// Order = upload order in the stores. Headlines are the store copy: change them here.
const SHOTS = [
  {
    file: 'home',
    eyebrow: 'Arriv · AU',
    title: 'Meet people on your visa path',
    accent: C.tangerine,
  },
  {
    file: 'communities',
    eyebrow: 'Communities',
    title: 'Find your crew in Australia',
    accent: C.sky,
  },
  { file: 'convo', eyebrow: 'Chat', title: 'Talk to people who get it', accent: C.sunshine },
  {
    file: 'backpack',
    eyebrow: 'My Backpack · Private',
    title: 'Your documents, safe in one place',
    accent: C.tangerine,
  },
  { file: 'journey', eyebrow: 'Journey', title: 'A stamp for every milestone', accent: C.sky },
  { file: 'profile', eyebrow: 'Passport', title: 'You choose who sees what', accent: C.sunshine },
];

const SIZES = {
  apple: { w: 1290, h: 2796, shotW: 0.8, top: 0.205 },
  'apple-6.3': { w: 1206, h: 2622, shotW: 0.8, top: 0.205 },
  google: { w: 1080, h: 1920, shotW: 0.62, top: 0.215 },
};

const fontFaces = `
@font-face { font-family: N9; src: url(file://${FONTS}/nunito/900Black/Nunito_900Black.ttf); }
@font-face { font-family: N7; src: url(file://${FONTS}/nunito/700Bold/Nunito_700Bold.ttf); }
@font-face { font-family: Mono; src: url(file://${FONTS}/dm-mono/500Medium/DMMono_500Medium.ttf); }`;

// DM Mono has no middle dot, so draw it in Nunito.
const dots = (text) => text.replace(/·/g, '<span style="font-family:N9">·</span>');

const stripe = (u) =>
  `repeating-linear-gradient(-45deg, ${C.airmailRed} 0 ${3 * u}px, ${C.paper} ${3 * u}px ${4.5 * u}px, ` +
  `${C.airmailBlue} ${4.5 * u}px ${7.5 * u}px, ${C.paper} ${7.5 * u}px ${9 * u}px)`;

function screenshotPage(shot, size) {
  const img = fs.readFileSync(path.join(RAW, `${shot.file}.png`)).toString('base64');
  const u = size.w / 100; // 1 unit = 1% of the width
  const shotW = size.w * size.shotW;
  const top = size.h * size.top;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${fontFaces}
html, body { margin:0; width:${size.w}px; height:${size.h}px; overflow:hidden; background:${C.paper}; }
.stripe { position:absolute; left:0; right:0; top:0; height:${1.4 * u}px; background:${stripe(u)}; }
.text { position:absolute; left:${7 * u}px; right:${7 * u}px; top:${size.h * 0.055}px; }
.eyebrow { font-family:Mono; color:${C.rust}; font-size:${3.3 * u}px; letter-spacing:${0.35 * u}px; text-transform:uppercase; }
.title { font-family:N9; color:${C.navy}; font-size:${8.6 * u}px; line-height:1.06; margin-top:${1.6 * u}px; }
.blob { position:absolute; width:${70 * u}px; height:${70 * u}px; border-radius:50%; background:${shot.accent};
  opacity:.35; right:-${22 * u}px; top:${top + 10 * u}px; }
.phone { position:absolute; left:${(size.w - shotW) / 2}px; top:${top}px; width:${shotW}px;
  border:${1.6 * u}px solid ${C.navy}; border-radius:${7 * u}px; overflow:hidden; background:${C.navy};
  box-shadow:0 ${3 * u}px ${8 * u}px rgba(31,42,68,.25); }
.phone img { display:block; width:100%; border-radius:${5.4 * u}px; }
</style></head><body>
<div class="stripe"></div><div class="blob"></div>
<div class="text"><div class="eyebrow">${dots(shot.eyebrow)}</div><div class="title">${shot.title}</div></div>
<div class="phone"><img src="data:image/png;base64,${img}"></div>
</body></html>`;
}

function featureGraphicPage() {
  const icon = fs.readFileSync(ICON).toString('base64');
  return `<!doctype html><html><head><meta charset="utf-8"><style>${fontFaces}
html, body { margin:0; width:1024px; height:500px; overflow:hidden; background:${C.navy}; }
.stripe { position:absolute; left:0; right:0; height:14px; background:${stripe(10)}; }
.icon { position:absolute; left:90px; top:110px; width:280px; height:280px; border-radius:62px; overflow:hidden;
  transform:rotate(-4deg); box-shadow:0 18px 40px rgba(0,0,0,.35); }
.icon img { width:100%; height:100%; display:block; }
.text { position:absolute; left:440px; right:60px; top:120px; }
.eyebrow { font-family:Mono; color:${C.sunshine}; font-size:20px; letter-spacing:3px; text-transform:uppercase; }
.name { font-family:N9; color:${C.onNavy}; font-size:112px; line-height:1; margin-top:10px; }
.tag { font-family:N7; color:${C.onNavyMuted}; font-size:31px; line-height:1.3; margin-top:18px; }
</style></head><body>
<div class="stripe" style="top:0"></div>
<div class="icon"><img src="data:image/png;base64,${icon}"></div>
<div class="text">
  <div class="eyebrow">${dots('Your visa life · Australia')}</div>
  <div class="name">Arriv</div>
  <div class="tag">Meet people on your visa path and keep your documents safe.</div>
</div>
<div class="stripe" style="bottom:0"></div>
</body></html>`;
}

async function render(page, html, width, height, out) {
  const tmp = path.join(os.tmpdir(), `arriv-store-${process.pid}.html`);
  fs.writeFileSync(tmp, html);
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  await page.goto(`file://${tmp}`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out });
  fs.unlinkSync(tmp);
  console.log('wrote', path.relative(ROOT, out));
}

async function main() {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--allow-file-access-from-files'],
  });
  const page = await browser.newPage();
  for (const [store, size] of Object.entries(SIZES)) {
    fs.mkdirSync(path.join(OUT, store), { recursive: true });
    for (const [i, shot] of SHOTS.entries()) {
      const out = path.join(OUT, store, `${i + 1}-${shot.file}.png`);
      await render(page, screenshotPage(shot, size), size.w, size.h, out);
    }
  }
  await render(page, featureGraphicPage(), 1024, 500, path.join(OUT, 'google/feature-graphic.png'));
  await browser.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
