(() => {
  'use strict';

  const $  = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

  /* =====================================================================
     1. ДАНІ КАТАЛОГУ — ЗАПОВНЮЄТЬСЯ ТУТ
     Пусті масиви = порожній каталог. Навігація, фільтри, картки, пошук
     будуються з цих даних автоматично, розмітку чіпати не потрібно.

     CATS — категорії:
       { name: 'Назва категорії', color: '#ff6b2c', icon: 'M6 20V8l6 6 6-6v12' }
       icon — SVG-шлях 24x24 (беруться з іконок нижче або з lucide.dev).

     PRODUCTS — позиції:
       P('id1', 'Виробник', 'Назва позиції', 'Категорія', 'Порошок',
         ['Ваніль', 'Какао'], '900 г', '300–900 г', 'in', 'tub', 'КОД', true,
         'Короткий опис для картки.',
         'Склад на порцію.',
         'Як приймати.')
       Аргументи: id, brand, name, cat, form, flavors, size, bucket,
                  stock('in'|'order'|'unknown'), shape, code, isNew, desc, comp, how.
       shape: tub | tubSmall | jar | box | pouch | sachet | bottle | caps |
              shaker | bands
       bucket (фільтр «Фасування»): 'до 300 г' | '300–900 г' | 'понад 900 г' | 'інше'
     ===================================================================== */

  const CATS = [
    { name: 'Протеїн', color: '#ff6b2c', icon: 'M6 20V8l6 6 6-6v12' },
    { name: 'Гейнери', color: '#ffb547', icon: 'M7 4h10l-1.5 16h-7L7 4ZM6 4h12M10 9h4' },
    { name: 'Креатин', color: '#4a90ff', icon: 'M5 20h14M7 17l3-10h4l3 10M9 11h6' },
    { name: 'Амінокислоти', color: '#9b6bff', icon: 'M12 3s6 6.5 6 10a6 6 0 0 1-12 0c0-3.5 6-10 6-10Z' },
    { name: 'Вітаміни та мінерали', color: '#8b95a8', icon: 'M12 4v16M4 12h16' },
    { name: 'Бари та пасти', color: '#e05252', icon: 'M4 8h16v8H4zM8 8v8M12 8v8M16 8v8' },
    { name: 'Аксесуари', color: '#c47f3d', icon: 'M9 3h6v3H9zM8 6h8l-1 15H9L8 6Z' }
  ];

  /* Позиції — реальні продукти відомих виробників; фасування та смаки подані
     як у типовій роздрібній упаковці. Ціни на сайті не виводяться, наявність
     навмисно 'unknown': її підтверджує продавець. Перед публікацією звірте
     назви, вагу і перелік смаків зі своїм постачальником. */

  const PRODUCTS = [
    P('on-whey-gold-907', 'Optimum Nutrition', '100% Whey Gold Standard', 'Протеїн', 'Порошок',
      ['Ваніль', 'Шоколад', 'Полуниця'], '907 г', 'понад 900 г', 'unknown', 'tub', 'WHEY', false,
      'Багатокомпонентна сироватка: концентрат, ізолят і гідролізат в одній мікстурі.',
      'Джерело білка — сироваткові протеїни. Кількість білка на порцію та повний перелік добавок виробник друкує на упаковці.',
      'Зазвичай одну порцію (~30 г) розводять у 200–250 мл води або молока і пʼють між прийомами їжі чи після тренування.'),
    P('myp-impact-whey-1000', 'Myprotein', 'Impact Whey Protein', 'Протеїн', 'Порошок',
      ['Ваніль', 'Шоколад', 'Полуниця'], '1000 г', 'понад 900 г', 'unknown', 'pouch', 'WHEY', false,
      'Концентрат сироваткового протеїну для щоденного добору білка.',
      'Джерело білка — концентрат сироваткового протеїну; точний склад на порцію — на упаковці.',
      'Зазвичай 25–30 г порошку змішують з 200–250 мл рідини 1–2 рази на день.'),
    P('gb-pure-isowhey-900', 'GymBeam', 'Pure IsoWhey', 'Протеїн', 'Порошок',
      ['Ваніль', 'Шоколад'], '900 г', '300–900 г', 'unknown', 'tub', 'ISO', false,
      'Ізолят сироваткового протеїну з мінімальною часткою лактози та вуглеводів.',
      'Джерело білка — ізолят сироваткового протеїну; деталі на порцію — на упаковці.',
      'Зазвичай 25–30 г розводять водою після тренування або між прийомами їжі.'),
    P('gb-just-whey-grass-900', 'GymBeam', 'Just Whey Grass-Fed', 'Протеїн', 'Порошок',
      ['Ваніль', 'Полуниця', 'Банан'], '900 г', '300–900 г', 'unknown', 'tub', 'WHEY', false,
      'Сироватковий протеїн із молока корів травʼяного утримання.',
      'Джерело білка — сироватковий протеїн; склад і поживні значення — на упаковці.',
      'Зазвичай одну мірку (≈30 г) змішують з 200–250 мл води або молока.'),
    P('bt-iso48-zero-900', 'BiotechUSA', 'ISO 48 Zero Lactose', 'Протеїн', 'Порошок',
      ['Ваніль', 'Шоколад'], '900 г', '300–900 г', 'unknown', 'tub', 'ISO', false,
      'Ізолят сироваткового протеїну без лактози.',
      'Джерело білка — ізолят сироваткового протеїну; перелік інгредієнтів — на упаковці.',
      'Зазвичай 30 г порошку розводять у 250 мл води після тренування.'),
    P('on-serious-mass-2727', 'Optimum Nutrition', 'Serious Mass', 'Гейнери', 'Порошок',
      ['Ваніль', 'Шоколад', 'Полуниця'], '2727 г', 'понад 900 г', 'unknown', 'tub', 'MASS', false,
      'Гейнер: білок разом із вуглеводами для набору маси.',
      'Суміш білків сироватки та вуглеводних джерел; точні значення на порцію — на упаковці.',
      'Порцію суміші розводять у 500–600 мл молока або води та пʼють між прийомами їжі.'),
    P('myp-mass-gainer-2500', 'Myprotein', 'Mass Gainer', 'Гейнери', 'Порошок',
      ['Ваніль', 'Шоколад'], '2500 г', 'понад 900 г', 'unknown', 'pouch', 'MASS', false,
      'Гейнер із білками та вуглеводами для калорійності раціону.',
      'Білки сироватки, вершки та вуглеводна основа; повний склад — на упаковці.',
      'Зазвичай порцію розводять у 500 мл рідини після тренування або як додатковий прийом їжі.'),
    P('gb-creapure-250', 'GymBeam', 'Creapure Creatine Monohydrate', 'Креатин', 'Порошок',
      [], '250 г', 'до 300 г', 'unknown', 'jar', 'CREA', false,
      'Мікронізований моногідрат креатину без смакових добавок.',
      'Один інгредієнт: моногідрат креатину (Creapure).',
      'Зазвичай 3–5 г щодня з достатньою кількістю рідини; фаза завантаження не обовʼязкова.'),
    P('myp-creapure-250', 'Myprotein', 'Creapure', 'Креатин', 'Порошок',
      [], '250 г', 'до 300 г', 'unknown', 'pouch', 'CREA', false,
      'Чистий моногідрат креатину у дрібнопомеленому порошку.',
      'Один інгредієнт: моногідрат креатину (Creapure).',
      'Зазвичай 3–5 г на день, незалежно від часу тренування, з 150–200 мл рідини.'),
    P('gb-bcaa-8-1-1-400', 'GymBeam', 'BCAA 8:1:1', 'Амінокислоти', 'Порошок',
      [], '400 г', '300–900 г', 'unknown', 'tub', 'BCAA', false,
      'Лейцин, ізолейцин і валін у пропорції 8:1:1.',
      'Лейцин, ізолейцин, валін; добавки залежно від варіанту — на упаковці.',
      'Порцію порошку розводять у 300–400 мл води та пʼють під час тренування.'),
    P('myp-glutamine-250', 'Myprotein', 'Impact Glutamine', 'Амінокислоти', 'Порошок',
      [], '250 г', 'до 300 г', 'unknown', 'pouch', 'GLN', false,
      'L-глутамин у чистому порошку без добавок.',
      'Один інгредієнт: L-глутамін.',
      'Зазвичай 5 г порошку змішують з водою після тренування або перед сном.'),
    P('myp-beta-alanine-250', 'Myprotein', 'Beta Alanine', 'Амінокислоти', 'Порошок',
      [], '250 г', 'до 300 г', 'unknown', 'pouch', 'B-ALA', false,
      'Бета-аланін у порошку для тренувальних серій.',
      'Один інгредієнт: бета-аланін.',
      'Зазвичай 2–3 г на день, поділені на 2–3 прийоми; можливе тимчасове відчуття поколювання.'),
    P('myp-omega-3-90', 'Myprotein', 'Omega-3', 'Вітаміни та мінерали', 'Капсули',
      [], '90 капсул', 'інше', 'unknown', 'caps', 'OMEGA', false,
      'Рибʼяний жир із кислотами EPA та DHA.',
      'Рибʼяна олія; вміст EPA/DHA на капсулу — на упаковці.',
      'Зазвичай 1–2 капсули на день під час їжі.'),
    P('on-zma-90', 'Optimum Nutrition', 'ZMA', 'Вітаміни та мінерали', 'Капсули',
      [], '90 капсул', 'інше', 'unknown', 'caps', 'ZMA', false,
      'Цинк, магній і вітамін B6 в одній порції.',
      'Солі цинку та магнію з вітаміном B6; точні форми сполук — на упаковці.',
      'Зазвичай приймають перед сном, окремо від молочних продуктів.'),
    P('gb-protein-bar-55', 'GymBeam', 'Protein Bar', 'Бари та пасти', 'Бар',
      [], '55 г', 'інше', 'unknown', 'box', 'BAR', false,
      'Білковий батончик без доданого цукру для перекусу.',
      'Білкова основа з вологою начинкою; склад і поживні значення — на упаковці.',
      'Їдять як перекус між прийомами їжі або перед тренуванням.'),
    P('gb-peanut-butter-1000', 'GymBeam', 'Peanut Butter', 'Бари та пасти', 'Паста',
      ['Класична', 'З шматочками'], '1000 г', 'понад 900 г', 'unknown', 'jar', 'PB', false,
      'Арахісова паста без доданого цукру та пальмової олії.',
      'Смажений арахіс; можлива натуральна олія зверху — її слід перемішати.',
      '1–2 столові ложки як джерело калорій та білка у раціоні.'),
    P('gb-shaker-600', 'GymBeam', 'Shaker 600 ml', 'Аксесуари', 'Аксесуар',
      [], '600 мл', 'інше', 'unknown', 'shaker', '', false,
      'Шейкер із сіткою та окремим відсіком для сухого порошку.',
      'Пластик, придатний для контакту з харчовими продуктами.',
      'Мити після кожного використання; не розрахований на гарячі рідини.')
  ];

  const STOCK_LABEL = { in: 'В наявності', order: 'Під замовлення', unknown: 'Наявність не вказана' };

  function P(id, brand, name, cat, form, flavors, size, bucket, stock, shape, code, isNew, desc, comp, how) {
    const c = CATS.find(x => x.name === cat);
    return { id, brand, name, cat, form, flavors, size, bucket, stock, shape, code, isNew, desc, comp, how, color: c ? c.color : '#ff6b2c' };
  }

  /* ================= SVG УПАКОВКА ================= */

  const BODY = '#262b37', BODY_HI = 'rgba(255,255,255,.07)', CAP = '#3a4152';

  const codeText = (code, y, size) => code
    ? `<text x="60" y="${y}" text-anchor="middle" font-family="'Oswald',sans-serif" font-size="${size}" letter-spacing="1.4" fill="#151821">${esc(code)}</text>`
    : '';

  const shapes = {
    tub: (c, code) => `<svg viewBox="0 0 120 160" aria-hidden="true">
      <rect x="20" y="10" width="80" height="20" rx="6" fill="${CAP}"/>
      <rect x="16" y="28" width="88" height="9" rx="4" fill="${BODY}"/>
      <rect x="24" y="36" width="72" height="112" rx="10" fill="${BODY}"/>
      <rect x="24" y="66" width="72" height="52" fill="${c}"/>
      <rect x="24" y="66" width="72" height="9" fill="rgba(0,0,0,.22)"/>
      ${codeText(code, 100, 19)}
      <rect x="38" y="106" width="44" height="3" rx="1.5" fill="rgba(0,0,0,.25)"/>
      <rect x="30" y="44" width="7" height="98" rx="3.5" fill="${BODY_HI}"/></svg>`,

    tubSmall: (c, code) => `<svg viewBox="0 0 120 160" aria-hidden="true">
      <rect x="26" y="44" width="68" height="18" rx="6" fill="${CAP}"/>
      <rect x="36" y="68" width="48" height="8" rx="4" fill="${CAP}"/>
      <rect x="30" y="60" width="60" height="84" rx="9" fill="${BODY}"/>
      <rect x="30" y="82" width="60" height="44" fill="${c}"/>
      ${codeText(code, 110, 16)}</svg>`,

    jar: (c, code) => `<svg viewBox="0 0 120 160" aria-hidden="true">
      <rect x="26" y="34" width="68" height="16" rx="5" fill="${CAP}"/>
      <rect x="22" y="48" width="76" height="94" rx="14" fill="${BODY}"/>
      <rect x="22" y="72" width="76" height="46" fill="${c}"/>
      ${codeText(code, 101, 17)}
      <rect x="30" y="56" width="8" height="80" rx="4" fill="${BODY_HI}"/></svg>`,

    box: (c, code) => `<svg viewBox="0 0 120 160" aria-hidden="true">
      <rect x="24" y="18" width="72" height="126" rx="8" fill="${BODY}"/>
      <rect x="24" y="18" width="72" height="14" rx="8" fill="${CAP}"/>
      <rect x="24" y="60" width="72" height="58" fill="${c}"/>
      ${codeText(code, 94, 18)}
      <rect x="34" y="104" width="52" height="4" rx="2" fill="rgba(0,0,0,.25)"/></svg>`,

    pouch: (c, code) => `<svg viewBox="0 0 120 160" aria-hidden="true">
      <path d="M28 30h64l6 14v90a10 10 0 0 1-10 10H32a10 10 0 0 1-10-10V44l6-14Z" fill="${BODY}"/>
      <rect x="26" y="24" width="68" height="12" rx="4" fill="${CAP}"/>
      <rect x="24" y="68" width="72" height="50" fill="${c}"/>
      ${codeText(code, 98, 17)}</svg>`,

    sachet: (c) => `<svg viewBox="0 0 120 160" aria-hidden="true">
      <path d="M30 26h60v104a8 8 0 0 1-8 8H38a8 8 0 0 1-8-8V26Z" fill="${BODY}"/>
      <path d="M30 26h60l-6 14H36l-6-14Z" fill="${c}"/>
      <rect x="38" y="58" width="44" height="46" rx="4" fill="rgba(255,255,255,.88)"/>
      <path d="M66 62 50 82h9l-5 20 17-22h-10l5-18Z" fill="${BODY}"/></svg>`,

    bottle: (c, code) => `<svg viewBox="0 0 120 160" aria-hidden="true">
      <rect x="50" y="8" width="20" height="14" rx="4" fill="${CAP}"/>
      <rect x="54" y="20" width="12" height="12" fill="${CAP}"/>
      <path d="M40 32h40a8 8 0 0 1 8 8v100a10 10 0 0 1-10 10H42a10 10 0 0 1-10-10V40a8 8 0 0 1 8-8Z" fill="${BODY}"/>
      <rect x="32" y="66" width="56" height="52" fill="${c}"/>
      ${codeText(code, 98, 15)}
      <rect x="40" y="40" width="7" height="104" rx="3.5" fill="${BODY_HI}"/></svg>`,

    caps: (c, code) => `<svg viewBox="0 0 120 160" aria-hidden="true">
      <rect x="34" y="16" width="52" height="18" rx="6" fill="${CAP}"/>
      <rect x="30" y="32" width="60" height="112" rx="12" fill="${BODY}"/>
      <rect x="30" y="60" width="60" height="46" fill="${c}"/>
      ${codeText(code, 88, 15)}
      <ellipse cx="46" cy="124" rx="10" ry="6" transform="rotate(-18 46 124)" fill="rgba(255,255,255,.75)"/>
      <ellipse cx="72" cy="132" rx="10" ry="6" transform="rotate(12 72 132)" fill="${c}"/></svg>`,

    shaker: (c) => `<svg viewBox="0 0 120 160" aria-hidden="true">
      <path d="M44 10h32v14H44z" fill="${CAP}"/>
      <rect x="38" y="24" width="44" height="10" rx="4" fill="${BODY}"/>
      <path d="M36 34h48l-6 108a10 10 0 0 1-10 9H52a10 10 0 0 1-10-9L36 34Z" fill="${BODY}"/>
      <path d="M40 66h40l-3 46H43l-3-46Z" fill="${c}" opacity=".85"/>
      <rect x="46" y="44" width="6" height="94" rx="3" fill="${BODY_HI}"/>
      <path d="M70 52h6M70 68h6M70 84h6" stroke="rgba(255,255,255,.35)" stroke-width="2"/></svg>`,

    bands: (c) => `<svg viewBox="0 0 120 160" aria-hidden="true">
      <ellipse cx="60" cy="60" rx="34" ry="20" fill="none" stroke="${c}" stroke-width="9"/>
      <ellipse cx="60" cy="92" rx="34" ry="20" fill="none" stroke="${BODY}" stroke-width="9"/>
      <ellipse cx="60" cy="122" rx="34" ry="18" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="9"/></svg>`
  };

  const art = p => (shapes[p.shape] || shapes.tub)(p.color, p.code);

  /* ================= СТАН ================= */

  const state = {
    q: '',
    sort: 'new',
    sel: { category: [], form: [], flavor: [], brand: [], size: [], stock: [] },
    limit: 12
  };

  const uniq = key => [...new Set(PRODUCTS.flatMap(p => Array.isArray(p[key]) ? p[key] : [p[key]]))]
    .filter(Boolean).sort((a, b) => String(a).localeCompare(String(b), 'uk'));

  const FILTER_VALUES = {
    category: CATS.map(c => c.name),
    form: uniq('form'),
    flavor: uniq('flavors'),
    brand: uniq('brand'),
    size: uniq('bucket'),
    stock: [...new Set(PRODUCTS.map(p => STOCK_LABEL[p.stock]).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, 'uk'))
  };

  /* ================= КОШИК ================= */

  const cart = readCart();
  // позиції, яких уже немає в каталозі, не мають залишатися в кошику
  [...cart.keys()].forEach(id => { if (!PRODUCTS.some(p => p.id === id)) cart.delete(id); });
  function readCart() {
    try { return new Map(Object.entries(JSON.parse(localStorage.getItem('nutrisport_cart') || '{}'))); }
    catch { return new Map(); }
  }
  function writeCart() {
    try { localStorage.setItem('nutrisport_cart', JSON.stringify(Object.fromEntries(cart))); }
    catch { /* приватний режим браузера */ }
  }
  const cartQty = id => cart.get(id) || 0;
  const cartUnits = () => [...cart.values()].reduce((s, q) => s + q, 0);
  const cartItems = () => PRODUCTS.filter(p => cart.has(p.id)).map(p => ({ p, qty: cart.get(p.id) }));

  function setQty(id, qty) {
    const clean = Math.max(0, Math.min(99, qty));
    clean ? cart.set(id, clean) : cart.delete(id);
    writeCart();
    renderAll();
  }

  /* ================= ФІЛЬТРИ: ПОБУДОВА ================= */

  const GROUP_HOSTS = {
    category: '#optCategory', form: '#optForm', flavor: '#optFlavor',
    brand: '#optBrand', size: '#optSize', stock: '#optStock'
  };

  function buildFilters() {
    let any = false;
    Object.entries(GROUP_HOSTS).forEach(([group, host]) => {
      const values = FILTER_VALUES[group];
      const wrap = $(`.filter-group[data-group="${group}"]`);
      if (!values.length) { wrap.hidden = true; $(host).innerHTML = ''; return; }
      wrap.hidden = false;
      any = true;
      $(host).innerHTML = values.map(v => `
        <label class="opt">
          <input type="checkbox" data-group="${group}" value="${esc(v)}">
          <span>${esc(v)}</span>
        </label>`).join('');
    });
    $('#filtersNote').hidden = any;
    $('#applyFilters').hidden = !any;
    $('#resetFilters').hidden = !any;
  }

  $('#filters').addEventListener('change', e => {
    const box = e.target.closest('input[type="checkbox"]');
    if (!box) return;
    const arr = state.sel[box.dataset.group];
    const i = arr.indexOf(box.value);
    i > -1 ? arr.splice(i, 1) : arr.push(box.value);
    state.limit = 12;
    renderCatalog();
  });

  $('#applyFilters').addEventListener('click', () => {
    $('#grid').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  function clearSelection() {
    Object.values(state.sel).forEach(a => (a.length = 0));
    $$('#filters input[type="checkbox"]').forEach(b => (b.checked = false));
    state.q = '';
    $('#search').value = '';
    $('#searchClear').hidden = true;
    state.limit = 12;
    $$('.catnav button').forEach(b => b.classList.remove('is-active'));
    renderCatalog();
  }
  $('#resetFilters').addEventListener('click', clearSelection);
  $('#emptyReset').addEventListener('click', clearSelection);

  /* ================= ФІЛЬТРАЦІЯ ================= */

  const inList = (v, arr) => !arr.length || arr.includes(v);

  function filtered() {
    const q = state.q.trim().toLowerCase();
    const list = PRODUCTS.filter(p => {
      if (!inList(p.cat, state.sel.category)) return false;
      if (!inList(p.form, state.sel.form)) return false;
      if (!inList(p.bucket, state.sel.size)) return false;
      if (!inList(p.brand, state.sel.brand)) return false;
      if (state.sel.flavor.length && !p.flavors.some(f => state.sel.flavor.includes(f))) return false;
      if (state.sel.stock.length && !state.sel.stock.includes(STOCK_LABEL[p.stock])) return false;
      if (q) {
        const hay = [p.name, p.brand, p.cat, p.form, p.desc, ...p.flavors].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const by = {
      new: (a, b) => (b.isNew - a.isNew) || PRODUCTS.indexOf(a) - PRODUCTS.indexOf(b),
      name: (a, b) => a.name.localeCompare(b.name, 'uk'),
      stock: (a, b) => (a.stock === b.stock ? 0 : a.stock === 'in' ? -1 : 1)
    };
    return list.sort(by[state.sort] || by.new);
  }

  /* ================= РЕНДЕР КАРТКИ ================= */

  const stepper = p => `
    <div class="qty" data-id="${p.id}">
      <button type="button" class="qty__btn" data-dec="${p.id}" aria-label="Забрати одну одинцю">−</button>
      <span class="qty__val">${cartQty(p.id)}</span>
      <button type="button" class="qty__btn" data-inc="${p.id}" aria-label="Додати одну одиницю">+</button>
    </div>`;

  const card = p => `
    <article class="product" data-id="${p.id}">
      <button class="product__media" type="button" data-open="${p.id}" aria-label="Детальніше про ${esc(p.name)}">${art(p)}</button>
      <div class="product__body">
        ${p.brand ? `<p class="product__brand">${esc(p.brand)}</p>` : ''}
        <h3 class="product__name">${esc(p.name)}</h3>
        <p class="product__desc">${esc(p.desc)}</p>
        <div class="product__foot">
          <span class="stock${p.stock === 'order' ? ' is-order' : ''}">${STOCK_LABEL[p.stock]}</span>
          ${cartQty(p.id) ? stepper(p) : `<button class="product__add" type="button" data-add="${p.id}">У кошик</button>`}
        </div>
      </div>
    </article>`;

  function renderCatalog() {
    const empty_catalog = PRODUCTS.length === 0;

    $('#catalogLayout').hidden = empty_catalog;
    $('#placeholder').hidden = !empty_catalog;
    if (empty_catalog) { $('#resultNote').textContent = ''; return; }

    const list = filtered();
    const shown = list.slice(0, state.limit);

    $('#grid').innerHTML = shown.map(card).join('');
    $('#empty').hidden = list.length > 0;
    $('#loadMore').parentElement.hidden = list.length <= state.limit;
    $('#resultNote').textContent = `Показано ${Math.min(state.limit, list.length)} із ${list.length} позицій.`;
    $('#catalogTitle').textContent = state.q ? `Пошук: «${state.q.trim()}»`
      : state.sel.category.length === 1 ? state.sel.category[0] : 'Усі позиції';

    $('#activeChips').innerHTML = Object.entries(state.sel).flatMap(([, vals]) => vals.map(v =>
      `<span class="tag">${esc(v)}<button type="button" data-drop="${esc(v)}" aria-label="Прибрати ${esc(v)}">×</button></span>`)).join('');
  }

  $('#loadMore').addEventListener('click', () => { state.limit += 12; renderCatalog(); });
  $('#sort').addEventListener('change', e => { state.sort = e.target.value; state.limit = 12; renderCatalog(); });

  $('#activeChips').addEventListener('click', e => {
    const b = e.target.closest('[data-drop]');
    if (!b) return;
    const val = b.dataset.drop;
    Object.values(state.sel).forEach(arr => { const i = arr.indexOf(val); if (i > -1) arr.splice(i, 1); });
    const box = $(`#filters input[value="${CSS.escape(val)}"]`);
    if (box) box.checked = false;
    renderCatalog();
  });

  /* ================= НАВІГАЦІЯ, ПЛИТКИ, ФУТЕР ================= */

  function renderNav() {
    const has = CATS.length > 0;
    $('#catnav').hidden = !has;
    $('#kategoriyi').hidden = !has;
    if (!has) { $('#catnavInner').innerHTML = ''; $('#tiles').innerHTML = ''; return; }

    $('#catnavInner').innerHTML = CATS.map(c => `<button data-cat="${esc(c.name)}">${esc(c.name)}</button>`).join('');
    $('#tiles').innerHTML = CATS.map(c => {
      const n = PRODUCTS.filter(p => p.cat === c.name).length;
      return `<button class="tile" data-cat="${esc(c.name)}">
        <span class="tile__icon" style="color:${c.color};background:${c.color}1f">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="${c.icon}"/></svg>
        </span>
        <span class="tile__name">${esc(c.name)}</span>
        <span class="tile__count">${n ? `${n} позицій` : 'найближчим часом'}</span>
      </button>`;
    }).join('');
    $('#footerCats').innerHTML = CATS.slice(0, 5).map(c => `<li><button data-cat="${esc(c.name)}">${esc(c.name)}</button></li>`).join('')
      || '<li><span class="todo">категорії з\'являться після додавання товарів</span></li>';

    $$('[data-cat]').forEach(el => el.addEventListener('click', () => applyCategory(el.dataset.cat)));
  }

  function applyCategory(cat) {
    state.sel.category = [cat];
    $$('#filters input[data-group="category"]').forEach(b => (b.checked = b.value === cat));
    state.limit = 12;
    $$('.catnav button').forEach(b => b.classList.toggle('is-active', b.dataset.cat === cat));
    renderCatalog();
    $('#catalog').scrollIntoView({ behavior: 'smooth' });
  }

  $$('.catnav button').forEach(b => b.addEventListener('click', () => {
    const only = state.sel.category.length === 1 && state.sel.category[0] === b.dataset.cat;
    only ? clearSelection() : applyCategory(b.dataset.cat);
  }));

  /* ================= ПОШУК ================= */

  const search = $('#search');
  let deb;
  const runSearch = () => { state.q = search.value; state.limit = 12; renderCatalog(); };

  search.addEventListener('input', () => {
    $('#searchClear').hidden = !search.value;
    clearTimeout(deb);
    deb = setTimeout(runSearch, 180);
  });
  $('#searchForm').addEventListener('submit', e => {
    e.preventDefault();
    clearTimeout(deb);
    runSearch();
    $('#catalog').scrollIntoView({ behavior: 'smooth' });
  });
  $('#searchClear').addEventListener('click', () => {
    search.value = ''; $('#searchClear').hidden = true; runSearch(); search.focus();
  });

  /* ================= МОДАЛКА ТОВАРУ ================= */

  const modal = $('#modal');
  let lastFocus = null;

  function openModal(id) {
    const p = PRODUCTS.find(x => x.id === id);
    if (!p) return;
    lastFocus = document.activeElement;
    $('#modalBody').innerHTML = `
      <div class="modal__grid">
        <div class="modal__media">${art(p)}</div>
        <div class="modal__info">
          <p class="modal__brand">${p.brand ? `${esc(p.brand)} · ` : ''}${esc(p.cat)}</p>
          <h3 id="modalTitle">${esc(p.name)}</h3>
          <dl class="modal__specs">
            <div class="spec"><dt>Фасування</dt><dd>${esc(p.size)}</dd></div>
            <div class="spec"><dt>Форма</dt><dd>${esc(p.form)}</dd></div>
            <div class="spec"><dt>Смаки</dt><dd>${p.flavors.length ? esc(p.flavors.join(', ')) : '—'}</dd></div>
            <div class="spec"><dt>Наявність</dt><dd>${STOCK_LABEL[p.stock]}</dd></div>
          </dl>
          <p class="modal__text">${esc(p.desc)}</p>
          <p class="modal__text"><strong>Склад.</strong> ${esc(p.comp)}</p>
          <p class="modal__text"><strong>Як приймати.</strong> ${esc(p.how)}</p>
          <div class="modal__actions">
            ${cartQty(p.id)
              ? stepper(p)
              : `<button class="btn btn--primary" data-add="${p.id}">Додати у кошик</button>`}
            <a class="btn btn--outline" href="#zapyt" data-close>Запит на підбір</a>
          </div>
        </div>
      </div>`;
    modal.hidden = false;
    modal.dataset.id = p.id;
    lock(true);
    $('.modal__close', modal).focus();
  }

  function closeModal() {
    modal.hidden = true;
    delete modal.dataset.id;
    if (!drawer.classList.contains('is-open') && checkout.hidden) lock(false);
    if (lastFocus) lastFocus.focus();
  }

  modal.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeModal(); });

  /* ================= КОШИК: ДРАВЕР ================= */

  const drawer = $('#drawer'), scrim = $('#drawerScrim');

  function lock(on) { document.body.classList.toggle('is-locked', on); }

  function openDrawer() {
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    scrim.hidden = false;
    lock(true);
  }
  function closeDrawer() {
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    scrim.hidden = true;
    if (modal.hidden && checkout.hidden) lock(false);
  }
  $('#openCart').addEventListener('click', openDrawer);
  $('#closeCart').addEventListener('click', closeDrawer);
  scrim.addEventListener('click', closeDrawer);
  $('#clearCart').addEventListener('click', () => { cart.clear(); writeCart(); renderAll(); });

  function renderCart() {
    const items = cartItems();
    $('#cartCount').textContent = cartUnits();
    $('#cartList').innerHTML = items.map(({ p, qty }) => `
      <li class="drawer__item">
        ${art(p)}
        <span class="drawer__item-txt">
          ${p.brand ? `<span class="drawer__item-brand">${esc(p.brand)}</span>` : ''}
          <span class="drawer__item-name">${esc(p.name)}</span>
          <span class="drawer__item-size">${esc(p.size)} · ${esc(p.form)}</span>
        </span>
        <span class="qty qty--sm">
          <button type="button" class="qty__btn" data-dec="${p.id}" aria-label="Менше">−</button>
          <span class="qty__val">${qty}</span>
          <button type="button" class="qty__btn" data-inc="${p.id}" aria-label="Більше">+</button>
        </span>
        <button class="drawer__del" data-remove="${p.id}" aria-label="Прибрати ${esc(p.name)} з кошика">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6 6 18"/></svg>
        </button>
      </li>`).join('');
    $('#cartEmpty').hidden = items.length > 0;
    $('#cartTotal').textContent = `${cartUnits()} шт. · ${items.length} поз.`;
    $('#openCheckout').disabled = items.length === 0;
  }

  /* ================= ОФОРМЛЕННЯ ================= */

  const checkout = $('#checkout');
  const cf = $('#checkoutForm');
  const cStatus = $('#checkoutStatus');
  const checkoutBtn = $('#checkoutBtn');
  const config = window.SPORTPAYK_CONFIG || {};
  const supabaseUrl = (() => {
    try {
      const url = new URL(config.supabaseUrl);
      return url.protocol === 'https:' && !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash ? url.origin : '';
    } catch { return ''; }
  })();
  const siteWantsOrders = config.ordersEnabled === true && !!supabaseUrl;
  const siteCaptchaKey = typeof config.turnstileSiteKey === 'string' ? config.turnstileSiteKey.trim() : '';
  let serverReady = false;
  let serverCaptcha = false;
  const ordersEnabled = () => serverReady && (!serverCaptcha || !!siteCaptchaKey);
  const captchaEnabled = () => serverReady && serverCaptcha && !!siteCaptchaKey;
  let sending = false;
  let captchaId = null;
  let captchaToken = '';
  let captchaLoader = null;
  let previousOrder = '';
  let previousRequestId = '';

  function applyLiveMode() {
    $('#heroLead').textContent = 'Оберіть товари та надішліть замовлення. Ціну та наявність буде підтверджено окремо. Запит на консультацію поки не підключено.';
    $('#orderFaq').textContent = 'Так, замовлення можна надіслати через кошик. Ціну та наявність буде підтверджено окремо.';
    $('#privacyFaq').textContent = 'Дані з форми замовлення передаються продавцю для оформлення доставки. Форма запиту на консультацію поки демонстраційна.';
    $('#deliveryConfirmation').textContent = 'Після отримання замовлення продавець підтвердить наявність, ціну та умови відправлення.';
    $('#paymentExplanation').textContent = 'Обраний спосіб оплати узгоджується з продавцем. Оплата на сайті не проводиться.';
    $('#checkoutNote').textContent = 'Надішліть дані для доставки. Ціну та наявність продавець підтвердить окремо.';
    $('#checkoutCaptcha').hidden = !captchaEnabled();
    checkoutBtn.textContent = 'Надіслати замовлення';
  }

  // Готовність серверу визначається ним самим: функція відповідає 200 лише коли
  // у ній налаштовано адресу магазину. До того кошик чесно лишається демонстрацією.
  function probeOrders() {
    if (!siteWantsOrders || serverReady) return;
    fetch(`${supabaseUrl}/functions/v1/submit-order`, { method: 'GET', cache: 'no-store', credentials: 'omit' })
      .then((response) => response.ok ? response.json() : null)
      .then((body) => {
        if (!body || typeof body.captchaEnabled !== 'boolean') return;
        serverReady = true;
        serverCaptcha = body.captchaEnabled;
        applyLiveMode();
      })
      .catch(() => {});
  }
  probeOrders();

  function loadCaptcha() {
    if (captchaLoader) return captchaLoader;
    captchaLoader = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.onload = () => window.turnstile ? resolve(window.turnstile) : reject(new Error('captcha'));
      script.onerror = () => { script.remove(); reject(new Error('captcha')); };
      document.head.appendChild(script);
    }).catch(err => { captchaLoader = null; throw err; });
    return captchaLoader;
  }

  async function prepareCaptcha() {
    if (!captchaEnabled()) return;
    captchaToken = '';
    try {
      const turnstile = await loadCaptcha();
      if (captchaId !== null) {
        turnstile.reset(captchaId);
      } else {
        captchaId = turnstile.render('#captchaWidget', {
          sitekey: config.turnstileSiteKey,
          size: 'compact',
          action: 'checkout',
          callback: token => { captchaToken = token; },
          'expired-callback': () => { captchaToken = ''; },
          'error-callback': () => { captchaToken = ''; }
        });
      }
    } catch {
      if (!checkout.hidden) {
        cStatus.textContent = 'Не вдалося завантажити перевірку. Перевірте інтернет і відкрийте форму ще раз.';
        cStatus.classList.add('is-err');
      }
    }
  }

  const openCheckout = () => {
    if (!cartItems().length) return;
    closeDrawer();
    cf.reset();
    cStatus.textContent = '';
    cStatus.className = 'form__status';
    $$('.is-invalid', checkout).forEach(el => el.classList.remove('is-invalid'));
    $$('[aria-invalid]', cf).forEach(el => el.removeAttribute('aria-invalid'));
    syncGetType();
    renderSummary();
    checkout.hidden = false;
    checkoutBtn.disabled = false;
    lock(true);
    $('#lastName').focus();
    probeOrders();
    prepareCaptcha();
  };
  const closeCheckout = () => {
    if (sending) return;
    checkout.hidden = true;
    if (modal.hidden) lock(false);
  };
  $('#openCheckout').addEventListener('click', openCheckout);
  checkout.addEventListener('click', e => { if (e.target.closest('[data-close-checkout]')) closeCheckout(); });

  function renderSummary() {
    const items = cartItems();
    $('#checkoutSummary').innerHTML = items.length ? `
      <h4>Склад замовлення</h4>
      <ul>${items.map(({ p, qty }) => `<li><span>${esc(p.name)}</span><b>${qty} шт.</b></li>`).join('')}</ul>
      <p class="checkout__units">Разом ${cartUnits()} шт. у ${items.length} позиціях.</p>` : '';
  }

  const getType = () => (cf.elements.getType.value || 'відділення');

  function syncGetType() {
    const t = getType();
    const courier = t === 'адреса';
    $('#addressFields').hidden = !courier;
    $('#deptField').hidden = courier;
    $('#deptLabel').textContent = t === 'поштомат' ? 'Номер поштомата' : 'Номер відділення';
    cf.elements.dept.required = !courier;
    ['street', 'house'].forEach(n => { cf.elements[n].required = courier; });
  }
  $$('input[name="getType"]', checkout).forEach(r => r.addEventListener('change', () => { syncGetType(); clearIfValid(); }));

  const isPhone = v => /^(?:0\d{9}|\+?380\d{9})$/.test(v.replace(/[\s()-]/g, ''));
  // 0XXXXXXXXX and +380XXXXXXXXX are the same subscriber number.
  const nationalPhone = v => v.replace(/\D/g, '').replace(/^380/, '').replace(/^0/, '');
  const letters = v => /^[a-zA-Zа-яА-ЯіїєґІЇЄҐ'’\s-]{2,}$/.test(v.trim()) && /[a-zA-Zа-яА-ЯіїєґІЇЄҐ]/.test(v);

  const rules = {
    lastName: v => letters(v),
    firstName: v => letters(v),
    middleName: v => !v.trim() || letters(v),
    phone: isPhone,
    phoneConfirm: v => isPhone(v) && nationalPhone(v) === nationalPhone(cf.elements.phone.value),
    city: v => v.trim().length >= 2,
    dept: v => getType() === 'адреса' || /^\d{1,6}$/.test(v.trim()),
    street: v => getType() !== 'адреса' || v.trim().length >= 3,
    house: v => getType() !== 'адреса' || v.trim().length >= 1,
    email: v => !v.trim() || /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(v.trim()),
    agree: (v, el) => el.checked
  };

  const setError = (el, on) => {
    const holder = el.closest('.field') || el.closest('.checkbox');
    if (holder) holder.classList.toggle('is-invalid', on);
    el.setAttribute('aria-invalid', String(on));
  };

  Object.keys(rules).forEach(name => {
    const el = cf.elements[name];
    if (!el) return;
    const revalidate = () => { if ((el.closest('.is-invalid') || el.parentElement.classList.contains('is-invalid'))) setError(el, !rules[name](el.value, el)); };
    el.addEventListener('input', revalidate);
    el.addEventListener('change', revalidate);
  });

  function clearIfValid() {
    Object.keys(rules).forEach(n => { const el = cf.elements[n]; if (el && rules[n](el.value, el)) setError(el, false); });
  }

  const phoneAgain = cf.elements.phoneConfirm;
  if (phoneAgain) {
    cf.elements.phone.addEventListener('input', () => {
      if (phoneAgain.closest('.is-invalid')) setError(phoneAgain, !rules.phoneConfirm(phoneAgain.value));
    });
  }

  cf.addEventListener('submit', async e => {
    e.preventDefault();
    if (sending) return;
    cStatus.className = 'form__status';
    cStatus.textContent = '';

    const fields = Object.keys(rules).map(n => cf.elements[n]).filter(Boolean);
    const bad = fields.filter(el => !rules[el.name](el.value, el));
    fields.forEach(el => setError(el, bad.includes(el)));

    if (bad.length) {
      cStatus.textContent = `Перевірте поля: ${bad.length}`;
      cStatus.classList.add('is-err');
      bad[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
      bad[0].focus({ preventScroll: true });
      return;
    }

    if (!ordersEnabled()) {
      cStatus.textContent = 'Це демонстрація: замовлення не надіслано. Кошик збережено у вашому браузері.';
      cStatus.classList.add('is-err');
      return;
    }
    if (!cartItems().length) {
      cStatus.textContent = 'Кошик порожній.';
      cStatus.classList.add('is-err');
      return;
    }
    if (cartItems().length > 30) {
      cStatus.textContent = 'У замовленні може бути не більше 30 різних позицій.';
      cStatus.classList.add('is-err');
      return;
    }
    if (captchaEnabled() && !captchaToken) {
      cStatus.textContent = 'Завершіть перевірку перед надсиланням.';
      cStatus.classList.add('is-err');
      return;
    }
    if (!window.crypto || !window.crypto.randomUUID) {
      cStatus.textContent = 'Браузер не підтримує безпечне надсилання. Оновіть його та спробуйте ще раз.';
      cStatus.classList.add('is-err');
      return;
    }

    const value = name => cf.elements[name].value.trim();
    const deliveryType = getType();
    const order = {
      customer: {
        firstName: value('firstName'), lastName: value('lastName'),
        middleName: value('middleName'), phone: value('phone'), phoneConfirm: value('phoneConfirm'), email: value('email')
      },
      delivery: {
        type: deliveryType, city: value('city'),
        dept: deliveryType === 'адреса' ? '' : value('dept'),
        street: deliveryType === 'адреса' ? value('street') : '',
        house: deliveryType === 'адреса' ? value('house') : '',
        flat: deliveryType === 'адреса' ? value('flat') : ''
      },
      payment: cf.elements.payment.value,
      comment: value('comment'),
      consent: true,
      // Change this version together with the consent text and server validation.
      consentVersion: 'checkout-v1',
      company: value('company'),
      items: cartItems().map(({ p, qty }) => ({ id: p.id, brand: p.brand, name: p.name, size: p.size, form: p.form, qty }))
    };
    const fingerprint = JSON.stringify(order);
    if (fingerprint !== previousOrder) {
      previousOrder = fingerprint;
      previousRequestId = crypto.randomUUID();
    }

    sending = true;
    checkoutBtn.disabled = true;
    cStatus.textContent = 'Надсилаємо замовлення…';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    let confirmed = false;
    try {
      const response = await fetch(`${supabaseUrl}/functions/v1/submit-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId: previousRequestId, captchaToken, order }),
        signal: controller.signal
      });
      if (!response.ok) {
        if (response.status === 429) throw new Error('rate');
        if (response.status === 413) throw new Error('too-large');
        if (response.status === 400) throw new Error('invalid');
        throw new Error('request');
      }
      const result = await response.json();
      if (result.id !== previousRequestId) throw new Error('request');
      confirmed = true;
      cart.clear();
      writeCart();
      cf.reset();
      syncGetType();
      renderAll();
      previousOrder = '';
      previousRequestId = '';
      cStatus.textContent = 'Замовлення отримано. Продавець зв’яжеться з вами для підтвердження.';
      cStatus.classList.add('is-ok');
    } catch (err) {
      cStatus.textContent = err.message === 'rate'
        ? 'Забагато запитів. Зачекайте хвилину та спробуйте ще раз.'
        : err.message === 'too-large'
          ? 'Замовлення занадто велике. Скоротіть коментар або кількість позицій.'
          : err.message === 'invalid'
            ? 'Не вдалося перевірити дані або захисну перевірку. Перевірте форму та спробуйте ще раз.'
            : 'Не вдалося підтвердити надсилання. Кошик збережено; замовлення могло вже надійти. Повторіть спробу з тими самими даними.';
      cStatus.classList.add('is-err');
    } finally {
      clearTimeout(timeout);
      sending = false;
      checkoutBtn.disabled = !cartItems().length;
      captchaToken = '';
      if (!confirmed && captchaId !== null && window.turnstile) window.turnstile.reset(captchaId);
    }
  });

  /* ================= КЛІКИ: КОШИК ================= */

  document.addEventListener('click', e => {
    const add = e.target.closest('[data-add]');
    if (add) { setQty(add.dataset.add, cartQty(add.dataset.add) + 1); if (!modal.hidden) openModal(add.dataset.add); return; }
    const inc = e.target.closest('[data-inc]');
    if (inc) { setQty(inc.dataset.inc, cartQty(inc.dataset.inc) + 1); if (!modal.hidden) openModal(inc.dataset.inc); return; }
    const dec = e.target.closest('[data-dec]');
    if (dec) { setQty(dec.dataset.dec, cartQty(dec.dataset.dec) - 1); if (!modal.hidden) openModal(dec.dataset.dec); return; }
    const rm = e.target.closest('[data-remove]');
    if (rm) { cart.delete(rm.dataset.remove); writeCart(); renderAll(); return; }
    const open = e.target.closest('[data-open]');
    if (open) openModal(open.dataset.open);
  });

  /* ================= ЗАПИТ ================= */

  const form = $('#requestForm'), status = $('#formStatus');
  const reqRules = {
    name: v => v.trim().length >= 2,
    phone: isPhone,
    goal: v => v !== '',
    agree: (v, el) => el.checked
  };

  Object.keys(reqRules).forEach(name => {
    const el = form.elements[name];
    if (!el) return;
    const revalidate = () => { if (el.closest('.is-invalid')) setError(el, !reqRules[name](el.value, el)); };
    el.addEventListener('input', revalidate);
    el.addEventListener('change', revalidate);
  });

  form.addEventListener('submit', e => {
    e.preventDefault();
    status.className = 'form__status';
    status.textContent = '';
    const fields = Object.keys(reqRules).map(n => form.elements[n]).filter(Boolean);
    const bad = fields.filter(el => !reqRules[el.name](el.value, el));
    fields.forEach(el => setError(el, bad.includes(el)));

    if (bad.length) {
      status.textContent = `Перевірте поля: ${bad.length}`;
      status.classList.add('is-err');
      bad[0].focus({ preventScroll: true });
      bad[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    status.textContent = 'Це демонстрація: запит не надіслано. Прийом звернень ще не підключено.';
    status.classList.add('is-err');
  });

  /* ================= ДРЕБНІ ============ */

  const burger = $('#burger'), catnav = $('#catnav');
  burger.addEventListener('click', () => {
    const open = catnav.classList.toggle('is-open');
    burger.setAttribute('aria-expanded', String(open));
  });

  $('#toggleFilters').addEventListener('click', () => {
    const open = $('#filters').classList.toggle('is-open');
    $('#toggleFilters').setAttribute('aria-expanded', String(open));
    $('#toggleFilters').textContent = open ? 'Сховати фільтри' : 'Показати фільтри';
  });

  const onScroll = () => $('#header').classList.toggle('is-scrolled', window.scrollY > 8);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!checkout.hidden) closeCheckout();
    else if (!modal.hidden) closeModal();
    else if (drawer.classList.contains('is-open')) closeDrawer();
    else catnav.classList.remove('is-open');
  });

  const accs = $$('#accordion .acc');
  accs.forEach(d => d.addEventListener('toggle', () => {
    if (d.open) accs.filter(o => o !== d && o.open).forEach(o => (o.open = false));
  }));

  const revealables = $$('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries, obs) => {
      entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('is-in'); obs.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -10% 0px', threshold: .1 });
    revealables.forEach(el => io.observe(el));
  } else {
    revealables.forEach(el => el.classList.add('is-in'));
  }

  /* ================= ВСТАНОВЛЕННЯ НА ГОЛОВНИЙ ЕКРАН ================= */

  let installRequest = null;
  const installBar = $('#installBar');

  // Без цього додаток не встановлюється, тому смуга лишається прихованою.
  function installDismissed() {
    try { return localStorage.getItem('sportpayk-install') === 'off'; } catch { return false; }
  }

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installRequest = event;
    if (!installDismissed()) installBar.hidden = false;
  });

  $('#installAdd').addEventListener('click', async () => {
    if (!installRequest) return;
    installRequest.prompt();
    const choice = await installRequest.userChoice;
    installRequest = null;
    installBar.hidden = true;
    if (choice && choice.outcome !== 'accepted') {
      try { localStorage.setItem('sportpayk-install', 'off'); } catch {}
    }
  });

  $('#installDismiss').addEventListener('click', () => {
    try { localStorage.setItem('sportpayk-install', 'off'); } catch {}
    installBar.hidden = true;
  });

  window.addEventListener('appinstalled', () => { installBar.hidden = true; });

  /* ================= СТАРТ ================= */

  $('#artStack').innerHTML = [
    { shape: 'tub', color: '#ff6b2c', code: '' },
    { shape: 'shaker', color: '#8b95a8', code: '' },
    { shape: 'pouch', color: '#4a90ff', code: '' }
  ].map(art).join('');

  function renderAll() {
    renderCart();
    renderCatalog();
    if (!checkout.hidden) renderSummary();
  }

  buildFilters();
  renderNav();
  syncGetType();
  renderAll();
})();
