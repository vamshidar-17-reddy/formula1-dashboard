const BASE = import.meta.env.BASE_URL || '/';

export function asset(path) {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  return `${BASE}${String(path).replace(/^\/+/, '')}`;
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
