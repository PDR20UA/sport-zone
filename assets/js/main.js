(() => {
  'use strict';

  const $  = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

  /* ================= ДАНІ ================= */

  const CATS = [
    { name: 'Протеїни',        color: '#ff6b2c', icon: 'M6 20V8l6 6 6-6v12' },
    { name: 'Гейнери',          color: '#ffb03a', icon: 'M4 18h16M6 18V8h12v10M9 8V5h6v3' },
    { name: 'Амінокислоти',     color: '#ff3b5c', icon: 'M12 3v18M7 7c0 3 5 3 5 6s-5 3-5 6M17 7c0 3-5 3-5 6s5 3 5 6' },
    { name: 'Креатин',         color: '#4a90ff', icon: 'M12 4 5 8v8l7 4 7-4V8l-7-4ZM12 12l7-4M12 12v8M12 12 5 8' },
    { name: 'Вітаміни',        color: '#9b6bff', icon: 'M12 3c4 4 6 7 6 10a6 6 0 1 1-12 0c0-3 2-6 6-10Z' },
    { name: 'Здорова їжа',     color: '#e07a3f', icon: 'M4 12h16M7 12c0-4 2-6 5-6s5 2 5 6M9 16h6' },
    { name: 'Напої',           color: '#2ad0ff', icon: 'M8 4h8l-1 16H9L8 4ZM7 9h10' },
    { name: 'Схуднення',       color: '#ff5470', icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 3v18M3 12h18' },
    { name: 'Аксесуари',       color: '#8b95a8', icon: 'M9 4h6v5a3 3 0 0 1-6 0V4ZM7 20h10l-1-8H8l-1 8Z' }
  ];

  const P = (
    id, brand, name, cat, form, flavors, size, bucket, rating, reviews, stock, shape, code, pop, isNew, desc, comp, how
  ) => ({
    id, brand, name, cat, form, flavors, size, bucket, rating, reviews, stock, shape, code, pop, isNew, desc, comp, how,
    color: (CATS.find(c => c.name === cat) || CATS[0]).color
  });

  const PRODUCTS = [
    P('p01', 'KINETIX', 'Сироватковий ізолят Whey Isolate 90', 'Протеїни', 'Порошок',
      ['Ваніль', 'Какао'], '900 г', '300–900 г', 4.8, 212, 'in', 'tub', 'WPI', 98, false,
      'М’ясо-швидкий білок із вмістом протеїну понад 90% та мінімумом лактози. Підходить після тренування й у дні, коли важко добрати білок зі звичайної їжі.',
      'Ізолят сироваткового білка 92%, емульгатор лецитин, натуральний ароматизатор. У порції 30 г — 27 г білка, 0,5 г вуглеводів, 0,2 г жиру.',
      '1 мірну ложку розвести у 200–250 мл води, приймати одразу після тренування або між прийомами їжі.'),
    P('p02', 'IRONCORE', 'Концентрат Whey Pro 80', 'Протеїни', 'Порошок',
      ['Шоколад', 'Банан', 'Полуниця'], '1000 г', 'понад 900 г', 4.6, 341, 'in', 'tub', 'WPC', 92, false,
      'Класичний концентрат для щоденного використання: приємна текстура, стабільний склад і найнижча вартість порції в категорії.',
      'Концентрат сироваткового білка 80%, какао (для шоколадного смаку). У порції 30 г — 24 г білка, 1,8 г вуглеводів.',
      '1 порція 2–3 рази на день, залежно від загальної кількості білка в раціоні.'),
    P('p03', 'VOLTRA', 'Гейнер Mass Gain 1200', 'Гейнери', 'Порошок',
      ['Ваніль', 'Шоколад', 'Полуниця'], '2500 г', 'понад 900 г', 4.4, 128, 'in', 'tub', 'GAIN', 74, false,
      'Білково-вуглеводна суміш для тих, хто важко набирає вагу: 500 ккал на порцію та поєднання швидких і повільних вуглеводів.',
      'Мальтодекстрин, концентрат сироваткового білка, ізомальтулоза, креатин, комплекс вітамінів групи B.',
      '1 порція після тренування та 1 між прийомами їжі; розводити 400–500 мл води або молока.'),
    P('p04', 'NORDLAB', 'BCAA 2:1:1 Powder', 'Амінокислоти', 'Порошок',
      ['Лимон', 'Вишня', 'Без смаку'], '300 г', 'до 300 г', 4.5, 96, 'in', 'pouch', 'BCAA', 68, true,
      'Незамінні амінокислоти у пропорції 2:1:1 для тривалих або ранкових тренувань натще. Розчиняються без осаду.',
      'Лейцин 2 г, валін 1 г, ізолейцин 1 г на порцію, без цукру та барвників.',
      '1 порція під час тренування, розвести у 400–500 мл води, пити маленькими ковтками.'),
    P('p05', 'NORDLAB', 'EAA Complete повний спектр', 'Амінокислоти', 'Порошок',
      ['Апельсин', 'Без смаку'], '250 г', 'до 300 г', 4.7, 54, 'order', 'pouch', 'EAA', 61, true,
      'Усі дев’ять незамінних амінокислот, включаючи лейцин. Зручно тим, хто недоотримує білка з рослинної їжі.',
      'EAA 11 г на порцію, зокрема лейцин 2,5 г; без добавок цукру.',
      '1 порція до або після тренування, можна додавати у протеїновий коктейль.'),
    P('p06', 'IRONCORE', 'L-Глутамін чистий', 'Амінокислоти', 'Порошок',
      ['Без смаку'], '300 г', 'до 300 г', 4.4, 73, 'in', 'pouch', 'GLN', 55, false,
      'Підтримка шлунка та відновлення при високих обсягах навантажень. Нейтральний смак — не псує коктейль.',
      'L-глутамін 5 г на порцію, мікронізований.',
      '5 г вранці натще або ввечері після тренування.'),
    P('p07', 'PRIMA', 'Креатин моногідрат мікронізований', 'Креатин', 'Порошок',
      ['Без смаку'], '300 г', 'до 300 г', 4.9, 402, 'in', 'pouch', 'CREA', 99, false,
      'Найкраще досліджена добавка для сили. Мікронізований порошок краще розчиняється й не «піщить».',
      'Креатин моногідрат 100%, 5 г на порцію, без домішок.',
      '5 г щодня, у будь-який час, із водою або соком; фаза завантаження не обов’язкова.'),
    P('p08', 'PRIMA', 'Cre-Alkaline буферизований', 'Креатин', 'Порошок',
      ['Без смаку'], '150 г', 'до 300 г', 4.3, 41, 'order', 'pouch', 'CREA', 44, false,
      'Алкану форма креатину для тих, у кого звичайний моногідрат викликає дискомфорт у шлунку.',
      'Креатин гідрохлорид-буфер 3,2 г на порцію.',
      '1 порція до тренування, запивати не менше 300 мл води.'),
    P('p09', 'HELIOS', 'Вітамінний комплекс Active', 'Вітаміни', 'Капсули',
      ['Без смаку'], '60 капсул', 'інше', 4.6, 187, 'in', 'caps', 'VIT', 76, false,
      'Добовий набір мікроелементів для тих, хто тренується регулярно і харчується нерівномірно.',
      'Вітаміни A, C, D3, E, групи B, цинк, магній, селен; 2 капсули на добу.',
      '2 капсули під час сніданку, не приймати натще.'),
    P('p10', 'BALTIC', 'Омега-3 1000 риб’ячий жир', 'Вітаміни', 'Капсули',
      ['Без смаку'], '90 капсул', 'інше', 4.7, 226, 'in', 'caps', 'OM3', 81, false,
      'Концентрат EPA та DHA з дрібної океанічної рини, очищений від важких металів. Без рибного присмаку.',
      'EPA 330 мг, DHA 220 мг на капсулу; желатин риб’яний.',
      '1–2 капсули під час їжі, щодня.'),
    P('p11', 'TERRA', 'Колаген Type I + III', 'Вітаміни', 'Порошок',
      ['Персик', 'Без смаку'], '300 г', 'до 300 г', 4.5, 118, 'in', 'tubSmall', 'COL', 66, true,
      'Гідролізований колаген із вітаміном C і гіалуроновою кислотою — для суглобів, зв’язок і шкіри.',
      'Гідролізований колаген 10 г, вітамін C 80 мг, гіалуронова кислота 50 мг на порцію.',
      '1 порція ввечері або за 30 хв до навантаження на суглоби.'),
    P('p12', 'GRANUM', 'Протеїнові батончики Bar Box', 'Здорова їжа', 'Батончик',
      ['Карамель', 'Какао', 'Кокос'], '12 шт', 'інше', 4.4, 264, 'in', 'box', 'BAR', 88, false,
      'Перекус із 20 г білка та без доданого цукру. Не кришиться в сумці, витримує теплі дні.',
      'Молочний протеїн, волокна, масло какао; 220 ккал на батончик.',
      '1 батончик замість перекусу або за 30–40 хв до тренування.'),
    P('p13', 'GRANUM', 'Горіхова паста Арахіс 250', 'Здорова їжа', 'Паста',
      ['Класичний', 'Шоколад'], '250 г', 'до 300 г', 4.8, 153, 'in', 'jar', 'PB', 79, false,
      'Арахіс без цукру, пальмової олії та солі — лише смажені горіхи. Густий, підходить у каші та соуси.',
      'Арахіс 100%. У 1 ст. л. — 94 ккал, 4 г білка.',
      '1–2 ст. л. на день у каші, тості або протеїновому коктейлі.'),
    P('p14', 'GRANUM', 'Вівсяні пластівці Slow Oats', 'Здорова їжа', 'Крупа',
      ['Класичний'], '700 г', '300–900 г', 4.5, 97, 'in', 'box', 'OAT', 58, false,
      'Цілісні пластівці повільної варіння для сніданку перед тренуванням: без різких стрибків цукру.',
      'Вівсяні пластівці 100%, 375 ккал на 100 г.',
      '60–80 г за 1,5–2 год до навантаження.'),
    P('p15', 'VOLTRA', 'Ізотонік Electro Mix', 'Напої', 'Саше',
      ['Апельсин', 'Ягоди', 'Лимон'], '30 саше', 'інше', 4.6, 142, 'in', 'sachet', 'ISO', 83, false,
      'Сіль, калій і магній для довгих тренувань та спеки. Один саше — на пляшку 500–750 мл.',
      'Натрій 460 мг, калій 200 мг, магній 60 мг, вуглеводи 12 г на саше; без барвників.',
      '1 саше на 1 годину активного тренування або в день великого потовиділення.'),
    P('p16', 'KINETIX', 'Предтрен Boom Energy', 'Напої', 'Порошок',
      ['Вишня', 'Цитрус', 'Без смаку'], '300 г', 'до 300 г', 4.5, 208, 'in', 'tubSmall', 'PRE', 90, true,
      'Кофеїн, цитрулін та бета-аланін для важких вечірніх занять. Помірний «колючий» ефект без тремору.',
      'Кофеїн 180 мг, L-цитрулін 3 г, бета-аланін 1,6 г на порцію.',
      '1 порція за 20–30 хв до тренування; не пізніше 16:00, якщо є проблеми зі сном.'),
    P('p17', 'VOLTRA', 'Термогенік Thermo Shape', 'Схуднення', 'Капсули',
      ['Без смаку'], '60 капсул', 'інше', 4.2, 88, 'order', 'caps', 'THR', 52, false,
      'М’яка стимуляція на основі зеленого екстракту та кофеїну — для періоду дефіциту калорій.',
      'Екстракт зеленого чаю 400 мг, кофеїн 100 мг, L-карнітин 500 мг; 2 капсули на добу.',
      '1 капсула вранці та 1 перед тренуванням, обов’язково з їжею.'),
    P('p18', 'BALTIC', 'L-Карнітин 3000 рідкий', 'Схуднення', 'Рідина',
      ['Яблуко', 'Цитрус'], '500 мл', 'інше', 4.4, 119, 'in', 'bottle', 'CAR', 64, false,
      'Рідка форма карнітину без цукру — засвоюється швидше за капсули, зручно дозувати.',
      'L-карнітин 3000 мг на порцію 15 мл, підсолода стевія.',
      '15 мл за 20–30 хв до кардіо або вранці натще.'),
    P('p19', 'PRIMA', 'Шейкер Steel 600', 'Аксесуари', 'Метал',
      [], '600 мл', 'інше', 4.7, 76, 'in', 'shaker', 'SHK', 57, true,
      'Двостінна пляшка зі сталі: порошок не прилипає до стінок, коктейш довго залишається холодним.',
      'Харчова сталь 304, силіконовий ущільнювач, мірна шкала, без бісфенолу-А.',
      'Мити вручну після кожного використання, кришку можна у посудомийку.'),
    P('p20', 'PRIMA', 'Набір стрічок Band Set 5', 'Аксесуари', 'Текстиль',
      [], '5 шт', 'інше', 4.6, 134, 'in', 'bands', 'BND', 62, false,
      'П’ять рівнів опору для розминки, реабілітації та роботи з вагою власного тіла. Не перекручуються.',
      'Латекс, опір від 5 до 40 кг, чохол для зберігання в комплекті.',
      'Використовувати для розминки 8–12 повторень у 2–3 підходах.')
  ];

  const GOALS = {
    mass: { cats: ['Протеїни', 'Гейнери', 'Креатин'], title: 'Набір маси' },
    cut:  { cats: ['Схуднення', 'Протеїни'], title: 'Схуднення' },
    end:  { cats: ['Напої', 'Вітаміни'], title: 'Витривалість' },
    rec:  { cats: ['Амінокислоти', 'Вітаміни'], title: 'Відновлення' }
  };

  /* ================= SVG УПАКОВКА ================= */

  const BODY = '#262b37', BODY_HI = 'rgba(255,255,255,.07)', CAP = '#3a4152';

  const label = (color, code) => `
    <rect x="24" y="66" width="72" height="52" fill="${color}"/>
    <rect x="24" y="66" width="72" height="9" fill="rgba(0,0,0,.22)"/>
    <text x="60" y="98" text-anchor="middle" font-family="'Oswald',sans-serif" font-size="19" letter-spacing="1.5" fill="#151821">${code}</text>
    <rect x="38" y="106" width="44" height="3" rx="1.5" fill="rgba(0,0,0,.25)"/>`;

  const shapes = {
    tub: (c, code) => `<svg viewBox="0 0 120 160" role="img" aria-hidden="true">
      <rect x="20" y="10" width="80" height="20" rx="6" fill="${CAP}"/>
      <rect x="16" y="28" width="88" height="9" rx="4" fill="${BODY}"/>
      <rect x="24" y="36" width="72" height="112" rx="10" fill="${BODY}"/>
      ${label(c, code)}
      <rect x="30" y="44" width="7" height="98" rx="3.5" fill="${BODY_HI}"/></svg>`,

    tubSmall: (c, code) => `<svg viewBox="0 0 120 160" role="img" aria-hidden="true">
      <rect x="26" y="44" width="68" height="18" rx="6" fill="${CAP}"/>
      <rect x="30" y="60" width="60" height="84" rx="9" fill="${BODY}"/>
      <rect x="30" y="82" width="60" height="44" fill="${c}"/>
      <text x="60" y="110" text-anchor="middle" font-family="'Oswald',sans-serif" font-size="16" letter-spacing="1.2" fill="#151821">${code}</text>
      <rect x="36" y="68" width="48" height="8" rx="4" fill="${CAP}"/></svg>`,

    jar: (c, code) => `<svg viewBox="0 0 120 160" role="img" aria-hidden="true">
      <rect x="26" y="34" width="68" height="16" rx="5" fill="${CAP}"/>
      <rect x="22" y="48" width="76" height="94" rx="14" fill="${BODY}"/>
      <rect x="22" y="72" width="76" height="46" fill="${c}"/>
      <text x="60" y="101" text-anchor="middle" font-family="'Oswald',sans-serif" font-size="17" letter-spacing="1.4" fill="#151821">${code}</text>
      <rect x="30" y="56" width="8" height="80" rx="4" fill="${BODY_HI}"/></svg>`,

    box: (c, code) => `<svg viewBox="0 0 120 160" role="img" aria-hidden="true">
      <rect x="24" y="18" width="72" height="126" rx="8" fill="${BODY}"/>
      <rect x="24" y="18" width="72" height="14" rx="8" fill="${CAP}"/>
      <rect x="24" y="60" width="72" height="58" fill="${c}"/>
      <text x="60" y="92" text-anchor="middle" font-family="'Oswald',sans-serif" font-size="18" letter-spacing="1.4" fill="#151821">${code}</text>
      <rect x="34" y="104" width="52" height="4" rx="2" fill="rgba(0,0,0,.25)"/></svg>`,

    pouch: (c, code) => `<svg viewBox="0 0 120 160" role="img" aria-hidden="true">
      <path d="M28 30h64l6 14v90a10 10 0 0 1-10 10H32a10 10 0 0 1-10-10V44l6-14Z" fill="${BODY}"/>
      <rect x="26" y="24" width="68" height="12" rx="4" fill="${CAP}"/>
      <rect x="24" y="68" width="72" height="50" fill="${c}"/>
      <text x="60" y="98" text-anchor="middle" font-family="'Oswald',sans-serif" font-size="17" letter-spacing="1.4" fill="#151821">${code}</text></svg>`,

    sachet: (c) => `<svg viewBox="0 0 120 160" role="img" aria-hidden="true">
      <path d="M30 26h60v104a8 8 0 0 1-8 8H38a8 8 0 0 1-8-8V26Z" fill="${BODY}"/>
      <path d="M30 26h60l-6 14H36l-6-14Z" fill="${c}"/>
      <rect x="38" y="58" width="44" height="46" rx="4" fill="rgba(255,255,255,.88)"/>
      <path d="M66 62 50 82h9l-5 20 17-22h-10l5-18Z" fill="${BODY}"/></svg>`,

    bottle: (c) => `<svg viewBox="0 0 120 160" role="img" aria-hidden="true">
      <rect x="50" y="8" width="20" height="14" rx="4" fill="${CAP}"/>
      <rect x="54" y="20" width="12" height="12" fill="${CAP}"/>
      <path d="M40 32h40a8 8 0 0 1 8 8v100a10 10 0 0 1-10 10H42a10 10 0 0 1-10-10V40a8 8 0 0 1 8-8Z" fill="${BODY}"/>
      <rect x="32" y="66" width="56" height="52" fill="${c}"/>
      <text x="60" y="98" text-anchor="middle" font-family="'Oswald',sans-serif" font-size="15" letter-spacing="1.2" fill="#151821">CAR</text>
      <rect x="40" y="40" width="7" height="104" rx="3.5" fill="${BODY_HI}"/></svg>`,

    caps: (c, code) => `<svg viewBox="0 0 120 160" role="img" aria-hidden="true">
      <rect x="34" y="16" width="52" height="18" rx="6" fill="${CAP}"/>
      <rect x="30" y="32" width="60" height="112" rx="12" fill="${BODY}"/>
      <rect x="30" y="60" width="60" height="46" fill="${c}"/>
      <text x="60" y="88" text-anchor="middle" font-family="'Oswald',sans-serif" font-size="15" letter-spacing="1.2" fill="#151821">${code}</text>
      <ellipse cx="46" cy="122" rx="10" ry="6" transform="rotate(-18 46 122)" fill="rgba(255,255,255,.75)"/>
      <ellipse cx="72" cy="130" rx="10" ry="6" transform="rotate(12 72 130)" fill="${c}"/></svg>`,

    shaker: (c) => `<svg viewBox="0 0 120 160" role="img" aria-hidden="true">
      <path d="M44 10h32v14H44z" fill="${CAP}"/>
      <rect x="38" y="24" width="44" height="10" rx="4" fill="${BODY}"/>
      <path d="M36 34h48l-6 108a10 10 0 0 1-10 9H52a10 10 0 0 1-10-9L36 34Z" fill="${BODY}"/>
      <path d="M40 66h40l-3 46H43l-3-46Z" fill="${c}" opacity=".85"/>
      <rect x="46" y="44" width="6" height="94" rx="3" fill="${BODY_HI}"/>
      <path d="M72 52h6M72 68h6M72 84h6" stroke="rgba(255,255,255,.35)" stroke-width="2"/></svg>`,

    bands: (c) => `<svg viewBox="0 0 120 160" role="img" aria-hidden="true">
      <ellipse cx="60" cy="60" rx="34" ry="20" fill="none" stroke="${c}" stroke-width="9"/>
      <ellipse cx="60" cy="92" rx="34" ry="20" fill="none" stroke="${BODY}" stroke-width="9"/>
      <ellipse cx="60" cy="122" rx="34" ry="18" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="9"/></svg>`
  };

  const art = p => (shapes[p.shape] || shapes.tub)(p.color, p.code);

  /* ================= ФІЛЬТРИ / СТАН ================= */

  const state = {
    q: '',
    sort: 'popular',
    sel: { category: [], form: [], flavor: [], brand: [], size: [], stock: [] },
    limit: 12
  };

  const uniq = key => [...new Set(PRODUCTS.flatMap(p => Array.isArray(p[key]) ? p[key] : [p[key]]))].filter(Boolean).sort((a, b) => a.localeCompare(b, 'uk'));

  const FORMS = uniq('form'), FLAVORS = uniq('flavors'), BRANDS = uniq('brand'), SIZES = uniq('bucket');
  const STOCK_LABEL = { in: 'В наявності', order: 'Під замовлення' };

  const saved = new Set(readList());
  function readList() {
    try { return JSON.parse(localStorage.getItem('nutrisport_list') || '[]'); } catch { return []; }
  }
  function writeList() {
    try { localStorage.setItem('nutrisport_list', JSON.stringify([...saved])); } catch { /* приватний режим */ }
  }

  /* ================= РЕНДЕР ФІЛЬТРІВ ================= */

  const optionGroup = (host, group, values) => {
    host.innerHTML = values.map(v => `
      <label class="opt">
        <input type="checkbox" data-group="${group}" value="${esc(v)}">
        <span>${esc(v)}</span>
      </label>`).join('');
  };

  optionGroup($('#optCategory'), 'category', CATS.map(c => c.name));
  optionGroup($('#optForm'), 'form', FORMS);
  optionGroup($('#optFlavor'), 'flavor', FLAVORS);
  optionGroup($('#optBrand'), 'brand', BRANDS);
  optionGroup($('#optSize'), 'size', SIZES);
  optionGroup($('#optStock'), 'stock', ['В наявності', 'Під замовлення']);

  $('#filters').addEventListener('change', e => {
    const box = e.target.closest('input[type="checkbox"]');
    if (!box) return;
    const arr = state.sel[box.dataset.group];
    const i = arr.indexOf(box.value);
    i > -1 ? arr.splice(i, 1) : arr.push(box.value);
    state.limit = 12;
    render();
  });

  $('#applyFilters').addEventListener('click', () => {
    $('#filters').scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('#grid').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  const clearSelection = () => {
    Object.values(state.sel).forEach(a => (a.length = 0));
    $$('#filters input[type="checkbox"]').forEach(b => (b.checked = false));
    state.q = '';
    $('#search').value = '';
    $('#searchClear').hidden = true;
    state.limit = 12;
    $$('.catnav button').forEach(b => b.classList.remove('is-active'));
    render();
  };
  $('#resetFilters').addEventListener('click', clearSelection);
  $('#emptyReset').addEventListener('click', clearSelection);

  /* ================= ФІЛЬТРАЦІЯ ================= */

  const inList = (v, arr) => !arr.length || arr.includes(v);

  function filtered() {
    const q = state.q.trim().toLowerCase();
    let list = PRODUCTS.filter(p => {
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
      popular: (a, b) => b.pop - a.pop,
      new: (a, b) => (b.isNew - a.isNew) || b.reviews - a.reviews,
      rating: (a, b) => b.rating - a.rating || b.reviews - a.reviews,
      reviews: (a, b) => b.reviews - a.reviews,
      name: (a, b) => a.name.localeCompare(b.name, 'uk')
    };
    return list.sort(by[state.sort]);
  }

  /* ================= РЕНДЕР КАТАЛОГУ ================= */

  const starSvg = on => `<svg viewBox="0 0 24 24" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.6" class="${on ? '' : 'is-off'}"><path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.2 6-5.5-3-5.5 3 1.2-6L3.2 9.4l6.1-.8L12 3Z"/></svg>`;
  const stars = r => Array.from({ length: 5 }, (_, i) => starSvg(i < Math.round(r))).join('');

  const card = p => `
    <article class="product" data-id="${p.id}">
      <button class="product__media" type="button" data-open="${p.id}" aria-label="Детальніше про ${esc(p.name)}">${art(p)}</button>
      <button class="product__fav${saved.has(p.id) ? ' is-on' : ''}" type="button" data-fav="${p.id}" aria-pressed="${saved.has(p.id)}" aria-label="Додати ${esc(p.name)} у список">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 20s-7-4.4-7-9.4A4 4 0 0 1 12 8a4 4 0 0 1 7 2.6c0 5-7 9.4-7 9.4Z"/></svg>
      </button>
      <div class="product__body">
        <p class="product__brand">${esc(p.brand)}</p>
        <h3 class="product__name">${esc(p.name)}</h3>
        <p class="product__desc">${esc(p.desc)}</p>
        <ul class="product__specs">
          <li>${esc(p.size)}</li>
          <li>${esc(p.form)}</li>
          ${p.flavors.length ? `<li>${esc(p.flavors[0])}</li>` : ''}
        </ul>
        <p class="product__rate"><span class="stars">${stars(p.rating)}</span> ${p.rating.toFixed(1)} · ${p.reviews} відг.</p>
        <div class="product__foot">
          <span class="stock${p.stock === 'order' ? ' is-order' : ''}">${STOCK_LABEL[p.stock]}</span>
          <button class="product__add${saved.has(p.id) ? ' is-on' : ''}" type="button" data-fav="${p.id}">${saved.has(p.id) ? 'У списку' : 'У список'}</button>
        </div>
      </div>
    </article>`;

  function render() {
    const list = filtered();
    const shown = list.slice(0, state.limit);

    $('#grid').innerHTML = shown.map(card).join('');
    $('#empty').hidden = list.length > 0;
    $('#loadMore').parentElement.hidden = list.length <= state.limit;
    $('#resultNote').textContent = `Показано ${Math.min(state.limit, list.length)} із ${list.length} позицій.`;
    $('#catalogTitle').textContent = state.q ? `Пошук: «${state.q.trim()}»`
      : state.sel.category.length === 1 ? state.sel.category[0] : 'Усі позиції';

    const chips = Object.entries(state.sel).flatMap(([g, vals]) => vals.map(v =>
      `<span class="tag">${esc(v)}<button type="button" data-drop="${g}" data-val="${esc(v)}" aria-label="Прибрати ${esc(v)}">×</button></span>`)).join('');
    $('#activeChips').innerHTML = chips;
  }

  $('#loadMore').addEventListener('click', () => { state.limit += 8; render(); });
  $('#sort').addEventListener('change', e => { state.sort = e.target.value; render(); });

  $('#activeChips').addEventListener('click', e => {
    const b = e.target.closest('[data-drop]');
    if (!b) return;
    const arr = state.sel[b.dataset.drop], i = arr.indexOf(b.dataset.val);
    if (i > -1) arr.splice(i, 1);
    const box = $(`#filters input[data-group="${b.dataset.drop}"][value="${CSS.escape(b.dataset.val)}"]`);
    if (box) box.checked = false;
    render();
  });

  /* ================= ПОШУК ================= */

  const search = $('#search');
  let deb;
  search.addEventListener('input', () => {
    $('#searchClear').hidden = !search.value;
    clearTimeout(deb);
    deb = setTimeout(() => { state.q = search.value; state.limit = 12; render(); }, 180);
  });
  $('#searchForm').addEventListener('submit', e => {
    e.preventDefault();
    clearTimeout(deb);
    state.q = search.value;
    state.limit = 12;
    render();
    $('#catalog').scrollIntoView({ behavior: 'smooth' });
  });
  $('#searchClear').addEventListener('click', () => {
    search.value = ''; $('#searchClear').hidden = true; state.q = ''; render(); search.focus();
  });
  $$('.chip[data-q]').forEach(c => c.addEventListener('click', () => {
    search.value = c.dataset.q;
    $('#searchClear').hidden = false;
    state.q = c.dataset.q;
    state.limit = 12;
    render();
    $('#catalog').scrollIntoView({ behavior: 'smooth' });
  }));

  /* ================= ПЛИТКИ КАТЕГОРІЙ ================= */

  $('#tiles').innerHTML = CATS.map(c => {
    const n = PRODUCTS.filter(p => p.cat === c.name).length;
    return `<button class="tile" data-cat="${esc(c.name)}">
      <span class="tile__icon" style="color:${c.color};background:${c.color}1f">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="${c.icon}"/></svg>
      </span>
      <span class="tile__name">${esc(c.name)}</span>
      <span class="tile__count">${n} позицій</span>
    </button>`;
  }).join('');

  function applyCategory(cat) {
    state.sel.category = [cat];
    $$('#filters input[data-group="category"]').forEach(b => (b.checked = b.value === cat));
    state.limit = 12;
    $$('.catnav button').forEach(b => b.classList.toggle('is-active', b.dataset.cat === cat));
    render();
    $('#catalog').scrollIntoView({ behavior: 'smooth' });
  }

  $$('[data-cat]').forEach(el => el.addEventListener('click', () => applyCategory(el.dataset.cat)));

  $$('.catnav button').forEach(b => b.addEventListener('click', () => {
    state.sel.category.includes(b.dataset.cat) && state.sel.category.length === 1 ? clearSelection() : applyCategory(b.dataset.cat);
  }));

  /* ================= МЕТИ ================= */

  $$('.goal').forEach(g => g.addEventListener('click', () => {
    const goal = GOALS[g.dataset.goal];
    state.sel.category = [...goal.cats];
    state.q = '';
    search.value = '';
    $('#searchClear').hidden = true;
    $$('#filters input[type="checkbox"]').forEach(b => (b.checked = b.dataset.group === 'category' && goal.cats.includes(b.value)));
    $$('.catnav button').forEach(b => b.classList.toggle('is-active', goal.cats.includes(b.dataset.cat)));
    state.limit = 12;
    render();
    $('#catalog').scrollIntoView({ behavior: 'smooth' });
  }));

  /* ================= СПИСОК (УЛЮБЛЕНІ) ================= */

  const listCount = $('#listCount');
  const syncCount = () => { listCount.textContent = saved.size; };

  function toggleFav(id) {
    saved.has(id) ? saved.delete(id) : saved.add(id);
    writeList();
    syncCount();
    render();
    renderDrawer();
    if (!modal.hidden && modal.dataset.id === id) openModal(id);
  }

  document.addEventListener('click', e => {
    const fav = e.target.closest('[data-fav]');
    if (fav) { toggleFav(fav.dataset.fav); return; }
    const open = e.target.closest('[data-open]');
    if (open) { openModal(open.dataset.open); return; }
    const del = e.target.closest('[data-del]');
    if (del) { saved.delete(del.dataset.del); writeList(); syncCount(); render(); renderDrawer(); }
  });

  /* ================= МОДАЛКА ================= */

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
          <p class="modal__brand">${esc(p.brand)} · ${esc(p.cat)}</p>
          <h3 id="modalTitle">${esc(p.name)}</h3>
          <p class="product__rate"><span class="stars">${stars(p.rating)}</span> ${p.rating.toFixed(1)} · ${p.reviews} відгуків</p>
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
            <button class="btn btn--primary" data-fav="${p.id}">${saved.has(p.id) ? 'Прибрати зі списку' : 'Додати у список'}</button>
            <a class="btn btn--outline" href="#zapyt" data-close>Запит на підбір</a>
          </div>
        </div>
      </div>`;
    modal.hidden = false;
    modal.dataset.id = p.id;
    document.body.classList.add('is-locked');
    $('.modal__close', modal).focus();
  }

  function closeModal() {
    modal.hidden = true;
    document.body.classList.remove('is-locked');
    if (lastFocus) lastFocus.focus();
  }

  modal.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeModal(); });

  /* ================= ДРАВЕР ================= */

  const drawer = $('#drawer'), scrim = $('#drawerScrim');
  const openDrawer = () => {
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    scrim.hidden = false;
    document.body.classList.add('is-locked');
  };
  const closeDrawer = () => {
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    scrim.hidden = true;
    document.body.classList.remove('is-locked');
  };
  $('#openList').addEventListener('click', openDrawer);
  $('#closeDrawer').addEventListener('click', closeDrawer);
  scrim.addEventListener('click', closeDrawer);
  $('#drawerSend').addEventListener('click', closeDrawer);
  $('#clearList').addEventListener('click', () => { saved.clear(); writeList(); syncCount(); render(); renderDrawer(); });

  function renderDrawer() {
    const items = PRODUCTS.filter(p => saved.has(p.id));
    $('#drawerList').innerHTML = items.map(p => `
      <li class="drawer__item">
        ${art(p)}
        <span class="drawer__item-txt">
          <span class="drawer__item-brand">${esc(p.brand)}</span>
          <span class="drawer__item-name">${esc(p.name)}</span>
        </span>
        <button class="drawer__del" data-del="${p.id}" aria-label="Прибрати ${esc(p.name)}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6 6 18"/></svg>
        </button>
      </li>`).join('');
    $('#drawerEmpty').hidden = items.length > 0;

    const hint = $('#listHint');
    if (items.length) {
      hint.hidden = false;
      hint.textContent = `У вашому списку ${items.length} поз.: ${items.map(p => p.name).join(', ')}. Ми побачимо його разом із запитом.`;
    } else {
      hint.hidden = true;
    }
  }

  /* ================= БУРГЕР / ХЕДЕР ================= */

  const burger = $('#burger'), catnav = $('#catnav');
  burger.addEventListener('click', () => {
    const open = catnav.classList.toggle('is-open');
    burger.setAttribute('aria-expanded', String(open));
  });
  const onScroll = () => $('#header').classList.toggle('is-scrolled', window.scrollY > 8);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!modal.hidden) closeModal();
    else if (drawer.classList.contains('is-open')) closeDrawer();
    else catnav.classList.remove('is-open');
  });

  /* ================= REVEAL ================= */

  const revealables = $$('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries, obs) => {
      entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('is-in'); obs.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -10% 0px', threshold: .1 });
    revealables.forEach(el => io.observe(el));
  } else {
    revealables.forEach(el => el.classList.add('is-in'));
  }

  /* ================= ВІДГУКИ ================= */

  const slides = $$('#slider .slide');
  const dotsBox = $('#dots');
  let idx = 0, timer = null;
  const show = i => {
    idx = (i + slides.length) % slides.length;
    slides.forEach((s, n) => s.classList.toggle('is-active', n === idx));
    $$('button', dotsBox).forEach((d, n) => { d.classList.toggle('is-active', n === idx); d.setAttribute('aria-selected', String(n === idx)); });
  };
  const restart = () => { clearInterval(timer); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(() => show(idx + 1), 6500); };
  slides.forEach((_, i) => {
    const b = document.createElement('button');
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-label', `Відгук ${i + 1}`);
    b.addEventListener('click', () => { show(i); restart(); });
    dotsBox.appendChild(b);
  });
  if (slides.length) { show(0); restart(); }
  $('#slider').addEventListener('mouseenter', () => clearInterval(timer));
  $('#slider').addEventListener('mouseleave', restart);

  /* ================= АКОРДЕОН ================= */

  const accs = $$('#accordion .acc');
  accs.forEach(d => d.addEventListener('toggle', () => {
    if (d.open) accs.filter(o => o !== d && o.open).forEach(o => (o.open = false));
  }));

  /* ================= ФОРМИ ================= */

  const form = $('#requestForm'), status = $('#formStatus');
  const setError = (el, on) => {
    const holder = el.closest('.field') || el.closest('.checkbox');
    if (holder) holder.classList.toggle('is-invalid', on);
    el.setAttribute('aria-invalid', String(on));
  };
  const checks = {
    name: v => v.trim().length >= 2,
    phone: v => digits(v).length === 12,
    goal: v => v !== '',
    agree: (v, el) => el.checked
  };
  const digits = v => v.replace(/\D/g, '');

  Object.keys(checks).forEach(id => {
    const el = form.elements[id];
    if (!el) return;
    const revalidate = () => { if (el.closest('.is-invalid')) setError(el, !checks[id](el.value, el)); };
    el.addEventListener('input', revalidate);
    el.addEventListener('change', revalidate);
  });

  form.addEventListener('submit', e => {
    e.preventDefault();
    status.className = 'form__status';
    status.textContent = '';
    const fields = Object.keys(checks).map(id => form.elements[id]).filter(Boolean);
    const bad = fields.filter(el => !checks[el.name](el.value, el));
    fields.forEach(el => setError(el, bad.includes(el)));

    if (bad.length) {
      status.textContent = `Перевірте поля: ${bad.length}`;
      status.classList.add('is-err');
      bad[0].focus({ preventScroll: true });
      bad[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const btn = $('#submitBtn');
    const name = form.elements.name.value.trim();
    const goal = form.elements.goal.value;
    const items = PRODUCTS.filter(p => saved.has(p.id)).map(p => p.name);
    btn.disabled = true;
    btn.textContent = 'Надсилаємо…';

    setTimeout(() => {
      status.textContent = `${name}, запит прийнято! Мета: «${goal}».${items.length ? ` Позицій у списку: ${items.length}.` : ''} Надішлемо наявність і варіанти смаків у відповідь.`;
      status.classList.add('is-ok');
      form.reset();
      $$('.is-invalid', form).forEach(el => el.classList.remove('is-invalid'));
      btn.disabled = false;
      btn.textContent = 'Надіслати запит';
    }, 700);
  });

  const news = $('#newsForm');
  news.addEventListener('submit', e => {
    e.preventDefault();
    const val = $('#email').value.trim();
    const msg = $('#newsMsg');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(val)) {
      msg.textContent = 'Перевірте адресу пошти.';
      msg.style.color = 'var(--brand)';
      $('#email').focus();
      return;
    }
    msg.textContent = 'Готово — підписка оформлена, дякуємо!';
    news.reset();
  });

  /* ================= HERO АРТ ================= */

  const heroSet = ['p01', 'p19', 'p07'].map(id => PRODUCTS.find(p => p.id === id));
  $('#artStack').innerHTML = heroSet.map(art).join('');

  /* ================= СТАРТ ================= */

  $('#year').textContent = new Date().getFullYear();
  syncCount();
  render();
  renderDrawer();
})();
