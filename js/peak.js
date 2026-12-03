// «Пікова» картка для стартового екрана: темна картка зі світінням по краях, сітка,
// плавна лінія, що малюється, точка на піку, число, що рахує вгору, і перемикач періоду.
// Усе в одиницях картки 540 × 696; розміри в CSS рахуються від ширини картки (cqw).

import { t, locale } from './i18n.js';

const W = 540;
const X0 = 20, X1 = 504;          // межі графіка по горизонталі
const TOP = 158, BOTTOM = 385;    // межі графіка по вертикалі
const DOT_R = 13;

const clamp01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = x => { const k = clamp01(x); return k * k * (3 - 2 * k); };
const easeInOut = x => { const k = clamp01(x); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
const easeOut = x => 1 - Math.pow(1 - clamp01(x), 3);
const overshoot = x => { const k = clamp01(x) - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k; };

/** Приклад даних: поповнення копілок у гривнях за тиждень / місяць / рік */
const MONTH = [120, 150, 180, 200, 240, 260, 230, 210, 190, 170, 160, 190, 260, 600, 2100, 2600, 2800, 2500, 1700, 900, 520, 380, 300, 260, 250, 260, 280, 300, 320, 350];
const DATA = {
  week: [300, 450, 380, 900, 2400, 1200, 650],
  month: MONTH,
  year: [3200, 3800, 3600, 5100, 6000, 5500, 7500, 8600, 8100, 13900, 11300, 10100],
};

function labelsFor(period) {
  const loc = locale();
  if (period === 'week') {
    const f = new Intl.DateTimeFormat(loc, { weekday: 'short' });
    return Array.from({ length: 7 }, (_, i) => f.format(new Date(2026, 0, 5 + i))); // 5.01.2026 — понеділок
  }
  if (period === 'year') {
    const f = new Intl.DateTimeFormat(loc, { month: 'long' });
    return Array.from({ length: 12 }, (_, i) => f.format(new Date(2026, i, 1)));
  }
  return MONTH.map((_, i) => t('pk_day', { n: i + 1 }));
}

/** Монотонна кубічна крива через рівномірні точки (без «перельотів»), значення y для кожної одиниці x */
function buildCurve(values) {
  const n = values.length;
  let lo = Infinity, hi = -Infinity, peak = 0;
  values.forEach((v, i) => { if (v < lo) lo = v; if (v > hi) { hi = v; peak = i; } });
  const span = hi - lo || 1;
  const y = values.map(v => TOP + (1 - (v - lo) / span) * (BOTTOM - TOP));
  const h = (X1 - X0) / (n - 1);
  const d = []; for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / h);
  // дотичні за Фрічем—Карлсоном
  const m = [d[0]];
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  m.push(d[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; }
  }
  const ys = new Float32Array(W + 1);
  for (let x = 0; x <= W; x++) {
    if (x <= X0) { ys[x] = y[0]; continue; }
    if (x >= X1) { ys[x] = y[n - 1]; continue; }
    const tt = (x - X0) / h, i = Math.min(n - 2, Math.floor(tt)), f = tt - i;
    const f2 = f * f, f3 = f2 * f;
    ys[x] = (2 * f3 - 3 * f2 + 1) * y[i] + (f3 - 2 * f2 + f) * h * m[i] + (-2 * f3 + 3 * f2) * y[i + 1] + (f3 - f2) * h * m[i + 1];
  }
  return { ys, peakX: X0 + peak * h, peakIdx: peak, lo, hi, n };
}
const yAt = (ys, x) => {
  const c = Math.max(0, Math.min(W, x)), i = Math.min(W - 1, Math.floor(c)), f = c - i;
  return ys[i] * (1 - f) + ys[i + 1] * f;
};
/** Момент (0..1) кривої easeInOut, коли вона досягає значення target */
function invEase(target) {
  let a = 0, b = 1;
  for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (easeInOut(m) < target) a = m; else b = m; }
  return (a + b) / 2;
}
const lineAlpha = d => Math.exp(-Math.pow(Math.abs(d) / 108, 1.44));

const CHEVRON = '<svg viewBox="0 0 12 7" aria-hidden="true"><path d="M.8.8 6 6 11.2.8" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CHECK = '<svg viewBox="0 0 12 9" aria-hidden="true"><path d="M1 4.6 4.4 8 11 1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ARROW = '<svg viewBox="0 0 8 8" aria-hidden="true"><path d="M.6 7.4 7.2.8M2 .6h5.4V6" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** Випадкова мотиваційна фраза для верхнього кута картки */
function motto() {
  const list = t('pk_motto').split('|');
  return list[Math.floor(Math.random() * list.length)];
}

/** HTML картки (вставляється в розмітку стартового екрана) */
export function peakCardHTML() {
  return `<div class="peak" data-peak>
    <i class="peak-halo" aria-hidden="true"></i>
    <div class="peak-card glow glow-blue">
      <i class="glow-lift" aria-hidden="true"></i>
      <i class="peak-grid" aria-hidden="true"></i>
      <svg class="peak-svg" viewBox="0 0 540 696" aria-hidden="true">
        <defs>
          <linearGradient id="pk-line" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="540" y2="0"></linearGradient>
          <radialGradient id="pk-dot-glow"><stop offset="0" stop-color="#287dff" stop-opacity=".5"/><stop offset=".5" stop-color="#287dff" stop-opacity=".45"/><stop offset=".7" stop-color="#287dff" stop-opacity=".16"/><stop offset="1" stop-color="#287dff" stop-opacity="0"/></radialGradient>
          <linearGradient id="pk-dot-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2680ff"/><stop offset=".45" stop-color="#75aafa"/><stop offset="1" stop-color="#d0e4fd"/></linearGradient>
        </defs>
        <path class="pk-line" stroke="url(#pk-line)" fill="none" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
        <g class="pk-dot" opacity="0">
          <circle r="30" fill="url(#pk-dot-glow)"/>
          <circle class="pk-pulse" r="${DOT_R}" fill="none" stroke="#78afff" stroke-opacity="0"/>
          <circle r="${DOT_R}" fill="url(#pk-dot-body)"/>
        </g>
      </svg>
      <div class="pk-hover" aria-hidden="true"></div>
      <div class="pk-read" aria-hidden="true"><b></b><span></span></div>
      <p class="pk-updated">${motto()}</p>
      <button type="button" class="pk-pill" aria-haspopup="listbox" aria-expanded="false"><span></span>${CHEVRON}</button>
      <div class="pk-menu" role="listbox" aria-label="${t('pk_period')}"></div>
      <p class="pk-title">${t('pk_title')}</p>
      <div class="pk-value"><span class="pk-num"></span><span class="pk-suffix">₴</span><i class="pk-arrow">${ARROW}</i></div>
      <p class="pk-caption"></p>
    </div>
  </div>`;
}

let current = null;

/** Оживити картку після вставки HTML. Повертає функцію зупинки. */
export function mountPeak(root) {
  if (current) current();
  if (!root) return () => {};
  const card = root.querySelector('.peak-card');
  const q = s => root.querySelector(s);
  const line = q('.pk-line'), grad = q('#pk-line'), dot = q('.pk-dot'), pulseEl = q('.pk-pulse');
  const lift = q('.glow-lift'), grid = q('.peak-grid');
  const numEl = q('.pk-num'), valueEl = q('.pk-value'), arrowEl = q('.pk-arrow'), captionEl = q('.pk-caption');
  const pill = q('.pk-pill'), menu = q('.pk-menu'), read = q('.pk-read'), hoverEl = q('.pk-hover');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const nf = new Intl.NumberFormat(locale(), { maximumFractionDigits: 0 });

  // стопи градієнта лінії створюємо один раз
  const STOPS = 40;
  const stops = Array.from({ length: STOPS + 1 }, (_, i) => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
    s.setAttribute('offset', String(i / STOPS));
    s.setAttribute('stop-color', '#6496e2');
    grad.appendChild(s);
    return s;
  });

  const S = {
    period: 'month', curve: null, from: null, morph: 1,
    labels: [], value: 0, valueFrom: 0, valueT: 1, shown: 0,
    hover: null, hoverX: 0, hoverMix: 0,
    clock: reduce ? 4 : 0, started: reduce, raf: 0, last: 0, alive: true,
  };

  function setPeriod(p, first) {
    const data = DATA[p];
    const next = buildCurve(data);
    if (!first) {
      // починаємо морфінг від того, що зараз на екрані
      const k = easeInOut(S.morph);
      if (S.from && S.morph < 1) {
        const ys = new Float32Array(W + 1);
        for (let x = 0; x <= W; x++) ys[x] = S.from.ys[x] + (S.curve.ys[x] - S.from.ys[x]) * k;
        S.from = { ...S.curve, ys, peakX: S.from.peakX + (S.curve.peakX - S.from.peakX) * k };
      } else S.from = S.curve;
      S.morph = reduce ? 1 : 0;
      S.valueFrom = S.shown; S.valueT = reduce ? 1 : 0;
    }
    S.period = p; S.curve = next; S.labels = labelsFor(p);
    S.value = data.reduce((a, b) => a + b, 0);
    pill.querySelector('span').textContent = t('pk_' + p);
    captionEl.textContent = t('pk_caption', { label: S.labels[next.peakIdx] });
    menu.innerHTML = ['week', 'month', 'year'].map(k => `<button type="button" role="option" data-p="${k}" aria-selected="${k === p}">${t('pk_' + k)}${k === p ? CHECK : ''}</button>`).join('');
    kick();
  }

  function frame(tm) {
    return {
      grid: smooth(tm / 0.9),
      draw: easeInOut((tm - 0.25) / 2.1),
      dotS: overshoot((tm - 0.25) / 0.4),
      dotA: smooth((tm - 0.25) / 0.2),
      num: easeOut((tm - 1.0) / 1.7),
      numA: smooth((tm - 1.0) / 0.45),
      numY: 1 - easeOut((tm - 1.0) / 0.7),
      arrow: overshoot((tm - 2.65) / 0.45),
      arrowA: smooth((tm - 2.65) / 0.18),
      breath: tm > 3.3 ? 0.6 * Math.pow(Math.sin(Math.PI * (tm - 3.3) / 7), 2) : 0,
    };
  }

  function draw(dt) {
    const hovering = S.hover !== null;
    if (S.started && !reduce && !(hovering && S.clock > 3.3)) S.clock += dt;
    const F = frame(S.started ? S.clock : 0);
    if (reduce) F.breath = 0;

    if (S.morph < 1) S.morph = Math.min(1, S.morph + dt / 0.75);
    const mk = easeInOut(S.morph), C = S.curve, mixing = S.from && S.morph < 1;
    let ys = C.ys;
    if (mixing) { ys = new Float32Array(W + 1); for (let x = 0; x <= W; x++) ys[x] = S.from.ys[x] + (C.ys[x] - S.from.ys[x]) * mk; }
    const peakX = mixing ? S.from.peakX + (C.peakX - S.from.peakX) * mk : C.peakX;
    const lo = mixing ? S.from.lo + (C.lo - S.from.lo) * mk : C.lo;
    const hi = mixing ? S.from.hi + (C.hi - S.from.hi) * mk : C.hi;

    // наведення: точка їде за курсором, коли лінія вже домальована
    const restX = peakX + 8;
    const landed = F.draw * W >= restX && F.dotA > 0.99;
    const want = hovering && (landed || reduce);
    if (hovering) S.hoverX = reduce ? S.hover : S.hoverX + (S.hover - S.hoverX) * (1 - Math.exp(-dt * 14));
    S.hoverMix = reduce ? (want ? 1 : 0) : S.hoverMix + ((want ? 1 : 0) - S.hoverMix) * (1 - Math.exp(-dt * 10));

    // число
    if (S.valueT < 1) S.valueT = Math.min(1, S.valueT + dt / 0.9);
    S.shown = (S.valueFrom + (S.value - S.valueFrom) * easeOut(S.valueT)) * F.num;
    const txt = nf.format(Math.round(S.shown));
    if (numEl.textContent !== txt) numEl.textContent = txt;
    valueEl.style.opacity = F.numA.toFixed(3);
    valueEl.style.transform = `translateY(${(F.numY * 0.9).toFixed(3)}cqw)`;
    valueEl.style.filter = F.numY > 0.01 ? `blur(${(F.numY * 1.1).toFixed(2)}cqw)` : '';
    arrowEl.style.opacity = F.arrowA.toFixed(3);
    arrowEl.style.transform = `scale(${Math.max(0, F.arrow).toFixed(3)})`;

    grid.style.opacity = (0.23 * F.grid).toFixed(3);
    lift.style.opacity = F.breath.toFixed(3);

    // лінія: яскрава «комета» під час малювання, далі світиться лише біля піку
    const x1 = F.draw * W;
    if (x1 > 0.5) {
      const head = 0.95 * (1 - smooth((F.draw - 0.8) / 0.2));
      for (let i = 0; i <= STOPS; i++) {
        const x = (i / STOPS) * W;
        let a = lineAlpha(x - peakX - 12);
        if (head > 0.001 && x <= x1 + 10) a = Math.max(a, head * Math.exp(-Math.max(0, x1 - x) / 70));
        stops[i].setAttribute('stop-opacity', a.toFixed(3));
      }
      let d = `M0 ${ys[0].toFixed(2)}`;
      for (let x = 2; x < x1; x += 2) d += `L${x} ${ys[x].toFixed(2)}`;
      d += `L${x1.toFixed(2)} ${yAt(ys, x1).toFixed(2)}`;
      line.setAttribute('d', d);
    } else line.setAttribute('d', '');

    // точка
    if (F.dotA > 0.001) {
      const baseX = Math.min(x1, restX);
      const dx = baseX + (S.hoverX - baseX) * S.hoverMix;
      const dy = yAt(ys, dx) + 2.6 * (1 - S.hoverMix) * clamp01(baseX / restX);
      dot.setAttribute('opacity', F.dotA.toFixed(3));
      dot.setAttribute('transform', `translate(${dx.toFixed(2)} ${dy.toFixed(2)}) scale(${Math.max(0, F.dotS).toFixed(3)})`);
      // хвиля-кільце, коли точка сідає на пік
      const since = S.clock - (0.25 + 2.1 * invEase(restX / W));
      const p = since > 0 && since < 1.1 && !reduce ? since / 1.1 : -1;
      if (p >= 0) {
        pulseEl.setAttribute('r', (DOT_R + 26 * easeOut(p)).toFixed(2));
        pulseEl.setAttribute('stroke-opacity', (0.55 * (1 - p) * (1 - p)).toFixed(3));
        pulseEl.setAttribute('stroke-width', (2.2 * (1 - p) + 0.6).toFixed(2));
      } else pulseEl.setAttribute('stroke-opacity', '0');

      // підказка зі значенням
      read.style.opacity = S.hoverMix.toFixed(3);
      read.style.left = `${(dx / W * 100).toFixed(2)}%`;
      read.style.top = `${((dy - 26) / 696 * 100).toFixed(2)}%`;
      if (S.hoverMix > 0.01) {
        const v = lo + ((BOTTOM - yAt(ys, dx)) / (BOTTOM - TOP)) * (hi - lo);
        const idx = Math.round(((Math.max(X0, Math.min(X1, dx)) - X0) / (X1 - X0)) * (C.n - 1));
        read.querySelector('b').textContent = `${nf.format(Math.max(0, Math.round(v)))} ₴`;
        read.querySelector('span').textContent = S.labels[idx] || '';
      }
    } else dot.setAttribute('opacity', '0');
  }

  const busy = () => S.started && (!reduce || S.morph < 1 || Math.abs(S.hoverMix - (S.hover !== null ? 1 : 0)) > 0.001);
  function tick() {
    S.raf = 0;
    if (!S.alive || !root.isConnected) return stop();
    const now = performance.now(), dt = Math.min(0.1, Math.max(0, (now - S.last) / 1000));
    S.last = now;
    draw(dt);
    if (!document.hidden && busy()) S.raf = requestAnimationFrame(tick);
  }
  function kick() {
    if (!S.raf && S.alive && !document.hidden) { S.last = performance.now(); S.raf = requestAnimationFrame(tick); }
  }

  // перемикач періоду
  const setOpen = o => { menu.classList.toggle('open', o); pill.setAttribute('aria-expanded', String(o)); };
  pill.addEventListener('click', e => { e.stopPropagation(); setOpen(!menu.classList.contains('open')); });
  menu.addEventListener('click', e => {
    e.stopPropagation();
    const b = e.target.closest('[data-p]');
    if (!b) return;
    setOpen(false);
    if (b.dataset.p !== S.period) setPeriod(b.dataset.p);
  });
  const outside = e => { if (!root.contains(e.target)) setOpen(false); };
  const esc = e => { if (e.key === 'Escape') setOpen(false); };
  window.addEventListener('pointerdown', outside);
  window.addEventListener('keydown', esc);

  // наведення на графік
  const move = e => {
    const r = card.getBoundingClientRect();
    const x = Math.max(X0, Math.min(X1, ((e.clientX - r.left) / r.width) * W));
    if (S.hover === null && S.hoverMix < 0.02) S.hoverX = x;
    S.hover = x; kick();
  };
  const leave = () => { S.hover = null; kick(); };
  hoverEl.addEventListener('pointermove', move);
  hoverEl.addEventListener('pointerdown', move);
  hoverEl.addEventListener('pointerleave', leave);
  hoverEl.addEventListener('pointercancel', leave);

  // старт, коли картка з'являється на екрані
  const io = new IntersectionObserver(([en]) => { if (en.isIntersecting) { S.started = true; kick(); } });
  io.observe(card);
  const onVis = () => { if (!document.hidden) kick(); };
  document.addEventListener('visibilitychange', onVis);

  function stop() {
    if (!S.alive) return;
    S.alive = false;
    if (S.raf) cancelAnimationFrame(S.raf);
    io.disconnect();
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('pointerdown', outside);
    window.removeEventListener('keydown', esc);
    if (current === stop) current = null;
  }
  current = stop;

  setPeriod('month', true);
  draw(0);
  return stop;
}
