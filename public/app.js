const app = document.querySelector('#app');
const modalRoot = document.querySelector('#modal-root');
const tutorialRoot = document.querySelector('#tutorial-root');
const tutorialBackdrop = tutorialRoot.querySelector('[data-tutorial-backdrop]');
const tutorialSteps = [...tutorialRoot.querySelectorAll('[data-tutorial-step]')];
const toastRoot = document.querySelector('#toast-root');
const TOKEN_KEY = 'moneo.token';
const USER_KEY = 'moneo.user';

const icons = {
  overview: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
  transactions: '<path d="M4 7h15"/><path d="m15 3 4 4-4 4"/><path d="M20 17H5"/><path d="m9 13-4 4 4 4"/>',
  accounts: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/><path d="M7 15h3"/>',
  categories: '<path d="M20.5 13.5 13 21l-10-10V3h8l9.5 9.5a.7.7 0 0 1 0 1Z"/><circle cx="7.5" cy="7.5" r="1"/>',
  clients: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
  arrowUp: '<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>',
  arrowDown: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
  wallet: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18"/><path d="M16 15h2"/>',
  spark: '<path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z"/><path d="m19 14 1 2.5 2.5 1-2.5 1L19 21l-1-2.5-2.5-1 2.5-1L19 14Z"/>',
  logout: '<path d="M10 17l5-5-5-5"/><path d="M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5"/><path d="M14 11v5"/>',
  refresh: '<path d="M20 7v5h-5"/><path d="M4 17v-5h5"/><path d="M5.5 9a7 7 0 0 1 11.6-2.6L20 12"/><path d="M4 12l2.9 5.6A7 7 0 0 0 18.5 15"/>',
};

const state = {
  token: localStorage.getItem(TOKEN_KEY),
  user: readStoredUser(),
  route: 'overview',
  accounts: [],
  categories: [],
  transactions: [],
  accountActivities: [],
  summary: null,
  chartCurrency: '',
  adminCategories: [],
  adminCategorySearch: '',
  adminCategoryType: 'all',
  adminCategoryPage: 1,
  adminCategoryPageCount: 0,
  adminCategoryTotal: 0,
  adminCategoryLoading: false,
  adminCategorySearchTimer: null,
  clients: [],
  clientSearch: '',
  clientPage: 1,
  clientPageCount: 0,
  clientTotal: 0,
  clientListLoading: false,
  clientSearchTimer: null,
  expandedClientId: null,
  clientDetails: {},
  clientDetailsError: {},
  clientDetailsLoadingId: null,
  loading: false,
  error: '',
  transactionTypeFilter: 'all',
  transactionSearch: '',
  tutorialIndex: 0,
};

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
  } catch {
    localStorage.removeItem(USER_KEY);
    return null;
  }
}

function icon(name, className = '') {
  return `<svg class="${className}" viewBox="0 0 24 24" aria-hidden="true">${icons[name] || ''}</svg>`;
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char]);
}

function formatMoney(value, currency = null) {
  if (!currency) {
    return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(Number(value) || 0);
  }
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

function formatDate(value, options = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('ru-RU', options).format(date);
}

function getInitials(user) {
  return String(user?.name || user?.email || 'M')
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toLocaleUpperCase('ru-RU'))
    .join('');
}

function showToast(message, type = 'success') {
  toastRoot.innerHTML = `<div class="toast ${type === 'error' ? 'error' : ''}">${escapeHtml(message)}</div>`;
  window.setTimeout(() => {
    toastRoot.innerHTML = '';
  }, 3600);
}

async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (state.token) headers.set('Authorization', `Bearer ${state.token}`);
  if (options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  let response;
  try {
    response = await fetch(path, { ...options, headers });
  } catch {
    throw new Error('Не удалось связаться с сервером. Проверьте, запущен ли backend.');
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && state.token && !path.includes('/api/auth/')) {
      clearSession();
      render();
    }
    const details = result.errors && typeof result.errors === 'object'
      ? Object.values(result.errors).join('. ')
      : '';
    throw new Error([result.message || `Ошибка запроса (${response.status})`, details].filter(Boolean).join('. '));
  }

  return result.data;
}

function clearSession() {
  state.token = null;
  state.user = null;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function loadData() {
  state.loading = true;
  state.error = '';
  render();
  try {
    if (state.user?.role === 'ADMIN') {
      state.accounts = [];
      state.categories = await api('/api/categories/my');
      state.transactions = [];
      state.accountActivities = [];
      state.summary = { byCurrency: {} };
      state.chartCurrency = '';
      if (state.route === 'categories') await loadAdminCategories();
      if (state.route === 'clients') await loadAdminClients();
      return;
    }

    const [accounts, categories, transactions, summary, accountActivities] = await Promise.all([
      api('/api/accounts'),
      api('/api/categories/my'),
      api('/api/transactions'),
      api('/api/transactions/summary'),
      api('/api/accounts/history?limit=100'),
    ]);
    state.accounts = accounts;
    const currencies = [...new Set(accounts.map((account) => account.currency))];
    if (!currencies.includes(state.chartCurrency)) state.chartCurrency = currencies[0] || '';
    state.categories = categories;
    state.transactions = transactions;
    state.summary = summary;
    state.accountActivities = accountActivities;
    if (state.user?.role === 'ADMIN' && state.route === 'categories') {
      await loadAdminCategories();
    }
  } catch (error) {
    state.error = error.message || 'Не удалось загрузить данные.';
  } finally {
    state.loading = false;
    render();
  }
}

async function loadAdminCategories() {
  const params = new URLSearchParams({
    page: String(state.adminCategoryPage),
    pageSize: '25',
    search: state.adminCategorySearch,
    type: state.adminCategoryType === 'all' ? '' : state.adminCategoryType,
  });
  const result = await api(`/api/categories/admin?${params}`);
  state.adminCategories = result.items;
  state.adminCategoryTotal = result.total;
  state.adminCategoryPageCount = result.pageCount;
}

async function loadAdminClients() {
  const params = new URLSearchParams({
    page: String(state.clientPage),
    pageSize: '20',
    search: state.clientSearch,
  });
  const result = await api(`/api/admin/clients?${params}`);
  state.clients = result.items;
  state.clientTotal = result.total;
  state.clientPageCount = result.pageCount;
}

async function refreshAdminClients() {
  state.clientListLoading = true;
  render();
  try {
    await loadAdminClients();
  } catch (error) {
    showToast(error.message || 'Не удалось загрузить список клиентов.', 'error');
  } finally {
    state.clientListLoading = false;
    render();
  }
}

function pageTitle() {
  return {
    overview: 'Обзор',
    clients: 'Клиенты',
    transactions: 'Операции',
    accounts: 'Мои счета',
    categories: 'Категории',
  }[state.route] || 'Обзор';
}

function navButton(route, label, iconName) {
  return `<button class="nav-item ${state.route === route ? 'active' : ''}" type="button" data-route="${route}">
    <span class="nav-icon">${icon(iconName)}</span><span>${label}</span>
  </button>`;
}

function renderShell(content) {
  return `<div class="app-shell">
    <aside class="sidebar">
      <div class="sidebar-brand"><span class="brand-mark">$</span><span>cash</span></div>
      <div class="nav-caption">МЕНЮ</div>
      <nav class="nav-list" aria-label="Основная навигация">
        ${state.user?.role === 'ADMIN'
          ? `${navButton('overview', 'Обзор', 'overview')}${navButton('clients', 'Клиенты', 'clients')}${navButton('categories', 'Категории', 'categories')}`
          : `${navButton('overview', 'Обзор', 'overview')}${navButton('transactions', 'Операции', 'transactions')}${navButton('accounts', 'Мои счета', 'accounts')}${navButton('categories', 'Категории', 'categories')}`}
      </nav>
      <div class="sidebar-spacer"></div>
      <div class="sidebar-user">
        <div class="avatar">${escapeHtml(getInitials(state.user))}</div>
        <div class="sidebar-user-copy">
          <div class="sidebar-user-name">${escapeHtml(state.user?.name || 'Пользователь')}</div>
          <div class="sidebar-user-email">${escapeHtml(state.user?.email || '')}</div>
        </div>
        <button class="logout-button icon" type="button" data-action="logout" aria-label="Выйти" title="Выйти">${icon('logout')}</button>
      </div>
    </aside>
    <main class="main-area">
      <header class="topbar">
        <div class="topbar-title">${pageTitle()}</div>
        <div class="topbar-right">
          <span class="today-label">${formatDate(new Date(), { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          <button class="icon-button help-button" type="button" data-action="show-tutorial" title="Как пользоваться?" aria-label="Как пользоваться?">?</button>
          <button class="icon-button" type="button" data-action="refresh" title="Обновить данные" aria-label="Обновить данные">${icon('refresh')}</button>
        </div>
      </header>
      <section class="main-content">
        ${state.error ? `<div class="error-banner">${escapeHtml(state.error)} <button class="button button-small button-secondary" data-action="refresh" type="button">Повторить</button></div>` : ''}
        ${state.loading ? '<div class="loading">Загружаем данные…</div>' : content}
      </section>
      ${renderFooter()}
    </main>
  </div>`;
}

function renderFooter() {
  return `<footer class="site-footer">
    <span class="footer-brand">cash <span class="footer-copyright">${new Date().getFullYear()} · Все права защищены</span></span>
    <div class="footer-links">
      <a href="mailto:example@gmail.com">example@gmail.com</a>
      <button type="button" data-action="show-tutorial">Как пользоваться?</button>
    </div>
  </footer>`;
}

function pageHeading(title, subtitle, actionLabel, actionName) {
  return `<div class="page-heading"><div><h1>${title}</h1><p>${subtitle}</p></div>
    ${actionLabel ? `<button class="button button-primary" type="button" data-action="${actionName}">${icon('plus')}${actionLabel}</button>` : ''}
  </div>`;
}

function getBalancesByCurrency() {
  return state.accounts.reduce((totals, account) => {
    const currency = account.currency || 'KZT';
    totals[currency] = (totals[currency] || 0) + Number(account.balance || 0);
    return totals;
  }, {});
}

function renderStats() {
  const balances = getBalancesByCurrency();
  const entries = Object.entries(balances);
  const summary = state.summary || {};
  const byCurrency = summary.byCurrency || {};
  const currencies = entries.map(([currency]) => currency);
  const balanceMeta = `${state.accounts.length} ${pluralize(state.accounts.length, ['счёт', 'счёта', 'счетов'])}${entries.length > 1 ? ' · валюты показаны отдельно' : ''}`;
  const incomeCount = Object.values(byCurrency).reduce((count, item) => count + item.incomeCount, 0);
  const expenseCount = Object.values(byCurrency).reduce((count, item) => count + item.expenseCount, 0);
  const renderBalanceValues = entries.length
    ? entries.map(([currency, value]) => `<span class="${value < 0 ? 'balance-negative' : ''}">${formatMoney(value, currency)}</span>`).join('')
    : '<span>0</span>';
  const renderCurrencyValues = (key) => currencies.length
    ? currencies.map((currency) => {
      const value = byCurrency[currency]?.[key] || 0;
      return `<span class="${key === 'netFlow' && value < 0 ? 'balance-negative' : ''}">${formatMoney(value, currency)}</span>`;
    }).join('')
    : '<span>0</span>';
  return `<div class="stats-grid">
    <article class="stat-card primary">
      <div class="stat-top"><span>Общий баланс</span><span class="stat-icon">${icon('wallet')}</span></div>
      <div class="stat-value stat-currency-values">${renderBalanceValues}</div>
      <div class="stat-meta">${escapeHtml(balanceMeta)}</div>
    </article>
    <article class="stat-card">
      <div class="stat-top"><span>Доходы за всё время</span><span class="stat-icon">${icon('arrowUp')}</span></div>
      <div class="stat-value stat-currency-values">${renderCurrencyValues('totalIncome')}</div>
      <div class="stat-meta">${incomeCount} ${pluralize(incomeCount, ['поступление', 'поступления', 'поступлений'])}</div>
    </article>
    <article class="stat-card">
      <div class="stat-top"><span>Расходы за всё время</span><span class="stat-icon">${icon('arrowDown')}</span></div>
      <div class="stat-value stat-currency-values">${renderCurrencyValues('totalExpense')}</div>
      <div class="stat-meta">${expenseCount} ${pluralize(expenseCount, ['списание', 'списания', 'списаний'])}</div>
    </article>
    <article class="stat-card">
      <div class="stat-top"><span>Чистый доход</span><span class="stat-icon">${icon('spark')}</span></div>
      <div class="stat-value stat-currency-values">${renderCurrencyValues('netFlow')}</div>
      <div class="stat-meta">Доходы минус расходы</div>
    </article>
  </div>`;
}

function pluralize(number, forms) {
  const value = Math.abs(number) % 100;
  const last = value % 10;
  if (value > 10 && value < 20) return forms[2];
  if (last > 1 && last < 5) return forms[1];
  if (last === 1) return forms[0];
  return forms[2];
}

function chartPoints(values, maxValue, width, height, padX, padY) {
  const count = Math.max(values.length, 2);
  return values.map((value, index) => {
    const x = padX + (index * (width - padX * 2)) / (count - 1);
    const y = height - padY - (Math.max(0, value) / maxValue) * (height - padY * 2);
    return [x, y];
  });
}

function pathFor(points) {
  return points.map(([x, y], index) => `${index ? 'L' : 'M'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
}

function renderChart() {
  const months = [];
  const today = new Date();
  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date(today.getFullYear(), today.getMonth() - offset, 1);
    months.push({
      key: `${date.getFullYear()}-${date.getMonth()}`,
      label: new Intl.DateTimeFormat('ru-RU', { month: 'short' }).format(date).replace('.', ''),
      income: 0,
      expense: 0,
    });
  }
  const monthMap = new Map(months.map((month) => [month.key, month]));
  for (const transaction of state.transactions) {
    if (transaction.account?.currency !== state.chartCurrency) continue;
    const date = new Date(transaction.transactionDate);
    const month = monthMap.get(`${date.getFullYear()}-${date.getMonth()}`);
    if (month) month[transaction.type === 'INCOME' ? 'income' : 'expense'] += Number(transaction.amount || 0);
  }

  const width = 700;
  const height = 250;
  const padX = 76;
  const padY = 20;
  const bottomPadding = 32;
  const values = months.flatMap((month) => [month.income, month.expense]);
  const rawMax = Math.max(...values, 0);
  const roughStep = (rawMax || 1) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const normalizedStep = roughStep / magnitude;
  const step = (normalizedStep <= 1 ? 1 : normalizedStep <= 2 ? 2 : normalizedStep <= 5 ? 5 : 10) * magnitude;
  const maxValue = step * 4;
  const plotHeight = height - padY - bottomPadding;
  const chartHeight = height - bottomPadding + padY;
  const income = chartPoints(months.map((month) => month.income), maxValue, width, chartHeight, padX, padY);
  const expense = chartPoints(months.map((month) => month.expense), maxValue, width, chartHeight, padX, padY);
  const baseY = height - bottomPadding;
  const fillPath = `${pathFor(income)} L ${income[income.length - 1][0]} ${baseY} L ${income[0][0]} ${baseY} Z`;
  const grid = [0, 1, 2, 3, 4].map((line) => {
    const y = padY + line * plotHeight / 4;
    const value = maxValue - step * line;
    const label = new Intl.NumberFormat('ru-RU', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
    return `<line class="chart-gridline" x1="${padX}" y1="${y}" x2="${width - 18}" y2="${y}"/><text class="chart-axis-label" x="${padX - 10}" y="${y + 4}" text-anchor="end">${escapeHtml(label)}</text>`;
  }).join('');
  const labels = months.map((month, index) => `<text class="chart-label" x="${income[index][0]}" y="${height - 8}" text-anchor="middle">${escapeHtml(month.label)}</text>`).join('');
  const points = income.map(([x, y]) => `<circle class="chart-point" cx="${x}" cy="${y}" r="3.5"/>`).join('');

  return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Доходы и расходы в валюте ${escapeHtml(state.chartCurrency || 'без счёта')} за последние шесть месяцев">
    <defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#9274d8" stop-opacity=".18"/><stop offset="100%" stop-color="#9274d8" stop-opacity="0"/></linearGradient></defs>
    ${grid}<path class="chart-fill" d="${fillPath}"/><path class="chart-income" d="${pathFor(income)}"/><path class="chart-expense" d="${pathFor(expense)}"/>${points}${labels}
  </svg>`;
}

function renderChartCurrencySelect() {
  const currencies = [...new Set(state.accounts.map((account) => account.currency))];
  if (!currencies.length) return '';
  if (currencies.length === 1) return `<span class="chart-currency-label">${escapeHtml(currencies[0])}</span>`;
  return `<select class="field-control chart-currency-select" data-chart-currency aria-label="Валюта графика">
    ${currencies.map((currency) => `<option value="${escapeHtml(currency)}" ${currency === state.chartCurrency ? 'selected' : ''}>${escapeHtml(currency)}</option>`).join('')}
  </select>`;
}

function categoryName(id) {
  return state.categories.find((category) => category.id === id)?.title || 'Без категории';
}

function transactionCategoryName(transaction) {
  return transaction.category?.title || categoryName(transaction.categoryId);
}

function accountName(id) {
  return state.accounts.find((account) => account.id === id)?.name || 'Счёт удалён';
}

function renderActivityRows(transactions, limit = 5) {
  if (!transactions.length) {
    return '<div class="empty-state"><strong>Пока нет операций</strong>Добавьте первую операцию, чтобы увидеть движение средств.</div>';
  }
  return transactions.slice(0, limit).map((transaction) => {
    const income = transaction.type === 'INCOME';
    const category = transactionCategoryName(transaction);
    const title = transaction.description || category;
    return `<div class="activity-row">
      <span class="activity-icon ${income ? '' : 'expense'}">${icon(income ? 'arrowDown' : 'arrowUp')}</span>
      <div class="activity-copy"><div class="activity-name">${escapeHtml(title)}</div>
        <div class="activity-meta">${escapeHtml(category)} · ${escapeHtml(accountName(transaction.accountId))} · ${formatDate(transaction.transactionDate, { day: 'numeric', month: 'short' })}</div>
      </div>
      <div class="activity-amount ${income ? 'amount-income' : 'amount-expense'}">${income ? '+' : '−'}${formatMoney(transaction.amount, transaction.account?.currency || 'KZT')}</div>
    </div>`;
  }).join('');
}

function renderTransactionTable(transactions, options = {}) {
  if (!transactions.length) {
    return '<div class="empty-state"><strong>Ничего не найдено</strong>Попробуйте изменить фильтры или добавьте операцию.</div>';
  }
  const admin = state.user?.role === 'ADMIN';
  const rows = transactions.map((transaction) => {
    const income = transaction.type === 'INCOME';
    const category = transaction.category?.title || categoryName(transaction.categoryId);
    const account = transaction.account?.name || accountName(transaction.accountId);
    const currency = transaction.account?.currency || 'KZT';
    const owner = admin && transaction.user ? `<div class="table-secondary">${escapeHtml(transaction.user.name)}</div>` : '';
    const actions = options.actions === false ? '' : `<td><div class="table-actions">
      <button class="icon-button" type="button" data-action="edit-transaction" data-id="${transaction.id}" aria-label="Изменить операцию">${icon('edit')}</button>
      <button class="icon-button" type="button" data-action="delete-transaction" data-id="${transaction.id}" aria-label="Удалить операцию">${icon('trash')}</button>
    </div></td>`;
    return `<tr>
      <td><div class="table-primary transaction-description">${escapeHtml(transaction.description || category)}</div><div class="table-secondary">${escapeHtml(category)}${owner}</div></td>
      <td>${escapeHtml(account)}</td>
      <td><span class="type-pill ${income ? '' : 'expense'}">${income ? 'Доход' : 'Расход'}</span></td>
      <td>${formatDate(transaction.transactionDate)}</td>
      <td class="${income ? 'amount-income' : 'amount-expense'} table-primary">${income ? '+' : '−'}${formatMoney(transaction.amount, currency)}</td>
      ${actions}
    </tr>`;
  }).join('');
  const actionsHeading = options.actions === false ? '' : '<th></th>';
  return `<div class="table-wrap"><table class="data-table">
    <thead><tr><th>Операция</th><th>Счёт</th><th>Тип</th><th>Дата</th><th>Сумма</th>${actionsHeading}</tr></thead>
    <tbody>${rows}</tbody>
  </table></div>`;
}

function exportTransactionsCsv() {
  const rows = [
    ['Дата', 'Тип', 'Категория', 'Счёт', 'Валюта', 'Сумма', 'Описание'],
    ...filterTransactions().map((transaction) => [
      formatDate(transaction.transactionDate, { year: 'numeric', month: '2-digit', day: '2-digit' }),
      transaction.type === 'INCOME' ? 'Доход' : 'Расход',
      transaction.category?.title || categoryName(transaction.categoryId),
      transaction.account?.name || accountName(transaction.accountId),
      transaction.account?.currency || '',
      transaction.amount,
      transaction.description || '',
    ]),
  ];
  const csv = `\uFEFF${rows.map((row) => row.map((value) => {
    const text = String(value ?? '');
    const safeText = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return `"${safeText.replace(/"/g, '""')}"`;
  }).join(',')).join('\r\n')}`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `cash-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function renderOverview() {
  const firstName = String(state.user?.name || 'друг').trim().split(/\s+/)[0];
  if (state.user?.role === 'ADMIN') {
    return `${pageHeading(`Добрый день, ${escapeHtml(firstName)} 👋`, 'Обзор административного раздела.', null, null)}
      ${renderStats()}
      <section class="panel admin-overview-panel">
        <h2 class="panel-title">Работа с клиентами</h2>
        <p class="panel-subtitle">Данные клиентов доступны только в отдельном разделе и открываются по запросу.</p>
        <button class="button button-primary" type="button" data-route="clients">Открыть список клиентов</button>
      </section>`;
  }
  const recent = [...state.transactions].sort((a, b) => new Date(b.transactionDate) - new Date(a.transactionDate));
  return `${pageHeading(`Добрый день, ${escapeHtml(firstName)} 👋`, 'Вот что происходит с вашими финансами.', 'Новая операция', 'new-transaction')}
    ${renderStats()}
    <div class="dashboard-grid">
      <section class="panel">
        <div class="panel-header"><div><h2 class="panel-title">Движение средств</h2><p class="panel-subtitle">Доходы и расходы за последние 6 месяцев</p></div>
          <div class="chart-controls">${renderChartCurrencySelect()}<div class="chart-legend"><span class="legend-item"><i class="legend-dot"></i>Доходы</span><span class="legend-item"><i class="legend-dot orange"></i>Расходы</span></div></div>
        </div>
        <div class="chart-area">${renderChart()}</div>
      </section>
      <section class="panel">
        <div class="panel-header"><div><h2 class="panel-title">Последние операции</h2><p class="panel-subtitle">Ваши недавние движения</p></div>
          <button class="button button-secondary button-small" type="button" data-route="transactions">Все операции</button>
        </div>
        <div class="activity-list">${renderActivityRows(recent, 5)}</div>
      </section>
    </div>
    <section class="panel table-panel">
      <div class="panel-header"><div><h2 class="panel-title">Ваши счета</h2><p class="panel-subtitle">Баланс по каждому счёту</p></div>
        <button class="button button-secondary button-small" type="button" data-route="accounts">Все счета</button>
      </div>
      ${renderCompactAccounts()}
    </section>`;
}

function renderCompactAccounts() {
  if (!state.accounts.length) {
    return '<div class="empty-state"><strong>Счетов пока нет</strong>Создайте первый счет, чтобы начать.</div>';
  }
  return `<div class="table-wrap"><table class="data-table"><thead><tr><th>Название</th><th>Валюта</th><th>Баланс</th><th>Создан</th></tr></thead>
    <tbody>${state.accounts.slice(0, 4).map((account) => `<tr>
      <td><div class="table-primary">${escapeHtml(account.name)}</div></td>
      <td>${escapeHtml(account.currency)}</td><td class="table-primary ${account.balance < 0 ? 'balance-negative' : ''}">${formatMoney(account.balance, account.currency)}</td><td>${formatDate(account.createdAt)}</td>
    </tr>`).join('')}</tbody></table></div>`;
}

function filterTransactions() {
  let transactions = [...state.transactions].sort((a, b) => new Date(b.transactionDate) - new Date(a.transactionDate));
  if (state.transactionTypeFilter !== 'all') {
    transactions = transactions.filter((transaction) => transaction.type === state.transactionTypeFilter);
  }
  const search = state.transactionSearch.trim().toLocaleLowerCase('ru-RU');
  if (search) {
    transactions = transactions.filter((transaction) => [
      transaction.description,
      transaction.category?.title,
      categoryName(transaction.categoryId),
      transaction.account?.name,
      accountName(transaction.accountId),
    ].some((value) => String(value || '').toLocaleLowerCase('ru-RU').includes(search)));
  }

  return transactions;
}

function renderAccountHistory() {
  if (!state.accountActivities.length) {
    return '<div class="empty-state">Изменений счетов пока нет.</div>';
  }
  const isAdmin = state.user?.role === 'ADMIN';
  return `<div class="table-wrap"><table class="data-table account-history-table">
    <thead><tr><th>Дата</th><th>Счёт</th><th>Изменение</th><th>Баланс после</th>${isAdmin ? '<th>Владелец</th>' : ''}</tr></thead>
    <tbody>${state.accountActivities.map((activity) => `<tr>
      <td>${formatDate(activity.createdAt, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
      <td><div class="table-primary">${escapeHtml(activity.accountName)}</div><div class="table-secondary">${activity.action === 'ACCOUNT_CREATED' ? 'Счёт создан' : activity.action === 'ACCOUNT_DELETED' ? 'Счёт удалён' : 'Изменение счёта'}</div></td>
      <td><div class="table-primary">${escapeHtml(activity.description)}</div></td>
      <td>${activity.balanceDelta === null ? '—' : `${activity.balanceDelta > 0 ? '+' : ''}${formatMoney(activity.balanceDelta, activity.currency)}`}<div class="table-secondary">${activity.balanceAfter === null ? '—' : `Итог: ${formatMoney(activity.balanceAfter, activity.currency)}`}</div></td>
      ${isAdmin ? `<td>${escapeHtml(activity.user?.email || '')}</td>` : ''}
    </tr>`).join('')}</tbody>
  </table></div>`;
}

function renderTransactions() {
  const transactions = filterTransactions();
  return `${pageHeading('Все операции', 'История доходов и расходов.', 'Новая операция', 'new-transaction')}
    <section class="panel table-panel">
      <div class="panel-header"><div><h2 class="panel-title">История операций</h2><p class="panel-subtitle">${transactions.length} ${pluralize(transactions.length, ['операция', 'операции', 'операций'])}</p></div>
        <button class="button button-secondary button-small" type="button" data-action="export-transactions">Экспорт CSV</button>
      </div>
      <div class="filters">
        <input class="field-control search-control" type="search" placeholder="Поиск по описанию, счету…" value="${escapeHtml(state.transactionSearch)}" data-filter="search" aria-label="Поиск операций"/>
        <select class="field-control" data-filter="type" aria-label="Фильтр по типу">
          <option value="all" ${state.transactionTypeFilter === 'all' ? 'selected' : ''}>Все типы</option>
          <option value="INCOME" ${state.transactionTypeFilter === 'INCOME' ? 'selected' : ''}>Доходы</option>
          <option value="EXPENSE" ${state.transactionTypeFilter === 'EXPENSE' ? 'selected' : ''}>Расходы</option>
        </select>
      </div>
      ${renderTransactionTable(transactions)}
    </section>
    <section class="panel table-panel account-history-panel">
      <div class="panel-header"><div><h2 class="panel-title">История изменений счетов</h2><p class="panel-subtitle">Создание счетов и изменения их баланса</p></div></div>
      ${renderAccountHistory()}
    </section>`;
}

function renderAccounts() {
  return `${pageHeading('Мои счета', 'Управляйте счетами и следите за балансом.', 'Добавить счёт', 'new-account')}
    ${state.accounts.length
      ? `<div class="account-grid">${state.accounts.map((account) => `<article class="account-card">
        <div class="account-card-top"><span>${icon('wallet')} &nbsp;${escapeHtml(account.currency)}</span>
          <div class="table-actions">
            <button class="icon-button" type="button" data-action="edit-account" data-id="${account.id}" aria-label="Изменить счет">${icon('edit')}</button>
            <button class="icon-button" type="button" data-action="delete-account" data-id="${account.id}" aria-label="Удалить счет">${icon('trash')}</button>
          </div>
        </div>
        <div class="account-card-name">${escapeHtml(account.name)}</div>
        <div class="account-card-owner">${state.user?.role === 'ADMIN' && account.user ? escapeHtml(account.user.name) : 'Личный счёт'}</div>
        <div class="account-card-balance ${account.balance < 0 ? 'balance-negative' : ''}">${formatMoney(account.balance, account.currency)}</div>
      </article>`).join('')}</div>`
      : '<section class="panel empty-state"><strong>Счетов пока нет</strong>Добавьте первый счёт, чтобы видеть здесь баланс.</section>'}`;
}

function canManageCategory(category) {
  return category.isSystem
    ? state.user?.role === 'ADMIN'
    : category.userId === state.user?.id;
}

function renderCategories() {
  if (state.user?.role === 'ADMIN') return renderAdminCategories();
  const income = state.categories.filter((category) => category.type === 'INCOME');
  const expense = state.categories.filter((category) => category.type === 'EXPENSE');
  const categoryCards = (categories) => categories.length
    ? `<div class="category-grid">${categories.map((category) => `<article class="category-card">
      <span class="category-symbol ${category.type === 'EXPENSE' ? 'expense' : ''}">${category.type === 'INCOME' ? '↗' : '↘'}</span>
      <div class="category-info"><div class="category-title">${escapeHtml(category.title)}</div><div class="category-kind">${category.isSystem ? 'Системная' : 'Личная'} · ${category.type === 'INCOME' ? 'Доход' : 'Расход'}</div></div>
      ${canManageCategory(category) ? `<div class="category-actions">
        <button class="icon-button" type="button" data-action="edit-category" data-id="${category.id}" aria-label="Изменить категорию">${icon('edit')}</button>
        <button class="icon-button" type="button" data-action="delete-category" data-id="${category.id}" aria-label="Удалить категорию">${icon('trash')}</button>
      </div>` : ''}
    </article>`).join('')}</div>`
    : '<div class="empty-state">Категорий этого типа пока нет.</div>';
  return `${pageHeading('Категории', 'Разложите финансы по понятным направлениям.', 'Добавить категорию', 'new-category')}
    <section class="panel" style="margin-bottom:16px"><div class="panel-header"><div><h2 class="panel-title">Доходы</h2><p class="panel-subtitle">Источники поступлений</p></div></div>${categoryCards(income)}</section>
    <section class="panel"><div class="panel-header"><div><h2 class="panel-title">Расходы</h2><p class="panel-subtitle">Направления трат</p></div></div>${categoryCards(expense)}</section>`;
}

function renderAdminCategories() {
  const rows = state.adminCategories.map((category) => `<tr>
    <td><div class="table-primary">${escapeHtml(category.title)}</div><div class="table-secondary">${category.isSystem ? 'Системная' : 'Пользовательская'}</div></td>
    <td>${category.type === 'INCOME' ? 'Доход' : 'Расход'}</td>
    <td>${escapeHtml(category.user?.email || '—')}</td>
    <td>${canManageCategory(category) ? `<div class="table-actions">
      <button class="icon-button" type="button" data-action="edit-category" data-id="${category.id}" aria-label="Изменить категорию">${icon('edit')}</button>
      <button class="icon-button" type="button" data-action="delete-category" data-id="${category.id}" aria-label="Удалить категорию">${icon('trash')}</button>
    </div>` : '<span class="read-only-label">Только просмотр</span>'}</td>
  </tr>`).join('');
  const pageCount = state.adminCategoryPageCount;
  return `${pageHeading('Категории', 'Поиск по названию категории и почте владельца.', 'Добавить категорию', 'new-category')}
    <section class="panel table-panel">
      <div class="admin-category-filters">
        <input class="field-control search-control" type="search" value="${escapeHtml(state.adminCategorySearch)}" placeholder="Название или email владельца" data-admin-category-search aria-label="Поиск категорий"/>
        <select class="field-control" data-admin-category-type aria-label="Тип категории">
          <option value="all" ${state.adminCategoryType === 'all' ? 'selected' : ''}>Все типы</option>
          <option value="INCOME" ${state.adminCategoryType === 'INCOME' ? 'selected' : ''}>Доходы</option>
          <option value="EXPENSE" ${state.adminCategoryType === 'EXPENSE' ? 'selected' : ''}>Расходы</option>
        </select>
      </div>
      <div class="panel-subtitle admin-category-count">${state.adminCategoryTotal} ${pluralize(state.adminCategoryTotal, ['категория', 'категории', 'категорий'])}</div>
      ${state.adminCategoryLoading ? '<div class="loading">Загружаем категории…</div>' : `<div class="table-wrap"><table class="data-table">
        <thead><tr><th>Название</th><th>Тип</th><th>Владелец</th><th></th></tr></thead>
        <tbody>${rows || '<tr><td colspan="4"><div class="empty-state">Категории не найдены.</div></td></tr>'}</tbody>
      </table></div>`}
      ${pageCount > 1 ? `<div class="pagination"><button class="button button-secondary button-small" type="button" data-admin-category-page="${state.adminCategoryPage - 1}" ${state.adminCategoryPage <= 1 ? 'disabled' : ''}>Назад</button><span>Страница ${state.adminCategoryPage} из ${pageCount}</span><button class="button button-secondary button-small" type="button" data-admin-category-page="${state.adminCategoryPage + 1}" ${state.adminCategoryPage >= pageCount ? 'disabled' : ''}>Далее</button></div>` : ''}
    </section>`;
}

function renderClientDetails(client) {
  const balances = client.accounts.reduce((totals, account) => {
    totals[account.currency] = (totals[account.currency] || 0) + account.balance;
    return totals;
  }, {});
  const balanceSummary = Object.entries(balances).length
    ? Object.entries(balances).map(([currency, value]) => formatMoney(value, currency)).join(' · ')
    : 'Счетов нет';
  const history = client.accountActivities.length
    ? `<div class="client-history-list">${client.accountActivities.map((activity) => `<div class="client-history-row">
        <span>${formatDate(activity.createdAt, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
        <div><strong>${escapeHtml(activity.accountName)}</strong><small>${escapeHtml(activity.description)}</small></div>
        <span>${activity.balanceDelta === null ? '—' : `${activity.balanceDelta > 0 ? '+' : ''}${formatMoney(activity.balanceDelta, activity.currency)}`}</span>
      </div>`).join('')}</div>`
    : '<div class="empty-state">Истории изменений пока нет.</div>';

  return `<div class="client-details" id="client-details-${client.user.id}">
    <div class="client-overview-metrics">
        <div><span>Баланс</span><strong>${escapeHtml(balanceSummary)}</strong></div>
        <div><span>Счетов</span><strong>${client.accounts.length}</strong></div>
        <div><span>Операций</span><strong>${client.transactionCount}</strong></div>
    </div>
    <div class="client-detail-sections">
        <details class="client-detail-section"><summary>Счета (${client.accounts.length})</summary>
          ${client.accounts.length ? `<div class="client-account-list">${client.accounts.map((account) => `<div class="client-account-row">
            <div><strong>${escapeHtml(account.name)}</strong><small>${escapeHtml(account.currency)}</small></div>
            <strong class="${account.balance < 0 ? 'balance-negative' : ''}">${formatMoney(account.balance, account.currency)}</strong>
          </div>`).join('')}</div>` : '<div class="empty-state">У клиента пока нет счетов.</div>'}
        </details>
        <details class="client-detail-section"><summary>Категории (${client.categories.length})</summary>
          ${client.categories.length ? `<div class="client-category-list">${client.categories.map((category) => `<span class="client-category-chip">${escapeHtml(category.title)} · ${category.type === 'INCOME' ? 'доход' : 'расход'}${category.isSystem ? ' · системная' : ''}</span>`).join('')}</div>` : '<div class="empty-state">Категорий пока нет.</div>'}
        </details>
        <details class="client-detail-section"><summary>Последние операции (${client.transactions.length} из ${client.transactionCount})</summary>
          ${renderTransactionTable(client.transactions, { actions: false })}
        </details>
        <details class="client-detail-section"><summary>История баланса (${client.accountActivities.length} последних)</summary>${history}</details>
    </div>
  </div>`;
}

function renderAdminClients() {
  const clientRows = state.clients.map((client) => {
    const isExpanded = state.expandedClientId === client.id;
    const details = state.clientDetails[client.id];
    return `<article class="client-card">
      <button class="client-toggle" type="button" data-client-toggle="${client.id}" aria-expanded="${isExpanded}" aria-controls="client-details-${client.id}">
        <span class="client-avatar">${escapeHtml(getInitials(client))}</span>
        <span class="client-identity"><strong>${escapeHtml(client.name)}</strong><small>${escapeHtml(client.email)}</small></span>
        <span class="client-counts">${client._count.accounts} ${pluralize(client._count.accounts, ['счёт', 'счёта', 'счетов'])} · ${client._count.transactions} ${pluralize(client._count.transactions, ['операция', 'операции', 'операций'])} · ${client._count.categories} ${pluralize(client._count.categories, ['личная категория', 'личные категории', 'личных категорий'])}</span>
        <span class="client-created">${formatDate(client.createdAt)}</span>
        <span class="client-chevron" aria-hidden="true">${isExpanded ? '−' : '+'}</span>
      </button>
      ${isExpanded ? (details
        ? renderClientDetails(details)
        : `<div class="client-details" id="client-details-${client.id}">${state.clientDetailsLoadingId === client.id
          ? '<div class="loading">Загружаем данные клиента…</div>'
          : `<p>${escapeHtml(state.clientDetailsError[client.id] || 'Подробности не загружены.')}</p><button class="button button-secondary button-small" type="button" data-action="retry-client-details" data-id="${client.id}">Повторить</button>`}</div>`) : ''}
    </article>`;
  }).join('');

  return `${pageHeading('Клиенты', 'Найдите клиента и раскройте карточку, чтобы посмотреть данные.')}
    <section class="panel client-browser">
      <div class="panel-header"><div><h2 class="panel-title">Клиентская база</h2><p class="panel-subtitle">${state.clientTotal} ${pluralize(state.clientTotal, ['клиент', 'клиента', 'клиентов'])}</p></div></div>
      <div class="client-toolbar"><input class="field-control search-control" type="search" value="${escapeHtml(state.clientSearch)}" placeholder="Поиск по имени или email" data-client-search aria-label="Поиск клиентов"/></div>
      ${state.clientListLoading ? '<div class="loading">Загружаем клиентов…</div>' : clientRows
        ? `<div class="client-list">${clientRows}</div>`
        : '<div class="empty-state">Клиенты не найдены.</div>'}
      ${state.clientPageCount > 1 ? `<div class="pagination"><button class="button button-secondary button-small" type="button" data-client-page="${state.clientPage - 1}" ${state.clientPage <= 1 ? 'disabled' : ''}>Назад</button><span>Страница ${state.clientPage} из ${state.clientPageCount}</span><button class="button button-secondary button-small" type="button" data-client-page="${state.clientPage + 1}" ${state.clientPage >= state.clientPageCount ? 'disabled' : ''}>Далее</button></div>` : ''}
    </section>`;
}

function renderAuthenticated() {
  if (state.loading) return renderShell('<div class="loading">Загружаем ваш финансовый обзор…</div>');
  let page;
  switch (state.route) {
    case 'transactions': page = renderTransactions(); break;
    case 'clients': page = renderAdminClients(); break;
    case 'accounts': page = renderAccounts(); break;
    case 'categories': page = renderCategories(); break;
    default: page = renderOverview();
  }
  return renderShell(page);
}

function renderAuth() {
  return `<div class="auth-page"><main class="auth-shell">
    <section class="auth-art">
      <div class="auth-brand"><span class="brand-mark">$</span><span>cash</span></div>
      <div class="auth-copy"><span class="eyebrow">УЧЁТ ЛИЧНЫХ ФИНАНСОВ</span><h1>Счета, доходы и расходы</h1><p>Создавайте счета и категории, записывайте операции и следите за балансом.</p></div>
    </section>
    <section class="auth-panel"><div class="auth-card">
      <h2 id="auth-title">С возвращением</h2><p id="auth-subtitle">Войдите, чтобы продолжить управлять финансами.</p>
      <form id="auth-form" class="form-grid">
        <div class="form-field" id="name-field" hidden><label for="auth-name">Ваше имя</label><input id="auth-name" name="name" autocomplete="name" minlength="1" placeholder="Например, Анна"/></div>
        <div class="form-field"><label for="auth-email">Электронная почта</label><input id="auth-email" name="email" type="email" autocomplete="email" required placeholder="you@example.com"/></div>
        <div class="form-field"><label for="auth-password">Пароль</label><input id="auth-password" name="password" type="password" autocomplete="current-password" required placeholder="Введите пароль"/></div>
        <div class="form-error" id="auth-error"></div>
        <button class="button button-primary" type="submit" id="auth-submit">Войти в аккаунт</button>
      </form>
      <div class="auth-switch"><span id="auth-switch-copy">Впервые здесь?</span> <button type="button" data-action="toggle-auth">Создать аккаунт</button></div>
    </div></section>
  </main>${renderFooter()}</div>`;
}

function updateTutorial() {
  const stepNumber = state.tutorialIndex + 1;
  const currentStep = tutorialSteps[state.tutorialIndex];
  const isLast = stepNumber === tutorialSteps.length;

  tutorialSteps.forEach((step, index) => {
    step.hidden = index !== state.tutorialIndex;
  });
  tutorialRoot.querySelector('[data-tutorial-title]').textContent = currentStep.dataset.title;
  tutorialRoot.querySelector('[data-tutorial-counter]').textContent = `Знакомство с cash · ${stepNumber} из ${tutorialSteps.length}`;
  tutorialRoot.querySelector('[data-tutorial-progress]').style.width = `${(stepNumber / tutorialSteps.length) * 100}%`;
  tutorialRoot.querySelector('[data-tutorial-nav="previous"]').disabled = state.tutorialIndex === 0;

  const nextButton = tutorialRoot.querySelector('[data-tutorial-nav="next"], [data-tutorial-nav="finish"]');
  nextButton.dataset.tutorialNav = isLast ? 'finish' : 'next';
  nextButton.textContent = isLast ? 'Понятно' : 'Далее →';

  const dots = tutorialRoot.querySelector('[data-tutorial-dots]');
  dots.setAttribute('aria-label', `Шаг ${stepNumber} из ${tutorialSteps.length}`);
  dots.querySelectorAll('span').forEach((dot, index) => {
    dot.classList.toggle('active', index === state.tutorialIndex);
    if (index === state.tutorialIndex) {
      dot.setAttribute('aria-current', 'step');
    } else {
      dot.removeAttribute('aria-current');
    }
  });
}

function openTutorial(index = 0) {
  state.tutorialIndex = index;
  updateTutorial();
  tutorialBackdrop.hidden = false;
  tutorialRoot.querySelector('[data-tutorial-nav="next"], [data-tutorial-nav="finish"]')?.focus();
}

function closeTutorial() {
  tutorialBackdrop.hidden = true;
}

function render() {
  if (!state.token || !state.user) {
    app.innerHTML = renderAuth();
    return;
  }
  app.innerHTML = renderAuthenticated();
}

function openModal({ title, subtitle, fields, submitLabel = 'Сохранить', onSubmit }) {
  modalRoot.innerHTML = `<div class="modal-backdrop" data-action="close-modal">
    <section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div class="modal-header"><div><h2 id="modal-title">${escapeHtml(title)}</h2><p>${escapeHtml(subtitle || '')}</p></div>
        <button class="modal-close" type="button" data-action="close-modal" aria-label="Закрыть">×</button>
      </div>
      <form id="modal-form">
        <div class="form-grid">${fields}</div>
        <div class="form-error" id="modal-error"></div>
        <div class="modal-footer"><button class="button button-secondary" type="button" data-action="close-modal">Отмена</button>
          <button class="button button-primary" type="submit">${escapeHtml(submitLabel)}</button></div>
      </form>
    </section>
  </div>`;

  const form = modalRoot.querySelector('#modal-form');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = form.querySelector('[type="submit"]');
    const errorBox = form.querySelector('.form-error');
    const payload = Object.fromEntries(new FormData(form).entries());
    submit.disabled = true;
    submit.textContent = 'Сохраняем…';
    errorBox.classList.remove('visible');
    try {
      await onSubmit(payload);
      modalRoot.innerHTML = '';
      await loadData();
    } catch (error) {
      errorBox.textContent = error.message || 'Не удалось сохранить данные.';
      errorBox.classList.add('visible');
      submit.disabled = false;
      submit.textContent = submitLabel;
    }
  });
}

function field(label, name, value = '', type = 'text', options = {}) {
  const id = `field-${name}`;
  const common = `id="${id}" name="${name}" ${options.required ? 'required' : ''} ${options.min !== undefined ? `min="${options.min}"` : ''} ${options.step ? `step="${options.step}"` : ''} ${options.maxLength ? `maxlength="${options.maxLength}"` : ''}`;
  let control;
  if (options.items) {
    control = `<select ${common}>${options.items.map((item) => `<option value="${escapeHtml(item.value)}" ${String(item.value) === String(value) ? 'selected' : ''}>${escapeHtml(item.label)}</option>`).join('')}</select>`;
  } else {
    control = `<input ${common} type="${type}" value="${escapeHtml(value)}" placeholder="${escapeHtml(options.placeholder || '')}" ${options.autocomplete ? `autocomplete="${options.autocomplete}"` : ''}/>`;
  }
  return `<div class="form-field"><label for="${id}">${escapeHtml(label)}</label>${control}</div>`;
}

function transactionFields(transaction) {
  const kind = transaction?.type || 'EXPENSE';
  const eligibleCategories = state.categories.filter((category) => category.type === kind);
  const defaultCategory = transaction?.categoryId || eligibleCategories[0]?.id || '';
  const selectableCategories = transaction
    ? [...state.categories.filter((category) => category.id !== transaction.categoryId), ...(transaction.category ? [transaction.category] : [])]
    : eligibleCategories;
  const defaultAccount = state.accounts[0]?.id || '';
  const date = transaction?.transactionDate
    ? new Date(transaction.transactionDate).toISOString().slice(0, 10)
    : new Date().toISOString().slice(0, 10);
  const isEdit = Boolean(transaction);
  return `<div class="form-row">
      ${!isEdit ? field('Тип операции', 'type', kind, 'text', {
    items: [
      { value: 'EXPENSE', label: 'Расход' },
      { value: 'INCOME', label: 'Доход' },
    ]
  }) : ''}
      ${!isEdit ? field('Счёт', 'accountId', defaultAccount, 'text', { required: true, items: state.accounts.map((account) => ({ value: account.id, label: `${account.name} · ${account.currency}` })) }) : `<div class="form-field"><label>Счёт</label><input value="${escapeHtml(transaction.account?.name || accountName(transaction.accountId))}" disabled/></div>`}
    </div>
    <div class="form-field" id="category-field">${field('Категория', 'categoryId', defaultCategory, 'text', { required: true, items: selectableCategories.map((category) => ({ value: category.id, label: `${category.title} · ${category.type === 'INCOME' ? 'доход' : 'расход'}` })) }).replace('<div class="form-field">', '').replace(/<\/div>$/, '')}</div>
    <div class="form-row">${field('Сумма', 'amount', transaction?.amount ?? '', 'number', { required: true, min: 1, step: 1, placeholder: 'Например, 12500' })}
      ${!isEdit ? field('Дата', 'transactionDate', date, 'date', { required: true }) : field('Дата', 'transactionDate', date, 'date', { required: true })}
    </div>
    ${field('Описание', 'description', transaction?.description || '', 'text', { maxLength: 180, placeholder: 'Например, продукты на неделю' })}`;
}

function openTransactionModal(transaction = null) {
  if (!transaction && !state.accounts.length) {
    showToast('Сначала создайте счёт, затем добавьте операцию.', 'error');
    state.route = 'accounts';
    render();
    return;
  }
  if (!transaction && !state.categories.length) {
    showToast('Сначала добавьте категорию операции.', 'error');
    state.route = 'categories';
    render();
    return;
  }

  openModal({
    title: transaction ? 'Изменить операцию' : 'Новая операция',
    subtitle: transaction ? 'Обновите сумму, описание или дату.' : 'Запишите доход или расход.',
    fields: transactionFields(transaction),
    submitLabel: transaction ? 'Сохранить изменения' : 'Добавить операцию',
    onSubmit: async (form) => {
      const payload = {
        amount: Number(form.amount),
        description: form.description,
        transactionDate: new Date(`${form.transactionDate}T12:00:00`).toISOString(),
      };
      if (transaction) {
        payload.categoryId = Number(form.categoryId);
        await api(`/api/transactions/${transaction.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
        showToast('Операция обновлена.');
      } else {
        payload.accountId = Number(form.accountId);
        payload.categoryId = Number(form.categoryId);
        await api('/api/transactions', { method: 'POST', body: JSON.stringify(payload) });
        showToast('Операция добавлена.');
      }
    },
  });
}

function openAccountModal(account = null) {
  openModal({
    title: account ? 'Изменить счёт' : 'Новый счёт',
    subtitle: account ? 'Измените название, валюту или текущий баланс.' : 'Добавьте счёт для учёта средств.',
    fields: `<div class="form-grid">
      ${field('Название счёта', 'name', account?.name || '', 'text', { required: true, min: 1, maxLength: 60, placeholder: 'Например, Основная карта' })}
      ${field('Валюта', 'currency', account?.currency || 'KZT', 'text', {
    required: true,
    items: [
      { value: 'USD', label: 'USD $' },
      { value: 'EUR', label: 'EUR €' },
      { value: 'KZT', label: 'KZT ₸' },
      { value: 'RUB', label: 'RUB ₽' },
    ],
  })}
      ${field(account ? 'Текущий баланс' : 'Начальный баланс', 'balance', account?.balance ?? '0', 'number', { required: true, step: 1 })}
      ${account ? '<p class="field-hint">Изменение баланса не добавит операцию в историю.</p>' : ''}
    </div>`,
    submitLabel: account ? 'Сохранить' : 'Создать счёт',
    onSubmit: async (form) => {
      const payload = {
        name: form.name,
        currency: form.currency.toUpperCase(),
        balance: Number(form.balance),
      };
      await api(account ? `/api/accounts/${account.id}` : '/api/accounts', {
        method: account ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      });
      showToast(account ? 'Счёт обновлён.' : 'Счёт создан.');
    },
  });
}

function openCategoryModal(category = null) {
  const canCreateSystem = state.user?.role === 'ADMIN';
  openModal({
    title: category ? 'Изменить категорию' : 'Новая категория',
    subtitle: category ? 'Обновите название категории.' : 'Создайте категорию для операций.',
    fields: `<div class="form-grid">
      ${field('Название', 'title', category?.title || '', 'text', { required: true, min: 1, maxLength: 60, placeholder: 'Например, Путешествия' })}
      ${category
        ? `<div class="form-field"><label>Тип</label><input value="${category.type === 'INCOME' ? 'Доход' : 'Расход'}" disabled/></div>`
        : field('Тип', 'type', 'EXPENSE', 'text', { required: true, items: [{ value: 'EXPENSE', label: 'Расход' }, { value: 'INCOME', label: 'Доход' }] })}
      ${canCreateSystem && !category ? `<label class="checkbox-field"><input type="checkbox" name="isSystem" value="true"/> Системная категория (видна всем)</label>` : ''}
    </div>`,
    submitLabel: category ? 'Сохранить' : 'Создать категорию',
    onSubmit: async (form) => {
      const payload = { title: form.title };
      if (!category) {
        payload.type = form.type;
        if (canCreateSystem) payload.isSystem = Boolean(form.isSystem);
      }
      await api(category ? `/api/categories/${category.id}` : '/api/categories', {
        method: category ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      });
      showToast(category ? 'Категория обновлена.' : 'Категория создана.');
    },
  });
}

async function deleteRecord(kind, id, label) {
  if (!window.confirm(`Удалить «${label}»? Это действие нельзя отменить.`)) return;
  const endpoint = { transaction: 'transactions', account: 'accounts', category: 'categories' }[kind];
  try {
    await api(`/api/${endpoint}/${id}`, { method: 'DELETE' });
    showToast(`${kind === 'transaction' ? 'Операция' : kind === 'account' ? 'Счёт' : 'Категория'} удалена.`);
    await loadData();
  } catch (error) {
    showToast(error.message || 'Не удалось удалить запись.', 'error');
  }
}

function setAuthMode(mode) {
  const registering = mode === 'register';
  const title = document.querySelector('#auth-title');
  const subtitle = document.querySelector('#auth-subtitle');
  const nameField = document.querySelector('#name-field');
  const password = document.querySelector('#auth-password');
  const submit = document.querySelector('#auth-submit');
  const switchCopy = document.querySelector('#auth-switch-copy');
  const switchButton = document.querySelector('[data-action="toggle-auth"]');
  title.textContent = registering ? 'Создайте аккаунт' : 'С возвращением';
  subtitle.textContent = registering ? 'Начните управлять финансами с чистого листа.' : 'Войдите, чтобы продолжить управлять финансами.';
  nameField.hidden = !registering;
  document.querySelector('#auth-name').required = registering;
  password.autocomplete = registering ? 'new-password' : 'current-password';
  password.placeholder = registering ? 'Не менее 8 символов' : 'Введите пароль';
  password.minLength = registering ? 8 : 0;
  submit.textContent = registering ? 'Создать аккаунт' : 'Войти в аккаунт';
  switchCopy.textContent = registering ? 'Уже есть аккаунт?' : 'Впервые здесь?';
  switchButton.textContent = registering ? 'Войти' : 'Создать аккаунт';
  switchButton.dataset.mode = registering ? 'login' : 'register';
  document.querySelector('#auth-error').classList.remove('visible');
}

app.addEventListener('click', async (event) => {
  const routeButton = event.target.closest('[data-route]');
  if (routeButton) {
    state.route = routeButton.dataset.route;
    render();
    if (state.route === 'categories' && state.user?.role === 'ADMIN') {
      state.adminCategoryLoading = true;
      render();
      try {
        await loadAdminCategories();
      } catch (error) {
        showToast(error.message || 'Не удалось загрузить категории.', 'error');
      } finally {
        state.adminCategoryLoading = false;
        render();
      }
    }
    if (state.route === 'clients' && state.user?.role === 'ADMIN') {
      await refreshAdminClients();
    }
    return;
  }

  const clientPageButton = event.target.closest('[data-client-page]');
  if (clientPageButton) {
    state.clientPage = Number(clientPageButton.dataset.clientPage);
    state.expandedClientId = null;
    state.clientDetails = {};
    await refreshAdminClients();
    return;
  }

  const clientToggle = event.target.closest('[data-client-toggle]');
  if (clientToggle) {
    const clientId = Number(clientToggle.dataset.clientToggle);
    if (state.expandedClientId === clientId) {
      state.expandedClientId = null;
      render();
      return;
    }
    state.expandedClientId = clientId;
    render();
    if (state.clientDetails[clientId]) return;

    state.clientDetailsLoadingId = clientId;
    render();
    try {
      state.clientDetails[clientId] = await api(`/api/admin/clients/${clientId}`);
    } catch (error) {
      state.clientDetailsError[clientId] = error.message || 'Не удалось загрузить данные клиента.';
      showToast(error.message || 'Не удалось загрузить данные клиента.', 'error');
    } finally {
      state.clientDetailsLoadingId = null;
      render();
    }
    return;
  }

  const categoryPageButton = event.target.closest('[data-admin-category-page]');
  if (categoryPageButton) {
    state.adminCategoryPage = Number(categoryPageButton.dataset.adminCategoryPage);
    state.adminCategoryLoading = true;
    render();
    try {
      await loadAdminCategories();
    } catch (error) {
      showToast(error.message || 'Не удалось загрузить категории.', 'error');
    } finally {
      state.adminCategoryLoading = false;
      render();
    }
    return;
  }

  const actionButton = event.target.closest('[data-action]');
  if (!actionButton) return;
  const { action, id } = actionButton.dataset;

  if (action === 'toggle-auth') {
    setAuthMode(actionButton.dataset.mode || 'register');
  } else if (action === 'logout') {
    clearSession();
    state.accounts = [];
    state.categories = [];
    state.transactions = [];
    state.accountActivities = [];
    state.summary = null;
    state.clients = [];
    state.clientDetails = {};
    state.clientDetailsError = {};
    state.expandedClientId = null;
    state.route = 'overview';
    render();
  } else if (action === 'refresh') {
    loadData();
  } else if (action === 'show-tutorial') {
    openTutorial();
  } else if (action === 'export-transactions') {
    exportTransactionsCsv();
  } else if (action === 'retry-client-details') {
    const clientId = Number(id);
    state.clientDetailsError[clientId] = '';
    state.expandedClientId = clientId;
    state.clientDetailsLoadingId = clientId;
    render();
    try {
      state.clientDetails[clientId] = await api(`/api/admin/clients/${clientId}`);
    } catch (error) {
      state.clientDetailsError[clientId] = error.message || 'Не удалось загрузить данные клиента.';
      showToast(state.clientDetailsError[clientId], 'error');
    } finally {
      state.clientDetailsLoadingId = null;
      render();
    }
  } else if (action === 'new-transaction') {
    openTransactionModal();
  } else if (action === 'new-account') {
    openAccountModal();
  } else if (action === 'new-category') {
    openCategoryModal();
  } else if (action === 'edit-transaction') {
    const transaction = state.transactions.find((item) => item.id === Number(id));
    if (transaction) openTransactionModal(transaction);
  } else if (action === 'edit-account') {
    const account = state.accounts.find((item) => item.id === Number(id));
    if (account) openAccountModal(account);
  } else if (action === 'edit-category') {
    const category = state.categories.find((item) => item.id === Number(id))
      || state.adminCategories.find((item) => item.id === Number(id));
    if (category) openCategoryModal(category);
  } else if (action === 'delete-transaction') {
    const item = state.transactions.find((transaction) => transaction.id === Number(id));
    deleteRecord('transaction', id, item?.description || categoryName(item?.categoryId));
  } else if (action === 'delete-account') {
    const item = state.accounts.find((account) => account.id === Number(id));
    deleteRecord('account', id, item?.name || 'счёт');
  } else if (action === 'delete-category') {
    const item = state.categories.find((category) => category.id === Number(id))
      || state.adminCategories.find((category) => category.id === Number(id));
    deleteRecord('category', id, item?.title || 'категорию');
  }
});

modalRoot.addEventListener('click', (event) => {
  if (event.target.classList.contains('modal-backdrop') || event.target.closest('button[data-action="close-modal"]')) {
    modalRoot.innerHTML = '';
  }
});

tutorialRoot.addEventListener('click', (event) => {
  const tutorialButton = event.target.closest('[data-tutorial-nav]');
  if (tutorialButton) {
    const direction = tutorialButton.dataset.tutorialNav;
    if (direction === 'finish') {
      closeTutorial();
      return;
    }
    state.tutorialIndex += direction === 'next' ? 1 : -1;
    openTutorial(state.tutorialIndex);
    return;
  }

  if (event.target === tutorialBackdrop || event.target.closest('[data-tutorial-close]')) {
    closeTutorial();
  }
});

document.addEventListener('keydown', (event) => {
  if (tutorialBackdrop.hidden) {
    if (event.key === 'Escape' && modalRoot.querySelector('.modal-backdrop')) {
      modalRoot.innerHTML = '';
    }
    return;
  }
  if (event.key === 'Escape') {
    closeTutorial();
  } else if (event.key === 'ArrowRight' && state.tutorialIndex < tutorialSteps.length - 1) {
    openTutorial(state.tutorialIndex + 1);
  } else if (event.key === 'ArrowLeft' && state.tutorialIndex > 0) {
    openTutorial(state.tutorialIndex - 1);
  }
});

app.addEventListener('submit', async (event) => {
  if (event.target.id !== 'auth-form') return;
  event.preventDefault();
  const form = event.target;
  const formData = new FormData(form);
  const registering = !document.querySelector('#name-field').hidden;
  const endpoint = registering ? '/api/auth/register' : '/api/auth/login';
  const payload = {
    email: formData.get('email'),
    password: formData.get('password'),
  };
  if (registering) payload.name = formData.get('name');

  const submit = form.querySelector('[type="submit"]');
  const errorBox = document.querySelector('#auth-error');
  errorBox.classList.remove('visible');
  submit.disabled = true;
  submit.textContent = registering ? 'Создаём аккаунт…' : 'Входим…';
  try {
    const result = await api(endpoint, { method: 'POST', body: JSON.stringify(payload) });
    state.token = result.token;
    state.user = result.user;
    localStorage.setItem(TOKEN_KEY, result.token);
    localStorage.setItem(USER_KEY, JSON.stringify(result.user));
    state.route = 'overview';
    await loadData();
    showToast(registering ? 'Аккаунт создан. Добро пожаловать!' : 'Вы успешно вошли.');
    if (registering) openTutorial();
  } catch (error) {
    errorBox.textContent = error.message || 'Не удалось выполнить вход.';
    errorBox.classList.add('visible');
    submit.disabled = false;
    submit.textContent = registering ? 'Создать аккаунт' : 'Войти в аккаунт';
  }
});

app.addEventListener('change', (event) => {
  if (event.target.dataset.filter === 'type') {
    state.transactionTypeFilter = event.target.value;
    render();
  }
  if (event.target.matches('[data-chart-currency]')) {
    state.chartCurrency = event.target.value;
    render();
  }
  if (event.target.matches('[data-admin-category-type]')) {
    state.adminCategoryType = event.target.value;
    state.adminCategoryPage = 1;
    loadAdminCategories().then(render).catch((error) => showToast(error.message || 'Не удалось загрузить категории.', 'error'));
  }
});

modalRoot.addEventListener('change', (event) => {
  if (event.target.name !== 'type') return;
  const eligible = state.categories.filter((category) => category.type === event.target.value);
  const categorySelect = modalRoot.querySelector('[name="categoryId"]');
  if (categorySelect) {
    categorySelect.innerHTML = eligible.map((category) => `<option value="${category.id}">${escapeHtml(category.title)}</option>`).join('');
  }
});

app.addEventListener('input', (event) => {
  if (event.target.dataset.filter === 'search') {
    const selectionStart = event.target.selectionStart;
    state.transactionSearch = event.target.value;
    render();
    const nextInput = app.querySelector('[data-filter="search"]');
    nextInput?.focus();
    nextInput?.setSelectionRange(selectionStart, selectionStart);
  }
  if (event.target.matches('[data-admin-category-search]')) {
    state.adminCategorySearch = event.target.value;
    state.adminCategoryPage = 1;
    window.clearTimeout(state.adminCategorySearchTimer);
    state.adminCategorySearchTimer = window.setTimeout(() => {
      state.adminCategoryLoading = true;
      render();
      loadAdminCategories()
        .catch((error) => showToast(error.message || 'Не удалось загрузить категории.', 'error'))
        .finally(() => {
          state.adminCategoryLoading = false;
          render();
        });
    }, 250);
  }
  if (event.target.matches('[data-client-search]')) {
    state.clientSearch = event.target.value;
    state.clientPage = 1;
    state.expandedClientId = null;
    state.clientDetails = {};
    window.clearTimeout(state.clientSearchTimer);
    state.clientSearchTimer = window.setTimeout(() => refreshAdminClients(), 250);
  }
});

render();
if (state.token && state.user) loadData();
