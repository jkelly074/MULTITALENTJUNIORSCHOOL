/* Staff portal logic — authentication, applications, messages and news */
(function () {
  'use strict';

  const doc = document;
  const { el, formatDate, formatDateTime, toast } = window.MTJS;

  const $ = (selector, root = doc) => root.querySelector(selector);
  const $$ = (selector, root = doc) => Array.from(root.querySelectorAll(selector));

  const ICONS = {
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>',
    mailOpen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.2 8.4A2 2 0 0 0 22 6.8V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v.8a2 2 0 0 0 .8 1.6L12 13Z"/><path d="M21.9 9.5 12 15 2.1 9.5"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>'
  };

  const STATUS_LABELS = {
    new: 'New',
    reviewing: 'Reviewing',
    admitted: 'Admitted',
    declined: 'Declined'
  };

  const state = {
    view: 'overview',
    user: null,
    appFilter: 'all',
    msgFilter: 'all',
    applications: [],
    messages: [],
    news: [],
    detailsDialog: null
  };

  /* ---------- Small helpers ---------- */

  function setStatus(node, message, type) {
    if (!node) return;
    node.textContent = message || '';
    node.classList.toggle('is-visible', Boolean(message));
    node.classList.remove('is-error', 'is-success');
    if (type) node.classList.add(`is-${type}`);
  }

  function initials(name) {
    const parts = String(name || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2);
    return parts.map((part) => part.charAt(0).toUpperCase()).join('') || '?';
  }

  function todayISO() {
    const now = new Date();
    const offset = now.getTimezoneOffset();
    return new Date(now.getTime() - offset * 60000).toISOString().slice(0, 10);
  }

  function roleLabel(role) {
    if (!role) return 'School Administrator';
    if (role === 'admin') return 'School Administrator';
    return role.charAt(0).toUpperCase() + role.slice(1);
  }

  function countLabel(shown, total, noun) {
    if (!total) return `No ${noun}s yet`;
    if (shown === total) return `${total} ${noun}${total === 1 ? '' : 's'}`;
    return `${shown} of ${total} ${noun}${total === 1 ? '' : 's'}`;
  }

  function isExpired(error) {
    return error && error.status === 401;
  }

  function handleError(error, silent) {
    if (isExpired(error)) {
      signOut('Your session has expired. Please sign in again.');
      return;
    }
    if (!silent) toast(error && error.message ? error.message : 'Something went wrong.', 'error');
  }

  function iconButton(kind, label) {
    const button = el('button', `admin-action-btn${kind === 'delete' ? ' admin-action-btn--danger' : ''}`);
    button.type = 'button';
    button.setAttribute('aria-label', label);
    button.title = label;
    button.innerHTML = ICONS[kind === 'delete' ? 'trash' : kind === 'edit' ? 'edit' : 'eye'];
    return button;
  }

  /* ---------- Sign in / out ---------- */

  function showLoginView(message) {
    const app = $('#admin-app');
    const login = $('#login-view');
    if (app) app.hidden = true;
    if (login) login.hidden = false;
    const status = $('#login-status');
    setStatus(status, message || '', message ? 'error' : null);
    const username = $('#username');
    if (username) setTimeout(() => username.focus(), 60);
  }

  function applyUser() {
    const name = (state.user && (state.user.name || state.user.username)) || 'Administrator';
    const role = roleLabel(state.user && state.user.role);

    const nameNode = $('#user-name');
    const roleNode = $('#user-role');
    const avatarNode = $('#user-avatar');
    const footerNode = $('#footer-user');

    if (nameNode) nameNode.textContent = name;
    if (roleNode) roleNode.textContent = role;
    if (avatarNode) avatarNode.textContent = name.charAt(0).toUpperCase();
    if (footerNode) footerNode.textContent = name;
  }

  function setSubmitting(button, busy, label) {
    if (!button) return;
    if (busy) {
      button.dataset.label = button.textContent;
      button.disabled = true;
      button.textContent = label || 'Please wait…';
    } else {
      button.disabled = false;
      if (button.dataset.label) button.textContent = button.dataset.label;
    }
  }

  async function handleLogin(event) {
    event.preventDefault();
    const username = $('#username').value.trim();
    const password = $('#password').value;
    const status = $('#login-status');
    const submit = $('#login-submit');

    setStatus(status, '');
    if (!username || !password) {
      setStatus(status, 'Enter both your username and password.', 'error');
      return;
    }

    setSubmitting(submit, true, 'Signing in…');
    try {
      const data = await window.API.login(username, password);
      window.API.setToken(data.token);
      state.user = data.user;
      $('#password').value = '';
      enterApp();
    } catch (error) {
      setStatus(status, error.message || 'Could not sign in. Please try again.', 'error');
    } finally {
      setSubmitting(submit, false);
    }
  }

  function enterApp() {
    const login = $('#login-view');
    const app = $('#admin-app');
    if (login) login.hidden = true;
    if (app) app.hidden = false;
    applyUser();
    setView('overview');
  }

  function signOut(message) {
    window.API.clearToken();
    const wasSignedIn = Boolean(state.user);
    state.user = null;
    state.applications = [];
    state.messages = [];
    state.news = [];
    state.appFilter = 'all';
    state.msgFilter = 'all';

    const appFilter = $('#application-filter');
    const msgFilter = $('#message-filter');
    if (appFilter) appFilter.value = 'all';
    if (msgFilter) msgFilter.value = 'all';

    showLoginView(message);
    if (message) toast(message, 'error');
    else if (wasSignedIn) toast('You have signed out.');
  }

  /* ---------- Navigation ---------- */

  function setView(view) {
    state.view = view;

    $$('.admin-nav-btn').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.view === view);
    });

    $$('.admin-view').forEach((section) => {
      section.hidden = section.id !== `view-${view}`;
    });

    const navButton = $(`.admin-nav-btn[data-view="${view}"]`);
    const title = $('#view-title');
    if (title) title.textContent = (navButton && navButton.dataset.title) || 'Overview';

    loadView(view);
  }

  function loadView(view) {
    if (view === 'overview') return loadOverview();
    if (view === 'applications') return loadApplications();
    if (view === 'messages') return loadMessages();
    if (view === 'news') return loadNews();
    return Promise.resolve();
  }

  /* ---------- Overview ---------- */

  async function loadOverview(silent) {
    try {
      const data = await window.API.get('/admin/overview', true);
      const stats = data.stats || {};
      renderStats(stats);
      renderOverviewApplications(data.recentApplications || []);
      renderOverviewMessages(data.recentMessages || []);
      updateBadges(stats);
    } catch (error) {
      handleError(error, silent);
    }
  }

  function renderStats(stats) {
    $$('[data-stat]').forEach((node) => {
      const value = stats[node.dataset.stat];
      node.textContent = Number.isFinite(Number(value)) ? String(value) : '0';
    });
  }

  function updateBadges(stats) {
    const newCount = Number(stats.newApplications) || 0;
    const unreadCount = Number(stats.unreadMessages) || 0;

    const appBadge = $('#nav-applications-badge');
    if (appBadge) {
      appBadge.textContent = String(newCount);
      appBadge.hidden = newCount === 0;
    }

    const msgBadge = $('#nav-messages-badge');
    if (msgBadge) {
      msgBadge.textContent = String(unreadCount);
      msgBadge.hidden = unreadCount === 0;
    }
  }

  function renderOverviewApplications(rows) {
    const wrap = $('#overview-applications');
    if (!wrap) return;
    wrap.textContent = '';

    if (!rows.length) {
      wrap.appendChild(el('p', 'admin-muted', 'No applications yet.'));
      return;
    }

    rows.forEach((row) => {
      const item = el('div', 'admin-mini-item');
      item.appendChild(el('span', 'admin-mini-dot', initials(row.childName)));

      const info = el('div');
      info.appendChild(el('strong', '', row.childName || 'Unnamed child'));
      info.appendChild(el('span', '', `${row.classApplied || 'Class'} · ${formatDate(row.createdAt)}`));
      item.appendChild(info);
      wrap.appendChild(item);
    });
  }

  function renderOverviewMessages(rows) {
    const wrap = $('#overview-messages');
    if (!wrap) return;
    wrap.textContent = '';

    if (!rows.length) {
      wrap.appendChild(el('p', 'admin-muted', 'No messages yet.'));
      return;
    }

    rows.forEach((row) => {
      const item = el('div', 'admin-mini-item');
      item.appendChild(
        el('span', `admin-mini-dot${row.read ? '' : ' admin-mini-dot--coral'}`, initials(row.name))
      );

      const info = el('div');
      info.appendChild(el('strong', '', row.subject || 'Message'));
      info.appendChild(el('span', '', `${row.name || 'Unknown sender'} · ${formatDate(row.createdAt)}`));
      item.appendChild(info);
      wrap.appendChild(item);
    });
  }

  /* ---------- Applications ---------- */

  async function loadApplications() {
    const body = $('#applications-body');
    if (body) {
      body.textContent = '';
      const row = el('tr');
      const cell = el('td', 'admin-table-empty', 'Loading applications…');
      cell.colSpan = 6;
      row.appendChild(cell);
      body.appendChild(row);
    }

    try {
      const data = await window.API.get('/admin/applications', true);
      state.applications = data.applications || [];
      renderApplications();
    } catch (error) {
      handleError(error);
      if (body) {
        body.textContent = '';
        const row = el('tr');
        const cell = el('td', 'admin-table-empty', 'Could not load applications.');
        cell.colSpan = 6;
        row.appendChild(cell);
        body.appendChild(row);
      }
    }
  }

  function renderApplications() {
    const body = $('#applications-body');
    if (!body) return;
    body.textContent = '';

    const rows = state.applications.filter(
      (row) => state.appFilter === 'all' || row.status === state.appFilter
    );

    const count = $('#applications-count');
    if (count) count.textContent = countLabel(rows.length, state.applications.length, 'application');

    if (!rows.length) {
      const row = el('tr');
      const cell = el(
        'td',
        'admin-table-empty',
        state.applications.length
          ? 'No applications match this filter.'
          : 'No applications have been received yet.'
      );
      cell.colSpan = 6;
      row.appendChild(cell);
      body.appendChild(row);
      return;
    }

    rows.forEach((row) => body.appendChild(buildApplicationRow(row)));
  }

  function buildApplicationRow(application) {
    const row = el('tr');

    /* Child */
    const child = el('td');
    child.appendChild(el('span', 'admin-cell-strong', application.childName || '—'));
    child.appendChild(el('span', 'admin-cell-sub', application.reference || ''));

    /* Class */
    const klass = el('td');
    klass.appendChild(el('span', 'admin-cell-strong', application.classApplied || '—'));
    if (application.gender) klass.appendChild(el('span', 'admin-cell-sub', application.gender));

    /* Parent / guardian */
    const parent = el('td');
    parent.appendChild(el('span', 'admin-cell-strong', application.parentName || '—'));
    const contact = el('span', 'admin-cell-sub');
    if (application.email) {
      const mail = el('a', '', application.email);
      mail.href = `mailto:${application.email}`;
      contact.appendChild(mail);
    } else {
      contact.appendChild(document.createTextNode(application.relationship || 'Guardian'));
    }
    parent.appendChild(contact);
    if (application.phone) {
      const phoneRow = el('span', 'admin-cell-sub');
      const phone = el('a', '', application.phone);
      phone.href = `tel:${String(application.phone).replace(/[^0-9+]/g, '')}`;
      phoneRow.appendChild(phone);
      parent.appendChild(phoneRow);
    }

    /* Received */
    const received = el('td');
    received.appendChild(el('span', 'admin-cell-strong', formatDate(application.createdAt)));
    if (application.dob) {
      received.appendChild(el('span', 'admin-cell-sub', `Born ${formatDate(application.dob)}`));
    }

    /* Status */
    const statusCell = el('td');
    const select = el('select', 'admin-status-select');
    select.setAttribute('aria-label', `Status for ${application.childName || 'application'}`);
    Object.keys(STATUS_LABELS).forEach((key) => {
      const option = el('option', '', STATUS_LABELS[key]);
      option.value = key;
      if (application.status === key) option.selected = true;
      select.appendChild(option);
    });
    select.dataset.status = application.status || 'new';
    select.addEventListener('change', () => changeApplicationStatus(application, select));
    statusCell.appendChild(select);

    /* Actions */
    const actionsCell = el('td');
    const actions = el('div', 'admin-row-actions');

    const view = iconButton('view', `View application from ${application.childName || 'applicant'}`);
    view.addEventListener('click', () => openApplicationDetails(application));

    const remove = iconButton('delete', `Delete application from ${application.childName || 'applicant'}`);
    remove.addEventListener('click', () => deleteApplication(application));

    actions.append(view, remove);
    actionsCell.appendChild(actions);

    row.append(child, klass, parent, received, statusCell, actionsCell);
    return row;
  }

  async function changeApplicationStatus(application, select) {
    const status = select.value;
    const previous = application.status;
    if (status === previous) return;

    select.disabled = true;
    try {
      const data = await window.API.patch(
        `/admin/applications/${encodeURIComponent(application.id)}`,
        { status },
        true
      );
      Object.assign(application, data.application || { status });
      select.dataset.status = status;
      toast(`Application marked as ${STATUS_LABELS[status] || status}.`);
      renderApplications();
      loadOverview(true);
    } catch (error) {
      select.value = previous || 'new';
      handleError(error);
    } finally {
      select.disabled = false;
    }
  }

  async function deleteApplication(application) {
    const name = application.childName || 'this application';
    if (!window.confirm(`Delete the application for ${name}? This cannot be undone.`)) return;

    try {
      await window.API.del(`/admin/applications/${encodeURIComponent(application.id)}`, true);
      state.applications = state.applications.filter((row) => row.id !== application.id);
      renderApplications();
      loadOverview(true);
      toast('Application deleted.');
    } catch (error) {
      handleError(error);
    }
  }

  function openApplicationDetails(application) {
    let dialog = state.detailsDialog;
    if (!dialog) {
      dialog = el('dialog', 'admin-dialog');
      dialog.id = 'details-dialog';
      state.detailsDialog = dialog;
      doc.body.appendChild(dialog);
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog) dialog.close();
      });
    }

    dialog.textContent = '';

    const head = el('div', 'admin-dialog-head');
    const heading = el('div');
    heading.appendChild(el('p', 'admin-topbar-eyebrow', 'Application'));
    heading.appendChild(el('h2', '', application.childName || 'Application details'));
    const close = el('button', 'dialog-close');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close details');
    close.innerHTML = ICONS.close;
    close.addEventListener('click', () => dialog.close());
    head.append(heading, close);

    const body = el('div', 'admin-dialog-body');

    const grid = el('div', 'admin-detail-grid');
    const details = [
      ['Reference', application.reference || '—'],
      ['Class applied for', application.classApplied || '—'],
      ['Date of birth', application.dob ? formatDate(application.dob) : '—'],
      ['Gender', application.gender || '—'],
      ['Parent / guardian', application.parentName || '—'],
      ['Relationship', application.relationship || '—'],
      ['Email', application.email || '—'],
      ['Phone', application.phone || '—'],
      ['Previous school', application.previousSchool || '—'],
      ['Heard about us', application.heardFrom || '—'],
      ['Received', application.createdAt ? formatDateTime(application.createdAt) : '—'],
      ['Status', STATUS_LABELS[application.status] || application.status || '—']
    ];

    details.forEach(([label, value]) => {
      const row = el('div', 'admin-detail-row');
      row.appendChild(el('span', 'admin-detail-label', label));
      const valueNode = el('span', 'admin-detail-value', value);
      row.appendChild(valueNode);
      grid.appendChild(row);
    });
    body.appendChild(grid);

    if (application.address) {
      const block = el('div', 'admin-detail-block');
      block.appendChild(el('h3', '', 'Home address'));
      block.appendChild(el('p', '', application.address));
      body.appendChild(block);
    }

    if (application.notes) {
      const block = el('div', 'admin-detail-block');
      block.appendChild(el('h3', '', 'Additional notes'));
      block.appendChild(el('p', '', application.notes));
      body.appendChild(block);
    }

    const foot = el('div', 'admin-dialog-foot');
    foot.appendChild(el('p', 'form-note', 'Applications are stored securely on the school server.'));
    const actions = el('div', 'admin-dialog-actions');
    const closeBtn = el('button', 'btn btn-outline', 'Close');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', () => dialog.close());
    actions.appendChild(closeBtn);
    foot.appendChild(actions);

    dialog.append(head, body, foot);

    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    dialog.scrollTop = 0;
  }

  /* ---------- Messages ---------- */

  async function loadMessages() {
    const wrap = $('#messages-list');
    if (wrap) wrap.innerHTML = '<p class="admin-muted">Loading messages…</p>';

    try {
      const data = await window.API.get('/admin/messages', true);
      state.messages = data.messages || [];
      renderMessages();
    } catch (error) {
      handleError(error);
      if (wrap) wrap.innerHTML = '<p class="admin-muted">Could not load messages.</p>';
    }
  }

  function renderMessages() {
    const wrap = $('#messages-list');
    if (!wrap) return;
    wrap.textContent = '';

    const rows = state.messages.filter((message) => {
      if (state.msgFilter === 'unread') return !message.read;
      if (state.msgFilter === 'read') return message.read;
      return true;
    });

    const count = $('#messages-count');
    if (count) count.textContent = countLabel(rows.length, state.messages.length, 'message');

    if (!rows.length) {
      wrap.appendChild(
        el('p', 'admin-muted', state.messages.length ? 'No messages match this filter.' : 'No messages yet.')
      );
      return;
    }

    rows.forEach((message) => wrap.appendChild(buildMessageCard(message)));
  }

  function buildMessageCard(message) {
    const card = el('article', `admin-message${message.read ? '' : ' is-unread'}`);

    const head = el('div', 'admin-message-head');
    const fromBlock = el('div');
    fromBlock.appendChild(el('h3', 'admin-message-subject', message.subject || 'Message'));

    const from = el('p', 'admin-message-from');
    from.appendChild(document.createTextNode(`${message.name || 'Unknown sender'}`));
    if (message.email) {
      from.appendChild(document.createTextNode(' · '));
      const mail = el('a', '', message.email);
      mail.href = `mailto:${message.email}`;
      from.appendChild(mail);
    }
    if (message.phone) {
      from.appendChild(document.createTextNode(' · '));
      const phone = el('a', '', message.phone);
      phone.href = `tel:${String(message.phone).replace(/[^0-9+]/g, '')}`;
      from.appendChild(phone);
    }
    fromBlock.appendChild(from);

    const time = el('time', 'admin-message-date', formatDateTime(message.createdAt));
    time.dateTime = message.createdAt || '';

    head.append(fromBlock, time);

    const body = el('p', 'admin-message-body', message.message || '');

    const foot = el('div', 'admin-message-foot');
    if (!message.read) foot.appendChild(el('span', 'admin-pill admin-pill--unread', 'Unread'));
    else foot.appendChild(el('span', 'admin-pill', 'Read'));

    const toggle = el('button', 'admin-text-btn');
    toggle.type = 'button';
    toggle.innerHTML = `${message.read ? 'Mark as unread' : 'Mark as read'}`;
    toggle.addEventListener('click', () => toggleMessageRead(message));

    const remove = el('button', 'admin-text-btn admin-text-btn--danger', 'Delete');
    remove.type = 'button';
    remove.addEventListener('click', () => deleteMessage(message));

    foot.append(toggle, remove);
    card.append(head, body, foot);
    return card;
  }

  async function toggleMessageRead(message) {
    try {
      const data = await window.API.patch(
        `/admin/messages/${encodeURIComponent(message.id)}`,
        { read: !message.read },
        true
      );
      Object.assign(message, data.message || { read: !message.read });
      renderMessages();
      loadOverview(true);
      toast(message.read ? 'Message marked as read.' : 'Message marked as unread.');
    } catch (error) {
      handleError(error);
    }
  }

  async function deleteMessage(message) {
    if (!window.confirm(`Delete the message from ${message.name || 'this sender'}? This cannot be undone.`)) {
      return;
    }

    try {
      await window.API.del(`/admin/messages/${encodeURIComponent(message.id)}`, true);
      state.messages = state.messages.filter((row) => row.id !== message.id);
      renderMessages();
      loadOverview(true);
      toast('Message deleted.');
    } catch (error) {
      handleError(error);
    }
  }

  /* ---------- News ---------- */

  async function loadNews() {
    const wrap = $('#admin-news-list');
    if (wrap) wrap.innerHTML = '<p class="admin-muted">Loading articles…</p>';

    try {
      const data = await window.API.get('/admin/news', true);
      state.news = data.news || [];
      renderNews();
    } catch (error) {
      handleError(error);
      if (wrap) wrap.innerHTML = '<p class="admin-muted">Could not load articles.</p>';
    }
  }

  function renderNews() {
    const wrap = $('#admin-news-list');
    if (!wrap) return;
    wrap.textContent = '';

    const count = $('#news-count');
    if (count) count.textContent = countLabel(state.news.length, state.news.length, 'article');

    if (!state.news.length) {
      const empty = el('div', 'admin-news-empty');
      empty.appendChild(el('h3', '', 'No articles yet'));
      empty.appendChild(el('p', '', 'Publish your first story and it will appear on the public News page.'));
      wrap.appendChild(empty);
      return;
    }

    state.news.forEach((article) => wrap.appendChild(buildNewsRow(article)));
  }

  function buildNewsRow(article) {
    const row = el('article', 'admin-news-row');

    const thumb = el('img', 'admin-news-thumb');
    thumb.src = article.image || '/assets/gallery/campus.svg';
    thumb.alt = '';
    thumb.loading = 'lazy';

    const info = el('div', 'admin-news-info');
    info.appendChild(el('h3', '', article.title || 'Untitled article'));

    const meta = el('div', 'admin-news-meta');
    meta.appendChild(el('span', 'admin-pill', article.category || 'News'));
    const time = el('time', '', formatDate(article.publishedAt));
    time.dateTime = article.publishedAt || '';
    meta.appendChild(time);
    if (article.featured) meta.appendChild(el('span', 'admin-pill', 'Featured'));
    info.appendChild(meta);

    if (article.summary) info.appendChild(el('p', 'admin-news-summary', article.summary));

    const actions = el('div', 'admin-news-actions');
    const edit = iconButton('edit', `Edit ${article.title || 'article'}`);
    edit.addEventListener('click', () => openNewsDialog(article));
    const remove = iconButton('delete', `Delete ${article.title || 'article'}`);
    remove.addEventListener('click', () => deleteNews(article));
    actions.append(edit, remove);

    row.append(thumb, info, actions);
    return row;
  }

  function openNewsDialog(article) {
    const dialog = $('#news-dialog');
    const form = $('#news-form');
    if (!dialog || !form) return;

    form.reset();
    setStatus($('#news-status'), '');

    $('#news-id').value = article ? article.id : '';
    $('#news-dialog-title').textContent = article ? 'Edit article' : 'New article';

    if (article) {
      $('#news-title').value = article.title || '';
      $('#news-category').value = article.category || '';
      $('#news-date').value = article.publishedAt ? String(article.publishedAt).slice(0, 10) : todayISO();
      $('#news-summary').value = article.summary || '';
      $('#news-author').value = article.author || '';
      $('#news-image').value = article.image || '';
      $('#news-body').value = Array.isArray(article.body)
        ? article.body.join('\n\n')
        : String(article.body || '');
      $('#news-featured').checked = Boolean(article.featured);
    } else {
      $('#news-date').value = todayISO();
      $('#news-image').value = '';
      $('#news-featured').checked = false;
    }

    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    setTimeout(() => $('#news-title').focus(), 80);
  }

  function closeNewsDialog() {
    const dialog = $('#news-dialog');
    if (!dialog) return;
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    else dialog.removeAttribute('open');
  }

  async function handleNewsSubmit(event) {
    event.preventDefault();

    const id = $('#news-id').value;
    const payload = {
      title: $('#news-title').value,
      category: $('#news-category').value,
      summary: $('#news-summary').value,
      author: $('#news-author').value,
      image: $('#news-image').value,
      publishedAt: $('#news-date').value,
      body: $('#news-body').value,
      featured: $('#news-featured').checked
    };

    const status = $('#news-status');
    const save = $('#news-save');
    setStatus(status, '');
    setSubmitting(save, true, 'Saving…');

    try {
      const data = id
        ? await window.API.put(`/admin/news/${encodeURIComponent(id)}`, payload, true)
        : await window.API.post('/admin/news', payload, true);

      const saved = data.article;
      if (saved) {
        const index = state.news.findIndex((article) => article.id === saved.id);
        if (index >= 0) state.news[index] = saved;
        else state.news.unshift(saved);
      }

      renderNews();
      loadOverview(true);
      closeNewsDialog();
      toast(id ? 'Article updated.' : 'Article published.');
    } catch (error) {
      if (isExpired(error)) {
        signOut('Your session has expired. Please sign in again.');
        return;
      }
      const fieldError = error.errors ? Object.values(error.errors)[0] : '';
      const message = fieldError || error.message || 'Could not save the article.';
      setStatus(status, message, 'error');
      toast(message, 'error');
    } finally {
      setSubmitting(save, false);
    }
  }

  async function deleteNews(article) {
    const title = article.title || 'this article';
    if (!window.confirm(`Delete “${title}”? This cannot be undone.`)) return;

    try {
      await window.API.del(`/admin/news/${encodeURIComponent(article.id)}`, true);
      state.news = state.news.filter((row) => row.id !== article.id);
      renderNews();
      loadOverview(true);
      toast('Article deleted.');
    } catch (error) {
      handleError(error);
    }
  }

  /* ---------- Events ---------- */

  function bindEvents() {
    const loginForm = $('#login-form');
    if (loginForm) loginForm.addEventListener('submit', handleLogin);

    const passwordToggle = $('#password-toggle');
    if (passwordToggle) {
      passwordToggle.addEventListener('click', () => {
        const input = $('#password');
        const showing = input.type === 'text';
        input.type = showing ? 'password' : 'text';
        passwordToggle.textContent = showing ? 'Show' : 'Hide';
        passwordToggle.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
      });
    }

    const logout = $('#logout-btn');
    if (logout) logout.addEventListener('click', () => signOut());

    $$('.admin-nav-btn').forEach((button) => {
      button.addEventListener('click', () => setView(button.dataset.view));
    });

    $$('[data-goto]').forEach((button) => {
      button.addEventListener('click', () => setView(button.dataset.goto));
    });

    const appFilter = $('#application-filter');
    if (appFilter) {
      appFilter.addEventListener('change', () => {
        state.appFilter = appFilter.value;
        renderApplications();
      });
    }

    const msgFilter = $('#message-filter');
    if (msgFilter) {
      msgFilter.addEventListener('change', () => {
        state.msgFilter = msgFilter.value;
        renderMessages();
      });
    }

    const refresh = $('#refresh-btn');
    if (refresh) {
      refresh.addEventListener('click', async () => {
        refresh.classList.add('is-busy');
        refresh.disabled = true;
        await Promise.all([loadView(state.view), loadOverview(true)]);
        refresh.classList.remove('is-busy');
        refresh.disabled = false;
        toast('Data refreshed.');
      });
    }

    const newArticle = $('#new-article-btn');
    if (newArticle) newArticle.addEventListener('click', () => openNewsDialog(null));

    const newsForm = $('#news-form');
    if (newsForm) newsForm.addEventListener('submit', handleNewsSubmit);

    const cancelIds = ['#news-cancel', '#news-cancel-x'];
    cancelIds.forEach((selector) => {
      const button = $(selector);
      if (button) button.addEventListener('click', closeNewsDialog);
    });

    const newsDialog = $('#news-dialog');
    if (newsDialog) {
      newsDialog.addEventListener('click', (event) => {
        if (event.target === newsDialog) closeNewsDialog();
      });
    }
  }

  /* ---------- Boot ---------- */

  async function boot() {
    bindEvents();

    if (!window.API.isSignedIn()) {
      showLoginView();
      return;
    }

    try {
      const data = await window.API.me();
      state.user = data.user;
      enterApp();
    } catch (error) {
      window.API.clearToken();
      state.user = null;
      showLoginView(
        error && error.status === 401
          ? 'Your session has expired. Please sign in again.'
          : error && error.message
            ? error.message
            : 'Please sign in to continue.'
      );
    }
  }

  boot();
})();
