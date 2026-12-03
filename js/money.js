// Валюти, форматування сум і курси НБУ
import { locale } from './i18n.js';

export const CURRENCIES = ['UAH', 'USD', 'EUR'];
const SYMBOL = { UAH: '₴', USD: '$', EUR: '€' };

// Запасні курси — лише якщо НБУ недоступний і в браузері ще немає збереженого курсу
const FALLBACK = { UAH: 1, USD: 45.3, EUR: 49.06, date: null, fallback: true };

const NBU = 'https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange';
const CACHE_PREFIX = 'mh_rates_';

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function fmt(amount, cur, opts = {}) {
  const v = Number(amount) || 0;
  const digits = opts.digits ?? (Math.abs(v) >= 1000 || Number.isInteger(v) ? 0 : 2);
  const s = new Intl.NumberFormat(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
  if (!cur) return s;
  return cur === 'UAH' ? `${s} ${SYMBOL.UAH}` : `${SYMBOL[cur]}${s}`;
}

export function fmtCompact(v) {
  return new Intl.NumberFormat(locale(), { notation: 'compact', maximumFractionDigits: 1 }).format(v);
}

export function fmtDate(iso, opts = { day: '2-digit', month: '2-digit', year: 'numeric' }) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat(locale(), opts).format(new Date(y, m - 1, d));
}

/** Перевести суму з однієї валюти в іншу за курсами rates (гривень за 1 одиницю) */
export function convert(amount, from, to, rates) {
  if (from === to) return amount;
  const r = rates || FALLBACK;
  const uah = amount * (from === 'UAH' ? 1 : r[from]);
  return to === 'UAH' ? uah : uah / r[to];
}

export function round2(v) { return Math.round(v * 100) / 100; }

function readCache(key) {
  try { return JSON.parse(localStorage.getItem(CACHE_PREFIX + key)); } catch { return null; }
}
function writeCache(key, val) {
  try { localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(val)); } catch { /* переповнено — не страшно */ }
}

async function fetchNbu(isoDate) {
  const ymd = isoDate.replaceAll('-', '');
  const res = await fetch(`${NBU}?date=${ymd}&json`, { cache: 'no-store' });
  if (!res.ok) throw new Error('NBU ' + res.status);
  const list = await res.json();
  const pick = cc => list.find(x => x.cc === cc)?.rate;
  const USD = pick('USD'), EUR = pick('EUR');
  if (!USD || !EUR) throw new Error('NBU: no USD/EUR');
  const [dd, mm, yyyy] = (list[0]?.exchangedate || '').split('.');
  return { UAH: 1, USD, EUR, date: yyyy ? `${yyyy}-${mm}-${dd}` : isoDate };
}

/** Курс НБУ на конкретну дату (YYYY-MM-DD). Кешується назавжди — історичний курс не змінюється. */
export async function ratesOn(isoDate) {
  const today = todayISO();
  const cached = readCache(isoDate);
  if (cached && isoDate !== today) return cached;
  try {
    const r = await fetchNbu(isoDate);
    writeCache(isoDate, r);
    return r;
  } catch (e) {
    if (cached) return cached;
    return null;
  }
}

/** Поточний курс: сьогоднішній від НБУ, або останній збережений, або запасний. */
export async function currentRates() {
  const today = todayISO();
  try {
    const r = await fetchNbu(today);
    writeCache(today, r);
    writeCache('last', r);
    return { ...r, offline: false };
  } catch {
    const last = readCache('last');
    if (last) return { ...last, offline: true };
    return { ...FALLBACK, offline: true };
  }
}

export function cachedCurrentRates() {
  return readCache('last') || FALLBACK;
}
