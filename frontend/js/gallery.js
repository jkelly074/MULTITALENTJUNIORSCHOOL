/* Gallery filtering and lightbox */
(function () {
  'use strict';

  const grid = document.getElementById('gallery-grid');
  if (!grid) return;

  const filterBar = document.getElementById('gallery-filters');
  const countEl = document.getElementById('gallery-count');
  const dialog = document.getElementById('lightbox');
  const dialogImg = document.getElementById('lightbox-img');
  const dialogTitle = document.getElementById('lightbox-title');
  const dialogCategory = document.getElementById('lightbox-category');
  const prevBtn = document.getElementById('lightbox-prev');
  const nextBtn = document.getElementById('lightbox-next');
  const closeBtns = dialog ? dialog.querySelectorAll('[data-lightbox-close]') : [];

  let items = [];
  let visible = [];
  let activeCategory = 'All';
  let currentIndex = 0;

  function renderFilters() {
    if (!filterBar) return;
    const categories = ['All', ...new Set(items.map((item) => item.category))];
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

  function renderGrid() {
    visible = items.filter(
      (item) => activeCategory === 'All' || item.category === activeCategory
    );
    grid.textContent = '';

    if (countEl) {
      countEl.textContent = `${visible.length} ${visible.length === 1 ? 'photo' : 'photos'}`;
    }

    if (!visible.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.style.gridColumn = '1 / -1';
      empty.innerHTML = '<h3>Nothing here yet</h3><p>Try another category or check back soon.</p>';
      grid.appendChild(empty);
      return;
    }

    visible.forEach((item, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'gallery-item reveal is-visible';
      button.setAttribute('aria-label', `View larger: ${item.title}`);

      const img = document.createElement('img');
      img.src = item.image;
      img.alt = item.alt || item.title;
      img.loading = 'lazy';

      const caption = document.createElement('span');
      caption.className = 'gallery-item-caption';
      const small = document.createElement('small');
      small.textContent = item.category;
      const strong = document.createElement('strong');
      strong.textContent = item.title;
      caption.append(small, strong);

      button.append(img, caption);
      button.addEventListener('click', () => openLightbox(index));
      grid.appendChild(button);
    });
  }

  function openLightbox(index) {
    if (!dialog || !visible.length) return;
    currentIndex = index;
    updateLightbox();
    document.body.classList.add('modal-open');
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  function updateLightbox() {
    const item = visible[currentIndex];
    if (!item) return;
    dialogImg.src = item.image;
    dialogImg.alt = item.alt || item.title;
    dialogTitle.textContent = item.title;
    dialogCategory.textContent = `${item.category} · ${currentIndex + 1} of ${visible.length}`;
  }

  function step(direction) {
    if (!visible.length) return;
    currentIndex = (currentIndex + direction + visible.length) % visible.length;
    updateLightbox();
  }

  if (prevBtn) prevBtn.addEventListener('click', () => step(-1));
  if (nextBtn) nextBtn.addEventListener('click', () => step(1));
  closeBtns.forEach((button) => button.addEventListener('click', () => dialog.close()));

  if (dialog) {
    dialog.addEventListener('close', () => document.body.classList.remove('modal-open'));
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') step(-1);
      if (event.key === 'ArrowRight') step(1);
    });
  }

  (async () => {
    try {
      const data = await window.API.get('/gallery');
      if (Array.isArray(data.gallery) && data.gallery.length) items = data.gallery;
      else throw new Error('empty');
    } catch {
      items = (window.FALLBACK && window.FALLBACK.gallery) || [];
    }
    renderFilters();
    renderGrid();
  })();
})();
