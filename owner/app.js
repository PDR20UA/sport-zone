(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const statusNames = { new: 'Нове', processing: 'В роботі', done: 'Виконано', cancelled: 'Скасовано' };
  const SESSION_KEY = 'sportpayok-owner-session';
  const state = { token: '', refreshToken: '', email: '', orders: [], loaded: false, filter: 'all', query: '', selectedId: null, epoch: 0, listVersion: 0, controllers: new Set(), expiryTimer: null, saving: false, needsRefresh: false, scrollY: 0 };

  function getConfig() {
    const config = window.SPORTPAYK_CONFIG;
    if (!config || typeof config.supabaseUrl !== 'string') return null;
    const url = config.supabaseUrl.trim();
    if (!url) return null;
    try {
      const parsed = new URL(url);
      const local = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
      if ((!local && parsed.protocol !== 'https:') || (local && !['http:', 'https:'].includes(parsed.protocol)) || parsed.username || parsed.password || parsed.pathname !== '/' || parsed.search || parsed.hash) return null;
      const key = typeof config.supabasePublishableKey === 'string' ? config.supabasePublishableKey.trim() : '';
      return { url: parsed.href.replace(/\/+$/, ''), key };
    } catch (_) {
      return null;
    }
  }

  const config = getConfig();
  const offlineWithoutConfig = !navigator.onLine && !window.SPORTPAYK_CONFIG;
  $('config-notice').hidden = Boolean(config) || offlineWithoutConfig;
  $('offline-notice').hidden = !offlineWithoutConfig;
  $('login-submit').disabled = !config;

  // Публічного ключа немає в репозиторії: його віддає функція, але лише коли
  // прийом замовлень уже налаштований на боці Supabase. Тож кабінет вмикається
  // сам, щойно власник додасть секрет, — без правки коду й без перезавантаження.
  function readStoredSession() {
    try {
      const data = JSON.parse(localStorage.getItem(SESSION_KEY));
      if (!data || typeof data.access_token !== 'string' || !data.access_token) return null;
      if (typeof data.refresh_token !== 'string' || !data.refresh_token) return null;
      if (!Number.isFinite(data.expires_at)) return null;
      return data;
    } catch (_) {
      return null;
    }
  }

  function storeSession(expiresAt) {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify({
        access_token: state.token, refresh_token: state.refreshToken, expires_at: expiresAt, email: state.email
      }));
    } catch (_) {
      // Приватний режим браузера: без збереженого входу кабінет лишається робочим.
    }
  }

  function forgetSession() {
    try { localStorage.removeItem(SESSION_KEY); } catch (_) {}
  }

  function scheduleExpiry(expiresAt) {
    clearTimeout(state.expiryTimer);
    state.expiryTimer = setTimeout(() => {
      if (!state.token) return;
      renewSession().then((renewed) => { if (!renewed && state.token) expireSession(); });
    }, Math.max(Math.min(expiresAt - Date.now(), 2147483647), 0) + 4000);
  }

  function beginSession(session, remember) {
    state.token = session.access_token;
    state.refreshToken = typeof session.refresh_token === 'string' && session.refresh_token ? session.refresh_token : '';
    const ttl = Number.isFinite(session.expires_in) && session.expires_in > 0 ? session.expires_in * 1000 : 3600000;
    const expiresAt = Date.now() + ttl;
    if (remember && state.refreshToken) storeSession(expiresAt); else forgetSession();
    scheduleExpiry(expiresAt);
  }

  async function renewSession() {
    if (!config || !config.key || !state.refreshToken) return false;
    const epoch = state.epoch;
    try {
      const response = await trackedFetch(`${config.url}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: { apikey: config.key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: state.refreshToken })
      }, epoch);
      if (!response.ok) return false;
      const session = await response.json();
      if (epoch !== state.epoch || !session || typeof session.access_token !== 'string' || !session.access_token) return false;
      beginSession(session, true);
      return true;
    } catch (_) {
      return false;
    }
  }

  async function restoreSession() {
    const stored = readStoredSession();
    if (!stored) return false;
    state.refreshToken = stored.refresh_token;
    state.email = typeof stored.email === 'string' ? stored.email : '';
    if (state.email) $('email').value = state.email;
    const alive = stored.expires_at > Date.now() + 30000;
    if (alive) {
      state.token = stored.access_token;
      scheduleExpiry(stored.expires_at);
    }
    if (alive || await renewSession()) return true;
    state.token = '';
    state.refreshToken = '';
    forgetSession();
    return false;
  }

  async function enableCabinet() {
    $('login-submit').disabled = false;
    const hadStored = Boolean(readStoredSession());
    if (await restoreSession()) {
      $('login-notice').hidden = true;
      setView('dashboard');
      loadOrders();
      $('dashboard-title').setAttribute('tabindex', '-1');
      $('dashboard-title').focus({ preventScroll: true });
      return;
    }
    $('login-notice').textContent = 'Сесію на цьому пристроі завершено. Увійдіть ще раз.';
    $('login-notice').hidden = !hadStored;
  }

  function requestKey() {
    fetch(`${config.url}/functions/v1/submit-order`, { method: 'GET', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then((response) => response.ok ? response.json() : null)
      .then((body) => {
        if (body && typeof body.publishableKey === 'string' && body.publishableKey) {
          config.key = body.publishableKey;
          enableCabinet();
        } else {
          showLoginBlocked('Сервер замовлень ще не налаштований. Виконайте три кроки з README.md, потім натисніть тут, щоб оновити.');
        }
      })
      .catch(() => showLoginBlocked('Сервер замовлень ще не налаштований або недоступний. Виконайте три кроки з README.md, потім натисніть тут, щоб оновити.'));
  }

  if (config) {
    if (config.key) enableCabinet();
    else {
      requestKey();
      $('login-notice').addEventListener('click', requestKey);
    }
  }

  function showLoginBlocked(message) {
    $('login-submit').disabled = true;
    $('login-notice').textContent = message;
    $('login-notice').hidden = false;
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function valueText(value) {
    if (value === null || value === undefined || String(value).trim() === '') return 'Не вказано';
    return String(value);
  }

  function objectOrEmpty(value) {
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  }

  function formatDate(value) {
    const date = new Date(value);
    if (!value || Number.isNaN(date.getTime())) return 'Дату не вказано';
    return new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date);
  }

  function statusLabel(status) {
    return Object.prototype.hasOwnProperty.call(statusNames, status) ? statusNames[status] : 'Невідомий статус';
  }

  function setBadge(node, status) {
    node.className = 'badge';
    if (Object.prototype.hasOwnProperty.call(statusNames, status)) node.classList.add(`badge-${status}`);
    node.textContent = statusLabel(status);
  }

  function setView(view) {
    $('login-view').hidden = view !== 'login';
    $('dashboard-view').hidden = view !== 'dashboard';
    $('detail-view').hidden = view !== 'detail';
    $('logout').hidden = view === 'login';
  }

  function resetPassword() {
    $('password').value = '';
    $('password').type = 'password';
    $('toggle-password').textContent = 'Показати';
    $('toggle-password').setAttribute('aria-label', 'Показати пароль');
    $('toggle-password').setAttribute('aria-pressed', 'false');
  }

  function clearSession(message) {
    state.epoch += 1;
    state.listVersion += 1;
    state.controllers.forEach((controller) => controller.abort());
    state.controllers.clear();
    clearTimeout(state.expiryTimer);
    state.expiryTimer = null;
    state.token = '';
    state.refreshToken = '';
    state.email = '';
    forgetSession();
    state.orders = [];
    state.loaded = false;
    state.filter = 'all';
    state.query = '';
    state.selectedId = null;
    state.saving = false;
    state.needsRefresh = false;
    $('orders-list').replaceChildren();
    $('list-state').replaceChildren();
    $('list-state').hidden = true;
    $('summary').hidden = true;
    for (const id of ['customer-fields', 'delivery-fields', 'detail-items']) $(id).replaceChildren();
    for (const id of ['detail-id', 'detail-date', 'detail-comment', 'items-count', 'detail-badge', 'status-message']) $(id).textContent = '';
    $('status-message').hidden = true;
    $('email').value = '';
    resetPassword();
    $('login-submit').disabled = !config || !config.key;
    $('login-submit').firstElementChild.textContent = 'Увійти';
    $('back').disabled = false;
    $('refresh').disabled = false;
    $('status-select').disabled = false;
    $('status-submit').disabled = false;
    $('status-submit').firstElementChild.textContent = 'Зберегти статус';
    $('login-notice').textContent = message || '';
    $('login-notice').hidden = !message;
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    setView('login');
  }

  function expireSession() {
    clearSession('Сесію завершено або доступ обмежено. Увійдіть ще раз.');
    $('email').focus();
  }

  class StaleRequest extends Error {}
  class SessionEnded extends Error {}

  async function trackedFetch(url, options, epoch) {
    const controller = new AbortController();
    state.controllers.add(controller);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (epoch !== state.epoch) throw new StaleRequest();
      return response;
    } finally {
      state.controllers.delete(controller);
    }
  }

  async function authorizedFetch(path, options = {}, allowRenew = true) {
    const epoch = state.epoch;
    const token = state.token;
    const response = await trackedFetch(config.url + path, {
      ...options,
      headers: { apikey: config.key, Authorization: `Bearer ${token}`, ...options.headers }
    }, epoch);
    if ((response.status === 401 || response.status === 403) && allowRenew && state.refreshToken && await renewSession()) {
      return authorizedFetch(path, options, false);
    }
    if (response.status === 401 || response.status === 403) {
      expireSession();
      throw new SessionEnded();
    }
    if (!response.ok) throw new Error('request failed');
    return response;
  }

  function isCancelled(error) {
    return error instanceof StaleRequest || error instanceof SessionEnded || error.name === 'AbortError';
  }

  function renderState(title, description, retry) {
    const box = $('list-state');
    box.replaceChildren(element('strong', '', title), element('p', '', description));
    if (retry) {
      const button = element('button', 'button button-outline', 'Спробувати ще раз');
      button.type = 'button';
      button.addEventListener('click', loadOrders);
      box.append(button);
    }
    box.hidden = false;
  }

  function renderFilters() {
    document.querySelectorAll('[data-filter]').forEach((button) => {
      const active = button.dataset.filter === state.filter;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  function matchesQuery(order, query) {
    if (!query) return true;
    const payload = objectOrEmpty(order.payload);
    const customer = objectOrEmpty(payload.customer);
    const delivery = objectOrEmpty(payload.delivery);
    const items = Array.isArray(payload.items) ? payload.items : [];
    const parts = [order.id, statusLabel(order.status), customer.lastName, customer.firstName, customer.middleName, customer.phone, customer.email, delivery.city, delivery.type, delivery.dept, payload.payment];
    for (const raw of items) { const item = objectOrEmpty(raw); parts.push(item.name, item.brand, item.id); }
    const text = parts.map((part) => String(part === null || part === undefined ? '' : part)).join(' ').toLowerCase();
    const digits = text.replace(/\D/g, ' ');
    return query.split(/\s+/).filter(Boolean).every((term) => {
      if (text.includes(term)) return true;
      const numeric = term.replace(/\D/g, '');
      return numeric.length >= 6 && digits.includes(numeric);
    });
  }

  function renderList() {
    if (!state.loaded) return;
    const orders = state.orders;
    $('stat-all').textContent = String(orders.length);
    for (const status of ['new', 'processing', 'done']) {
      $(`stat-${status}`).textContent = String(orders.filter((order) => order.status === status).length);
    }
    renderFilters();
    let filtered = state.filter === 'all' ? orders : orders.filter((order) => order.status === state.filter);
    if (state.query) filtered = filtered.filter((order) => matchesQuery(order, state.query));
    $('list-total').textContent = `Показано: ${filtered.length}`;
    $('summary').hidden = false;
    const list = $('orders-list');
    list.replaceChildren();
    if (!filtered.length) {
      const empty = orders.length
        ? (state.query ? `За пошуком «${state.query}» нічого не знайдено.` : 'За обраним статусом замовлень немає.')
        : 'Нові замовлення з’являться тут після оновлення списку.';
      renderState(orders.length ? 'Нічого не знайдено' : 'Замовлень поки немає', empty, false);
      return;
    }
    $('list-state').hidden = true;
    for (const order of filtered) {
      const payload = objectOrEmpty(order.payload);
      const customer = objectOrEmpty(payload.customer);
      const name = [customer.lastName, customer.firstName, customer.middleName].filter((part) => part !== null && part !== undefined && String(part).trim()).map(String).join(' ') || 'Покупця не вказано';
      const items = Array.isArray(payload.items) ? payload.items : [];
      const card = element('button', 'order-card');
      card.type = 'button';
      const main = element('span', 'order-main');
      const top = element('span', 'order-top');
      top.append(element('span', 'order-id', `№ ${valueText(order.id)}`), element('span', 'order-date', formatDate(order.created_at)));
      main.append(top, element('span', 'order-customer', name), element('span', 'order-description', `Позицій: ${items.length} · ${valueText(customer.phone)}`));
      const side = element('span', 'order-side');
      const badge = element('span', 'badge');
      setBadge(badge, order.status);
      const arrow = element('span', 'order-arrow', '↗');
      arrow.setAttribute('aria-hidden', 'true');
      side.append(badge, arrow);
      card.append(main, side);
      card.addEventListener('click', () => openDetail(String(order.id)));
      list.append(card);
    }
  }

  async function loadOrders() {
    if (!state.token || state.saving) return;
    const epoch = state.epoch;
    const version = ++state.listVersion;
    state.needsRefresh = false;
    state.loaded = false;
    state.orders = [];
    $('summary').hidden = true;
    $('last-sync').hidden = true;
    $('orders-list').replaceChildren();
    $('refresh').disabled = true;
    renderState('Завантажуємо замовлення', 'Зачекайте, будь ласка.', false);
    try {
      const response = await authorizedFetch('/rest/v1/orders?select=id,created_at,status,payload&order=created_at.desc&limit=100');
      const orders = await response.json();
      if (epoch !== state.epoch || version !== state.listVersion) return;
      if (!Array.isArray(orders) || orders.some((row) => !row || typeof row !== 'object' || row.id === null || row.id === undefined)) throw new Error('invalid response');
      state.orders = orders;
      state.loaded = true;
      renderList();
      $('last-sync').textContent = ` · о ${new Intl.DateTimeFormat('uk-UA', { hour: '2-digit', minute: '2-digit' }).format(new Date())}`;
      $('last-sync').hidden = false;
    } catch (error) {
      if (epoch !== state.epoch || version !== state.listVersion || isCancelled(error)) return;
      renderState('Не вдалося завантажити замовлення', 'Перевірте з’єднання та спробуйте оновити список.', true);
    } finally {
      if (epoch === state.epoch && version === state.listVersion) $('refresh').disabled = false;
    }
  }

  function addField(container, label, value, href) {
    const field = element('div', 'field');
    const dd = element('dd');
    if (href) {
      const link = element('a', 'field-link', valueText(value));
      link.href = href;
      dd.append(link);
    } else {
      dd.textContent = valueText(value);
    }
    field.append(element('dt', '', label), dd);
    container.append(field);
  }

  function phoneHref(value) {
    const digits = String(value === null || value === undefined ? '' : value).replace(/\D/g, '');
    if (digits.length < 10) return '';
    const national = digits.startsWith('380') ? digits.slice(3) : digits.replace(/^0/, '');
    return national.length >= 9 ? `tel:+380${national}` : '';
  }

  function clean(value) {
    return String(value === null || value === undefined ? '' : value).trim();
  }

  function nationalPhone(value) {
    return String(value === null || value === undefined ? '' : value).replace(/\D/g, '').replace(/^380/, '').replace(/^0/, '');
  }

  // The storefront makes the buyer type the number twice; the server stores only that result.
  function phoneNote(order) {
    const payload = objectOrEmpty(order.payload);
    const parts = [];
    const confirmed = payload.phoneConfirmed;
    if (confirmed === true) parts.push('Покупець ввів номер двічі — випадкової помилки майже немає.');
    if (confirmed === false) parts.push('Повторного введення номера не було — перевірте телефон.');
    const digits = nationalPhone(objectOrEmpty(payload.customer).phone);
    if (digits) {
      const others = state.orders.filter((row) => String(row.id) !== String(order.id)
        && nationalPhone(objectOrEmpty(objectOrEmpty(row.payload).customer).phone) === digits).length;
      if (others) parts.push(`Інші замовлення з цим номером: ${others}.`);
    }
    return { text: parts.join(' '), warn: confirmed === false };
  }

  function fullName(customer) {
    return [customer.lastName, customer.firstName, customer.middleName].map(clean).filter(Boolean).join(' ');
  }

  function deliveryLines(order) {
    const payload = objectOrEmpty(order.payload);
    const delivery = objectOrEmpty(payload.delivery);
    const lines = [`Доставка: ${valueText(delivery.type)}`, `Місто: ${valueText(delivery.city)}`];
    if (clean(delivery.type) === 'адреса') {
      lines.push(`Адреса: ${valueText(delivery.street)}, ${valueText(delivery.house)}${clean(delivery.flat) ? `, кв. ${clean(delivery.flat)}` : ''}`);
    } else {
      lines.push(`Відділення / поштомат: ${valueText(delivery.dept)}`);
    }
    lines.push(`Оплата: ${valueText(payload.payment)}`);
    return lines;
  }

  function itemLines(order) {
    const items = Array.isArray(objectOrEmpty(order.payload).items) ? objectOrEmpty(order.payload).items : [];
    return items.map((raw, index) => {
      const item = objectOrEmpty(raw);
      const brand = clean(item.brand);
      return `${index + 1}. ${brand ? `${brand} — ` : ''}${valueText(item.name)} (${valueText(item.size)}) × ${valueText(item.qty)}`;
    });
  }

  function shipmentText(order) {
    const payload = objectOrEmpty(order.payload);
    const customer = objectOrEmpty(payload.customer);
    const lines = [
      `Замовлення № ${valueText(order.id)}`,
      formatDate(order.created_at),
      `Статус: ${statusLabel(order.status)}`,
      '',
      `Одержувач: ${fullName(customer) || 'не вказано'}`,
      `Телефон: ${valueText(customer.phone)}`
    ];
    if (clean(customer.email)) lines.push(`Пошта: ${clean(customer.email)}`);
    lines.push('', ...deliveryLines(order), '', 'Товари:', ...itemLines(order));
    if (clean(payload.comment)) lines.push('', `Коментар: ${clean(payload.comment)}`);
    return lines.join('\n');
  }

  function fallbackCopy(text) {
    const area = element('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
    area.remove();
    return ok;
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {
      // Повертаємось до DOM-метода: у WebView на телефоні буфер часто недоступний.
    }
    return fallbackCopy(text);
  }

  function resetQuickActions() {
    $('copy-state').textContent = '';
    $('copy-state').hidden = true;
    $('copy-fallback').value = '';
    $('copy-fallback').hidden = true;
    $('copy-shipment').disabled = true;
  }

  function renderDetail(order) {
    const payload = objectOrEmpty(order.payload);
    const customer = objectOrEmpty(payload.customer);
    const delivery = objectOrEmpty(payload.delivery);
    $('detail-date').textContent = formatDate(order.created_at);
    $('detail-id').textContent = `Номер замовлення: ${valueText(order.id)}`;
    setBadge($('detail-badge'), order.status);
    const customerFields = $('customer-fields');
    customerFields.replaceChildren();
    addField(customerFields, 'Прізвище', customer.lastName);
    addField(customerFields, 'Ім’я', customer.firstName);
    addField(customerFields, 'По батькові', customer.middleName);
    addField(customerFields, 'Телефон', customer.phone, phoneHref(customer.phone));
    addField(customerFields, 'Електронна пошта', customer.email, clean(customer.email) ? `mailto:${clean(customer.email)}` : '');
    const note = $('phone-note');
    const noteData = phoneNote(order);
    note.textContent = noteData.text;
    note.classList.toggle('is-warn', noteData.warn);
    note.hidden = noteData.text === '';
    const deliveryFields = $('delivery-fields');
    deliveryFields.replaceChildren();
    for (const [label, key] of [['Спосіб доставки', 'type'], ['Місто', 'city'], ['Відділення / поштомат', 'dept'], ['Вулиця', 'street'], ['Будинок', 'house'], ['Квартира', 'flat']]) addField(deliveryFields, label, delivery[key]);
    addField(deliveryFields, 'Оплата', payload.payment);
    const items = Array.isArray(payload.items) ? payload.items : [];
    $('items-count').textContent = `Позицій: ${items.length}`;
    const itemsContainer = $('detail-items');
    itemsContainer.replaceChildren();
    if (!items.length) itemsContainer.append(element('p', 'empty-items', 'Товари не вказано.'));
    for (const rawItem of items) {
      const item = objectOrEmpty(rawItem);
      const itemCard = element('div', 'detail-item');
      itemCard.append(element('h3', '', valueText(item.name)));
      const fields = element('dl', 'fields');
      for (const [label, key] of [['Артикул / ID', 'id'], ['Бренд', 'brand'], ['Розмір', 'size'], ['Форма', 'form'], ['Кількість', 'qty']]) addField(fields, label, item[key]);
      itemCard.append(fields);
      itemsContainer.append(itemCard);
    }
    $('detail-comment').textContent = valueText(payload.comment);
    $('status-select').value = Object.prototype.hasOwnProperty.call(statusNames, order.status) ? order.status : '';
    $('status-message').hidden = true;
    $('status-message').textContent = '';
    resetQuickActions();
    $('copy-shipment').disabled = false;
  }

  function showDashboard() {
    state.selectedId = null;
    for (const id of ['customer-fields', 'delivery-fields', 'detail-items']) $(id).replaceChildren();
    for (const id of ['detail-id', 'detail-date', 'detail-comment', 'items-count', 'detail-badge', 'status-message']) $(id).textContent = '';
    resetQuickActions();
    setView('dashboard');
    if (state.needsRefresh) loadOrders(); else window.scrollTo(0, state.scrollY);
    $('dashboard-title').focus({ preventScroll: true });
  }

  function openDetail(id) {
    const order = state.orders.find((row) => String(row.id) === id);
    if (!order || !state.token) return;
    state.selectedId = id;
    state.scrollY = window.scrollY;
    renderDetail(order);
    setView('detail');
    history.pushState({ view: 'detail' }, '', `#order-${encodeURIComponent(id)}`);
    window.scrollTo(0, 0);
    $('detail-title').setAttribute('tabindex', '-1');
    $('detail-title').focus({ preventScroll: true });
  }

  $('login-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!config || $('login-submit').disabled) return;
    const epoch = state.epoch;
    const email = $('email').value.trim();
    const password = $('password').value;
    $('login-notice').hidden = true;
    $('login-submit').disabled = true;
    $('login-submit').firstElementChild.textContent = 'Входимо…';
    try {
      const response = await trackedFetch(`${config.url}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: { apikey: config.key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      }, epoch);
      if (!response.ok) {
        if (response.status === 400 || response.status === 401 || response.status === 403) throw new Error('credentials');
        if (response.status === 429) throw new Error('rate');
        throw new Error('server');
      }
      const session = await response.json();
      if (epoch !== state.epoch) return;
      if (!session || typeof session.access_token !== 'string' || !session.access_token) throw new Error('server');
      state.email = email;
      beginSession(session, $('remember').checked);
      $('email').value = '';
      resetPassword();
      setView('dashboard');
      loadOrders();
      $('dashboard-title').setAttribute('tabindex', '-1');
      $('dashboard-title').focus({ preventScroll: true });
    } catch (error) {
      if (epoch !== state.epoch || isCancelled(error)) return;
      const messages = {
        credentials: 'Не вдалося увійти. Перевірте дані та доступ до кабінету.',
        rate: 'Забагато спроб входу. Спробуйте пізніше.',
        server: 'Не вдалося зв’язатися із сервісом входу. Спробуйте пізніше.'
      };
      $('login-notice').textContent = messages[error.message] || 'Не вдалося підключитися. Перевірте з’єднання та спробуйте ще раз.';
      $('login-notice').hidden = false;
    } finally {
      if (epoch === state.epoch) {
        resetPassword();
        $('login-submit').disabled = !config || !config.key;
        $('login-submit').firstElementChild.textContent = 'Увійти';
      }
    }
  });

  $('toggle-password').addEventListener('click', () => {
    const showing = $('password').type === 'password';
    $('password').type = showing ? 'text' : 'password';
    $('toggle-password').textContent = showing ? 'Сховати' : 'Показати';
    $('toggle-password').setAttribute('aria-label', showing ? 'Сховати пароль' : 'Показати пароль');
    $('toggle-password').setAttribute('aria-pressed', String(showing));
  });

  $('logout').addEventListener('click', () => {
    const token = state.token;
    try {
      if (token && config) {
        fetch(`${config.url}/auth/v1/logout`, {
          method: 'POST',
          headers: { apikey: config.key, Authorization: `Bearer ${token}` },
          cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer'
        }).catch(() => {});
      }
    } catch (_) {
      // Local logout must also succeed when the request cannot be started.
    } finally {
      clearSession('Ви вийшли з кабінету.');
    }
    $('email').focus();
  });

  $('refresh').addEventListener('click', loadOrders);

  let searchTimer = null;
  $('orders-search').addEventListener('input', (event) => {
    const value = event.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.query = value.trim().toLowerCase();
      renderList();
    }, 200);
  });

  $('copy-shipment').addEventListener('click', async () => {
    const order = state.orders.find((row) => String(row.id) === state.selectedId);
    const box = $('copy-state');
    const area = $('copy-fallback');
    if (!order) {
      box.textContent = 'Замовлення не вибрано.';
      box.hidden = false;
      return;
    }
    const text = shipmentText(order);
    const copied = await copyText(text);
    area.value = text;
    area.hidden = copied;
    box.textContent = copied ? 'Скопійовано — можна вставляти у форму «Нової Пошти».' : 'Буфер недоступний. Текст нижче можна виділити та скопіювати вручну.';
    box.hidden = false;
  });
  document.querySelectorAll('[data-filter]').forEach((button) => button.addEventListener('click', () => {
    state.filter = button.dataset.filter;
    renderList();
  }));

  $('back').addEventListener('click', () => {
    if (state.saving) return;
    history.back();
  });
  window.addEventListener('popstate', () => { if (state.selectedId) showDashboard(); });

  $('status-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const id = state.selectedId;
    const status = $('status-select').value;
    if (!state.token || !id || state.saving || !Object.prototype.hasOwnProperty.call(statusNames, status)) return;
    const epoch = state.epoch;
    state.saving = true;
    $('back').disabled = true;
    $('status-select').disabled = true;
    $('status-submit').disabled = true;
    $('status-submit').firstElementChild.textContent = 'Зберігаємо…';
    $('status-message').hidden = true;
    try {
      const response = await authorizedFetch(`/rest/v1/orders?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
        body: JSON.stringify({ status })
      });
      const updated = await response.json();
      if (epoch !== state.epoch) return;
      if (!Array.isArray(updated) || updated.length !== 1 || !updated[0] || String(updated[0].id) !== id || updated[0].status !== status) throw new Error('unconfirmed');
      const order = state.orders.find((row) => String(row.id) === id);
      if (!order) throw new Error('unconfirmed');
      order.status = status;
      setBadge($('detail-badge'), status);
      renderList();
      $('status-message').textContent = 'Статус збережено.';
      $('status-message').hidden = false;
    } catch (error) {
      if (epoch !== state.epoch || isCancelled(error)) return;
      state.needsRefresh = true;
      $('status-message').textContent = 'Не вдалося підтвердити зміну статусу. Після повернення список оновиться.';
      $('status-message').hidden = false;
    } finally {
      if (epoch === state.epoch) {
        state.saving = false;
        $('back').disabled = false;
        $('status-select').disabled = false;
        $('status-submit').disabled = false;
        $('status-submit').firstElementChild.textContent = 'Зберегти статус';
      }
    }
  });

  // Ярлик із головного екрана може відкрити одразу потрібний фільтр статусу.
  const startFilter = new URLSearchParams(location.search).get('filter');
  if (startFilter === 'all' || Object.prototype.hasOwnProperty.call(statusNames, startFilter)) state.filter = startFilter;
  if (startFilter) history.replaceState(null, '', location.pathname + location.hash);

  let netTimer = null;
  function showNet(message, offline) {
    const banner = $('net-banner');
    banner.textContent = message;
    banner.classList.toggle('net-off', offline);
    banner.hidden = false;
    clearTimeout(netTimer);
    netTimer = setTimeout(() => { banner.hidden = true; }, offline ? 7000 : 3200);
  }
  window.addEventListener('offline', () => showNet('Немає з’єднання — список не оновиться.', true));
  window.addEventListener('online', () => {
    showNet('З’єднання відновлено.', false);
    if (state.token && !$('dashboard-view').hidden) loadOrders();
  });

  let deferredInstall = null;
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (!isStandalone) {
    if (/iPhone|iPad|iPod/.test(navigator.userAgent) && !window.chrome) {
      $('install-card').hidden = false;
      $('install-button').hidden = true;
      $('install-hint').textContent = 'У Safari: кнопка «Поділитися» внизу → «На головний екран».';
    }
  }
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstall = event;
    if (!isStandalone) $('install-card').hidden = false;
  });
  $('install-button').addEventListener('click', async () => {
    if (!deferredInstall) return;
    deferredInstall.prompt();
    const choice = await deferredInstall.userChoice.catch(() => ({ outcome: 'dismissed' }));
    if (choice && choice.outcome === 'accepted') $('install-card').hidden = true;
    deferredInstall = null;
  });
  window.addEventListener('appinstalled', () => {
    $('install-card').hidden = true;
    deferredInstall = null;
  });

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname))) {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  }
})();
