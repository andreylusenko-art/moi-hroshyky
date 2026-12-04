// Мої грошики — головний файл застосунку
import { t, tn, getLang, setLang } from './i18n.js';
import { CURRENCIES, fmt, fmtCompact, fmtDate, convert, round2, todayISO, currentRates, cachedCurrentRates, ratesOn } from './money.js';
import { ANIMALS, animalById, stageFor, scaleFor } from './animals.js';
import { donut, legend, lineChart, pairBars, bars, ring, GRADS, GREY } from './charts.js';
import * as store from './store.js';
import { peakCardHTML, mountPeak } from './peak.js';
import { helpHTML, HELP_ICON, APP_VERSION } from './help.js';

const $app = document.getElementById('app');
const $modal = document.getElementById('modal-root');

let user = null;
let homeAnimated = false; // головну вже анімували після заходу на неї
let data = { piggies: [], txs: [], wallet: [] };
let rates = { ...cachedCurrentRates(), offline: true };
let flash = null;            // { piggyId, kind: 'deposit'|'withdraw' } — анімація після операції
let loaded = false;
const an = { period: '90', from: '', to: '', piggy: 'all', type: 'all' }; // фільтри аналітики

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DEFAULT_OPTS = { deadline: false, equiv: true, chart: true, stats: true, history: true };

// ---------------- Розрахунки ----------------
function txsOf(piggyId) { return data.txs.filter(x => x.piggyId === piggyId); }
function balanceOf(piggyId) {
  return round2(txsOf(piggyId).reduce((s, x) => s + (x.type === 'deposit' ? x.amount : -x.amount), 0));
}
function pctOf(p) { return p.goal > 0 ? (balanceOf(p.id) / p.goal) * 100 : 0; }
/** Настрій: якщо остання дія (за часом внесення) — зняття, звірятко сумне до наступного поповнення */
function moodOf(piggyId) {
  const list = txsOf(piggyId);
  if (!list.length) return 'happy';
  const last = list.reduce((a, b) => ((a.createdAt || '') > (b.createdAt || '') ? a : b));
  return last.type === 'withdraw' ? 'sad' : 'happy';
}
/** Пара кольорів градієнта для копілки (стабільна за порядком створення) */
function pairOf(piggyId) {
  const i = data.piggies.findIndex(p => p.id === piggyId);
  return GRADS[(i < 0 ? 0 : i) % GRADS.length];
}
function toUAH(amount, cur) { return convert(amount, cur, 'UAH', rates); }
function parseNum(s) { return Number(String(s).replace(/\s/g, '').replace(',', '.')); }

// ---------------- Звірятко ----------------
function petHTML(p, { size = 110, big = false } = {}) {
  const pct = pctOf(p);
  const mood = moodOf(p.id);
  const a = animalById(p.animal);
  const cls = ['pet', mood, pct >= 100 ? 'done' : '', flash && flash.piggyId === p.id && flash.kind === 'deposit' ? 'bounce' : ''].join(' ');
  return `<div class="pet-stage" style="--stage:${size + (big ? 40 : 22)}px">
    <div class="${cls}" style="--size:${size}px;--s:${scaleFor(pct).toFixed(3)}" data-pet="${esc(p.id)}">
      <div class="crown">👑</div><div class="cloud">🌧️</div>
      <div class="avatar ${a.cut ? 'cut' : ''}"><img src="${a.src}" alt="${esc(a.name[getLang()])}" loading="lazy"></div>
      <i class="tear l"></i><i class="tear r"></i>
      <div class="shadow"></div>
    </div>
  </div>`;
}

// ---------------- Каркас ----------------
const ICONS = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 7c-1-2-3.5-3-6-3H9C5.5 4 3 6.5 3 10c0 2 1 3.5 2 4.5V19h3v-2h5v2h3v-3c1.5-.5 2.5-1.5 3-3h2V9h-2Z"/><circle cx="15.5" cy="9.5" r=".5" fill="currentColor"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/></svg>',
  edit: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  logout: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg>',
  wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-4a2 2 0 0 0 0 4h4a1 1 0 0 0 1-1v-2"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg>',
  trash: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>',
};

/** Логотип — свинка-копілка тонкою градієнтною лінією, з монеткою, що падає в щілину */
const PIGGY_LOGO = `<svg class="logo-pig" viewBox="0 0 32 32" fill="none" aria-hidden="true">
  <defs>
    <linearGradient id="lg-pig" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff6ec4"/><stop offset="1" stop-color="#7873f5"/></linearGradient>
    <linearGradient id="lg-coin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd36e"/><stop offset="1" stop-color="#ff6a88"/></linearGradient>
  </defs>
  <circle class="coin" cx="15.5" cy="5" r="2.6" fill="url(#lg-coin)"/>
  <path d="M6 18.5c0-5.3 4.6-9 10.3-9 3.1 0 5.8 1 7.6 2.8l2.6-1-.7 3.3c.8.9 1.4 1.9 1.6 3h1.6v4h-2.2c-.8 1.7-2.2 3.1-4 4V28h-3.4v-1.7c-.8.2-1.7.2-2.6.2-.9 0-1.8-.1-2.6-.2V28H8.8v-2.7C7 23.8 6 21.7 6 19.4z" stroke="url(#lg-pig)" stroke-width="1.7" stroke-linejoin="round"/>
  <path d="M6.2 17.6c-1.7-.1-2.7-1.2-2.3-2.5" stroke="url(#lg-pig)" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M13.3 12.6h5" stroke="url(#lg-coin)" stroke-width="1.8" stroke-linecap="round"/>
  <circle cx="22.6" cy="16.2" r="1.05" fill="#ff9ad5"/>
</svg>`;

/** Аватар і ім'я користувача у верхній панелі; клік веде в налаштування */
function userChip() {
  if (!user) return '';
  const name = user.demo ? t('demo_mode') : (user.name || user.email || '');
  const initial = (name.trim()[0] || '•').toUpperCase();
  const ava = user.photo
    ? `<img src="${esc(user.photo)}" alt="" referrerpolicy="no-referrer">`
    : `<b>${esc(initial)}</b>`;
  return `<a class="user-chip" href="#/settings" title="${esc(t('nav_settings'))}">
    <span class="ava">${ava}</span>
    <span class="who"><span class="nm">${esc(name)}</span>${user.email ? `<span class="em">${esc(user.email)}</span>` : ''}</span>
  </a>`;
}

function topbar() {
  const r = rates;
  return `<header class="topbar">
    <div class="top-left">
      <div class="brand">${PIGGY_LOGO}<span>${esc(t('app_name'))}</span></div>
      ${userChip()}
    </div>
    <div>
      <div class="rates" title="${esc(t('rates_nbu'))}">
        <span class="rate-chip"><i>USD</i>${fmt(r.USD, null, { digits: 2 })}</span>
        <span class="rate-chip"><i>EUR</i>${fmt(r.EUR, null, { digits: 2 })}</span>
      </div>
      <div class="rate-note">${esc(t('rates_nbu'))} ${r.date ? esc(t('rates_date', { date: fmtDate(r.date) })) : ''}${r.offline ? ' · ' + esc(t('rates_offline')) : ''}</div>
    </div>
    <button class="logout-btn" data-action="logout" title="${esc(t('logout'))}" aria-label="${esc(t('logout'))}">${ICONS.logout}<span>${esc(t('logout'))}</span></button>
  </header>${user && user.demo ? `<div class="demo-banner">${esc(t('demo_banner'))}</div>` : ''}`;
}

function nav(active) {
  const item = (href, key, icon) => `<a href="${href}" class="${active === key ? 'active' : ''}">${ICONS[icon]}<span>${esc(t('nav_' + key))}</span></a>`;
  return `<nav class="bottom-nav"><div class="nav-pre">${helpBtn('nav-help')}</div><div class="inner">${item('#/', 'home', 'home')}${item('#/wallet', 'wallet', 'wallet')}${item('#/analytics', 'analytics', 'chart')}${item('#/settings', 'settings', 'gear')}</div><div class="nav-side nav-extra">${credits()}</div></nav>`;
}

/** Кнопка «Як користуватися» з номером версії — відкриває довідку */
function helpBtn(cls) {
  return `<button type="button" class="help-btn ${cls}" data-action="help" title="${esc(t('help'))}">${HELP_ICON}<span class="hb-txt"><b>${esc(t('help'))}</b><i>v${esc(APP_VERSION)}</i></span></button>`;
}

/** Посилання на банку Monobank для підтримки проєкту (send.monobank.ua/jar/...) */
const MONO_JAR_URL = 'https://send.monobank.ua/jar/4ALsAQhSmY';

const JAR_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2h8"/><path d="M9 2v3.2a4 4 0 0 1-1.2 2.8L7 8.8A4 4 0 0 0 6 11.6V19a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3v-7.4a4 4 0 0 0-1-2.8L16.2 8A4 4 0 0 1 15 5.2V2"/><path d="M12 12.5v5"/><path d="M14 13.5h-2.8a1.3 1.3 0 0 0 0 2.5h1.6a1.3 1.3 0 0 1 0 2.5H10"/></svg>';

/** Розробник + кнопка «Підтримати проєкт» */
function credits() {
  return `<span class="dev"><i>${esc(t('dev_by'))}</i>${esc(t('dev_name'))}</span>
    <a class="jar-btn" href="${MONO_JAR_URL}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" title="${esc(t('support_hint'))}">${JAR_ICON}<span>${esc(t('support_jar'))}</span></a>`;
}

// ---------------- Стартовий екран: мінімалістичний, у стилі дашборду ----------------
const GOOGLE_ICON = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

/** Чорний дракончик, що сидить на світлі від нижнього краю картки */
const HERO_PET = `<div class="w-pet" aria-hidden="true"><i class="w-pet-halo"></i><img src="img/dragons/danny.png" alt=""><i class="w-pet-shadow"></i></div>`;

function ratesLine() {
  return `<span>USD <b>${fmt(rates.USD, null, { digits: 2 })}</b></span> · <span>EUR <b>${fmt(rates.EUR, null, { digits: 2 })}</b></span>`;
}

function renderLogin(error) {
  const l = getLang();
  const actions = store.firebaseEnabled
    ? `<button class="w-btn" data-action="google">${GOOGLE_ICON}${esc(t('login_google'))}</button>
       <button class="w-ghost" data-action="demo">${esc(t('login_demo'))}</button>`
    : `<button class="w-btn" data-action="demo">${esc(t('login_demo'))} →</button>`;
  $app.innerHTML = `<div class="welcome">
    <header class="w-top">
      <div class="w-mark">${PIGGY_LOGO}${esc(t('app_name'))}</div>
      <div class="w-lang" role="group" aria-label="${esc(t('language'))}">
        <button data-action="lang" data-v="uk" class="${l === 'uk' ? 'on' : ''}">UA</button>
        <button data-action="lang" data-v="en" class="${l === 'en' ? 'on' : ''}">EN</button>
      </div>
    </header>

    <main class="w-main">
      <section class="w-hero-card glow glow-pink">
        <i class="glow-lift" aria-hidden="true"></i>
        <p class="w-tag">${esc(t('w_tag'))}</p>
        <h1 class="w-title">${esc(t('w_title'))}</h1>
        <p class="w-lead">${esc(t('w_lead'))}</p>
        <div class="w-actions">${actions}</div>
        ${error ? `<p class="w-error">${esc(error)}</p>` : ''}
        ${!store.firebaseEnabled ? `<p class="w-note">${esc(t('demo_note'))}</p>` : ''}
        ${HERO_PET}
      </section>
      <div class="w-side">${peakCardHTML()}</div>
    </main>

    <footer class="w-foot">
      <div class="card kpi k1"><div class="label">USD · ${esc(t('rates_nbu'))}</div><div class="value num">${fmt(rates.USD, null, { digits: 2 })}</div></div>
      <div class="card kpi k2"><div class="label">EUR · ${esc(t('rates_nbu'))}</div><div class="value num">${fmt(rates.EUR, null, { digits: 2 })}</div></div>
      <div class="card kpi k3"><div class="label">${esc(t('w_currencies'))}</div><div class="value">UAH · USD · EUR</div></div>
    </footer>
  </div>`;
  mountPeak($app.querySelector('[data-peak]'));
}

function langSeg() {
  const l = getLang();
  return `<div class="seg" style="width:120px"><button data-action="lang" data-v="uk" class="${l === 'uk' ? 'on' : ''}">UA</button><button data-action="lang" data-v="en" class="${l === 'en' ? 'on' : ''}">EN</button></div>`;
}

// ---------------- Головна ----------------
function renderHome() {
  const ps = data.piggies;
  const totalUAH = ps.reduce((s, p) => s + toUAH(balanceOf(p.id), p.currency), 0);
  const goalUAH = ps.reduce((s, p) => s + toUAH(p.goal, p.currency), 0);
  const totalPct = goalUAH > 0 ? (totalUAH / goalUAH) * 100 : 0;

  const cards = ps.map(p => {
    const bal = balanceOf(p.id), pct = pctOf(p);
    const sad = moodOf(p.id) === 'sad';
    // Після зняття кільце сіріє, доки копілку знову не поповнять
    const pair = pct >= 100 ? GRADS[1] : sad ? GREY : pairOf(p.id);
    return `<button class="card piggy-card" data-action="open" data-id="${esc(p.id)}">
      <div class="ring-wrap">${ring(pct, pair, { top: Math.floor(pct) + '%', bottom: p.currency })}</div>
      <div class="name">${esc(p.name)}</div>
      <div class="amount num">${fmt(bal, p.currency)} <span>/ ${fmt(p.goal, p.currency)}</span></div>
      <div class="meta">${sad
        ? `<span class="flag">${esc(t('last_withdraw'))}</span>`
        : `<span>${esc(pct >= 100 ? t('stage_legend') : t('left_to_goal', { left: fmt(Math.max(0, p.goal - bal), p.currency) }))}</span>`}</div>
    </button>`;
  }).join('');

  const segs = ps.map(p => ({ label: p.name, value: toUAH(balanceOf(p.id), p.currency), pair: pairOf(p.id) }));

  return `${topbar()}
  <section class="kpis kpis-tint">
    <div class="card kpi k1"><div class="label">${esc(t('total_uah'))}</div><div class="value num" data-count="${totalUAH}" data-kind="UAH">${fmt(totalUAH, 'UAH', { digits: 0 })}</div><div class="sub">${esc(tn('piggies', ps.length))}</div></div>
    <div class="card kpi k2"><div class="label">${esc(t('total_usd'))}</div><div class="value num" data-count="${convert(totalUAH, 'UAH', 'USD', rates)}" data-kind="USD">${fmt(convert(totalUAH, 'UAH', 'USD', rates), 'USD', { digits: 0 })}</div><div class="sub">≈ ${fmt(convert(totalUAH, 'UAH', 'EUR', rates), 'EUR', { digits: 0 })}</div></div>
    <div class="card kpi k3"><div class="label">${esc(t('total_goal'))}</div><div class="value num" data-count="${goalUAH}" data-kind="UAH">${fmt(goalUAH, 'UAH', { digits: 0 })}</div><div class="sub">≈ ${fmt(convert(goalUAH, 'UAH', 'USD', rates), 'USD', { digits: 0 })}</div></div>
    <div class="card kpi k4"><div class="label">${esc(t('total_progress'))}</div><div class="value num" data-count="${totalPct}" data-kind="pct">${Math.floor(totalPct)}%</div>
      <div class="sub">${esc(t('left_to_goal', { left: fmt(Math.max(0, goalUAH - totalUAH), 'UAH', { digits: 0 }) }))}</div></div>
  </section>

  ${walletStrip()}

  <div class="section-title">${esc(t('my_piggies'))}</div>
  ${ps.length ? '' : `<p class="muted">${esc(t('no_piggies'))}</p>`}
  <section class="piggy-grid">
    ${cards}
    <button class="card add-card" data-action="new-piggy"><span class="plus">+</span>${esc(t('new_piggy'))}</button>
  </section>

  ${totalUAH > 0 ? `<div class="section-title">${esc(t('distribution'))} <small>${esc(t('distribution_sub'))}</small></div>
  <section class="card chart-card">
    <div class="donut-wrap">${donut(segs, fmtCompact(totalUAH), 'UAH')}${legend(segs, v => fmt(v, 'UAH', { digits: 0 }))}</div>
  </section>` : ''}
  ${nav('home')}`;
}

// ---------------- Сторінка копілки ----------------
function renderPiggy(id) {
  const p = data.piggies.find(x => x.id === id);
  if (!p) { location.hash = '#/'; return ''; }
  const o = { ...DEFAULT_OPTS, ...(p.options || {}) };
  const bal = balanceOf(p.id), pct = pctOf(p), mood = moodOf(p.id);
  const list = txsOf(p.id);
  const others = CURRENCIES.filter(c => c !== p.currency);

  // Термін
  let deadlineCard = '';
  if (o.deadline && p.deadline) {
    const now = new Date(todayISO()), end = new Date(p.deadline);
    const days = Math.round((end - now) / 864e5);
    const months = Math.max(0, (end.getFullYear() - now.getFullYear()) * 12 + end.getMonth() - now.getMonth() - (end.getDate() < now.getDate() ? 1 : 0));
    const left = Math.max(0, p.goal - bal);
    let rows;
    if (pct >= 100) rows = `<div class="info-row"><span>${esc(t('deadline_date'))}</span><span>${fmtDate(p.deadline)}</span></div><p class="good" style="margin:4px 0 0;font-weight:500">${esc(t('deadline_reached'))}</p>`;
    else if (days < 0) rows = `<div class="info-row"><span>${esc(t('deadline_date'))}</span><span class="bad">${fmtDate(p.deadline)}</span></div><p class="bad" style="margin:4px 0 0;font-weight:500">${esc(t('deadline_passed'))}</p>`;
    else rows = `
      <div class="info-row"><span>${esc(t('deadline_date'))}</span><span>${fmtDate(p.deadline)}</span></div>
      <div class="info-row"><span>${esc(t('deadline_left'))}</span><span>${months >= 1 ? esc(t('deadline_months', { n: months })) + ' · ' : ''}${esc(t('deadline_days', { n: days }))}</span></div>
      <div class="info-row"><span>${esc(t('deadline_per_month'))}</span><span class="num" style="color:#ffd36e">${fmt(left / Math.max(1, months || days / 30), p.currency)}</span></div>
      <div class="info-row"><span>${esc(t('deadline_per_day'))}</span><span class="num">${fmt(left / Math.max(1, days), p.currency)}</span></div>`;
    deadlineCard = `<section class="card"><h3 style="margin:0 0 12px">⏳ ${esc(t('deadline_title'))}</h3><div class="info-list">${rows}</div></section>`;
  }

  // Статистика
  let statsCard = '';
  if (o.stats && list.length) {
    const deps = list.filter(x => x.type === 'deposit'), wds = list.filter(x => x.type === 'withdraw');
    const sumIn = deps.reduce((s, x) => s + x.amount, 0), sumOut = wds.reduce((s, x) => s + x.amount, 0);
    statsCard = `<section class="card"><h3 style="margin:0 0 12px">📊 ${esc(t('stats_title'))}</h3><div class="info-list">
      <div class="info-row"><span>${esc(t('stats_deposits'))}</span><span>${deps.length}</span></div>
      <div class="info-row"><span>${esc(t('stats_withdrawals'))}</span><span>${wds.length}</span></div>
      <div class="info-row"><span>${esc(t('stats_total_in'))}</span><span class="good num">${fmt(sumIn, p.currency)}</span></div>
      <div class="info-row"><span>${esc(t('stats_total_out'))}</span><span class="bad num">${fmt(sumOut, p.currency)}</span></div>
      <div class="info-row"><span>${esc(t('stats_avg'))}</span><span class="num">${fmt(deps.length ? sumIn / deps.length : 0, p.currency)}</span></div>
      ${deps.length ? `<div class="info-row"><span>${esc(t('stats_first'))}</span><span>${fmtDate(deps[0].date)}</span></div>` : ''}
    </div></section>`;
  }

  // Графік
  let chartCard = '';
  if (o.chart && list.length) {
    let run = 0;
    const pts = [];
    for (const x of list) {
      run += x.type === 'deposit' ? x.amount : -x.amount;
      if (pts.length && pts[pts.length - 1].date === x.date) pts[pts.length - 1].value = run;
      else pts.push({ date: x.date, value: run });
    }
    if (pts[pts.length - 1].date !== todayISO()) pts.push({ date: todayISO(), value: run });
    chartCard = `<section class="card chart-card"><h3>${esc(t('chart_balance'))}</h3><div class="sub">${esc(t('chart_balance_sub'))}, ${p.currency}</div>
      ${lineChart(pts, { pair: pairOf(p.id), goal: p.goal })}</section>`;
  }

  const historyCard = o.history ? `<section class="card"><h3 style="margin:0 0 6px">🧾 ${esc(t('history'))}</h3>${txListHTML(list.slice().reverse(), false)}</section>` : '';

  const equiv = o.equiv ? `<div class="equiv">${others.map(c => `<span class="rate-chip num">${esc(t('equiv_in', { v: fmt(convert(bal, p.currency, c, rates), c) }))}</span>`).join('')}</div>` : '';

  const left = `
    <section class="card hero">
      <div style="display:flex;justify-content:flex-end;gap:8px;margin:-6px -6px 0 0">
        <button class="icon-btn" data-action="edit-piggy" data-id="${esc(p.id)}" title="${esc(t('edit'))}" aria-label="${esc(t('edit'))}">${ICONS.edit}</button>
        <button class="icon-btn" data-action="delete-piggy" data-id="${esc(p.id)}" title="${esc(t('delete'))}" aria-label="${esc(t('delete'))}" style="color:var(--bad)">${ICONS.trash}</button>
      </div>
      ${petHTML(p, { size: 200, big: true })}
      <h1>${esc(p.name)}</h1>
      <div class="stage-name">${esc(animalById(p.animal).name[getLang()])} · ${esc(t(stageFor(pct).key))} · ${mood === 'sad' ? '😢 ' + esc(t('mood_sad')) : '😊 ' + esc(t('mood_happy'))}</div>
      <div class="big num">${fmt(bal, p.currency)}</div>
      <div class="goal">${esc(t('goal'))}: <span class="num">${fmt(p.goal, p.currency)}</span></div>
      ${equiv}
      <div class="bar ${pct >= 100 ? 'done' : ''}"><i style="width:${Math.min(100, Math.max(0, pct))}%"></i></div>
      <div class="pct-row"><span>${Math.floor(pct)}%</span><span>${esc(t('left_to_goal', { left: fmt(Math.max(0, p.goal - bal), p.currency) }))}</span></div>
      ${mood === 'sad' ? `<p class="hint" style="margin:12px 0 0">${esc(t('mood_sad_hint'))}</p>` : ''}
      <div class="actions">
        <button class="btn btn-primary" data-action="tx" data-type="deposit" data-id="${esc(p.id)}">＋ ${esc(t('deposit'))}</button>
        <button class="btn btn-ghost" data-action="tx" data-type="withdraw" data-id="${esc(p.id)}" ${bal <= 0 ? 'disabled' : ''}>− ${esc(t('withdraw'))}</button>
      </div>
    </section>
    ${deadlineCard}${statsCard}`;

  return `${topbar()}
    <button class="back" data-action="home">← ${esc(t('back'))}</button>
    <div class="detail-grid">
      <div style="display:grid;gap:12px">${left}</div>
      <div style="display:grid;gap:12px">${chartCard}${historyCard}</div>
    </div>
    ${nav('home')}`;
}

function txListHTML(list, showPiggy) {
  if (!list.length) return `<p class="muted">${esc(t('no_tx'))}</p>`;
  return `<div class="tx-list">${list.map(x => {
    const p = data.piggies.find(q => q.id === x.piggyId);
    const cur = p ? p.currency : 'UAH';
    const dep = x.type === 'deposit';
    const converted = x.inCurrency && x.inCurrency !== cur;
    const title = showPiggy && p ? p.name : (x.note || t(dep ? 'tx_dep' : 'tx_wd'));
    const sub = [fmtDate(x.date), showPiggy && x.note ? x.note : ''].filter(Boolean).join(' · ');
    return `<div class="tx ${dep ? 'dep' : 'wd'}">
      <div class="ic">${dep ? '+' : '−'}</div>
      <div><div class="t1">${esc(title)}</div><div class="t2">${esc(sub)}</div></div>
      <div class="amt num">${dep ? '+' : '−'}${fmt(x.amount, cur)}
        ${converted ? `<small>${fmt(x.inAmount, x.inCurrency)}</small>` : (cur !== 'UAH' && x.amountUAH ? `<small>≈ ${fmt(x.amountUAH, 'UAH')}</small>` : '')}
        <button class="del" data-action="delete-tx" data-id="${esc(x.id)}">${esc(t('delete'))}</button></div>
    </div>`;
  }).join('')}</div>`;
}

// ---------------- Аналітика ----------------
function periodRange() {
  const to = an.to || todayISO();
  let from = an.from;
  if (!from && an.period !== 'all') {
    const d = new Date(to); d.setDate(d.getDate() - Number(an.period));
    from = d.toISOString().slice(0, 10);
  }
  return { from: from || '0000-00-00', to };
}

function renderAnalytics() {
  const { from, to } = periodRange();
  const inPiggy = x => an.piggy === 'all' || x.piggyId === an.piggy;
  const txsP = data.txs.filter(inPiggy);
  const filtered = txsP.filter(x => x.date >= from && x.date <= to && (an.type === 'all' || x.type === an.type));
  const uahAtDay = x => x.amountUAH ?? toUAH(x.amount, data.piggies.find(p => p.id === x.piggyId)?.currency || 'UAH');
  const sumIn = filtered.filter(x => x.type === 'deposit').reduce((s, x) => s + uahAtDay(x), 0);
  const sumOut = filtered.filter(x => x.type === 'withdraw').reduce((s, x) => s + uahAtDay(x), 0);

  // Загальні накопичення в гривнях (за поточним курсом)
  const curOf = id => data.piggies.find(p => p.id === id)?.currency || 'UAH';
  let run = 0;
  const pts = [];
  for (const x of txsP) {
    run += (x.type === 'deposit' ? 1 : -1) * toUAH(x.amount, curOf(x.piggyId));
    if (x.date < from) { if (pts.length && pts[0].date === from) pts[0].value = run; else pts.unshift({ date: from, value: run }); continue; }
    if (x.date > to) break;
    if (pts.length && pts[pts.length - 1].date === x.date) pts[pts.length - 1].value = run;
    else pts.push({ date: x.date, value: run });
  }
  if (pts.length && pts[pts.length - 1].date < to) pts.push({ date: to, value: pts[pts.length - 1].value });

  // По місяцях
  const months = new Map();
  for (const x of filtered) {
    const k = x.date.slice(0, 7);
    if (!months.has(k)) months.set(k, { a: 0, b: 0 });
    months.get(k)[x.type === 'deposit' ? 'a' : 'b'] += uahAtDay(x);
  }
  const monthRows = [...months.entries()].sort().map(([k, v]) => {
    const [y, m] = k.split('-').map(Number);
    return { label: new Intl.DateTimeFormat(getLang() === 'en' ? 'en-US' : 'uk-UA', { month: 'short' }).format(new Date(y, m - 1, 1)).replace('.', ''), ...v };
  });

  const byPiggy = data.piggies.filter(p => an.piggy === 'all' || p.id === an.piggy)
    .map(p => ({ label: p.name, value: toUAH(balanceOf(p.id), p.currency), pair: pairOf(p.id) }));

  const chip = (v, key) => `<button class="chip ${an.period === v && !an.from ? 'on' : ''}" data-action="an-period" data-v="${v}">${esc(t(key))}</button>`;
  const opt = (v, label, cur) => `<option value="${esc(v)}" ${cur === v ? 'selected' : ''}>${esc(label)}</option>`;

  return `${topbar()}
    <div class="section-title" style="margin-top:4px">${esc(t('an_title'))}</div>
    <div class="chips" style="margin-bottom:12px">${chip('7', 'p_7')}${chip('30', 'p_30')}${chip('90', 'p_90')}${chip('365', 'p_365')}${chip('all', 'p_all')}</div>
    <section class="card" style="margin-bottom:12px">
      <div class="filters">
        <div class="field"><label for="an-from">${esc(t('an_from'))}</label><input id="an-from" class="input" type="date" value="${esc(an.from)}" max="${todayISO()}" data-change="an-from"></div>
        <div class="field"><label for="an-to">${esc(t('an_to'))}</label><input id="an-to" class="input" type="date" value="${esc(an.to)}" max="${todayISO()}" data-change="an-to"></div>
        <div class="field"><label for="an-piggy">${esc(t('an_piggy'))}</label><select id="an-piggy" class="input" data-change="an-piggy">${opt('all', t('all_piggies'), an.piggy)}${data.piggies.map(p => opt(p.id, p.name, an.piggy)).join('')}</select></div>
        <div class="field"><label for="an-type">${esc(t('an_type'))}</label><select id="an-type" class="input" data-change="an-type">${opt('all', t('all'), an.type)}${opt('deposit', t('deposits'), an.type)}${opt('withdraw', t('withdrawals'), an.type)}</select></div>
      </div>
    </section>
    <section class="kpis">
      <div class="card kpi k1"><div class="label">${esc(t('an_in'))}</div><div class="value num good">${fmt(sumIn, 'UAH', { digits: 0 })}</div><div class="sub">≈ ${fmt(convert(sumIn, 'UAH', 'USD', rates), 'USD', { digits: 0 })}</div></div>
      <div class="card kpi k2"><div class="label">${esc(t('an_out'))}</div><div class="value num bad">${fmt(sumOut, 'UAH', { digits: 0 })}</div><div class="sub">≈ ${fmt(convert(sumOut, 'UAH', 'USD', rates), 'USD', { digits: 0 })}</div></div>
      <div class="card kpi k3"><div class="label">${esc(t('an_net'))}</div><div class="value num">${fmt(sumIn - sumOut, 'UAH', { digits: 0 })}</div><div class="sub">≈ ${fmt(convert(sumIn - sumOut, 'UAH', 'USD', rates), 'USD', { digits: 0 })}</div></div>
      <div class="card kpi k4"><div class="label">${esc(t('an_count'))}</div><div class="value num">${filtered.length}</div><div class="sub">${esc(t('an_in_uah_note'))}</div></div>
    </section>
    <div class="charts-grid" style="margin-top:12px">
      <section class="card chart-card wide"><h3>${esc(t('an_trend'))}</h3><div class="sub">${esc(t('an_trend_sub'))}</div>
        ${pts.length ? lineChart(pts, { pair: GRADS[0], width: innerWidth >= 760 ? 820 : 360, height: innerWidth >= 760 ? 240 : 200 }) : `<div class="empty-chart">${esc(t('no_tx'))}</div>`}</section>
      <section class="card chart-card"><h3>${esc(t('an_monthly'))}</h3><div class="sub">${esc(t('an_monthly_sub'))} · <span class="good">■</span> ${esc(t('deposits'))} <span class="bad">■</span> ${esc(t('withdrawals'))}</div>
        ${monthRows.length ? pairBars(monthRows) : `<div class="empty-chart">${esc(t('no_tx'))}</div>`}</section>
      <section class="card chart-card"><h3>${esc(t('an_by_piggy'))}</h3><div class="sub">${esc(t('an_by_piggy_sub'))}</div>
        ${byPiggy.some(r => r.value > 0) ? bars(byPiggy) : `<div class="empty-chart">${esc(t('no_tx'))}</div>`}</section>
    </div>
    <div class="section-title">${esc(t('history'))} <small>${filtered.length}</small></div>
    <section class="card">${txListHTML(filtered.slice().reverse(), true)}</section>
    ${nav('analytics')}`;
}

// ---------------- Гаманець: надходження → копілки / витрати ----------------
// Звідки гроші
const SOURCES = [
  { id: 'salary', ic: '💼' }, { id: 'advance', ic: '🗓️' }, { id: 'bonus', ic: '🏆' }, { id: 'side', ic: '🛠️' },
  { id: 'gift', ic: '🎁' }, { id: 'cashback', ic: '💳' }, { id: 'sale', ic: '🏷️' }, { id: 'in_other', ic: '✨' },
];
// На що витратили
const CATEGORIES = [
  { id: 'food', ic: '🛒' }, { id: 'cafe', ic: '🍔' }, { id: 'transport', ic: '🚌' }, { id: 'car', ic: '⛽' },
  { id: 'home', ic: '🏠' }, { id: 'phone', ic: '📱' }, { id: 'health', ic: '💊' }, { id: 'clothes', ic: '👕' },
  { id: 'beauty', ic: '💅' }, { id: 'fun', ic: '🎬' }, { id: 'kids', ic: '🧸' }, { id: 'pets', ic: '🐾' },
  { id: 'edu', ic: '📚' }, { id: 'gifts', ic: '🎀' }, { id: 'subs', ic: '🔁' }, { id: 'out_other', ic: '✨' },
];
const METHODS = [{ id: 'card', ic: '💳' }, { id: 'cash', ic: '💵' }];
const srcOf = id => SOURCES.find(s => s.id === id) || SOURCES[SOURCES.length - 1];
const catOf = id => CATEGORIES.find(c => c.id === id) || CATEGORIES[CATEGORIES.length - 1];
const methodOf = id => METHODS.find(m => m.id === id);
const WALLET_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-4a2 2 0 0 0 0 4h4a1 1 0 0 0 1-1v-2"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg>';

let wm = todayISO().slice(0, 7); // місяць, який дивимося в гаманці (YYYY-MM)

/** Гроші, що перейшли між гаманцем і копілками: + у гаманець, − з гаманця */
function walletMoves() { return data.txs.filter(x => x.fromWallet || x.toWallet); }
const uahOfTx = x => x.amountUAH ?? toUAH(x.amount, data.piggies.find(p => p.id === x.piggyId)?.currency || 'UAH');

/** Підсумки гаманця: залишок за весь час і цифри за місяць ym */
function walletSums(ym = wm) {
  const w = data.wallet || [];
  const inMonth = x => x.date.slice(0, 7) === ym;
  let balance = 0;
  const m = { in: 0, out: 0, saved: 0, back: 0 };
  for (const x of w) {
    const v = x.amountUAH || 0;
    balance += x.kind === 'income' ? v : -v;
    if (inMonth(x)) m[x.kind === 'income' ? 'in' : 'out'] += v;
  }
  for (const x of walletMoves()) {
    const v = uahOfTx(x);
    balance += x.toWallet ? v : -v;
    if (inMonth(x)) m[x.toWallet ? 'back' : 'saved'] += v;
  }
  return { balance: round2(balance), ...m };
}

/** Скільки ще можна покласти в копілку, щоб не перевищити ціль (у валюті копілки) */
function roomOf(p) { return Math.max(0, round2(p.goal - balanceOf(p.id))); }

function monthLabel(ym) {
  const [y, m] = ym.split('-').map(Number);
  const s = new Intl.DateTimeFormat(getLang() === 'en' ? 'en-US' : 'uk-UA', { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1));
  return s.charAt(0).toUpperCase() + s.slice(1).replace(' р.', '');
}
function shiftMonth(ym, d) {
  const [y, m] = ym.split('-').map(Number);
  const x = new Date(y, m - 1 + d, 1);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`;
}

/** Смужка «куди пішли гроші місяця»: відкладено / витрачено / лишилося */
function splitBar(s) {
  const total = Math.max(s.in + s.back, s.saved + s.out, 1);
  const left = Math.max(0, s.in + s.back - s.saved - s.out);
  const w = v => (v / total * 100).toFixed(2) + '%';
  return `<div class="split-bar"><i class="sv" style="width:${w(s.saved)}"></i><i class="sp" style="width:${w(s.out)}"></i><i class="lf" style="width:${w(left)}"></i></div>
    <div class="split-legend"><span><i class="sv"></i>${esc(t('w_saved'))}</span><span><i class="sp"></i>${esc(t('w_spent'))}</span><span><i class="lf"></i>${esc(t('w_left_month'))}</span></div>`;
}

/** Картка гаманця на головній */
function walletStrip() {
  const s = walletSums(todayISO().slice(0, 7));
  const empty = !(data.wallet || []).length;
  return `<a class="card wallet-strip" href="#/wallet">
    <div class="ws-main">
      <span class="ws-ic">${WALLET_ICON}</span>
      <div><div class="label">${esc(t('w_balance'))}</div><div class="value num ${s.balance < 0 ? 'bad' : ''}">${fmt(s.balance, 'UAH', { digits: 0 })}</div></div>
    </div>
    ${empty ? `<p class="ws-empty">${esc(t('w_empty_home'))}</p>` : `<div class="ws-month">
      <div class="ws-nums"><span>${esc(t('w_in'))} <b class="good num">${fmt(s.in, 'UAH', { digits: 0 })}</b></span><span>${esc(t('w_saved'))} <b class="num">${fmt(s.saved, 'UAH', { digits: 0 })}</b></span><span>${esc(t('w_spent'))} <b class="bad num">${fmt(s.out, 'UAH', { digits: 0 })}</b></span></div>
      ${splitBar(s)}</div>`}
    <span class="ws-go">${esc(t('w_open'))} →</span>
  </a>`;
}

function renderWallet() {
  const s = walletSums(wm);
  const cur = todayISO().slice(0, 7);
  const inMonth = x => x.date.slice(0, 7) === wm;
  const entries = (data.wallet || []).filter(inMonth);
  const moves = walletMoves().filter(inMonth);

  // Розкласти по копілках
  const rows = data.piggies.map(p => {
    const room = roomOf(p), pct = pctOf(p), full = room <= 0;
    return `<div class="alloc-row ${full ? 'full' : ''}">
      <div class="ar-ring">${ring(pct, full ? GRADS[1] : pairOf(p.id), { top: Math.floor(pct) + '%', width: 12 })}</div>
      <div class="ar-info"><b>${esc(p.name)}</b>
        <span>${full ? esc(t('w_full')) : esc(t('w_room', { v: fmt(room, p.currency) })) + (p.currency !== 'UAH' ? ` <i>≈ ${fmt(toUAH(room, p.currency), 'UAH', { digits: 0 })}</i>` : '')}</span></div>
      <button class="btn ${full ? 'btn-ghost' : 'btn-primary'} btn-sm" data-action="w-alloc" data-id="${esc(p.id)}" ${full || s.balance <= 0 ? 'disabled' : ''}>${esc(full ? t('w_full_btn') : t('w_put'))}</button>
    </div>`;
  }).join('');

  // Витрати за категоріями
  const byCat = new Map();
  entries.filter(x => x.kind === 'expense').forEach(x => byCat.set(x.category, (byCat.get(x.category) || 0) + x.amountUAH));
  const catSegs = [...byCat.entries()].sort((a, b) => b[1] - a[1])
    .map(([id, v], i) => ({ label: `${catOf(id).ic} ${t('cat_' + catOf(id).id)}`, value: v, pair: GRADS[i % GRADS.length] }));

  // Звідки гроші
  const bySrc = new Map(), byMethod = { card: 0, cash: 0 };
  entries.filter(x => x.kind === 'income').forEach(x => {
    bySrc.set(x.source, (bySrc.get(x.source) || 0) + x.amountUAH);
    if (byMethod[x.method] !== undefined) byMethod[x.method] += x.amountUAH;
  });
  const srcRows = [...bySrc.entries()].sort((a, b) => b[1] - a[1]);
  const srcMax = Math.max(1, ...srcRows.map(r => r[1]));

  // Історія місяця: надходження, витрати, відкладене
  const hist = [
    ...entries.map(x => ({ ...x, _w: true })),
    ...moves.map(x => ({ ...x, _move: true })),
  ].sort((a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || '')));
  const histHTML = hist.length ? `<div class="tx-list">${hist.map(x => {
    let ic, title, sub, amt, cls;
    const meth = methodOf(x.method);
    if (x._move) {
      const p = data.piggies.find(q => q.id === x.piggyId);
      const back = !!x.toWallet;
      ic = back ? '↩' : '🐷'; cls = back ? 'dep' : 'save';
      title = back ? t('w_back_from', { name: p?.name || '—' }) : t('w_to_piggy', { name: p?.name || '—' });
      sub = fmtDate(x.date);
      amt = `${back ? '+' : '−'}${fmt(uahOfTx(x), 'UAH')}${p && p.currency !== 'UAH' ? `<small>${fmt(x.amount, p.currency)}</small>` : ''}`;
    } else if (x.kind === 'income') {
      const src = srcOf(x.source);
      ic = src.ic; cls = 'dep'; title = t('src_' + src.id);
      sub = [fmtDate(x.date), meth ? t('m_' + meth.id) : '', x.note].filter(Boolean).join(' · ');
      amt = `+${fmt(x.amountUAH, 'UAH')}${x.inCurrency && x.inCurrency !== 'UAH' ? `<small>${fmt(x.inAmount, x.inCurrency)}</small>` : ''}`;
    } else {
      const c = catOf(x.category);
      ic = c.ic; cls = 'wd'; title = t('cat_' + c.id);
      sub = [fmtDate(x.date), meth ? t('m_' + meth.id) : '', x.note].filter(Boolean).join(' · ');
      amt = `−${fmt(x.amountUAH, 'UAH')}`;
    }
    const del = x._move ? `data-action="delete-tx" data-id="${esc(x.id)}"` : `data-action="w-del" data-id="${esc(x.id)}"`;
    return `<div class="tx ${cls}"><div class="ic emo">${ic}</div>
      <div><div class="t1">${esc(title)}</div><div class="t2">${esc(sub)}</div></div>
      <div class="amt num">${amt}<button class="del" ${del}>${esc(t('delete'))}</button></div></div>`;
  }).join('')}</div>` : `<p class="muted">${esc(t('w_no_entries'))}</p>`;

  return `${topbar()}
    <div class="w-head">
      <div class="section-title" style="margin:4px 0 0">${esc(t('nav_wallet'))}</div>
      <div class="month-sw">
        <button class="icon-btn" data-action="wm" data-v="-1" aria-label="${esc(t('w_prev'))}">‹</button>
        <b>${esc(monthLabel(wm))}</b>
        <button class="icon-btn" data-action="wm" data-v="1" aria-label="${esc(t('w_next'))}" ${wm >= cur ? 'disabled' : ''}>›</button>
      </div>
    </div>

    <section class="card wallet-hero glow glow-blue">
      <div class="wh-top">
        <div><div class="label">${esc(t('w_balance'))}</div>
          <div class="wh-big num ${s.balance < 0 ? 'bad' : ''}">${fmt(s.balance, 'UAH')}</div>
          <div class="wh-sub">${esc(t('w_balance_hint'))}</div></div>
        <div class="wh-actions">
          <button class="btn btn-primary" data-action="w-income">＋ ${esc(t('w_add_income'))}</button>
          <button class="btn btn-ghost" data-action="w-expense">− ${esc(t('w_add_expense'))}</button>
        </div>
      </div>
      ${splitBar(s)}
    </section>

    <section class="kpis kpis-tint" style="margin-top:12px">
      <div class="card kpi k2"><div class="label">${esc(t('w_in'))}</div><div class="value num">${fmt(s.in, 'UAH', { digits: 0 })}</div><div class="sub">${esc(monthLabel(wm))}</div></div>
      <div class="card kpi k3"><div class="label">${esc(t('w_saved'))}</div><div class="value num">${fmt(s.saved, 'UAH', { digits: 0 })}</div><div class="sub">${s.in > 0 ? esc(t('w_of_income', { p: Math.round(s.saved / s.in * 100) })) : '—'}</div></div>
      <div class="card kpi k1"><div class="label">${esc(t('w_spent'))}</div><div class="value num">${fmt(s.out, 'UAH', { digits: 0 })}</div><div class="sub">${s.in > 0 ? esc(t('w_of_income', { p: Math.round(s.out / s.in * 100) })) : '—'}</div></div>
      <div class="card kpi k4"><div class="label">${esc(t('w_left_month'))}</div><div class="value num">${fmt(s.in + s.back - s.saved - s.out, 'UAH', { digits: 0 })}</div><div class="sub">${esc(t('w_left_month_hint'))}</div></div>
    </section>

    <div class="detail-grid" style="margin-top:12px">
      <div style="display:grid;gap:12px;align-content:start">
        <section class="card"><h3 class="card-h">🐷 ${esc(t('w_alloc_title'))}</h3>
          <p class="hint" style="margin:0 0 10px">${esc(t('w_alloc_hint', { v: fmt(Math.max(0, s.balance), 'UAH') }))}</p>
          ${data.piggies.length ? `<div class="alloc-list">${rows}</div>` : `<p class="muted">${esc(t('no_piggies'))}</p>`}
        </section>
        <section class="card"><h3 class="card-h">💰 ${esc(t('w_sources_title'))}</h3>
          ${srcRows.length ? `<div class="src-list">${srcRows.map(([id, v]) => `<div class="src-row"><span>${srcOf(id).ic} ${esc(t('src_' + srcOf(id).id))}</span><b class="num">${fmt(v, 'UAH', { digits: 0 })}</b><i style="width:${(v / srcMax * 100).toFixed(1)}%"></i></div>`).join('')}</div>
            <div class="method-split"><span>💳 ${esc(t('m_card'))} <b class="num">${fmt(byMethod.card, 'UAH', { digits: 0 })}</b></span><span>💵 ${esc(t('m_cash'))} <b class="num">${fmt(byMethod.cash, 'UAH', { digits: 0 })}</b></span></div>`
            : `<p class="muted">${esc(t('w_no_income'))}</p>`}
        </section>
      </div>
      <div style="display:grid;gap:12px;align-content:start">
        <section class="card chart-card"><h3>📊 ${esc(t('w_cats_title'))}</h3><div class="sub">${esc(monthLabel(wm))}</div>
          ${catSegs.length ? `<div class="donut-wrap">${donut(catSegs, fmtCompact(s.out), 'UAH')}${legend(catSegs, v => fmt(v, 'UAH', { digits: 0 }))}</div>` : `<div class="empty-chart">${esc(t('w_no_expense'))}</div>`}
        </section>
        <section class="card"><h3 class="card-h">🧾 ${esc(t('history'))}</h3>${histHTML}</section>
      </div>
    </div>
    ${nav('wallet')}`;
}

/** Вибір із плиток (джерело / категорія / спосіб) */
function pickGrid(id, list, prefix, sel, cls = '') {
  return `<div class="pick-grid ${cls}" id="${id}">${list.map(x => `<button type="button" data-v="${x.id}" class="${x.id === sel ? 'on' : ''}"><span>${x.ic}</span>${esc(t(prefix + x.id))}</button>`).join('')}</div>`;
}
function bindPick(sheet, id, cb) {
  sheet.querySelectorAll(`#${id} button`).forEach(b => b.onclick = () => {
    sheet.querySelectorAll(`#${id} button`).forEach(x => x.classList.toggle('on', x === b));
    cb(b.dataset.v);
  });
}

/** Надходження або витрата гаманця */
function walletForm(kind) {
  const income = kind === 'income';
  const st = { cur: 'UAH', source: 'salary', category: 'food', method: 'card' };
  openModal(`
    <h2>${esc(t(income ? 'w_add_income' : 'w_add_expense'))}</h2>
    <form novalidate>
      <div class="field"><label for="wf-amount">${esc(t('amount'))}</label>
        <div class="input-row"><input id="wf-amount" class="input num" inputmode="decimal" placeholder="0" autocomplete="off">
        ${income ? `<div class="seg" id="wf-cur">${CURRENCIES.map(c => `<button type="button" data-v="${c}" class="${c === 'UAH' ? 'on' : ''}">${c}</button>`).join('')}</div>` : '<span class="cur-tag">UAH</span>'}</div></div>
      <div class="field"><span class="lbl">${esc(t(income ? 'w_source' : 'w_category'))}</span>
        ${income ? pickGrid('wf-src', SOURCES, 'src_', st.source) : pickGrid('wf-cat', CATEGORIES, 'cat_', st.category, 'cats')}</div>
      <div class="field"><span class="lbl">${esc(t(income ? 'w_method_in' : 'w_method_out'))}</span>${pickGrid('wf-method', METHODS, 'm_', st.method, 'two')}</div>
      <div class="field"><label for="wf-date">${esc(t('date'))}</label><input id="wf-date" class="input" type="date" value="${todayISO()}" max="${todayISO()}"></div>
      <div class="field"><label for="wf-note">${esc(t('note'))}</label><input id="wf-note" class="input" maxlength="80" placeholder="${esc(t(income ? 'w_note_in_ph' : 'w_note_out_ph'))}"></div>
      <p class="error-text" id="wf-err"></p>
      <div class="actions"><button type="button" class="btn btn-ghost" data-action="close-modal">${esc(t('cancel'))}</button>
        <button type="submit" class="btn btn-primary">${esc(t('save'))}</button></div>
    </form>`, sheet => {
    if (income) {
      bindPick(sheet, 'wf-src', v => st.source = v);
      sheet.querySelectorAll('#wf-cur button').forEach(b => b.onclick = () => {
        st.cur = b.dataset.v;
        sheet.querySelectorAll('#wf-cur button').forEach(x => x.classList.toggle('on', x === b));
      });
    } else bindPick(sheet, 'wf-cat', v => st.category = v);
    bindPick(sheet, 'wf-method', v => st.method = v);
    sheet.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const $err = sheet.querySelector('#wf-err');
      const v = parseNum(sheet.querySelector('#wf-amount').value);
      const date = sheet.querySelector('#wf-date').value || todayISO();
      if (!(v > 0)) { $err.textContent = t('err_amount'); return; }
      if (date > todayISO()) { $err.textContent = t('err_future'); return; }
      const btn = sheet.querySelector('[type=submit]'); btn.disabled = true;
      const r = st.cur === 'UAH' ? rates : ((await ratesOn(date)) || rates);
      const amountUAH = round2(convert(v, st.cur, 'UAH', r));
      const doc = { kind, amountUAH, inAmount: round2(v), inCurrency: st.cur, method: st.method, date, note: sheet.querySelector('#wf-note').value.trim() };
      if (income) doc.source = st.source; else doc.category = st.category;
      try {
        await store.addWallet(doc);
        wm = date.slice(0, 7);
        closeModal();
        toast(t(income ? 'w_toast_in' : 'w_toast_out', { v: fmt(amountUAH, 'UAH') }));
      } catch (ex) { $err.textContent = ex.message || String(ex); btn.disabled = false; }
    };
  });
}

/** Відкласти з гаманця в копілку — не більше, ніж є в гаманці і ніж бракує до цілі */
function allocForm(piggyId) {
  const p = data.piggies.find(x => x.id === piggyId);
  if (!p) return;
  const bal = walletSums().balance;
  const room = roomOf(p);
  const roomUAH = round2(toUAH(room, p.currency));
  const max = Math.max(0, Math.floor(Math.min(bal, roomUAH) * 100) / 100);
  openModal(`
    <h2>${esc(t('w_alloc_to', { name: p.name }))}</h2>
    <div class="info-list" style="margin-bottom:14px">
      <div class="info-row"><span>${esc(t('w_balance'))}</span><span class="num">${fmt(bal, 'UAH')}</span></div>
      <div class="info-row"><span>${esc(t('w_room_label'))}</span><span class="num">${fmt(room, p.currency)}${p.currency !== 'UAH' ? ` ≈ ${fmt(roomUAH, 'UAH')}` : ''}</span></div>
    </div>
    <form novalidate>
      <div class="field"><label for="af-amount">${esc(t('w_alloc_amount'))}</label>
        <div class="input-row"><input id="af-amount" class="input num" inputmode="decimal" placeholder="0" autocomplete="off">
        <button type="button" class="btn btn-ghost btn-sm" id="af-max">${esc(t('w_max'))} · ${fmt(max, 'UAH', { digits: 0 })}</button></div></div>
      <div class="conv-preview" id="af-prev" hidden></div>
      <p class="error-text" id="af-err"></p>
      <div class="actions"><button type="button" class="btn btn-ghost" data-action="close-modal">${esc(t('cancel'))}</button>
        <button type="submit" class="btn btn-primary">${esc(t('w_put'))}</button></div>
    </form>`, sheet => {
    const $amt = sheet.querySelector('#af-amount'), $prev = sheet.querySelector('#af-prev'), $err = sheet.querySelector('#af-err');
    const upd = () => {
      const v = parseNum($amt.value);
      if (!(v > 0)) { $prev.hidden = true; return; }
      const inP = convert(v, 'UAH', p.currency, rates);
      $prev.hidden = false;
      $prev.innerHTML = [
        t('w_after_wallet', { v: fmt(bal - v, 'UAH') }),
        t('w_after_piggy', { v: fmt(balanceOf(p.id) + inP, p.currency), goal: fmt(p.goal, p.currency) }),
      ].map(esc).join('<br>');
    };
    $amt.oninput = upd;
    sheet.querySelector('#af-max').onclick = () => { $amt.value = String(max).replace('.', ','); upd(); };
    sheet.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const v = round2(parseNum($amt.value));
      if (!(v > 0)) { $err.textContent = t('err_amount'); return; }
      if (v > bal + 0.005) { $err.textContent = t('w_err_wallet', { v: fmt(bal, 'UAH') }); return; }
      if (v > roomUAH + 0.5) { $err.textContent = t('w_err_room', { v: fmt(room, p.currency) }); return; }
      const amount = Math.min(room, round2(convert(v, 'UAH', p.currency, rates)));
      const wasPct = pctOf(p);
      try {
        await store.addTx({
          piggyId: p.id, type: 'deposit', amount, inAmount: v, inCurrency: 'UAH', amountUAH: v, fromWallet: true,
          rates: { USD: rates.USD, EUR: rates.EUR, date: rates.date || todayISO() }, date: todayISO(), note: t('w_from_wallet'),
        });
        closeModal();
        if (wasPct < 100 && pctOf(p) >= 100) { confetti(); toast(t('toast_goal')); }
        else toast(t('w_toast_put', { v: fmt(v, 'UAH'), name: p.name }));
      } catch (ex) { $err.textContent = ex.message || String(ex); }
    };
  });
}

// ---------------- Налаштування ----------------
function renderSettings() {
  return `${topbar()}
    <div class="section-title" style="margin-top:4px">${esc(t('settings'))}</div>
    <section class="card" style="display:grid;gap:16px">
      <div>
        <div class="field"><span class="lbl">${esc(t('account'))}</span>
          <div style="display:flex;align-items:center;gap:12px">
            ${user.photo ? `<img src="${esc(user.photo)}" alt="" width="44" height="44" style="border-radius:50%" referrerpolicy="no-referrer">` : '<div style="width:44px;height:44px;border-radius:50%;background:var(--g-pink)"></div>'}
            <div><div style="font-weight:500">${esc(user.demo ? t('demo_mode') : user.name)}</div><div class="muted" style="font-size:13px">${esc(user.email)}</div></div>
          </div>
        </div>
      </div>
      <div class="field"><span class="lbl">${esc(t('language'))}</span>${langSeg()}</div>
      <button class="btn btn-ghost btn-block" data-action="export">⬇ ${esc(t('export_data'))}</button>
      <button class="btn btn-danger btn-block" data-action="logout">${esc(t('logout'))}</button>
      <p class="hint" style="margin:0">${esc(t('about'))}</p>
    </section>
    <section class="card help-card">${helpBtn('settings-help')}</section>
    <section class="card credits-card">${credits()}<p class="hint">${esc(t('support_hint'))}</p></section>
    ${nav('settings')}`;
}

// ---------------- Роутер ----------------
function render() {
  if (!user) { homeAnimated = false; renderLogin(); return; }
  if (!loaded) { $app.innerHTML = `<div class="login"><p class="muted">${esc(t('loading'))}</p></div>`; return; }
  const h = location.hash || '#/';
  let html;
  if (h.startsWith('#/p/')) html = renderPiggy(decodeURIComponent(h.slice(4)));
  else if (h === '#/analytics') html = renderAnalytics();
  else if (h === '#/settings') html = renderSettings();
  else if (h === '#/wallet') html = renderWallet();
  else html = renderHome();
  if (html) $app.innerHTML = `<main class="shell">${html}</main>`;
  flash = null;
  // Анімація головної — лише коли на неї заходять, а не при кожному оновленні даних
  const isHome = html && !h.startsWith('#/p/') && !['#/analytics', '#/settings', '#/wallet'].includes(h);
  if (isHome && !homeAnimated) { homeAnimated = true; animateHome(); }
  if (!isHome) homeAnimated = false;
}

const easeOutCubic = x => 1 - Math.pow(1 - x, 3);

/** Суми в плитках рахуються від нуля, а кільця копілок заповнюються до свого відсотка */
function animateHome() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const jobs = [];

  $app.querySelectorAll('.kpis [data-count]').forEach(el => {
    const to = Number(el.dataset.count) || 0, kind = el.dataset.kind;
    const show = v => kind === 'pct' ? `${Math.floor(v)}%` : fmt(v, kind, { digits: 0 });
    el.textContent = show(0);
    jobs.push({ el, delay: 350, dur: 2600, step: e => { el.textContent = show(to * e); } });
  });

  $app.querySelectorAll('.piggy-card .ring-wrap svg').forEach((svg, i) => {
    const arc = svg.querySelector('circle[stroke-dasharray]');
    const label = svg.querySelector('text');
    const pct = parseInt(label?.textContent, 10) || 0;
    const [len, C] = arc ? arc.getAttribute('stroke-dasharray').split(' ').map(Number) : [0, 0];
    const set = e => {
      if (arc) arc.setAttribute('stroke-dasharray', `${Math.max(0.01, len * e)} ${C}`);
      if (label) label.textContent = `${Math.floor(pct * e)}%`;
    };
    set(0);
    jobs.push({ el: svg, delay: 600 + i * 180, dur: 2400, step: set });
  });

  if (!jobs.length) return;
  const t0 = performance.now();
  const tick = now => {
    let running = false;
    for (const j of jobs) {
      if (!j.el.isConnected) continue;
      const k = Math.min(1, Math.max(0, (now - t0 - j.delay) / j.dur));
      j.step(easeOutCubic(k));
      if (k < 1) running = true;
    }
    if (running) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });

// ---------------- Модальні вікна ----------------
function openModal(html, onMount) {
  $modal.innerHTML = `<div class="modal-backdrop" data-action="close-modal-bg"><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div></div>`;
  document.body.style.overflow = 'hidden';
  onMount && onMount($modal.querySelector('.sheet'));
  setTimeout(() => $modal.querySelector('input:not([type=hidden])')?.focus(), 50);
}
function closeModal() { $modal.innerHTML = ''; document.body.style.overflow = ''; render(); }

function piggyForm(p) {
  const editing = !!p;
  const st = {
    name: p?.name || '', animal: p?.animal || ANIMALS[0].id, currency: p?.currency || 'UAH',
    goal: p?.goal ?? '', deadline: p?.deadline || '', options: { ...DEFAULT_OPTS, ...(p?.options || {}) },
  };
  const hasTx = editing && txsOf(p.id).length > 0;
  const toggle = (k) => `<label class="toggle"><div><div class="t-title">${esc(t('opt_' + k))}</div><div class="t-desc">${esc(t('opt_' + k + '_desc'))}</div></div>
    <span class="switch"><input type="checkbox" data-opt="${k}" ${st.options[k] ? 'checked' : ''}><span></span></span></label>`;

  openModal(`
    <h2>${esc(editing ? t('edit') : t('new_piggy'))}</h2>
    <form id="piggy-form" novalidate>
      <div class="field"><label for="pf-name">${esc(t('piggy_name'))}</label><input id="pf-name" class="input" maxlength="40" placeholder="${esc(t('piggy_name_ph'))}" value="${esc(st.name)}"></div>
      <div class="field"><span class="lbl">${esc(t('choose_animal'))}</span>
        <div class="animal-pick">${ANIMALS.map(a => `<button type="button" data-animal="${a.id}" class="${st.animal === a.id ? 'on' : ''} ${a.cut ? 'cut' : ''}"><img src="${a.src}" alt="">${esc(a.name[getLang()])}</button>`).join('')}</div></div>
      <div class="field"><span class="lbl">${esc(t('currency'))}</span>
        <div class="seg" id="pf-cur">${CURRENCIES.map(c => `<button type="button" data-v="${c}" class="${st.currency === c ? 'on' : ''}" ${hasTx && c !== st.currency ? 'disabled' : ''}>${c}</button>`).join('')}</div></div>
      <div class="field"><label for="pf-goal">${esc(t('goal_amount'))}</label><input id="pf-goal" class="input num" inputmode="decimal" placeholder="0" value="${esc(st.goal)}"></div>
      <div class="field"><span class="lbl">${esc(t('options_title'))}</span>
        <div class="toggles">${toggle('deadline')}
          <div class="field" id="pf-deadline-wrap" style="margin:4px 0 8px" ${st.options.deadline ? '' : 'hidden'}><label for="pf-deadline">${esc(t('deadline_input'))}</label><input id="pf-deadline" class="input" type="date" min="${todayISO()}" value="${esc(st.deadline)}"></div>
          ${toggle('equiv')}${toggle('chart')}${toggle('stats')}${toggle('history')}</div></div>
      <p class="error-text" id="pf-err"></p>
      <div class="actions"><button type="button" class="btn btn-ghost" data-action="close-modal">${esc(t('cancel'))}</button>
        <button type="submit" class="btn btn-primary">${esc(editing ? t('save') : t('create'))}</button></div>
    </form>`, sheet => {
    sheet.querySelectorAll('[data-animal]').forEach(b => b.onclick = () => {
      st.animal = b.dataset.animal;
      sheet.querySelectorAll('[data-animal]').forEach(x => x.classList.toggle('on', x === b));
    });
    sheet.querySelectorAll('#pf-cur button').forEach(b => b.onclick = () => {
      st.currency = b.dataset.v;
      sheet.querySelectorAll('#pf-cur button').forEach(x => x.classList.toggle('on', x === b));
    });
    sheet.querySelectorAll('[data-opt]').forEach(cb => cb.onchange = () => {
      st.options[cb.dataset.opt] = cb.checked;
      if (cb.dataset.opt === 'deadline') sheet.querySelector('#pf-deadline-wrap').hidden = !cb.checked;
    });
    sheet.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const err = sheet.querySelector('#pf-err');
      const name = sheet.querySelector('#pf-name').value.trim();
      const goal = parseNum(sheet.querySelector('#pf-goal').value);
      const deadline = sheet.querySelector('#pf-deadline').value;
      if (!name) { err.textContent = t('err_name'); return; }
      if (!(goal > 0)) { err.textContent = t('err_goal'); return; }
      if (st.options.deadline && (!deadline || (deadline <= todayISO() && deadline !== p?.deadline))) { err.textContent = t('err_deadline'); return; }
      const payload = { name, animal: st.animal, currency: st.currency, goal: round2(goal), deadline: st.options.deadline ? deadline : '', options: st.options };
      try {
        if (editing) await store.updatePiggy(p.id, payload); else await store.addPiggy(payload);
        closeModal(); toast(t('toast_saved'));
      } catch (ex) { err.textContent = ex.message || String(ex); }
    };
  });
}

function txForm(piggyId, type) {
  const p = data.piggies.find(x => x.id === piggyId);
  if (!p) return;
  const st = { type, inCurrency: p.currency, date: todayISO(), rates: null, ratesDate: null, fellBack: false };
  const bal = balanceOf(p.id);

  openModal(`
    <h2 id="tf-title">${esc(t(type === 'deposit' ? 'tx_title_dep' : 'tx_title_wd'))} · ${esc(p.name)}</h2>
    <form id="tx-form" novalidate>
      <div class="field"><div class="seg type" id="tf-type">
        <button type="button" data-v="deposit" class="${type === 'deposit' ? 'on' : ''}">＋ ${esc(t('deposit'))}</button>
        <button type="button" data-v="withdraw" class="${type === 'withdraw' ? 'on' : ''}" ${bal <= 0 ? 'disabled' : ''}>− ${esc(t('withdraw'))}</button></div></div>
      <div class="field"><label for="tf-amount">${esc(t('amount'))}</label>
        <div class="input-row"><input id="tf-amount" class="input num" inputmode="decimal" placeholder="0" autocomplete="off">
        <div class="seg" id="tf-cur">${CURRENCIES.map(c => `<button type="button" data-v="${c}" class="${c === p.currency ? 'on' : ''}">${c}</button>`).join('')}</div></div></div>
      <div class="conv-preview" id="tf-preview" hidden></div>
      <div class="field" style="margin-top:14px"><label for="tf-date">${esc(t('date'))}</label><input id="tf-date" class="input" type="date" value="${st.date}" max="${todayISO()}"></div>
      <div class="field"><label for="tf-note">${esc(t('note'))}</label><input id="tf-note" class="input" maxlength="80" placeholder="${esc(t('note_ph'))}"></div>
      <label class="toggle" id="tf-back" ${type === 'withdraw' ? '' : 'hidden'}><div><div class="t-title">${esc(t('w_back_toggle'))}</div><div class="t-desc">${esc(t('w_back_toggle_desc'))}</div></div>
        <span class="switch"><input type="checkbox" id="tf-back-cb"><span></span></span></label>
      <p class="error-text" id="tf-err"></p>
      <div class="actions"><button type="button" class="btn btn-ghost" data-action="close-modal">${esc(t('cancel'))}</button>
        <button type="submit" class="btn btn-primary" id="tf-submit">${esc(t(type === 'deposit' ? 'deposit' : 'withdraw'))}</button></div>
    </form>`, sheet => {
    const $amt = sheet.querySelector('#tf-amount'), $prev = sheet.querySelector('#tf-preview'), $date = sheet.querySelector('#tf-date');
    const $err = sheet.querySelector('#tf-err');

    async function loadRates() {
      if (st.ratesDate === st.date && st.rates) return st.rates;
      $prev.hidden = false; $prev.textContent = t('conv_loading');
      const r = await ratesOn(st.date);
      st.fellBack = !r;
      st.rates = r || rates;
      st.ratesDate = st.date;
      return st.rates;
    }

    async function updatePreview() {
      const v = parseNum($amt.value);
      if (!(v > 0)) { $prev.hidden = true; return; }
      const r = await loadRates();
      const inPiggy = convert(v, st.inCurrency, p.currency, r);
      const after = st.type === 'deposit' ? bal + inPiggy : bal - inPiggy;
      const parts = [];
      if (st.inCurrency !== p.currency) parts.push(t('conv_preview', { from: fmt(v, st.inCurrency), to: fmt(inPiggy, p.currency), date: fmtDate(r.date || st.date) }));
      const show = new Set(['UAH', 'USD', p.currency]);
      parts.push([...show].map(c => fmt(convert(v, st.inCurrency, c, r), c)).join(' · '));
      parts.push(`${t('saved')}: ${fmt(Math.max(0, after), p.currency)}${p.currency !== 'UAH' ? ' (≈ ' + fmt(convert(Math.max(0, after), p.currency, 'UAH', rates), 'UAH') + ')' : ''}`);
      if (st.fellBack) parts.push(t('conv_failed'));
      $prev.innerHTML = parts.map(esc).join('<br>');
      $prev.hidden = false;
    }

    sheet.querySelectorAll('#tf-type button').forEach(b => b.onclick = () => {
      st.type = b.dataset.v;
      sheet.querySelectorAll('#tf-type button').forEach(x => x.classList.toggle('on', x === b));
      sheet.querySelector('#tf-title').textContent = `${t(st.type === 'deposit' ? 'tx_title_dep' : 'tx_title_wd')} · ${p.name}`;
      sheet.querySelector('#tf-submit').textContent = t(st.type === 'deposit' ? 'deposit' : 'withdraw');
      sheet.querySelector('#tf-back').hidden = st.type !== 'withdraw';
      updatePreview();
    });
    sheet.querySelectorAll('#tf-cur button').forEach(b => b.onclick = () => {
      st.inCurrency = b.dataset.v;
      sheet.querySelectorAll('#tf-cur button').forEach(x => x.classList.toggle('on', x === b));
      updatePreview();
    });
    $amt.oninput = updatePreview;
    $date.onchange = () => { st.date = $date.value || todayISO(); updatePreview(); };

    sheet.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      $err.textContent = '';
      const v = parseNum($amt.value);
      if (!(v > 0)) { $err.textContent = t('err_amount'); return; }
      if (st.date > todayISO()) { $err.textContent = t('err_future'); return; }
      const btn = sheet.querySelector('#tf-submit'); btn.disabled = true;
      const r = await loadRates();
      const amount = round2(convert(v, st.inCurrency, p.currency, r));
      if (st.type === 'withdraw' && amount > bal + 0.005) { $err.textContent = t('err_balance', { bal: fmt(bal, p.currency) }); btn.disabled = false; return; }
      const wasPct = pctOf(p);
      try {
        flash = { piggyId: p.id, kind: st.type };
        await store.addTx({
          piggyId: p.id, type: st.type, amount, inAmount: round2(v), inCurrency: st.inCurrency,
          amountUAH: round2(convert(amount, p.currency, 'UAH', r)), rates: { USD: r.USD, EUR: r.EUR, date: r.date || st.date },
          date: st.date, note: sheet.querySelector('#tf-note').value.trim(),
          ...(st.type === 'withdraw' && sheet.querySelector('#tf-back-cb').checked ? { toWallet: true } : {}),
        });
        closeModal();
        if (st.type === 'deposit') {
          coins(p.id);
          if (wasPct < 100 && pctOf(p) >= 100) { confetti(); toast(t('toast_goal')); }
          else toast(t('toast_dep', { v: fmt(amount, p.currency) }));
        } else toast(t('toast_wd', { v: fmt(amount, p.currency) }));
      } catch (ex) { flash = null; $err.textContent = ex.message || String(ex); btn.disabled = false; }
    };
  });
}

// ---------------- Ефекти ----------------
let toastTimer;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}
function coins(piggyId) {
  requestAnimationFrame(() => {
    const pet = document.querySelector(`[data-pet="${CSS.escape(piggyId)}"]`);
    if (!pet) return;
    for (let i = 0; i < 6; i++) {
      const c = document.createElement('span');
      c.className = 'coin'; c.textContent = '🪙';
      c.style.left = `${20 + Math.random() * 60}%`; c.style.animationDelay = `${i * 0.12}s`;
      pet.parentElement.appendChild(c);
      setTimeout(() => c.remove(), 1800);
    }
  });
}
function confetti() {
  const colors = ['#FB5607', '#8338EC', '#FFBE0B', '#2FD08A', '#E9ECEF'];
  for (let i = 0; i < 90; i++) {
    const c = document.createElement('i');
    c.className = 'confetti';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = colors[i % colors.length];
    c.style.animationDuration = 2 + Math.random() * 2 + 's';
    c.style.animationDelay = Math.random() * .6 + 's';
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 5000);
  }
}

// ---------------- Події ----------------
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const a = el.dataset.action;
  if (a === 'close-modal-bg' && e.target !== el) return; // клік всередині вікна
  switch (a) {
    case 'google':
      try { await store.signInGoogle(); } catch (ex) { console.error(ex); renderLogin(t('login_error') + (ex.code ? ` (${ex.code})` : '')); }
      break;
    case 'demo': store.enterDemo(); location.reload(); break;
    case 'lang': setLang(el.dataset.v); render(); break;
    case 'open': location.hash = '#/p/' + encodeURIComponent(el.dataset.id); break;
    case 'home': location.hash = '#/'; break;
    case 'new-piggy': piggyForm(null); break;
    case 'edit-piggy': piggyForm(data.piggies.find(p => p.id === el.dataset.id)); break;
    case 'delete-piggy': {
      const p = data.piggies.find(x => x.id === el.dataset.id);
      if (p && confirm(t('confirm_delete_piggy', { name: p.name }))) { await store.deletePiggy(p.id); location.hash = '#/'; toast(t('toast_deleted')); }
      break;
    }
    case 'tx': txForm(el.dataset.id, el.dataset.type); break;
    case 'delete-tx':
      if (confirm(t('confirm_delete_tx'))) { await store.deleteTx(el.dataset.id); toast(t('toast_deleted')); }
      break;
    case 'close-modal': case 'close-modal-bg': closeModal(); break;
    case 'an-period': an.period = el.dataset.v; an.from = ''; an.to = ''; render(); break;
    case 'export': exportData(); break;
    case 'w-income': walletForm('income'); break;
    case 'w-expense': walletForm('expense'); break;
    case 'w-alloc': allocForm(el.dataset.id); break;
    case 'w-del':
      if (confirm(t('confirm_delete_tx'))) { await store.deleteWallet(el.dataset.id); toast(t('toast_deleted')); }
      break;
    case 'wm': {
      const next = shiftMonth(wm, Number(el.dataset.v));
      if (next <= todayISO().slice(0, 7)) { wm = next; render(); }
      break;
    }
    case 'help': openModal(helpHTML(PIGGY_LOGO)); $modal.querySelector('.sheet').classList.add('help-sheet'); break;
    case 'logout': await store.signOut(); break;
  }
});

document.addEventListener('change', e => {
  const k = e.target.dataset?.change;
  if (!k) return;
  if (k === 'an-from') an.from = e.target.value;
  if (k === 'an-to') an.to = e.target.value;
  if (k === 'an-piggy') an.piggy = e.target.value;
  if (k === 'an-type') an.type = e.target.value;
  render();
});

document.addEventListener('keydown', e => { if (e.key === 'Escape' && $modal.innerHTML) closeModal(); });

function exportData() {
  const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), ...data }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `moi-hroshyky-${todayISO()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------------- Старт ----------------
async function boot() {
  store.setErrorHandler(e => { console.error(e); toast('⚠ ' + (e.code || e.message || e)); });
  render();
  currentRates().then(r => {
    rates = r;
    if (user && loaded) render();
    if (!user) render();
  });
  await store.watchAuth(async u => {
    user = u;
    loaded = false;
    if (!u) { store.stop(); render(); return; }
    render();
    await store.start(u, d => { data = d; loaded = true; if (!$modal.innerHTML) render(); });
  });
}

boot();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
