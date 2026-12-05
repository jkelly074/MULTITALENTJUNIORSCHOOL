/* News listing, search, filters and upcoming events */
(function () {
  'use strict';

  const grid = document.getElementById('news-grid');
  if (!grid) return;

  const featuredWrap = document.getElementById('featured-article');
  const filterBar = document.getElementById('news-filters');
  const searchInput = document.getElementById('news-search');
  const countEl = document.getElementById('news-count');
  const eventsList = document.getElementById('events-list');

  let articles = [];
  let activeCategory = 'All';

  function renderFeatured(article) {
    if (!featuredWrap || !article) return;
    featuredWrap.textContent = '';

    const wrap = document.createElement('article');
    wrap.className = 'featured-story';

    const media = document.createElement('div');
    media.className = 'featured-story-media';
    const img = document.createElement('img');
    img.src = article.image || '/assets/gallery/campus.svg';
    img.alt = '';
    media.appendChild(img);

    const copy = document.createElement('div');
    copy.className = 'featured-story-copy';
    const tag = document.createElement('span');
    tag.className = 'tag tag--gold';
    tag.textContent = 'Featured · ' + article.category;
    const heading = document.createElement('h2');
    heading.textContent = article.title;
    const summary = document.createElement('p');
    summary.textContent = article.summary;
    const meta = document.createElement('p');
    meta.className = 'news-meta';
    const time = document.createElement('time');
    time.dateTime = article.publishedAt;
    time.textContent = window.MTJS.formatDate(article.publishedAt, {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
    meta.append(time, document.createTextNode(' · By ' + (article.author || 'School Office')));

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn-secondary';
    button.textContent = 'Read the full story';
    button.addEventListener('click', () => window.MTJS.openArticle(article));

    copy.append(tag, heading, summary, meta, button);
    wrap.append(media, copy);
    featuredWrap.appendChild(wrap);
  }

  function renderFilters() {
    if (!filterBar) return;
    const categories = ['All', ...new Set(articles.map((article) => article.category))];
    filterBar.textContent = '';
    categories.forEach((category) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'filter-chip' + (category === activeCategory ? ' is-active' : '');
      button.textContent = category;
      button.setAttribute('aria-pressed', String(category === activeCategory));
      button.addEventListener('click', () => {
        activeCategory = category;
        filterBar.querySelectorAll('.filter-chip').forEach((chip) => {
          const active = chip === button;
          chip.classList.toggle('is-active', active);
          chip.setAttribute('aria-pressed', String(active));
        });
        renderGrid();
      });
      filterBar.appendChild(button);
    });
  }

  function filtered() {
    const query = (searchInput ? searchInput.value : '').trim().toLowerCase();
    return articles.filter((article) => {
      const inCategory = activeCategory === 'All' || article.category === activeCategory;
      const haystack = `${article.title} ${article.summary} ${article.category} ${article.author || ''}`.toLowerCase();
      return inCategory && (!query || haystack.includes(query));
    });
  }

  function renderGrid() {
    const list = filtered();
    grid.textContent = '';

    if (countEl) {
      countEl.textContent = `${list.length} ${list.length === 1 ? 'story' : 'stories'}`;
    }

    if (!list.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.style.gridColumn = '1 / -1';
      empty.innerHTML = '<h3>No stories found</h3><p>Try a different search or category.</p>';
      grid.appendChild(empty);
      return;
    }

    list.forEach((article) => {
      grid.appendChild(window.MTJS.buildNewsCard(article));
    });
  }

  function renderEvents(events) {
    if (!eventsList) return;
    eventsList.textContent = '';

    if (!events.length) {
      eventsList.appendChild(
        window.MTJS.el('p', 'form-note', 'No events have been scheduled yet.')
      );
      return;
    }

    events.slice(0, 5).forEach((eventItem) => {
      const date = new Date(eventItem.date);
      const row = document.createElement('div');
      row.className = 'event-item';

      const dateBox = document.createElement('div');
      dateBox.className = 'event-date';
      const day = document.createElement('strong');
      day.textContent = Number.isNaN(date.getTime()) ? '–' : String(date.getDate());
      const month = document.createElement('span');
      month.textContent = Number.isNaN(date.getTime())
        ? ''
        : date.toLocaleDateString('en-GB', { month: 'short' });
      dateBox.append(day, month);

      const info = document.createElement('div');
      info.className = 'event-info';
      const title = document.createElement('strong');
      title.textContent = eventItem.title;
      const meta = document.createElement('span');
      meta.textContent = [eventItem.time, eventItem.location].filter(Boolean).join(' · ');
      info.append(title, meta);

      row.append(dateBox, info);
      eventsList.appendChild(row);
    });
  }

  if (searchInput) {
    let timer;
    searchInput.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(renderGrid, 160);
    });
  }

  (async () => {
    let events = (window.FALLBACK && window.FALLBACK.events) || [];
    try {
      const data = await window.API.get('/events');
      if (Array.isArray(data.events)) events = data.events;
    } catch {
      /* fallback */
    }
    renderEvents(events);

    try {
      const data = await window.API.get('/news');
      if (Array.isArray(data.news) && data.news.length) articles = data.news;
      else throw new Error('empty');
    } catch {
      articles = (window.FALLBACK && window.FALLBACK.news) || [];
    }

    const featured = articles.find((article) => article.featured) || articles[0];
    renderFeatured(featured);
    renderFilters();
    renderGrid();

    const params = new URLSearchParams(window.location.search);
    const wanted = params.get('id');
    if (wanted) {
      const article = articles.find((row) => row.id === wanted || row.id === params.get('article'));
      if (article) setTimeout(() => window.MTJS.openArticle(article), 250);
    }
  })();
})();
