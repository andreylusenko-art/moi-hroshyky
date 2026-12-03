// SVG-графіки в стилі прикладу: темний фон, градієнтні кільця, плавні лінії (без сторонніх бібліотек)
import { fmtCompact, fmtDate } from './money.js';
import { locale } from './i18n.js';

/** Пари кольорів для градієнтів (як у прикладі): рожевий→фіолетовий, бірюзовий→синій, жовтий→рожевий… */
export const GRADS = [
  ['#ff6ec4', '#7873f5'],
  ['#43e7c4', '#4f7cff'],
  ['#ffd36e', '#ff6a88'],
  ['#4f9cff', '#a78bfa'],
  ['#ff9a5a', '#ff6ec4'],
  ['#a3e635', '#43e7c4'],
  ['#7873f5', '#43e7c4'],
  ['#ffd36e', '#43e7c4'],
];
export const PALETTE = GRADS.map(g => g[0]);
export const GREY = ['#5d5d64', '#8d8d94'];

let gid = 0;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const lin = (id, [a, b], vertical = false) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

/** Кільце прогресу з градієнтом (як «30% New Users» у прикладі) */
export function ring(pct, pair = GRADS[0], { top = '', bottom = '', width = 10 } = {}) {
  const id = 'rg' + (++gid);
  const R = 48, C = 2 * Math.PI * R;
  const p = Math.max(0, Math.min(100, pct));
  const len = (p / 100) * C;
  const arc = p > 0
    ? `<circle cx="60" cy="60" r="${R}" fill="none" stroke="url(#${id})" stroke-width="${width}" stroke-linecap="round"
        stroke-dasharray="${Math.max(0.01, len)} ${C}" transform="rotate(-90 60 60)"/>`
    : '';
  return `<svg class="chart" viewBox="0 0 120 120" role="img" aria-label="${esc(top)}">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${pair[0]}"/><stop offset="1" stop-color="${pair[1]}"/></linearGradient></defs>
    <circle cx="60" cy="60" r="${R}" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="${width + 2}"/>
    ${arc}
    <text x="60" y="${bottom ? 62 : 66}" text-anchor="middle" style="fill:#f2f2f3;font-size:19px;font-weight:300">${esc(top)}</text>
    ${bottom ? `<text x="60" y="78" text-anchor="middle" style="fill:#8d8d94;font-size:9px">${esc(bottom)}</text>` : ''}
  </svg>`;
}

/** Кільцева діаграма з кількох сегментів. segments: [{label, value, pair}] */
export function donut(segments, centerTop = '', centerBottom = '') {
  const total = segments.reduce((s, x) => s + Math.max(0, x.value), 0);
  const R = 48, C = 2 * Math.PI * R, W = 10;
  const live = segments.filter(s => s.value > 0);
  const gap = live.length > 1 ? 14 : 0;
  let offset = 0, defs = '';
  const arcs = live.map(s => {
    const id = 'dg' + (++gid);
    defs += lin(id, s.pair || GRADS[0]);
    const len = (s.value / total) * C;
    const a = `<circle cx="60" cy="60" r="${R}" fill="none" stroke="url(#${id})" stroke-width="${W}" stroke-linecap="round"
      stroke-dasharray="${Math.max(0.01, len - gap)} ${C}" stroke-dashoffset="${-offset}" transform="rotate(-90 60 60)"><title>${esc(s.label)}</title></circle>`;
    offset += len;
    return a;
  }).join('');
  return `<svg class="chart" viewBox="0 0 120 120" role="img">
    <defs>${defs}</defs>
    <circle cx="60" cy="60" r="${R}" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="${W + 2}"/>${arcs}
    <text x="60" y="62" text-anchor="middle" style="fill:#f2f2f3;font-size:17px;font-weight:300">${esc(centerTop)}</text>
    <text x="60" y="77" text-anchor="middle" style="fill:#8d8d94;font-size:9px">${esc(centerBottom)}</text>
  </svg>`;
}

export function legend(segments, formatter) {
  const total = segments.reduce((s, x) => s + Math.max(0, x.value), 0) || 1;
  return `<div class="legend">${segments.map(s => `
    <div><i style="border-color:${(s.pair || GRADS[0])[0]}"></i><span>${esc(s.label)}</span>
    <b>${Math.round((Math.max(0, s.value) / total) * 100)}%${formatter ? ' · ' + formatter(s.value) : ''}</b></div>`).join('')}</div>`;
}

function niceMax(v) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

const dayNum = iso => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };

/** Плавна крива без «перельотів» (monotone cubic) */
function smoothPath(xy) {
  if (xy.length < 2) return '';
  const n = xy.length, dx = [], dy = [], m = [], t = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = xy[i + 1][0] - xy[i][0] || 1e-6; dy[i] = xy[i + 1][1] - xy[i][1]; m[i] = dy[i] / dx[i]; }
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  let d = `M${xy[0][0]},${xy[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += ` C${xy[i][0] + h},${xy[i][1] + t[i] * h} ${xy[i + 1][0] - h},${xy[i + 1][1] - t[i + 1] * h} ${xy[i + 1][0]},${xy[i + 1][1]}`;
  }
  return d;
}

/** Лінійний графік із градієнтною лінією та заливкою. points: [{date, value}] */
export function lineChart(points, { pair = GRADS[0], goal = null, height = 200, width = 360 } = {}) {
  if (!points.length) return '';
  const id = ++gid;
  const W = width, H = height, L = 40, R = 10, T = 14, B = 24;
  let pts = points.slice();
  if (pts.length === 1) pts = [{ date: pts[0].date, value: 0 }, pts[0]];
  const x0 = dayNum(pts[0].date), x1 = Math.max(dayNum(pts[pts.length - 1].date), x0 + 1);
  const maxV = niceMax(Math.max(...pts.map(p => p.value), goal || 0));
  const minV = Math.min(0, ...pts.map(p => p.value));
  const sx = d => L + ((dayNum(d) - x0) / (x1 - x0)) * (W - L - R);
  const sy = v => T + (1 - (v - minV) / (maxV - minV || 1)) * (H - T - B);
  const xy = pts.map(p => [sx(p.date), sy(p.value)]);
  const d = smoothPath(xy);
  const area = `${d} L${xy[xy.length - 1][0]},${sy(minV)} L${xy[0][0]},${sy(minV)} Z`;

  const grid = [0, .25, .5, .75, 1].map(f => {
    const v = minV + (maxV - minV) * f, y = sy(v);
    return `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}"/><text x="${L - 6}" y="${y + 3}" text-anchor="end">${fmtCompact(v)}</text>`;
  }).join('');
  const nL = width > 500 ? 6 : 4;
  const xl = Array.from({ length: nL }, (_, i) => {
    const dn = x0 + ((x1 - x0) * i) / (nL - 1);
    const label = new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short' }).format(new Date(dn * 864e5));
    const x = L + ((dn - x0) / (x1 - x0)) * (W - L - R);
    return `<text x="${x}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === nL - 1 ? 'end' : 'middle'}">${label}</text>`;
  }).join('');
  const goalLine = goal ? `<line x1="${L}" x2="${W - R}" y1="${sy(goal)}" y2="${sy(goal)}" stroke="#43e7c4" stroke-dasharray="4 5" opacity=".7"/>` : '';
  const dots = points.map(p => `<circle cx="${sx(p.date)}" cy="${sy(p.value)}" r="3.5" fill="#1a1724" stroke="url(#ls${id})" stroke-width="2"><title>${fmtDate(p.date)}: ${fmtCompact(p.value)}</title></circle>`).join('');

  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">
    <defs>${lin('ls' + id, pair)}
      <linearGradient id="la${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pair[1]}" stop-opacity=".55"/><stop offset="1" stop-color="${pair[0]}" stop-opacity="0"/></linearGradient></defs>
    <g class="grid">${grid}</g>${goalLine}
    <path d="${area}" fill="url(#la${id})"/>
    <path d="${d}" fill="none" stroke="url(#ls${id})" stroke-width="2.5" stroke-linecap="round"/>
    ${dots}${xl}
  </svg>`;
}

/** Стовпчики-«пігулки» по місяцях: rows [{label, a, b}] — a = поповнення, b = зняття */
export function pairBars(rows, { pairA = GRADS[1], pairB = GRADS[0], height = 200 } = {}) {
  if (!rows.length) return '';
  const id = ++gid;
  const W = 360, H = height, L = 40, R = 6, T = 12, B = 24;
  const maxV = niceMax(Math.max(...rows.map(r => Math.max(r.a, r.b))));
  const sy = v => T + (1 - v / maxV) * (H - T - B);
  const slot = (W - L - R) / rows.length;
  const bw = Math.min(12, slot / 3.2);
  const grid = [0, .5, 1].map(f => `<line x1="${L}" x2="${W - R}" y1="${sy(maxV * f)}" y2="${sy(maxV * f)}"/><text x="${L - 6}" y="${sy(maxV * f) + 3}" text-anchor="end">${fmtCompact(maxV * f)}</text>`).join('');
  const bars = rows.map((r, i) => {
    const cx = L + slot * i + slot / 2;
    const track = x => `<rect x="${x}" y="${T}" width="${bw}" height="${sy(0) - T}" rx="${bw / 2}" fill="rgba(255,255,255,.035)"/>`;
    const bar = (v, x, g) => v > 0 ? `<rect x="${x}" y="${sy(v)}" width="${bw}" height="${Math.max(bw, sy(0) - sy(v))}" rx="${bw / 2}" fill="url(#${g}${id})"><title>${fmtCompact(v)}</title></rect>` : '';
    const showLabel = rows.length <= 8 || i % Math.ceil(rows.length / 8) === 0;
    return track(cx - bw - 2) + track(cx + 2) + bar(r.a, cx - bw - 2, 'pa') + bar(r.b, cx + 2, 'pb') +
      (showLabel ? `<text x="${cx}" y="${H - 6}" text-anchor="middle">${esc(r.label)}</text>` : '');
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img"><defs>${lin('pa' + id, pairA, true)}${lin('pb' + id, pairB, true)}</defs><g class="grid">${grid}</g>${bars}</svg>`;
}

/** Вертикальні стовпчики з підписами: rows [{label, value, pair}] */
export function bars(rows, { height = 210, valueFmt = fmtCompact } = {}) {
  if (!rows.length) return '';
  const W = 360, H = height, T = 24, B = 30, pad = 8;
  const maxV = Math.max(...rows.map(r => r.value), 1);
  const slot = (W - pad * 2) / rows.length;
  const bw = Math.min(34, slot * 0.42);
  const sy = v => T + (1 - v / maxV) * (H - T - B);
  let defs = '';
  const items = rows.map((r, i) => {
    const id = 'bg' + (++gid);
    defs += lin(id, r.pair || GRADS[i % GRADS.length], true);
    const cx = pad + slot * i + slot / 2;
    const y = sy(Math.max(0, r.value));
    const label = r.label.length > 10 ? r.label.slice(0, 9) + '…' : r.label;
    return `<rect x="${cx - bw / 2}" y="${T}" width="${bw}" height="${sy(0) - T}" rx="${bw / 2}" fill="rgba(255,255,255,.035)"/>
      <rect x="${cx - bw / 2}" y="${y}" width="${bw}" height="${Math.max(bw, sy(0) - y)}" rx="${bw / 2}" fill="url(#${id})"/>
      <text x="${cx}" y="${y - 8}" text-anchor="middle" style="fill:#f2f2f3;font-size:11px">${valueFmt(r.value)}</text>
      <text x="${cx}" y="${H - 10}" text-anchor="middle">${esc(label)}</text>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img"><defs>${defs}</defs>${items}</svg>`;
}
