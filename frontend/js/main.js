/* Site-wide interactions and helpers */
(function () {
  'use strict';

  const doc = document;
  doc.documentElement.classList.add('js');

  /* ---------- Helpers ---------- */

  function el(tag, className, text) {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function formatDate(value, options) {
    const date = value ? new Date(value) : new Date();
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString('en-GB', options || {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  }

  function formatDateTime(value) {
    const date = value ? new Date(value) : new Date();
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  const ICONS = {
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>'
  };

  function toast(message, type = 'success') {
    let stack = doc.querySelector('.toast-stack');
    if (!stack) {
      stack = el('div', 'toast-stack');
      stack.setAttribute('aria-live', 'polite');
      doc.body.appendChild(stack);
    }
    const node = el('div', `toast toast--${type}`);
    const icon = el('span');
    icon.innerHTML = type === 'error' ? ICONS.alert : ICONS.check;
    node.appendChild(icon);
    node.appendChild(el('span', '', message));
    stack.appendChild(node);

    setTimeout(() => {
      node.classList.add('is-leaving');
      setTimeout(() => node.remove(), 260);
    }, 4500);
  }

  /* ---------- Header / nav / scroll ---------- */

  const header = doc.getElementById('site-header');
  const navToggle = doc.querySelector('.nav-toggle');
  const nav = doc.getElementById('primary-nav');

  function closeNav() {
    if (!navToggle) return;
    navToggle.setAttribute('aria-expanded', 'false');
    doc.body.classList.remove('nav-open');
  }

  if (navToggle && nav) {
    navToggle.addEventListener('click', () => {
      const open = navToggle.getAttribute('aria-expanded') === 'true';
      navToggle.setAttribute('aria-expanded', open ? 'false' : 'true');
      doc.body.classList.toggle('nav-open', !open);
    });

    nav.addEventListener('click', (event) => {
      if (event.target.closest('a')) closeNav();
    });

    doc.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeNav();
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 940) closeNav();
    });
  }

  const page = doc.body.dataset.page;
  if (page) {
    doc.querySelectorAll('[data-nav]').forEach((link) => {
      if (link.dataset.nav === page) link.setAttribute('aria-current', 'page');
    });
  }

  const backToTop = doc.querySelector('.back-to-top');

  function onScroll() {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 10);
    if (backToTop) backToTop.classList.toggle('is-visible', window.scrollY > 500);
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (backToTop) {
    backToTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* ---------- Reveal on scroll ---------- */

  const revealNodes = doc.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && revealNodes.length) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
    );
    revealNodes.forEach((node) => observer.observe(node));
  } else {
    revealNodes.forEach((node) => node.classList.add('is-visible'));
  }

  /* ---------- Counters ---------- */

  const counters = doc.querySelectorAll('[data-count]');
  if (counters.length) {
    const animate = (node) => {
      const target = Number(node.dataset.count);
      const suffix = node.dataset.suffix || '';
      if (!Number.isFinite(target)) return;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce) {
        node.textContent = `${target}${suffix}`;
        return;
      }
      const duration = 1200;
      const start = performance.now();
      const step = (now) => {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        node.textContent = `${Math.round(target * eased)}${suffix}`;
        if (progress < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };

    if ('IntersectionObserver' in window) {
      const counterObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              animate(entry.target);
              counterObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.4 }
      );
      counters.forEach((node) => counterObserver.observe(node));
    } else {
      counters.forEach(animate);
    }
  }

  /* ---------- Footer year ---------- */

  doc.querySelectorAll('[data-year]').forEach((node) => {
    node.textContent = new Date().getFullYear();
  });

  /* ---------- News cards & article dialog ---------- */

  function categoryTone(category) {
    if (category === 'Sports') return 'tag tag--coral';
    if (category === 'Arts & Culture' || category === 'Announcements') return 'tag tag--gold';
    return 'tag';
  }

  function buildNewsCard(article) {
    const card = el('article', 'news-card');
    const media = el('a', 'news-card-media');
    media.href = '/news';
    media.setAttribute('aria-label', `Read: ${article.title}`);

    const img = el('img');
    img.src = article.image || '/assets/gallery/campus.svg';
    img.alt = '';
    img.loading = 'lazy';
    media.appendChild(img);

    const body = el('div', 'news-card-body');
    const meta = el('p', 'news-meta');
    meta.appendChild(el('span', categoryTone(article.category), article.category));
    const time = el('time', '', formatDate(article.publishedAt));
    time.dateTime = article.publishedAt || '';
    meta.appendChild(time);

    const heading = el('h3');
    const titleLink = el('a', '', article.title);
    titleLink.href = '/news';
    heading.appendChild(titleLink);

    const summary = el('p', 'news-summary', article.summary);

    const more = el('a', 'text-link news-more', 'Read story');
    more.href = '/news';
    more.innerHTML += ' <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

    body.append(meta, heading, summary, more);
    card.append(media, body);

    const open = (event) => {
      event.preventDefault();
      openArticle(article);
    };
    media.addEventListener('click', open);
    titleLink.addEventListener('click', open);
    more.addEventListener('click', open);

    return card;
  }

  function openArticle(article) {
    let dialog = doc.getElementById('article-dialog');
    if (!dialog) {
      dialog = doc.createElement('dialog');
      dialog.id = 'article-dialog';
      dialog.className = 'dialog--article';
      doc.body.appendChild(dialog);
      dialog.addEventListener('close', () => doc.body.classList.remove('modal-open'));
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog) dialog.close();
      });
    }

    dialog.textContent = '';

    const close = el('button', 'dialog-close');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close article');
    close.innerHTML = ICONS.close;
    close.addEventListener('click', () => dialog.close());

    const img = el('img', 'dialog-article-img');
    img.src = article.image || '/assets/gallery/campus.svg';
    img.alt = '';

    const body = el('div', 'dialog-article-body');
    const meta = el('div', 'article-meta');
    meta.appendChild(el('span', categoryTone(article.category), article.category));
    const time = el('time', '', formatDate(article.publishedAt, {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }));
    time.dateTime = article.publishedAt || '';
    meta.appendChild(time);
    meta.appendChild(el('span', '', `By ${article.author || 'School Office'}`));
    if (article.readMinutes) meta.appendChild(el('span', '', `${article.readMinutes} min read`));

    const heading = el('h2', '', article.title);
    const content = el('div', 'article-body');
    const paragraphs = Array.isArray(article.body)
      ? article.body
      : String(article.body || '').split(/\n\s*\n/);
    paragraphs.forEach((paragraph) => {
      if (String(paragraph).trim()) content.appendChild(el('p', '', String(paragraph).trim()));
    });

    const footer = el('div', 'dialog-footer');
    footer.appendChild(el('span', 'form-note', 'Multitalent Junior School Iganga · School Office'));
    const closeBtn = el('button', 'btn btn-secondary', 'Close article');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', () => dialog.close());
    footer.appendChild(closeBtn);

    body.append(meta, heading, content, footer);
    dialog.append(close, img, body);

    doc.body.classList.add('modal-open');
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    dialog.scrollTop = 0;
  }

  /* ---------- Exports ---------- */

  window.MTJS = {
    el,
    formatDate,
    formatDateTime,
    toast,
    buildNewsCard,
    openArticle,
    categoryTone,
    ICONS
  };
})();
