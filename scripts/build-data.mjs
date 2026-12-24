/**
 * VERIFIED DATA + ASSET BUILDER — FORMULA 1 DASHBOARD
 * ---------------------------------------------------
 * Fetches real, official-sourced F1 data from:
 *   - OpenF1 API       https://api.openf1.org/v1/   (sessions, drivers, headshots, circuit maps, flags, timing)
 *   - F1 API (f1api.dev) https://f1api.dev/api/      (championship standings, results, qualifying, calendars)
 *   - Formula1.com RSS https://www.formula1.com/en/latest/all.xml (news headlines)
 *   - Formula1.com media CDN (team logos, 2026 car renders, editorial photography)
 *
 * Nothing is fabricated. If an endpoint fails, the field is left null and the UI shows
 * an explicit "unavailable" state. Cached responses live in scripts/.cache/.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, 'scripts', '.cache');
const PUBLIC = path.join(ROOT, 'public');
const DATA_DIR = path.join(PUBLIC, 'data');
const IMG_DIR = path.join(PUBLIC, 'images');

fs.mkdirSync(CACHE, { recursive: true });
fs.mkdirSync(DATA_DIR, { recursive: true });
for (const d of ['drivers', 'teams', 'cars', 'circuits', 'flags', 'hero', 'news']) {
  fs.mkdirSync(path.join(IMG_DIR, d), { recursive: true });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, { cacheKey, ttl = 7 * 24 * 3600 * 1000, retries = 4 } = {}) {
  const key = cacheKey || url.replace(/[^a-z0-9]/gi, '_').slice(0, 180);
  const file = path.join(CACHE, `${key}.json`);
  if (fs.existsSync(file)) {
    const cached = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (Date.now() - cached._at < ttl) return cached.data;
  }
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Formula1-Dashboard/1.0)', Accept: 'application/json' },
        signal: AbortSignal.timeout(30000),
      });
      if (res.status === 429) {
        await sleep(8000 * (attempt + 1));
        continue;
      }
      if (!res.ok) throw new Error(`${res.status} ${url}`);
      const data = await res.json();
      fs.writeFileSync(file, JSON.stringify({ _at: Date.now(), data }));
      return data;
    } catch (err) {
      if (attempt === retries - 1) {
        if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8')).data;
        console.warn(`  ! failed ${url}: ${err.message}`);
        return null;
      }
      await sleep(2000 * (attempt + 1));
    }
  }
  return null;
}

async function download(url, dest) {
  if (!url) return null;
  if (fs.existsSync(dest) && fs.statSync(dest).size > 100) return path.relative(PUBLIC, dest).replace(/\\/g, '/');
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(25000) });
      if (!res.ok) throw new Error(`${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 100) throw new Error('empty image');
      fs.writeFileSync(dest, buf);
      return path.relative(PUBLIC, dest).replace(/\\/g, '/');
    } catch (err) {
      if (attempt === 2) {
        console.warn(`  ! image failed ${url}: ${err.message}`);
        return null;
      }
      await sleep(600);
    }
  }
  return null;
}

const md5 = (buf) => crypto.createHash('md5').update(buf).digest('hex');

/** Cached HTML fetch (used for official formula1.com driver roster cards). */
async function getText(url, { cacheKey, ttl = 7 * 24 * 3600 * 1000 } = {}) {
  const file = path.join(CACHE, `${cacheKey}.html`);
  if (fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < ttl) {
    return fs.readFileSync(file, 'utf8');
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Formula1-Dashboard/1.0)' },
        signal: AbortSignal.timeout(30000),
      });
      if (!res.ok) throw new Error(`${res.status}`);
      const text = await res.text();
      fs.writeFileSync(file, text);
      return text;
    } catch (err) {
      if (attempt === 2) {
        console.warn(`  ! HTML failed ${url}: ${err.message}`);
        return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
      }
      await sleep(1200);
    }
  }
  return '';
}

async function fetchImageBytes(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(25000) });
      if (!res.ok) throw new Error(`${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 1000) throw new Error('empty or tiny image');
      return buf;
    } catch (err) {
      if (attempt === 2) { console.warn(`  ! photo failed ${url}: ${err.message}`); return null; }
      await sleep(600);
    }
  }
  return null;
}

function imageDimensions(buf) {
  if (buf.slice(1, 4).toString() === 'PNG') return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') {
    const chunk = buf.slice(12, 16).toString();
    if (chunk === 'VP8X') return { w: 1 + buf.readUIntLE(24, 3), h: 1 + buf.readUIntLE(27, 3) };
    if (chunk === 'VP8 ') return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
    if (chunk === 'VP8L') { const v = buf.readUInt32LE(21); return { w: 1 + (v & 0x3fff), h: 1 + ((v >> 14) & 0x3fff) }; }
  }
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i < buf.length - 9) {
      if (buf[i] !== 0xff) break;
      const marker = buf[i + 1];
      const len = buf.readUInt16BE(i + 2);
      if ([0xc0, 0xc1, 0xc2].includes(marker)) return { w: buf.readUInt16BE(i + 7), h: buf.readUInt16BE(i + 5) };
      i += 2 + len;
    }
  }
  return null;
}

const slug = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const normTeamKey = (s) => String(s || '').toLowerCase().replace(/[\s-]+/g, '_').replace(/[^a-z0-9_]/g, '');
const TEAM_ALIAS = {
  redbull: 'red_bull', redbullracing: 'red_bull', red_bull_racing: 'red_bull',
  rb: 'rb', racingbulls: 'rb', racing_bulls: 'rb',
  astonmartin: 'aston_martin', haasf1team: 'haas', haas_f1_team: 'haas', haas: 'haas',
  audi: 'audi', audi_revolut_f1_team: 'audi', cadillac: 'cadillac',
  mclaren: 'mclaren', mercedes: 'mercedes', ferrari: 'ferrari', alpine: 'alpine', williams: 'williams',
};
const teamKey = (s) => TEAM_ALIAS[normTeamKey(s)] || normTeamKey(s);
// OpenF1 circuit_short_name -> downloaded circuit map filename slug
const CIRCUIT_ALIAS = {
  miami: 'miami', 'gilles-villeneuve': 'montreal', montreal: 'montreal',
  spa: 'spa-francorchamps', 'spa-francorchamps': 'spa-francorchamps',
  'marina-bay': 'singapore', singapore: 'singapore', interlagos: 'interlagos',
  'yas-marina': 'yas-marina-circuit',
};
const circuitMap = (name) => {
  const s = slug(name);
  return s && fs.existsSync(path.join(IMG_DIR, 'circuits', `${s}.png`))
    ? `/images/circuits/${s}.png`
    : (CIRCUIT_ALIAS[s] ? `/images/circuits/${CIRCUIT_ALIAS[s]}.png` : null);
};
const F1API = 'https://f1api.dev/api';
const OPENF1 = 'https://api.openf1.org/v1';

// Official 2026 team principal metadata (editorial, sourced from formula1.com team pages / public announcements)
const TEAM_META = {
  mercedes: { principal: 'Toto Wolff', short: 'Mercedes', logo: 'https://media.formula1.com/image/upload/c_lfill,w_320/q_auto/v1740000001/common/f1/2026/mercedes/2026mercedeslogowhite.webp', car: 'https://media.formula1.com/image/upload/c_lfill,h_224/q_auto/v1740000001/common/f1/2026/mercedes/2026mercedescarright.webp', color: '#27F4D2' },
  ferrari: { principal: 'Frédéric Vasseur', short: 'Ferrari', logo: 'https://media.formula1.com/image/upload/c_lfill,w_320/q_auto/v1740000001/common/f1/2026/ferrari/2026ferrarilogowhite.webp', car: 'https://media.formula1.com/image/upload/c_lfill,h_224/q_auto/v1740000001/common/f1/2026/ferrari/2026ferraricarright.webp', color: '#E8002D' },
  red_bull: { principal: 'Laurent Mekies', short: 'Red Bull Racing', logo: 'https://media.formula1.com/image/upload/c_lfill,w_320/q_auto/v1740000001/common/f1/2026/redbullracing/2026redbullracinglogowhite.webp', car: 'https://media.formula1.com/image/upload/c_lfill,h_224/q_auto/v1740000001/common/f1/2026/redbullracing/2026redbullracingcarright.webp', color: '#3671C6' },
  mclaren: { principal: 'Andrea Stella', short: 'McLaren', logo: 'https://media.formula1.com/image/upload/c_lfill,w_320/q_auto/v1740000001/common/f1/2026/mclaren/2026mclarenlogowhite.webp', car: 'https://media.formula1.com/image/upload/c_lfill,h_224/q_auto/v1740000001/common/f1/2026/mclaren/2026mclarencarright.webp', color: '#FF8000' },
  racingbulls: { principal: 'Alan Permane', short: 'Racing Bulls', logo: 'https://media.formula1.com/image/upload/c_lfill,w_320/q_auto/v1740000001/common/f1/2026/racingbulls/2026racingbullslogowhite.webp', car: 'https://media.formula1.com/image/upload/c_lfill,h_224/q_auto/v1740000001/common/f1/2026/racingbulls/2026racingbullscarright.webp', color: '#6692FF' },
  alpine: { principal: 'Flavio Briatore', short: 'Alpine', logo: 'https://media.formula1.com/image/upload/c_lfill,w_320/q_auto/v1740000001/common/f1/2026/alpine/2026alpinelogowhite.webp', car: 'https://media.formula1.com/image/upload/c_lfill,h_224/q_auto/v1740000001/common/f1/2026/alpine/2026alpinecarright.webp', color: '#00A1E8' },
  haas: { principal: 'Ayao Komatsu', short: 'Haas F1 Team', logo: 'https://media.formula1.com/image/upload/c_lfill,w_320/q_auto/v1740000001/common/f1/2026/haasf1team/2026haasf1teamlogowhite.webp', car: 'https://media.formula1.com/image/upload/c_lfill,h_224/q_auto/v1740000001/common/f1/2026/haasf1team/2026haasf1teamcarright.webp', color: '#B6BABD' },
  audi: { principal: 'Jonathan Wheatley', short: 'Audi', logo: 'https://media.formula1.com/image/upload/c_lfill,w_320/q_auto/v1740000001/common/f1/2026/audi/2026audilogowhite.webp', car: 'https://media.formula1.com/image/upload/c_lfill,h_224/q_auto/v1740000001/common/f1/2026/audi/2026audicarright.webp', color: '#F50537' },
  williams: { principal: 'James Vowles', short: 'Williams', logo: 'https://media.formula1.com/image/upload/c_lfill,w_320/q_auto/v1740000001/common/f1/2026/williams/2026williamslogowhite.webp', car: 'https://media.formula1.com/image/upload/c_lfill,h_224/q_auto/v1740000001/common/f1/2026/williams/2026williamscarright.webp', color: '#64C4FF' },
  aston_martin: { principal: 'Andy Cowell', short: 'Aston Martin', logo: 'https://media.formula1.com/image/upload/c_lfill,w_320/q_auto/v1740000001/common/f1/2026/astonmartin/2026astonmartinlogowhite.webp', car: 'https://media.formula1.com/image/upload/c_lfill,h_224/q_auto/v1740000001/common/f1/2026/astonmartin/2026astonmartincarright.webp', color: '#229971' },
  cadillac: { principal: 'Graeme Lowdon', short: 'Cadillac', logo: 'https://media.formula1.com/image/upload/c_lfill,w_320/q_auto/v1740000001/common/f1/2026/cadillac/2026cadillaclogowhite.webp', car: 'https://media.formula1.com/image/upload/c_lfill,h_224/q_auto/v1740000001/common/f1/2026/cadillac/2026cadillaccarright.webp', color: '#C4A35A' },
  rb: { principal: 'Alan Permane', short: 'Racing Bulls', logo: 'https://media.formula1.com/image/upload/c_lfill,w_320/q_auto/v1740000001/common/f1/2026/racingbulls/2026racingbullslogowhite.webp', car: 'https://media.formula1.com/image/upload/c_lfill,h_224/q_auto/v1740000001/common/f1/2026/racingbulls/2026racingbullscarright.webp', color: '#6692FF' },
};

const NAT_FLAG = {
  'Great Britain': '🇬🇧', Italy: '🇮🇹', Netherlands: '🇳🇱', Monaco: '🇲🇨', Australia: '🇦🇺',
  France: '🇫🇷', 'New Zealand': '🇳🇿', Argentina: '🇦🇷', Germany: '🇩🇪', Spain: '🇪🇸',
  Thailand: '🇹🇭', Japan: '🇯🇵', Canada: '🇨🇦', Finland: '🇫🇮', Mexico: '🇲🇽', Brazil: '🇧🇷',
  Austria: '🇦🇹', 'United States': '🇺🇸', Denmark: '🇩🇰', China: '🇨🇳', 'South Africa': '🇿🇦',
};
const COUNTRY_FLAG = {
  AUS: '🇦🇺', CHN: '🇨🇳', JPN: '🇯🇵', BRN: '🇧🇭', SAU: '🇸🇦', MIA: '🇺🇸', CAN: '🇨🇦',
  MON: '🇲🇨', ESP: '🇪🇸', AUT: '🇦🇹', GBR: '🇬🇧', HUN: '🇭🇺', BEL: '🇧🇪', ITA: '🇮🇹',
  NED: '🇳🇱', AZE: '🇦🇿', SIN: '🇸🇬', USA: '🇺🇸', MEX: '🇲🇽', BRA: '🇧🇷', QAT: '🇶🇦',
  UAE: '🇦🇪', FRA: '🇫🇷', KOR: '🇰🇷', POR: '🇵🇹', TUR: '🇹🇷', RUS: '🇷🇺', MAL: '🇲🇾',
  GER: '🇩🇪', MAR: '🇲🇦', VIE: '🇻🇳', THA: '🇹🇭', ARG: '🇦🇷', IRL: '🇮🇪', SWE: '🇸🇪',
};

console.log('=== FORMULA 1 VERIFIED DATA BUILDER ===\n');

// ---------- 1. Download hero & news photography from official F1 media ----------
const HERO_ASSETS = {
  'hero-main.webp': 'https://media.formula1.com/image/upload/t_16by9Centre/c_fit,w_1584/q_auto/v1740000001/fom-website/2026/2027%20Calendar/GettyImages-2277837754.webp',
  'hero-italy.webp': 'https://media.formula1.com/image/upload/t_16by9North/c_fit,w_1584/q_auto/v1740000001/trackside-images/2026/F1_Grand_Prix_of_Italy/2293801891.webp',
  'hero-vegas.webp': 'https://media.formula1.com/image/upload/t_16by9Centre/c_fit,w_448,h_448/q_auto/v1740000001/trackside-images/2026/F1_Grand_Prix_of_Las_Vegas/2306297114.webp',
  'hero-ferrari.webp': 'https://media.formula1.com/image/upload/t_16by9Centre/c_fit,w_1584/q_auto/v1740000001/fom-website/2026/Ferrari/20261216_SF_MEDIA_LUNCH_PITSTOP_AEREA_JH_-07475.webp',
  'hero-britain.webp': 'https://media.formula1.com/image/upload/t_16by9South/c_fit,w_1584/q_auto/v1740000001/trackside-images/2026/F1_Grand_Prix_of_Great_Britain___Sprint__Qualifying/2284609937.webp',
  'hero-hungary.webp': 'https://media.formula1.com/image/upload/t_16by9North/c_fit,w_1584/q_auto/v1740000001/trackside-images/2026/F1_Grand_Prix_of_Hungary___Previews/2287336441.webp',
  'hero-mexico.webp': 'https://media.formula1.com/image/upload/t_16by9North/c_fit,w_1584/q_auto/v1740000001/trackside-images/2026/F1_Grand_Prix_of_Mexico___Qualifying/2302872296.webp',
  'hero-russell.webp': 'https://media.formula1.com/image/upload/t_16by9North/c_fit,w_1584/q_auto/v1740000001/fom-website/2026/Miscellaneous/RussellAbuDhabiPostSeason.webp',
};
console.log('Downloading official hero photography...');
for (const [name, url] of Object.entries(HERO_ASSETS)) {
  await download(url, path.join(IMG_DIR, 'hero', name));
}

// ---------- 2. Download team logos & car renders ----------
console.log('Downloading official 2026 team logos & cars...');
for (const [teamId, meta] of Object.entries(TEAM_META)) {
  meta.localLogo = await download(meta.logo, path.join(IMG_DIR, 'teams', `${teamId}.webp`));
  meta.localCar = await download(meta.car, path.join(IMG_DIR, 'cars', `${teamId}.webp`));
}

// ---------- 3. OpenF1 sessions & meetings (2026 + 2027 calendar) ----------
console.log('Fetching OpenF1 sessions/meetings...');
const of1Sessions2026 = (await getJson(`${OPENF1}/sessions?year=2026`, { cacheKey: 'of1_sessions_2026' })) || [];
const of1Meetings2026 = (await getJson(`${OPENF1}/meetings?year=2026`, { cacheKey: 'of1_meetings_2026' })) || [];
const of1Sessions2027 = (await getJson(`${OPENF1}/sessions?year=2027`, { cacheKey: 'of1_sessions_2027' })) || [];
const of1Meetings2027 = (await getJson(`${OPENF1}/meetings?year=2027`, { cacheKey: 'of1_meetings_2027' })) || [];
const latestSession = (await getJson(`${OPENF1}/sessions?session_key=latest`, { cacheKey: 'of1_latest_session', ttl: 60 * 1000 })) || [];

// Download circuit maps & country flags referenced by OpenF1
const assetUrls = new Map();
for (const m of [...of1Meetings2026, ...of1Meetings2027]) {
  if (m.circuit_image) assetUrls.set(`circuits/${slug(m.circuit_short_name)}.png`, m.circuit_image);
  if (m.country_flag) assetUrls.set(`flags/${m.country_code}.png`, m.country_flag);
}
console.log(`Downloading ${assetUrls.size} circuit maps & flags...`);
const circuitImageMap = new Map();
for (const [rel, url] of assetUrls) {
  const local = await download(url, path.join(IMG_DIR, rel));
  if (local && rel.startsWith('circuits/')) circuitImageMap.set(path.basename(rel, '.png'), local);
}

// ---------- 4. OpenF1 2026 driver roster & headshots ----------
const lastRaceSession = of1Sessions2026.filter((s) => s.session_name === 'Race').at(-1);
const of1Drivers = lastRaceSession
  ? (await getJson(`${OPENF1}/drivers?session_key=${lastRaceSession.session_key}`, { cacheKey: `of1_drivers_${lastRaceSession.session_key}` })) || []
  : [];
// ---------- 4. VERIFIED OFFICIAL DRIVER PHOTO LIBRARY ----------
// Root-cause fix for wrong/duplicate driver photographs:
//   * Never guess Cloudinary asset paths. Parse the exact 2026 driver cards from
//     formula1.com/en/drivers (official driver name + exact portrait URL) and crop a
//     face-centred 720x720 square.
//   * Cross-check with OpenF1 840x840 headshots and f1api.dev 1920x1920 driver photos.
//   * Reject generic fallback images and reject ANY hash already assigned to a different
//     driver, so no driver can ever wear another driver's photograph.
console.log('\nBuilding verified official driver photo library...');
const PHOTO_DIR = path.join(IMG_DIR, 'drivers');
for (const sub of ['2026', 'headshots', 'archive']) fs.mkdirSync(path.join(PHOTO_DIR, sub), { recursive: true });

const GENERIC_HASHES = new Set();
for (const fallbackUrl of [
  'https://media.formula1.com/image/upload/c_lfill,w_380/q_auto/d_common:f1:2026:fallback:driver:2026fallbackdriverright.webp',
  'https://media.formula1.com/d_driver_fallback_image.png/content/dam/fom-website/drivers/2024Drivers/fallback.jpg.img.1920.medium.jpg',
]) {
  const b = await fetchImageBytes(fallbackUrl);
  if (b) GENERIC_HASHES.add(md5(b));
}
const claimedHashes = new Map(); // md5 -> driver identity
const photoByName = new Map();   // name / surname slug -> local path
const photoByDriverId = new Map(); // f1api driverId -> local path
const archiveSeasonPhoto = new Map(); // `${year}:${driverId}` -> local path

function registerPhoto(buf, url, ownerKey, nameKeys = [], { allowOwnerReuse = false } = {}) {
  if (!buf || isGeneric(buf, url)) return null;
  const h = md5(buf);
  const dim = imageDimensions(buf);
  if (!dim || dim.w < 500 || dim.h < 500) return null;
  if (claimedHashes.has(h)) {
    if (!(allowOwnerReuse && claimedHashes.get(h) === ownerKey)) return null;
  } else claimedHashes.set(h, ownerKey);
  const local = nameKeys.length ? path.relative(PUBLIC, path.join(PHOTO_DIR, ...nameKeys)).replace(/\\/g, '/') : null;
  return { local, hash: h };
}
function isGeneric(buf, url) {
  if (!buf) return true;
  // Only the final filename signals a fallback — `d_driver_fallback_image.png` is
  // the official AEM CDN route prefix used by real driver portraits too.
  const fileName = String(url || '').split('/').pop().split('?')[0];
  if (/fallback/i.test(fileName)) return true;
  if (GENERIC_HASHES.has(md5(buf))) return true;
  const dim = imageDimensions(buf);
  return !!dim && (dim.w < 500 || dim.h < 500); // OpenF1 412x412 generic placeholder
}
function savePhoto(buf, url, subDir, fileName, ownerKey, aliases = [], opts) {
  const reg = registerPhoto(buf, url, ownerKey, [subDir, fileName], opts);
  if (!reg) return null;
  const dest = path.join(PHOTO_DIR, subDir, fileName);
  if (!fs.existsSync(dest)) fs.writeFileSync(dest, buf);
  const local = path.relative(PUBLIC, dest).replace(/\\/g, '/');
  for (const alias of aliases.filter(Boolean)) {
    if (!photoByName.has(alias)) photoByName.set(alias, local);
  }
  return local;
}

// 4a. Official 2026 face-centred driver portraits from formula1.com/en/drivers
const rosterHtml = await getText('https://www.formula1.com/en/drivers', { cacheKey: 'f1_drivers_roster_html' });
const rosterCards = rosterHtml.split(/(?=<a [^>]*data-f1rd-a7s-click="driver_card_click")/).slice(1);
const official2026 = new Map(); // slug(name) -> local path
for (const card of rosterCards) {
  const ctx = card.match(/data-f1rd-a7s-context="([^"]+)"/)?.[1]?.replace(/&quot;/g, '"');
  let name = null;
  try { name = JSON.parse(Buffer.from(ctx || '', 'base64').toString('utf8')).driverName; } catch {}
  const url = card.match(/(https:\/\/media\.formula1\.com\/image\/upload\/c_lfill,w_440[^\s"'<>\\]+\.webp)/)?.[1];
  if (!name || !url) continue;
  const faceUrl = url.replace(
    'c_lfill,w_440/q_auto/d_common:f1:2026:fallback:driver:2026fallbackdriverright.webp/',
    'c_fill,w_720,h_720,g_face/q_auto/',
  );
  const key = slug(name);
  const dest = path.join(PHOTO_DIR, '2026', `${key}.webp`);
  const buf = fs.existsSync(dest) ? fs.readFileSync(dest) : await fetchImageBytes(faceUrl);
  if (!buf) continue;
  const local = savePhoto(buf, faceUrl, '2026', `${key}.webp`, `2026:${key}`, [key]);
  if (local) official2026.set(key, local);
}
console.log(`  official 2026 portraits: ${official2026.size} verified unique`);

// 4b. OpenF1 high-resolution (840x840) headshots — independent official source
let of1Headshots = 0;
for (const d of of1Drivers) {
  const url = d.headshot_url?.replace('.transform/1col/image.png', '');
  if (!url) continue;
  const key = slug(d.full_name);
  const dest = path.join(PHOTO_DIR, 'headshots', `${key}.png`);
  const buf = fs.existsSync(dest) ? fs.readFileSync(dest) : await fetchImageBytes(url);
  if (!buf || isGeneric(buf, url)) continue;
  const reg = registerPhoto(buf, url, `of1:${key}`);
  if (!reg) continue;
  if (!fs.existsSync(dest)) fs.writeFileSync(dest, buf);
  const local = path.relative(PUBLIC, dest).replace(/\\/g, '/');
  if (!photoByName.has(key)) photoByName.set(key, local);
  of1Headshots++;
}
console.log(`  OpenF1 headshots: ${of1Headshots} verified unique`);

// 4c. f1api.dev historical driver portraits (1920x1920) per season
const archiveByDriverId = new Map();
let archiveCount = 0;
for (let y = 2021; y <= 2026; y++) {
  const dc = (await getJson(`${F1API}/${y}/drivers-championship?limit=50`, { cacheKey: `f1_dc_${y}` })) || {};
  for (const row of dc.drivers_championship || []) {
    const url = row.driver?.image;
    if (!url || /fallback\.jpg/i.test(url)) continue;
    const owner = `api:${row.driverId}`;
    const fileName = `${y}-${row.driverId}.jpg`;
    const dest = path.join(PHOTO_DIR, 'archive', fileName);
    const buf = fs.existsSync(dest) ? fs.readFileSync(dest) : await fetchImageBytes(url);
    if (!buf || isGeneric(buf, url)) continue;
    const h = md5(buf);
    const alreadyOwned = archiveByDriverId.get(row.driverId);
    if (alreadyOwned && claimedHashes.get(h) === owner) {
      archiveSeasonPhoto.set(`${y}:${row.driverId}`, alreadyOwned);
      continue;
    }
    const reg = registerPhoto(buf, url, owner, ['archive', fileName], { allowOwnerReuse: true });
    if (!reg) continue;
    if (!fs.existsSync(dest)) fs.writeFileSync(dest, buf);
    const local = path.relative(PUBLIC, dest).replace(/\\/g, '/');
    archiveSeasonPhoto.set(`${y}:${row.driverId}`, local);
    if (!archiveByDriverId.has(row.driverId)) archiveByDriverId.set(row.driverId, local);
    if (!photoByDriverId.has(row.driverId)) photoByDriverId.set(row.driverId, local);
    const full = slug(`${row.driver?.name || ''} ${row.driver?.surname || ''}`);
    if (!photoByName.has(full)) photoByName.set(full, local);
    archiveCount++;
  }
}
console.log(`  archived season portraits: ${archiveCount} unique (${archiveByDriverId.size} drivers)`);

// Link official 2026 portraits to stable f1api.dev driverIds
const dc2026 = (await getJson(`${F1API}/2026/drivers-championship?limit=50`, { cacheKey: 'f1_dc_2026' })) || {};
const NAME_ALIASES = {
  'alex-albon': 'alexander-albon',
  'andrea-kimi-antonelli': 'kimi-antonelli',
};
for (const row of dc2026.drivers_championship || []) {
  const full = slug(`${row.driver?.name || ''} ${row.driver?.surname || ''}`);
  const alias = NAME_ALIASES[full];
  const local = official2026.get(full) || official2026.get(alias) || photoByName.get(full) || photoByName.get(alias);
  // 2026 official face-cropped portraits take priority over older archive photos.
  if (local) {
    photoByDriverId.set(row.driverId, local);
    if (alias && official2026.has(alias)) photoByName.set(full, local);
  }
}
fs.writeFileSync(path.join(PHOTO_DIR, 'photo-index.json'), JSON.stringify({
  generatedAt: new Date().toISOString(),
  sources: ['https://www.formula1.com/en/drivers', `${OPENF1}/drivers`, `${F1API}/{year}/drivers-championship`],
  byDriverId: Object.fromEntries(photoByDriverId),
  byName: Object.fromEntries(photoByName),
}, null, 2));
const of1ByCode = new Map(of1Drivers.filter((x) => x.name_acronym).map((x) => [x.name_acronym.toUpperCase(), x]));

// ---------- 5. F1 API: 2026 championship, calendar, teams ----------
console.log('Fetching f1api.dev championship & calendar...');
const SEASONS = [2026, 2025, 2024, 2023, 2022];
const seasonBundles = {};

for (const year of SEASONS) {
  console.log(`\n--- Season ${year} ---`);
  const [seasonData, dc, cc, teamsData] = await Promise.all([
    getJson(`${F1API}/${year}?limit=50`, { cacheKey: `f1_season_${year}` }),
    getJson(`${F1API}/${year}/drivers-championship?limit=50`, { cacheKey: `f1_dc_${year}` }),
    getJson(`${F1API}/${year}/constructors-championship?limit=30`, { cacheKey: `f1_cc_${year}` }),
    getJson(`${F1API}/${year}/teams?limit=30`, { cacheKey: `f1_teams_${year}` }),
  ]);
  if (!seasonData || !dc) {
    console.warn(`  ! essential data missing for ${year}`);
    continue;
  }
  const of1YearSessions = year === 2026 ? of1Sessions2026 : (await getJson(`${OPENF1}/sessions?year=${year}`, { cacheKey: `of1_sessions_${year}` })) || [];
  const of1YearMeetings = year === 2026 ? of1Meetings2026 : (await getJson(`${OPENF1}/meetings?year=${year}`, { cacheKey: `of1_meetings_${year}` })) || [];

  const races = seasonData.races || [];
  const now = Date.now();
  const calendar = [];
  let raceResultsByRound = {};
  let qualiResultsByRound = {};
  let sprintResultsByRound = {};

  for (const r of races) {
    const meeting = of1YearMeetings.find((m) => m.location?.toLowerCase() === (r.circuit?.city || '').toLowerCase() && Math.abs(new Date(m.date_start) - new Date(`${r.schedule?.race?.date}T${r.schedule?.race?.time || '00:00:00Z'}`)) < 10 * 86400000)
      || of1YearMeetings.find((m) => slug(m.circuit_short_name) === slug(r.circuit?.circuitName) || slug(m.meeting_name) === slug(r.raceName?.replace(new RegExp(String(year)), '')));
    const mKey = meeting?.meeting_key;
    const mSessions = mKey ? of1YearSessions.filter((s) => s.meeting_key === mKey) : [];
    const findSession = (type) => mSessions.find((s) => s.session_name === type || s.session_type === type);
    const raceSession = findSession('Race');
    const qualiSession = findSession('Qualifying');
    const sessionDate = (obj) => (obj?.date && obj.date !== 'null') ? `${obj.date}T${obj.time || '00:00:00Z'}` : null;

    const raceDateISO = sessionDate(r.schedule?.race);
    const status = raceDateISO && new Date(raceDateISO).getTime() + 3 * 3600000 < now ? 'Completed'
      : raceDateISO && new Date(raceDateISO).getTime() > now ? 'Upcoming' : 'In Progress';

    const entry = {
      round: r.round,
      raceId: r.raceId,
      raceName: r.raceName,
      meetingName: meeting?.meeting_name || r.raceName,
      officialName: meeting?.meeting_official_name || r.raceName,
      country: r.circuit?.country || meeting?.country_name || null,
      countryCode: meeting?.country_code || null,
      countryFlag: meeting?.country_flag ? `/images/flags/${meeting.country_code}.png` : (COUNTRY_FLAG[meeting?.country_code] || null),
      location: r.circuit?.city || meeting?.location || null,
      circuitName: r.circuit?.circuitName || meeting?.circuit_short_name || null,
      circuitShortName: meeting?.circuit_short_name || r.circuit?.circuitId || null,
      circuitImage: meeting?.circuit_image ? (circuitMap(meeting.circuit_short_name) || circuitMap(r.circuit?.circuitId)) : circuitMap(r.circuit?.circuitId),
      circuitLength: r.circuit?.circuitLength || null,
      corners: r.circuit?.corners || null,
      lapRecord: r.circuit?.lapRecord || null,
      laps: r.laps || null,
      date: raceDateISO,
      status,
      sessions: {
        fp1: { name: 'Practice 1', date: sessionDate(r.schedule?.fp1) || findSession('Practice 1')?.date_start || null },
        fp2: { name: 'Practice 2', date: sessionDate(r.schedule?.fp2) || findSession('Practice 2')?.date_start || null },
        fp3: { name: 'Practice 3', date: sessionDate(r.schedule?.fp3) || findSession('Practice 3')?.date_start || null },
        qualifying: { name: 'Qualifying', date: sessionDate(r.schedule?.qualy) || qualiSession?.date_start || null },
        sprintQualifying: { name: 'Sprint Qualifying', date: sessionDate(r.schedule?.sprintQualy) || null },
        sprintRace: { name: 'Sprint Race', date: sessionDate(r.schedule?.sprintRace) || null },
        race: { name: 'Race', date: raceDateISO || raceSession?.date_start || null },
      },
      openF1RaceSessionKey: raceSession?.session_key || null,
      openF1QualiSessionKey: qualiSession?.session_key || null,
      winner: r.winner ? {
        driverId: r.winner.driverId,
        name: `${r.winner.name} ${r.winner.surname}`,
        shortName: r.winner.shortName,
        number: r.winner.number,
        teamId: r.teamWinner?.teamId || null,
        teamName: r.teamWinner?.teamName || null,
      } : null,
      fastLap: r.fast_lap?.fast_lap || null,
    };
    calendar.push(entry);

    // Fetch full race classification & qualifying for 2026 (for podiums, poles, position change, analytics)
    if (year === 2026 && status === 'Completed') {
      const [raceRes, qualiRes] = await Promise.all([
        getJson(`${F1API}/${year}/${r.round}/race?limit=30`, { cacheKey: `f1_race_${year}_${r.round}` }),
        getJson(`${F1API}/${year}/${r.round}/qualy?limit=30`, { cacheKey: `f1_qualy_${year}_${r.round}` }),
      ]);
      const results = raceRes?.races?.results || [];
      const qResults = qualiRes?.races?.results || [];
      raceResultsByRound[r.round] = results.map((x) => ({
        position: x.position, driverId: x.driverId, teamId: x.teamId,
        points: x.points, gridPosition: x.gridPosition, time: x.time,
        fastLap: x.fastLap, retired: x.retired,
        name: x.driver ? `${x.driver.name} ${x.driver.surname}` : x.driverId,
        shortName: x.driver?.shortName || null, number: x.driver?.number || null,
        nationality: x.driver?.nationality || null,
      }));
      qualiResultsByRound[r.round] = qResults.map((x) => ({
        gridPosition: x.gridPosition, driverId: x.driverId, teamId: x.teamId,
        q1: x.q1, q2: x.q2, q3: x.q3,
        name: x.driver ? `${x.driver.name} ${x.driver.surname}` : x.driverId,
      }));
    }
    if (year < 2026) await sleep(120);
  }

  // Compute podiums / poles / wins / position change from REAL race & qualifying results (2026)
  const stats = {};
  const prevStandings = new Map();
  if (year < 2026) {
    const prev = await getJson(`${F1API}/${year - 1}/drivers-championship?limit=50`, { cacheKey: `f1_dc_${year - 1}` });
    (prev?.drivers_championship || []).forEach((d) => prevStandings.set(d.driverId, d.position));
  }
  const completed = calendar.filter((r) => r.status === 'Completed');
  for (const race of completed) {
    const res = raceResultsByRound[race.round] || [];
    for (const row of res) {
      if (!row.driverId) continue;
      stats[row.driverId] ||= { podiums: 0, wins: 0, poles: 0, pointFinishes: 0, bestFinish: null, finishes: [] };
      const s = stats[row.driverId];
      if (row.position === 1) s.wins++;
      if (row.position && row.position <= 3) s.podiums++;
      if (row.points > 0) s.pointFinishes++;
      if (row.position) {
        s.bestFinish = s.bestFinish ? Math.min(s.bestFinish, row.position) : row.position;
        s.finishes.push({ round: race.round, raceName: race.raceName, position: row.position, points: row.points });
      }
    }
    const poles = (qualiResultsByRound[race.round] || []).filter((x) => x.gridPosition === 1);
    for (const p of poles) {
      stats[p.driverId] ||= { podiums: 0, wins: 0, poles: 0, pointFinishes: 0, bestFinish: null, finishes: [] };
      stats[p.driverId].poles++;
    }
  }

  // Position change: compare current standings to standings after penultimate round (latest race delta)
  const roundBeforeLast = completed.length > 1 ? completed[completed.length - 2].round : null;
  const pointsBeforeLast = {};
  if (roundBeforeLast) {
    let accum = {};
    for (const race of completed.filter((r) => r.round <= roundBeforeLast)) {
      for (const row of (raceResultsByRound[race.round] || [])) {
        if (row.driverId && row.points > 0) accum[row.driverId] = (accum[row.driverId] || 0) + row.points;
      }
    }
    const sorted = Object.entries(accum).sort((a, b) => b[1] - a[1]);
    sorted.forEach(([id], idx) => { pointsBeforeLast[id] = idx + 1; });
  }

  const of1ByNumber = new Map(of1Drivers.filter((x) => x.driver_number).map((x) => [x.driver_number, x]));
  const matchOf1 = (d, row) => {
    if (row?.driverId && d.shortName && row.driverId.toLowerCase().includes(d.shortName.toLowerCase())) {
      const byCode = of1ByCode.get(d.shortName.toUpperCase());
      if (byCode) return byCode;
    }
    if (d.number && of1ByNumber.has(Number(d.number))) return of1ByNumber.get(Number(d.number));
    const full = slug(`${d.name} ${d.surname}`);
    return of1Drivers.find((x) => slug(x.full_name) === full)
      || of1Drivers.find((x) => slug(x.last_name) === slug(d.surname))
      || null;
  };

  const driverStandings = await Promise.all((dc.drivers_championship || []).map(async (row) => {
    const d = row.driver || {};
    const of1 = year === 2026 ? matchOf1(d, row) : null;
    const s = stats[row.driverId] || { podiums: 0, wins: 0, poles: 0, pointFinishes: 0, bestFinish: null, finishes: [] };
    const apiFullName = slug(`${d.name || ''} ${d.surname || ''}`);
    const of1FullName = of1 ? slug(of1.full_name) : null;
    // Exact identity only (driverId or full name) — never match by surname or code alone.
    const apiAlias = NAME_ALIASES[apiFullName];
    const image = (year === 2026
      ? official2026.get(of1FullName) || official2026.get(apiFullName) || official2026.get(apiAlias)
        || photoByDriverId.get(row.driverId) || photoByName.get(of1FullName) || photoByName.get(apiFullName)
      : archiveSeasonPhoto.get(`${year}:${row.driverId}`) || archiveByDriverId.get(row.driverId)
        || photoByName.get(apiFullName) || photoByName.get(apiAlias)
    ) || null;
    const prevRank = roundBeforeLast
      ? (pointsBeforeLast[row.driverId] || (row.points > 0 ? 99 : row.position))
      : (prevStandings.get(row.driverId) || row.position);
    return {
      position: row.position,
      previousPosition: prevRank,
      change: prevRank - row.position,
      driverId: row.driverId,
      name: of1 ? `${of1.first_name} ${of1.last_name}` : `${d.name} ${d.surname}`,
      shortName: of1?.name_acronym || d.shortName || null,
      number: of1?.driver_number ?? d.number ?? null,
      nationality: d.nationality || null,
      flag: NAT_FLAG[d.nationality] || null,
      birthday: d.birthday || null,
      image,
      wikipedia: d.url || null,
      teamId: row.teamId,
      teamName: row.team?.teamName || of1?.team_name || null,
      teamColour: TEAM_META[teamKey(row.teamId)]?.color || (of1?.team_colour ? `#${of1.team_colour}` : '#E8002D'),
      points: row.points,
      wins: row.wins ?? s.wins,
      podiums: s.podiums,
      poles: s.poles,
      pointFinishes: s.pointFinishes,
      bestFinish: s.bestFinish,
      finishes: s.finishes,
    };
  })).then((rows) => rows.sort((a, b) => b.points - a.points || a.position - b.position));

  const constructorStats = {};
  for (const [round, res] of Object.entries(raceResultsByRound)) {
    for (const row of res) {
      if (!row.teamId) continue;
      constructorStats[row.teamId] ||= { podiums: 0, wins: 0 };
      if (row.position === 1) constructorStats[row.teamId].wins++;
      if (row.position && row.position <= 3) constructorStats[row.teamId].podiums++;
    }
  }
  const constructorStandings = (cc?.constructors_championship || []).map((row, idx) => {
    const meta = TEAM_META[teamKey(row.teamId)] || {};
    return {
      position: row.position ?? idx + 1,
      teamId: row.teamId,
      teamName: row.team?.teamName || meta.short || row.teamId,
      shortName: meta.short || row.team?.teamName || row.teamId,
      country: row.team?.country || row.team?.nationality || null,
      principal: meta.principal || null,
      color: meta.color || '#E8002D',
      logo: meta.localLogo || null,
      car: meta.localCar || null,
      firstAppearance: row.team?.firstAppearance || null,
      constructorsChampionships: row.team?.constructorsChampionships || 0,
      driversChampionships: row.team?.driversChampionships || 0,
      points: row.points,
      wins: row.wins ?? constructorStats[row.teamId]?.wins ?? 0,
      podiums: constructorStats[row.teamId]?.podiums ?? 0,
      wikipedia: row.team?.url || null,
    };
  }).sort((a, b) => b.points - a.points || a.position - b.position);

  const teams = (teamsData?.teams || []).map((t) => {
    const standing = constructorStandings.find((c) => c.teamId === t.teamId) || {};
    return {
      ...standing,
      teamId: t.teamId,
      teamName: t.teamName,
      teamNationality: t.teamNationality,
      drivers: driverStandings.filter((d) => d.teamId === t.teamId).map((d) => ({
        driverId: d.driverId, name: d.name, shortName: d.shortName, number: d.number,
        image: d.image, points: d.points, position: d.position, wins: d.wins, flag: d.flag,
      })),
    };
  });

  const latestCompleted = completed.at(-1) || null;
  const latestResults = latestCompleted ? (raceResultsByRound[latestCompleted.round] || []) : [];
  const latestQualifying = latestCompleted ? (qualiResultsByRound[latestCompleted.round] || []) : [];
  const latestRace = latestCompleted ? { ...latestCompleted, results: latestResults, qualifying: latestQualifying } : null;

  seasonBundles[year] = {
    season: year,
    generatedAt: new Date().toISOString(),
    sources: {
      standings: `${F1API}/${year}/drivers-championship`,
      calendar: `${F1API}/${year}`,
      sessionsTiming: `${OPENF1}/sessions?year=${year}`,
      rosterPhotos: `${OPENF1}/drivers?session_key=${lastRaceSession?.session_key}`,
    },
    calendar,
    driverStandings,
    constructorStandings,
    teams,
    drivers: driverStandings,
    latestRace,
    raceResultsByRound: year === 2026 ? raceResultsByRound : undefined,
    qualiResultsByRound: year === 2026 ? qualiResultsByRound : undefined,
    openF1LatestRaceSessionKey: lastRaceSession?.session_key || null,
  };

  fs.writeFileSync(path.join(DATA_DIR, `season-${year}.json`), JSON.stringify(seasonBundles[year]));
  console.log(`  saved season-${year}.json (${calendar.length} races, ${driverStandings.length} drivers, ${constructorStandings.length} teams)`);
}

// ---------- 6. Next race & 2027 calendar from OpenF1 ----------
const upcoming2027 = of1Meetings2027
  .filter((m) => !/testing/i.test(m.meeting_name || ''))
  .sort((a, b) => new Date(a.date_start) - new Date(b.date_start));
const nextMeeting = upcoming2027.find((m) => new Date(m.date_start) > Date.now()) || upcoming2027[0] || null;
const nextSessions = nextMeeting ? of1Sessions2027.filter((s) => s.meeting_key === nextMeeting.meeting_key) : [];
const nextRace = nextMeeting ? {
  season: 2027,
  meetingKey: nextMeeting.meeting_key,
  raceName: nextMeeting.meeting_name,
  officialName: nextMeeting.meeting_official_name,
  country: nextMeeting.country_name,
  countryCode: nextMeeting.country_code,
  countryFlag: nextMeeting.country_flag ? `/images/flags/${nextMeeting.country_code}.png` : null,
  location: nextMeeting.location,
  circuitName: nextMeeting.circuit_short_name,
  circuitImage: nextMeeting.circuit_image ? `/images/circuits/${slug(nextMeeting.circuit_short_name)}.png` : null,
  sessions: Object.fromEntries(nextSessions.map((s) => [s.session_name, s.date_start])),
  dateStart: nextMeeting.date_start,
  dateEnd: nextMeeting.date_end,
} : null;

// ---------- 7. Historical winners by season (2000-2026) from f1api.dev ----------
console.log('\nFetching historical race winners (2000-2026)...');
const historicalWinners = {};
for (let y = 2026; y >= 2000; y--) {
  const s = y === 2026 ? (await getJson(`${F1API}/2026?limit=50`, { cacheKey: 'f1_season_2026' }))
    : await getJson(`${F1API}/${y}?limit=50`, { cacheKey: `f1_season_${y}` });
  historicalWinners[y] = (s?.races || [])
    .filter((r) => r.winner)
    .map((r) => ({
      round: r.round, raceId: r.raceId, raceName: r.raceName,
      country: r.circuit?.country, circuitName: r.circuit?.circuitName,
      date: `${r.schedule?.race?.date || ''}T${r.schedule?.race?.time || ''}`,
      winnerId: r.winner.driverId,
      winnerName: `${r.winner.name} ${r.winner.surname}`,
      winnerNumber: r.winner.number,
      winnerShort: r.winner.shortName,
      teamId: r.teamWinner?.teamId,
      teamName: r.teamWinner?.teamName,
      teamLogo: TEAM_META[teamKey(r.teamWinner?.teamId)]?.localLogo || null,
      driverImage: photoByDriverId.get(r.winner.driverId)
        || photoByName.get(slug(`${r.winner.name || ''} ${r.winner.surname || ''}`))
        || null,
    }));
  await sleep(100);
}
// 7b. f1api.dev only publishes race winners for 2024+. Backfill 2000-2023 from
// Jolpica/Ergast (official-classification archive), paginating 100 results at a time.
const JOLPICA = 'https://api.jolpi.ca/ergast/f1';
for (let y = 2023; y >= 2000; y--) {
  // Always merge cached Jolpica pages — idempotent and fills any pages missed on an earlier run.
  const raceMap = new Map(historicalWinners[y].map((w) => [Number(w.round), w]));
  let offset = 0;
  let total = 0;
  for (let page = 0; page < 10; page++) {
    const url = `${JOLPICA}/${y}/results.json?limit=100&offset=${offset}`;
    const data = await getJson(url, { cacheKey: `jolpica_results_${y}_${offset}`, ttl: 30 * 24 * 3600 * 1000 });
    const races = data?.MRData?.RaceTable?.Races || [];
    total = Number(data?.MRData?.total || 0);
    for (const r of races) {
      const winner = (r.Results || []).find((x) => x.position === '1');
      if (!winner) continue;
      raceMap.set(Number(r.round), {
        round: Number(r.round),
        raceId: `${r.raceName}_${y}`,
        raceName: r.raceName,
        country: r.Circuit?.Location?.country,
        circuitName: r.Circuit?.circuitName,
        date: `${r.date || ''}${r.time ? `T${r.time}` : ''}`,
        winnerId: winner.Driver?.driverId,
        winnerName: `${winner.Driver?.givenName || ''} ${winner.Driver?.familyName || ''}`.trim(),
        winnerNumber: Number(winner.Driver?.permanentNumber) || null,
        winnerShort: winner.Driver?.code,
        teamId: winner.Constructor?.constructorId,
        teamName: winner.Constructor?.name,
        teamLogo: TEAM_META[teamKey(winner.Constructor?.constructorId)]?.localLogo || null,
        driverImage: photoByDriverId.get(winner.Driver?.driverId)
          || photoByName.get(slug(`${winner.Driver?.givenName || ''} ${winner.Driver?.familyName || ''}`))
          || null,
        podium: (r.Results || []).filter((x) => ['1', '2', '3'].includes(x.position)).map((x) => ({
          position: Number(x.position),
          driverId: x.Driver?.driverId,
          name: `${x.Driver?.givenName || ''} ${x.Driver?.familyName || ''}`.trim(),
          teamId: x.Constructor?.constructorId,
          teamName: x.Constructor?.name,
        })),
      });
    }
    offset += 100;
    if (offset >= total || !races.length) break;
    await sleep(350);
  }
  historicalWinners[y] = [...raceMap.values()].sort((a, b) => a.round - b.round);
  console.log(`  Jolpica ${y}: ${historicalWinners[y].length} winners`);
  await sleep(350);
}
fs.writeFileSync(path.join(DATA_DIR, 'historical-winners.json'), JSON.stringify({
  generatedAt: new Date().toISOString(), source: F1API, archiveSource: JOLPICA, seasons: historicalWinners,
}));

// ---------- 8. Official F1 news RSS ----------
console.log('Fetching official F1 news RSS...');
const rssXml = await (async () => {
  const file = path.join(CACHE, 'f1_news_rss.xml');
  try {
    const res = await fetch('https://www.formula1.com/en/latest/all.xml', { signal: AbortSignal.timeout(20000) });
    if (res.ok) {
      const text = await res.text();
      fs.writeFileSync(file, text);
      return text;
    }
  } catch {}
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
})();
const news = [];
for (const m of rssXml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
  const block = m[1];
  const get = (tag) => (block.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, 'i'))?.[1] || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, '').trim();
  const title = get('title');
  if (!title) continue;
  news.push({
    title,
    link: get('link'),
    pubDate: get('pubDate'),
    description: get('description').slice(0, 260),
  });
}
fs.writeFileSync(path.join(DATA_DIR, 'news.json'), JSON.stringify({
  generatedAt: new Date().toISOString(), source: 'https://www.formula1.com/en/latest/all.xml', items: news.slice(0, 12),
}));

// ---------- 8b. Compact real OpenF1 timing & telemetry replay (last completed session) ----------
console.log('Fetching compact OpenF1 timing replay...');
const replaySessionKey = lastRaceSession?.session_key;
let timingReplay = null;
if (replaySessionKey) {
  const k = replaySessionKey;
  await sleep(400);
  const [pos, laps, pit, stints, weather, carData] = await Promise.all([
    getJson(`${OPENF1}/position?session_key=${k}`, { cacheKey: `of1_pos_${k}`, ttl: 3600000 }),
    getJson(`${OPENF1}/laps?session_key=${k}`, { cacheKey: `of1_laps_${k}`, ttl: 3600000 }),
    getJson(`${OPENF1}/pit?session_key=${k}`, { cacheKey: `of1_pit_${k}`, ttl: 3600000 }),
    getJson(`${OPENF1}/stints?session_key=${k}`, { cacheKey: `of1_stints_${k}`, ttl: 3600000 }),
    getJson(`${OPENF1}/weather?session_key=${k}`, { cacheKey: `of1_weather_${k}`, ttl: 3600000 }),
    getJson(`${OPENF1}/car_data?session_key=${k}&date>2026-12-06T13:40:00&date<2026-12-06T13:41:00`, { cacheKey: `of1_car_${k}`, ttl: 3600000 }),
  ]);
  // Last position per driver
  const lastPos = new Map();
  for (const p of (pos || [])) lastPos.set(p.driver_number, { position: p.position, date: p.date });
  // Best lap + sector times per driver
  const bestLap = new Map();
  const lapCount = new Map();
  for (const l of (laps || [])) {
    lapCount.set(l.driver_number, (lapCount.get(l.driver_number) || 0) + 1);
    if (l.lap_duration && (!bestLap.has(l.driver_number) || l.lap_duration < bestLap.get(l.driver_number).lap_duration)) {
      bestLap.set(l.driver_number, {
        lap_number: l.lap_number, lap_duration: l.lap_duration,
        sector1: l.duration_sector_1, sector2: l.duration_sector_2, sector3: l.duration_sector_3,
        is_personal_best: l.is_personal_best,
        date: l.date_start,
      });
    }
  }
  // Telemetry summary per driver from real car_data sample window
  const speedStats = new Map();
  const trace = [];
  let traceCounter = 0;
  for (const c of (carData || [])) {
    if (typeof c.speed !== 'number') continue;
    const s = speedStats.get(c.driver_number) || { max: 0, sum: 0, n: 0, gear: 0, drs: 0 };
    s.max = Math.max(s.max, c.speed); s.sum += c.speed; s.n++;
    if (c.n_gear > s.gear) s.gear = c.n_gear;
    if (c.drs) s.drs++;
    speedStats.set(c.driver_number, s);
    if (c.driver_number === 1 && traceCounter++ % 4 === 0 && trace.length < 60) {
      trace.push({ t: c.date.slice(11, 19), speed: c.speed, rpm: c.rpm, gear: c.n_gear, throttle: c.throttle, brake: c.brake });
    }
  }
  const telemetrySpeed = Object.fromEntries([...speedStats.entries()].map(([num, s]) => [num, {
    maxSpeed: s.max, avgSpeed: s.n ? Math.round(s.sum / s.n) : null, topGear: s.gear, drsSamples: s.drs,
  }]));
  timingReplay = {
    sessionKey: k,
    capturedAt: new Date().toISOString(),
    source: `${OPENF1}/position,laps,pit,stints,weather,car_data?session_key=${k}`,
    label: 'LAST SESSION TELEMETRY REPLAY (NOT LIVE)',
    positions: [...lastPos.entries()].sort((a, b) => a[1].position - b[1].position).map(([num, v]) => ({ driver_number: num, position: v.position, date: v.date })),
    lapCount: Object.fromEntries(lapCount),
    bestLaps: Object.fromEntries(bestLap),
    laps: (laps || []).slice(-600).map((l) => ({ driver_number: l.driver_number, lap_number: l.lap_number, lap_duration: l.lap_duration, sector1: l.duration_sector_1, sector2: l.duration_sector_2, sector3: l.duration_sector_3, date_start: l.date_start })),
    pitStops: (pit || []).map((p) => ({ driver_number: p.driver_number, lap_number: p.lap_number, pit_duration: p.pit_duration, date: p.date })),
    stints: (stints || []).map((s) => ({ driver_number: s.driver_number, stint_number: s.stint_number, compound: s.compound, lap_start: s.lap_start, lap_end: s.lap_end, tyre_age_at_start: s.tyre_age_at_start })),
    weather: (weather || []).slice(-4).map((w) => ({ date: w.date, air_temperature: w.air_temperature, track_temperature: w.track_temperature, humidity: w.humidity, pressure: w.pressure, rainfall: w.rainfall, wind_speed: w.wind_speed, wind_direction: w.wind_direction })),
    telemetrySpeed,
    speedTraceSample: trace,
  };
  fs.writeFileSync(path.join(DATA_DIR, 'timing-replay.json'), JSON.stringify(timingReplay));
  console.log(`  timing replay: ${timingReplay.positions.length} positions, ${timingReplay.bestLaps ? Object.keys(timingReplay.bestLaps).length : 0} best laps, ${timingReplay.pitStops.length} pit stops`);
}

// ---------- 9. Global meta ----------
const meta = {
  generatedAt: new Date().toISOString(),
  availableSeasons: Object.keys(seasonBundles).map(Number).sort((a, b) => b - a),
  nextRace,
  latestSession: latestSession[0] || null,
  liveTimingSnapshotSessionKey: lastRaceSession?.session_key || null,
  sources: {
    openf1: OPENF1,
    standings: F1API,
    news: 'https://www.formula1.com/en/latest/all.xml',
    media: 'https://media.formula1.com',
  },
  teamMeta: Object.fromEntries(Object.entries(TEAM_META).map(([k, v]) => [k, {
    principal: v.principal, short: v.short, color: v.color,
    logo: v.localLogo, car: v.localCar,
  }])),
};
fs.writeFileSync(path.join(DATA_DIR, 'meta.json'), JSON.stringify(meta, null, 2));

console.log('\n=== BUILD COMPLETE ===');
console.log(`Next race: ${nextRace?.raceName} (${nextRace?.dateStart})`);
console.log(`News items: ${news.length}`);
console.log(`Historical winner seasons: ${Object.keys(historicalWinners).length}`);
