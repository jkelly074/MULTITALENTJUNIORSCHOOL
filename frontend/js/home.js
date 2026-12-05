/* Home page: latest news from the API */
(function () {
  'use strict';

  const grid = document.getElementById('home-news-grid');
  if (!grid) return;

  function render(list) {
    grid.textContent = '';
    const items = list.slice(0, 3);
    if (!items.length) {
      grid.innerHTML = '<div class="empty-state"><h3>No news yet</h3><p>Please check back soon.</p></div>';
      return;
    }
    items.forEach((article, index) => {
      const card = window.MTJS.buildNewsCard(article);
      card.classList.add('reveal');
      if (index === 1) card.classList.add('reveal-delay-1');
      if (index === 2) card.classList.add('reveal-delay-2');
      grid.appendChild(card);
    });
  }

  (async () => {
    let articles = (window.FALLBACK && window.FALLBACK.news) || [];
    try {
      const data = await window.API.get('/news?limit=3');
      if (Array.isArray(data.news) && data.news.length) articles = data.news;
    } catch {
      /* use fallback content */
    }
    render(articles);
  })();
})();
