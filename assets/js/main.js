(() => {
  'use strict';

  const $  = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  /* ---------- header ---------- */
  const header = $('#header');
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 12);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- mobile menu ---------- */
  const burger = $('#burger');
  const nav = $('#nav');
  const closeMenu = () => {
    nav.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Открыть меню');
  };
  burger.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  });
  $$('.nav__link, .nav__cta', nav).forEach(a => a.addEventListener('click', closeMenu));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });

  /* ---------- reveal on scroll ---------- */
  const revealables = $$('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries, obs) => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-in');
        obs.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: .12 });
    revealables.forEach((el, i) => {
      el.style.transitionDelay = `${Math.min(i % 8, 5) * 70}ms`;
      io.observe(el);
    });
  } else {
    revealables.forEach(el => el.classList.add('is-in'));
  }

  /* ---------- animated counters ---------- */
  const counters = $$('[data-count]');
  const runCounter = el => {
    const target = Number(el.dataset.count);
    const suffix = el.dataset.suffix || '';
    const dur = 1400;
    const t0 = performance.now();
    const tick = now => {
      const p = Math.min((now - t0) / dur, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased).toLocaleString('ru-RU') + suffix;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  if ('IntersectionObserver' in window) {
    const co = new IntersectionObserver((entries, obs) => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        runCounter(en.target);
        obs.unobserve(en.target);
      });
    }, { threshold: .5 });
    counters.forEach(c => co.observe(c));
  } else {
    counters.forEach(runCounter);
  }

  /* ---------- directions filter ---------- */
  const cards = $$('#cards .card');
  $$('.filter__btn').forEach(btn => {
    btn.addEventListener('click', () => {
      $$('.filter__btn').forEach(b => {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-selected', String(b === btn));
      });
      const f = btn.dataset.filter;
      cards.forEach(c => c.classList.toggle('is-hidden', f !== 'all' && c.dataset.cat !== f));
    });
  });

  /* ---------- card glow follows cursor ---------- */
  cards.forEach(card => {
    card.addEventListener('pointermove', e => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
  });

  /* ---------- schedule ---------- */
  const LESSONS = {
    пн: [['07:00','Кроссфит','Елена Ветрова','Зал №2','6 мест'],
         ['12:30','Плавание','Марина Соколова','Бассейн','2 места'],
         ['18:00','Футбол','Артём Кравцов','Манеж','9 мест'],
         ['20:15','Бокс','Дамир Давыдов','Зал №1','4 места']],
    вт: [['08:00','Лёгкая атлетика','Игорь Панин','Стадион','12 мест'],
         ['17:00','Теннис','Павел Гринёв','Корт №1','3 места'],
         ['19:00','Баскетбол','Максим Тараба','Зал №3','7 мест']],
    ср: [['07:00','Кроссфит','Елена Ветрова','Зал №2','5 мест'],
         ['13:00','Плавание','Марина Соколова','Бассейн','нет мест'],
         ['18:00','Волейбол','Максим Тараба','Зал №3','8 мест'],
         ['20:00','Бокс','Дамир Давыдов','Зал №1','6 мест']],
    чт: [['09:00','Теннис','Павел Гринёв','Корт №2','4 места'],
         ['17:30','Футбол (дети)','Артём Кравцов','Манеж','2 места'],
         ['19:00','Кроссфит','Елена Ветрова','Зал №2','10 мест']],
    пт: [['07:00','Бокс','Дамир Давыдов','Зал №1','7 мест'],
         ['16:00','Лёгкая атлетика','Игорь Панин','Стадион','14 мест'],
         ['18:30','Баскетбол','Максим Тараба','Зал №3','5 мест']],
    сб: [['10:00','Футбол — турнир','Артём Кравцов','Манеж','свободно'],
         ['11:30','Плавание (семейное)','Марина Соколова','Бассейн','6 мест'],
         ['14:00','Волейбол','Максим Тараба','Зал №3','3 места']],
    вс: [['11:00','Кроссфит Open','Елена Ветрова','Зал №2','9 мест'],
         ['13:00','Теннис — спарринг','Павел Гринёв','Корт №1','2 места']]
  };

  const tbody = $('#scheduleTable tbody');
  const renderDay = day => {
    const rows = LESSONS[day] || [];
    tbody.innerHTML = rows.length
      ? rows.map(([time, name, coach, hall, slots]) => {
          const free = slots.split(' ')[0];
          const cls = slots === 'нет мест' ? 'is-none' : (Number(free) <= 3 && !Number.isNaN(Number(free)) ? 'is-low' : '');
          return `<tr>
            <td class="cell-time">${time}</td>
            <td class="cell-name">${name}</td>
            <td class="cell-coach">${coach}</td>
            <td class="cell-hall">${hall}</td>
            <td class="slots ${cls}">${slots}</td>
          </tr>`;
        }).join('')
      : `<tr><td colspan="5" class="schedule-empty">В этот день занятий нет — доступен свободный зал по записи.</td></tr>`;
  };
  $$('.week__day').forEach(d => {
    d.addEventListener('click', () => {
      $$('.week__day').forEach(x => {
        x.classList.toggle('is-active', x === d);
        x.setAttribute('aria-selected', String(x === d));
      });
      renderDay(d.dataset.day);
    });
  });
  renderDay('пн');

  /* ---------- reviews slider ---------- */
  const slides = $$('#slider .slide');
  const dotsBox = $('#dots');
  let idx = 0;
  let timer = null;

  slides.forEach((_, i) => {
    const b = document.createElement('button');
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-label', `Отзыв ${i + 1}`);
    b.addEventListener('click', () => { show(i); restart(); });
    dotsBox.appendChild(b);
  });
  const dots = $$('button', dotsBox);

  function show(i) {
    idx = (i + slides.length) % slides.length;
    slides.forEach((s, n) => s.classList.toggle('is-active', n === idx));
    dots.forEach((d, n) => {
      d.classList.toggle('is-active', n === idx);
      d.setAttribute('aria-selected', String(n === idx));
    });
  }
  function restart() {
    clearInterval(timer);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(() => show(idx + 1), 6500);
  }
  if (slides.length) { show(0); restart(); }
  const sliderEl = $('#slider');
  sliderEl.addEventListener('mouseenter', () => clearInterval(timer));
  sliderEl.addEventListener('mouseleave', restart);

  /* ---------- single-open accordion ---------- */
  const items = $$('#accordion .acc');
  items.forEach(d => d.addEventListener('toggle', () => {
    if (d.open) items.filter(o => o !== d && o.open).forEach(o => (o.open = false));
  }));

  /* ---------- form ---------- */
  const form = $('#signupForm');
  const status = $('#formStatus');
  const setError = (input, on) => {
    const holder = input.closest('.field') || input.closest('.checkbox');
    if (holder) holder.classList.toggle('is-invalid', on);
    input.setAttribute('aria-invalid', String(on));
  };
  const digits = v => v.replace(/\D/g, '');

  const checks = {
    name:    v => v.trim().length >= 2,
    phone:   v => { const d = digits(v); return d.length === 11 || (d.length === 10 && v.trim().startsWith('8')); },
    direction: v => v !== '',
    agree:   (v, el) => el.checked
  };

  Object.keys(checks).forEach(id => {
    const el = form.elements[id];
    if (!el) return;
    el.addEventListener('input', () => { if (el.closest('.is-invalid') || el.parentElement.classList.contains('is-invalid')) validateOne(el); });
    el.addEventListener('blur', () => { if (el.value || el.checked) validateOne(el); });
  });

  function validateOne(el) {
    const ok = checks[el.name](el.value, el);
    setError(el, !ok);
    return ok;
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    status.className = 'form__status';
    status.textContent = '';

    const fields = Object.keys(checks).map(id => form.elements[id]).filter(Boolean);
    const bad = fields.filter(el => !checks[el.name](el.value, el));
    fields.forEach(el => setError(el, bad.includes(el)));

    if (bad.length) {
      status.textContent = `Проверьте поля: ${bad.length}`;
      status.classList.add('is-err');
      bad[0].focus({ preventScroll: true });
      bad[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const btn = $('#submitBtn');
    btn.disabled = true;
    btn.textContent = 'Отправляем…';

    setTimeout(() => {
      const name = form.elements.name.value.trim();
      const dir = form.elements.direction.value;
      status.textContent = `${name}, заявка принята! Направление «${dir}». Перезвоним на ${form.elements.phone.value} в течение рабочего дня.`;
      status.classList.add('is-ok');
      form.reset();
      $$('.is-invalid', form).forEach(el => el.classList.remove('is-invalid'));
      btn.disabled = false;
      btn.textContent = 'Отправить заявку';
    }, 800);
  });

  /* ---------- scroll spy ---------- */
  const sections = $$('main section[id]');
  const linkFor = id => $(`.nav__link[href="#${id}"]`);
  if ('IntersectionObserver' in window) {
    const spy = new IntersectionObserver(entries => {
      entries.forEach(en => {
        const l = linkFor(en.target.id);
        if (l && en.isIntersecting) {
          $$('.nav__link').forEach(x => x.classList.remove('is-current'));
          l.classList.add('is-current');
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(s => spy.observe(s));
  }

  /* ---------- year ---------- */
  $('#year').textContent = new Date().getFullYear();
})();
