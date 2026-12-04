// Дані та вхід.
// Якщо firebaseConfig заповнений — вхід через Google і база Firestore (кожен бачить лише свої дані).
// Якщо ні — демо-режим: усе зберігається в localStorage цього браузера.
import { firebaseConfig } from './firebase-config.js';
import { convert, round2, cachedCurrentRates } from './money.js';

const FB = 'https://www.gstatic.com/firebasejs/12.6.0/';
export const firebaseEnabled = !!firebaseConfig;

let fb = null;          // модулі Firebase після завантаження
let unsubs = [];        // підписки на зміни
let backend = null;     // 'firebase' | 'demo'
let uid = null;

const state = { piggies: [], txs: [], wallet: [] }; // wallet — надходження й витрати гаманця
// Помилки фонового запису в Firestore (запис іде одразу в локальний кеш, тому не чекаємо мережі)
let onError = e => console.error(e);
export function setErrorHandler(fn) { onError = fn; }
function bg(promise) { promise.catch(e => onError(e)); }
let listener = () => {};

function emit() {
  state.piggies.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
  state.txs.sort((a, b) => (a.date + (a.createdAt || '')).localeCompare(b.date + (b.createdAt || '')));
  state.wallet.sort((a, b) => (a.date + (a.createdAt || '')).localeCompare(b.date + (b.createdAt || '')));
  listener({ piggies: state.piggies, txs: state.txs, wallet: state.wallet });
}

function nowStamp() { return new Date().toISOString(); }
function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

// ---------------- Firebase ----------------
async function loadFirebase() {
  if (fb) return fb;
  const [app, auth, fs] = await Promise.all([
    import(FB + 'firebase-app.js'),
    import(FB + 'firebase-auth.js'),
    import(FB + 'firebase-firestore.js'),
  ]);
  const appInst = app.initializeApp(firebaseConfig);
  let db;
  try {
    db = fs.initializeFirestore(appInst, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) });
  } catch {
    db = fs.getFirestore(appInst);
  }
  fb = { app: appInst, auth: auth.getAuth(appInst), authMod: auth, db, fs };
  return fb;
}

/** Слухати вхід/вихід. cb(user | null). user = { uid, name, email, photo, demo } */
export async function watchAuth(cb) {
  if (localStorage.getItem('mh_demo') === '1') {
    cb({ uid: 'demo', name: 'Demo', email: '', photo: '', demo: true });
    return;
  }
  if (!firebaseEnabled) { cb(null); return; }
  const f = await loadFirebase();
  try { await f.authMod.getRedirectResult(f.auth); } catch { /* немає редіректу */ }
  f.authMod.onAuthStateChanged(f.auth, u => {
    cb(u ? { uid: u.uid, name: u.displayName || '', email: u.email || '', photo: u.photoURL || '', demo: false } : null);
  });
}

export async function signInGoogle() {
  const f = await loadFirebase();
  const provider = new f.authMod.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await f.authMod.signInWithPopup(f.auth, provider);
  } catch (e) {
    if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) {
      await f.authMod.signInWithRedirect(f.auth, provider);
    } else if (e && e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') {
      throw e;
    }
  }
}

export function enterDemo() {
  localStorage.setItem('mh_demo', '1');
}

export async function signOut() {
  stop();
  if (backend === 'demo' || localStorage.getItem('mh_demo') === '1') {
    localStorage.removeItem('mh_demo');
    location.hash = '';
    location.reload();
    return;
  }
  const f = await loadFirebase();
  await f.authMod.signOut(f.auth);
}

// ---------------- Підписка на дані ----------------
export async function start(user, onChange) {
  stop();
  listener = onChange;
  uid = user.uid;
  if (user.demo) {
    backend = 'demo';
    const data = loadDemo();
    state.piggies = data.piggies;
    state.txs = data.txs;
    state.wallet = data.wallet;
    emit();
    return;
  }
  backend = 'firebase';
  const { db, fs } = await loadFirebase();
  const got = { p: false, t: false, w: false };
  const ready = () => { if (got.p && got.t && got.w) emit(); };
  unsubs.push(fs.onSnapshot(fs.collection(db, 'users', uid, 'piggies'), snap => {
    state.piggies = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    got.p = true; ready();
  }));
  unsubs.push(fs.onSnapshot(fs.collection(db, 'users', uid, 'transactions'), snap => {
    state.txs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    got.t = true; ready();
  }));
  unsubs.push(fs.onSnapshot(fs.collection(db, 'users', uid, 'wallet'), snap => {
    state.wallet = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    got.w = true; ready();
  }, e => { onError(e); got.w = true; ready(); }));
}

export function stop() {
  unsubs.forEach(u => u());
  unsubs = [];
}

export function getState() { return state; }

// ---------------- Операції ----------------
export async function addPiggy(data) {
  const doc = { ...data, createdAt: nowStamp() };
  if (backend === 'demo') {
    state.piggies.push({ id: newId(), ...doc });
    saveDemo(); emit(); return;
  }
  const { db, fs } = fb;
  bg(fs.addDoc(fs.collection(db, 'users', uid, 'piggies'), doc));
}

export async function updatePiggy(id, data) {
  if (backend === 'demo') {
    const p = state.piggies.find(x => x.id === id);
    Object.assign(p, data);
    saveDemo(); emit(); return;
  }
  const { db, fs } = fb;
  bg(fs.updateDoc(fs.doc(db, 'users', uid, 'piggies', id), data));
}

export async function deletePiggy(id) {
  if (backend === 'demo') {
    state.piggies = state.piggies.filter(x => x.id !== id);
    state.txs = state.txs.filter(x => x.piggyId !== id);
    saveDemo(); emit(); return;
  }
  const { db, fs } = fb;
  const ids = state.txs.filter(x => x.piggyId === id).map(x => x.id);
  // Firestore дозволяє до 500 змін в одному пакеті
  for (let i = 0; i < ids.length; i += 450) {
    const batch = fs.writeBatch(db);
    ids.slice(i, i + 450).forEach(txId => batch.delete(fs.doc(db, 'users', uid, 'transactions', txId)));
    bg(batch.commit());
  }
  bg(fs.deleteDoc(fs.doc(db, 'users', uid, 'piggies', id)));
}

export async function addTx(data) {
  const doc = { ...data, createdAt: nowStamp() };
  if (backend === 'demo') {
    state.txs.push({ id: newId(), ...doc });
    saveDemo(); emit(); return;
  }
  const { db, fs } = fb;
  bg(fs.addDoc(fs.collection(db, 'users', uid, 'transactions'), doc));
}

export async function deleteTx(id) {
  if (backend === 'demo') {
    state.txs = state.txs.filter(x => x.id !== id);
    saveDemo(); emit(); return;
  }
  const { db, fs } = fb;
  bg(fs.deleteDoc(fs.doc(db, 'users', uid, 'transactions', id)));
}

// ---------------- Гаманець: надходження (kind 'income') і витрати (kind 'expense'), суми в гривнях ----------------
export async function addWallet(data) {
  const doc = { ...data, createdAt: nowStamp() };
  if (backend === 'demo') {
    state.wallet.push({ id: newId(), ...doc });
    saveDemo(); emit(); return;
  }
  const { db, fs } = fb;
  bg(fs.addDoc(fs.collection(db, 'users', uid, 'wallet'), doc));
}

export async function deleteWallet(id) {
  if (backend === 'demo') {
    state.wallet = state.wallet.filter(x => x.id !== id);
    saveDemo(); emit(); return;
  }
  const { db, fs } = fb;
  bg(fs.deleteDoc(fs.doc(db, 'users', uid, 'wallet', id)));
}

// ---------------- Демо ----------------
function loadDemo() {
  try {
    const d = JSON.parse(localStorage.getItem('mh_demo_data'));
    if (d && Array.isArray(d.piggies)) {
      if (!Array.isArray(d.wallet)) { d.wallet = seedWallet(); localStorage.setItem('mh_demo_data', JSON.stringify(d)); }
      return d;
    }
  } catch { /* нові дані */ }
  const seeded = seedDemo();
  localStorage.setItem('mh_demo_data', JSON.stringify(seeded));
  return seeded;
}

function saveDemo() {
  localStorage.setItem('mh_demo_data', JSON.stringify({ piggies: state.piggies, txs: state.txs, wallet: state.wallet }));
}

function isoDaysAgo(n) {
  const d = new Date(); d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Приклади, щоб одразу було видно, як усе працює */
function seedDemo() {
  const rates = cachedCurrentRates();
  const piggies = [];
  const txs = [];
  const mk = (id, name, animal, currency, goal, deadline, opts) =>
    piggies.push({ id, name, animal, currency, goal, deadline, options: opts, createdAt: isoDaysAgo(200) + 'T00:00:0' + piggies.length });
  const all = { deadline: true, equiv: true, chart: true, stats: true, history: true };
  mk('car', 'Машина', 'tom', 'USD', 12000, isoDaysAgo(-420), all);
  mk('repair', 'Ремонт', 'ann', 'UAH', 150000, '', { ...all, deadline: false });
  mk('trip', 'Відпустка', 'lina', 'EUR', 2500, isoDaysAgo(-180), all);

  const tx = (piggyId, type, amount, daysAgo, note = '', inCurrency) => {
    const p = piggies.find(x => x.id === piggyId);
    const inCur = inCurrency || p.currency;
    const inAmount = amount;
    const amt = round2(convert(amount, inCur, p.currency, rates));
    txs.push({
      id: newId(), piggyId, type, amount: amt, inAmount, inCurrency: inCur,
      amountUAH: round2(convert(amt, p.currency, 'UAH', rates)),
      rates: { USD: rates.USD, EUR: rates.EUR }, date: isoDaysAgo(daysAgo), note, createdAt: isoDaysAgo(daysAgo) + 'T12:00:00',
    });
  };
  tx('car', 'deposit', 1000, 190, 'Старт');
  tx('car', 'deposit', 800, 160);
  tx('car', 'deposit', 40000, 130, 'Премія', 'UAH');
  tx('car', 'deposit', 900, 100);
  tx('car', 'deposit', 1200, 70, 'Зарплата');
  tx('car', 'deposit', 700, 35);
  tx('car', 'deposit', 1000, 6);
  tx('repair', 'deposit', 30000, 180, 'Зарплата');
  tx('repair', 'deposit', 25000, 120);
  tx('repair', 'deposit', 20000, 60);
  tx('repair', 'withdraw', 18000, 12, 'Купили плитку');
  tx('trip', 'deposit', 300, 150);
  tx('trip', 'deposit', 400, 90);
  tx('trip', 'deposit', 200, 2, 'Подарунок');
  return { piggies, txs, wallet: seedWallet() };
}

/** Приклад гаманця: зарплата й подарунок цього місяця, кілька витрат */
function seedWallet() {
  const d = new Date();
  const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const day = n => `${ym}-${String(Math.min(n, d.getDate())).padStart(2, '0')}`;
  const w = [];
  const add = (o, date) => w.push({ id: newId(), amountUAH: o.amount, inAmount: o.amount, inCurrency: 'UAH', note: '', ...o, date, createdAt: date + 'T09:00:0' + w.length });
  add({ kind: 'income', amount: 32000, source: 'salary', method: 'card' }, day(1));
  add({ kind: 'income', amount: 2000, source: 'gift', method: 'cash', note: 'Від бабусі' }, day(2));
  add({ kind: 'expense', amount: 2350, category: 'food', method: 'card' }, day(2));
  add({ kind: 'expense', amount: 640, category: 'transport', method: 'card' }, day(3));
  add({ kind: 'expense', amount: 3100, category: 'home', method: 'card' }, day(3));
  add({ kind: 'expense', amount: 480, category: 'cafe', method: 'cash' }, day(4));
  return w;
}

export function resetDemo() {
  localStorage.removeItem('mh_demo_data');
}
