const BASE = import.meta.env.BASE_URL || '/';

export function asset(path) {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const clean = String(path).replace(/^\/+/, '');
  // Paths resolved by asset() earlier (e.g. HERO, FALLBACK_DRIVER) must not get BASE twice.
  const baseSeg = BASE.replace(/^\/+|\/+$/g, '');
  if (baseSeg && clean.startsWith(`${baseSeg}/`)) {
    return `${BASE}${clean.slice(baseSeg.length + 1)}`;
  }
  return `${BASE}${clean}`;
}

export const FALLBACK_DRIVER = asset('images/drivers/fallback-driver.svg');

export const HERO = {
  main: asset('images/hero/hero-main.webp'),
  italy: asset('images/hero/hero-italy.webp'),
  vegas: asset('images/hero/hero-vegas.webp'),
  ferrari: asset('images/hero/hero-ferrari.webp'),
  britain: asset('images/hero/hero-britain.webp'),
  hungary: asset('images/hero/hero-hungary.webp'),
  mexico: asset('images/hero/hero-mexico.webp'),
  russell: asset('images/hero/hero-russell.webp'),
};
