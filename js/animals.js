// Каталог звірят. Щоб додати нового — покладіть картинку в img/animals/ або img/dragons/
// і допишіть рядок сюди (name — ім'я українською та англійською).
// cut: true — картинка з прозорим фоном (показується цілком, без обрізання).
export const ANIMALS = [
  { id: 'ann', src: 'img/dragons/ann.png', cut: true, name: { uk: 'Енн', en: 'Ann' } },
  { id: 'bret', src: 'img/dragons/bret.png', cut: true, name: { uk: 'Брет', en: 'Bret' } },
  { id: 'danny', src: 'img/dragons/danny.png', cut: true, name: { uk: 'Денні', en: 'Danny' } },
  { id: 'erek', src: 'img/dragons/erek.png', cut: true, name: { uk: 'Ерек', en: 'Erek' } },
  { id: 'jim', src: 'img/dragons/jim.png', cut: true, name: { uk: 'Джим', en: 'Jim' } },
  { id: 'lina', src: 'img/dragons/lina.png', cut: true, name: { uk: 'Ліна', en: 'Lina' } },
  { id: 'tom', src: 'img/dragons/tom.png', cut: true, name: { uk: 'Том', en: 'Tom' } },
];

export function animalById(id) {
  return ANIMALS.find(a => a.id === id) || ANIMALS[0];
}

// Стадії росту за відсотком накопичення
export const STAGES = [
  { from: 0, key: 'stage_baby' },
  { from: 25, key: 'stage_kid' },
  { from: 50, key: 'stage_teen' },
  { from: 75, key: 'stage_adult' },
  { from: 100, key: 'stage_legend' },
];

export function stageFor(pct) {
  let s = STAGES[0];
  for (const st of STAGES) if (pct >= st.from) s = st;
  return s;
}

// Масштаб звірятка: від 45% розміру (малюк) до 100% (ціль досягнута)
export function scaleFor(pct) {
  const p = Math.max(0, Math.min(100, pct)) / 100;
  return 0.45 + 0.55 * p;
}
