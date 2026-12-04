// Довідка: що можна робити на сайті, коротка інструкція та історія версій.
// Нова версія — додайте її першою в VERSIONS (формат «мажор.мінор.рік»).
import { getLang } from './i18n.js';

export const VERSIONS = [
  {
    v: '1.2.2026', date: '2026-12-04',
    uk: [
      'Новий розділ «Гаманець»: записуйте зарплату та інші надходження',
      'Звідки гроші: зарплата, аванс, премія, подарунок тощо, картка чи готівка',
      'Розкладайте гроші з гаманця по копілках — не більше, ніж бракує до цілі',
      'Записуйте витрати за категоріями: продукти, транспорт, комуналка…',
      'Аналітика місяця: скільки надійшло, відкладено, витрачено й лишилося',
      'Залишок гаманця видно на головній',
      'Зняті з копілки гроші можна повернути в гаманець',
      'Браузер більше не перефарбовує сайт своїм «темним режимом»',
    ],
    en: [
      'New “Wallet” section: record your salary and other income',
      'Where money came from: salary, advance, bonus, gift and more, card or cash',
      'Split wallet money into piggy banks — never more than the goal needs',
      'Track expenses by category: groceries, transport, utilities…',
      'Monthly overview: received, saved, spent and left',
      'Wallet balance on the home screen',
      'Money withdrawn from a piggy bank can go back to the wallet',
      'Browsers no longer recolor the site with their own “dark mode”',
    ],
  },
  {
    v: '1.1.2026', date: '2026-12-04',
    uk: [
      'Новий стартовий екран з анімованим графіком і мотиваційними фразами',
      'Логотип-свинка та кольорові скляні плитки на головній',
      'Суми на головній рахуються від нуля, кільця копілок заповнюються анімовано',
      'Ваш профіль у верхній панелі та кнопка «Вийти»',
      'Розробник і банка «Підтримати проєкт» унизу',
      'Довідка: опис, інструкція та історія версій',
      'У виборі звірят лишилися тільки дракончики',
    ],
    en: [
      'New start screen with an animated chart and motivational phrases',
      'Piggy-bank logo and colored glass tiles on the home screen',
      'Home totals count up from zero, piggy rings fill with animation',
      'Your profile in the top bar and a “Log out” button',
      'Developer credit and a “Support the project” jar at the bottom',
      'Help: overview, quick guide and version history',
      'Only dragons are left in the pet picker',
    ],
  },
  {
    v: '1.0.2026', date: '2026-12-03',
    uk: [
      'Вхід через Google — у кожного свої дані',
      'Копілки в гривнях, доларах чи євро, з ціллю і дедлайном',
      'Звірятко росте разом із накопиченнями',
      'Курс НБУ на дату кожної операції',
      'Аналітика: графіки, фільтри та історія',
      'Українська й англійська мови, встановлення на телефон',
    ],
    en: [
      'Google sign-in — everyone has their own data',
      'Piggy banks in UAH, USD or EUR with a goal and a deadline',
      'The pet grows along with your savings',
      'NBU exchange rate on the date of each operation',
      'Analytics: charts, filters and history',
      'Ukrainian and English, installable on a phone',
    ],
  },
];

export const APP_VERSION = VERSIONS[0].v;

const TEXT = {
  uk: {
    title: 'Як користуватися',
    about_h: 'Що тут можна робити',
    about: '«Мої грошики» — особисті копілки онлайн. Запишіть зарплату в гаманець, розкладіть її по копілках під кожну мрію, ведіть облік витрат, а казкове звірятко покаже, наскільки близько ціль.',
    guide_h: 'Коротка інструкція',
    guide: [
      ['Увійдіть', 'через Google. Або натисніть «Спробувати демо» — тоді дані зберігаються лише в цьому браузері.'],
      ['Створіть копілку', '— кнопка «Нова копілка»: назва, звірятко, валюта, сума цілі й, за бажанням, дата.'],
      ['Запишіть зарплату', '— у розділі «Гаманець» натисніть «Надходження», вкажіть суму і звідки гроші. Звідти розкладіть їх по копілках кнопкою «Відкласти», а витрати записуйте кнопкою «Витрата».'],
      ['Поповнюйте', '— або відкрийте копілку й натисніть «Поповнити» чи «Зняти». Можна вносити в іншій валюті: сума перерахується за курсом НБУ.'],
      ['Стежте за звірятком', '— воно росте разом із накопиченнями, сумує після зняття і радіє новому поповненню.'],
      ['Дивіться підсумки', '— на головній загальні суми й прогрес, в «Аналітиці» графіки та історія за будь-який період.'],
      ['Носіть із собою', '— у браузері телефона оберіть «Додати на головний екран», і сайт стане застосунком.'],
    ],
    versions_h: 'Версії',
    current: 'поточна',
    close: 'Зрозуміло',
  },
  en: {
    title: 'How it works',
    about_h: 'What you can do here',
    about: '“My Money” is your personal online piggy banks. Put your salary into the wallet, split it between piggy banks for every dream, track spending, and a fairy-tale pet shows how close the goal is.',
    guide_h: 'Quick guide',
    guide: [
      ['Sign in', 'with Google. Or tap “Try demo” — then data is kept only in this browser.'],
      ['Create a piggy bank', '— the “New piggy” button: name, pet, currency, goal amount and an optional date.'],
      ['Record your salary', '— in “Wallet” tap “Income”, enter the amount and where it came from. Then split it into piggy banks with “Save” and log spending with “Expense”.'],
      ['Add money', '— or open a piggy bank and tap “Add money” or “Withdraw”. Other currencies are converted at the NBU rate.'],
      ['Watch your pet', '— it grows with your savings, gets sad after a withdrawal and cheers up after the next deposit.'],
      ['See the totals', '— the home screen shows totals and progress, “Analytics” shows charts and history for any period.'],
      ['Take it with you', '— in your phone browser choose “Add to Home Screen” and the site becomes an app.'],
    ],
    versions_h: 'Versions',
    current: 'current',
    close: 'Got it',
  },
};

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function fmtDay(iso, l) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(l === 'en' ? 'en-GB' : 'uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });
}

export const HELP_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M9.4 9.3a2.7 2.7 0 0 1 5.2 1c0 1.8-2.6 2.4-2.6 3.9"/><circle cx="12" cy="17.3" r=".6" fill="currentColor"/></svg>';

/** Вміст вікна довідки */
export function helpHTML(logo) {
  const l = getLang() === 'en' ? 'en' : 'uk';
  const T = TEXT[l];
  return `<div class="help">
    <header class="help-head">${logo}<div><h2>${esc(T.title)}</h2><span class="ver-badge">v${esc(APP_VERSION)}</span></div></header>

    <section class="help-sec"><h3>${esc(T.about_h)}</h3><p>${esc(T.about)}</p></section>

    <section class="help-sec"><h3>${esc(T.guide_h)}</h3>
      <ol class="help-steps">${T.guide.map(([b, rest]) => `<li><b>${esc(b)}</b> ${esc(rest)}</li>`).join('')}</ol>
    </section>

    <section class="help-sec"><h3>${esc(T.versions_h)}</h3>
      <div class="help-vers">${VERSIONS.map((r, i) => `<article class="help-ver${i === 0 ? ' now' : ''}">
        <div class="hv-top"><b>v${esc(r.v)}</b>${i === 0 ? `<span class="hv-cur">${esc(T.current)}</span>` : ''}<time>${esc(fmtDay(r.date, l))}</time></div>
        <ul>${r[l].map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      </article>`).join('')}</div>
    </section>

    <div class="actions"><button type="button" class="btn btn-primary btn-block" data-action="close-modal">${esc(T.close)}</button></div>
  </div>`;
}
