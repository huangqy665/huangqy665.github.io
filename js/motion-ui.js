/* Shared Motion UI controller for Icarus. The existing navigation, search,
 * article markup and About controller remain authoritative. */
(() => {
  'use strict';
  const KEY = 'MogicMotionUI';
  if (window[KEY] || typeof window.Motion?.animate !== 'function') return;
  const M = window.Motion;
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const ease = [.2, .8, .2, 1];
  let page = null, routeHandle = null, routeGeneration = 0;
  let routeRail, readRail;
  let first = true;

  const select = (selector, root = document) => [...root.querySelectorAll(selector)];
  function rail(name) {
    const node = document.createElement('div');
    node.className = name;
    node.setAttribute('aria-hidden', 'true');
    node.append(document.createElement('i'));
    document.body.append(node);
    return node;
  }
  function stopRoute() {
    routeGeneration++;
    try { routeHandle?.stop(); } catch {}
    routeHandle = null;
    if (routeRail) {
      routeRail.style.opacity = '0';
      routeRail.firstElementChild.style.transform = 'scaleX(0)';
    }
  }
  function routeStart() {
    if (!routeRail || preference.matches) return;
    stopRoute();
    routeRail.style.opacity = '1';
    try {
      routeHandle = M.animate(routeRail.firstElementChild, { transform: ['scaleX(.04)', 'scaleX(.83)'] },
        { duration: 1.7, ease: [.12,.76,.26,1] });
    } catch { stopRoute(); }
  }
  function routeEnd() {
    if (!routeRail || routeRail.style.opacity !== '1' || preference.matches) { stopRoute(); return; }
    const generation = ++routeGeneration;
    try {
      routeHandle?.stop();
      routeHandle = M.animate(routeRail.firstElementChild, { transform: 'scaleX(1)' }, { duration: .18, ease });
      routeHandle.then(() => {
        if (generation !== routeGeneration) return;
        routeHandle = M.animate(routeRail, { opacity: 0 }, { duration: .2 });
        routeHandle.then(() => { if (generation === routeGeneration) stopRoute(); });
      });
    } catch { stopRoute(); }
  }

  function mount(columns, initial) {
    const animations = new Map(), cleanups = [], floats = new Map();
    const seen = new WeakSet();
    let disposed = false;

    function effect(node, values, options) {
      if (!node || disposed || preference.matches) return;
      animations.get(node)?.cancel();
      const saved = Object.keys(values).map(prop => [prop, node.style.getPropertyValue(prop), node.style.getPropertyPriority(prop)]);
      let handle, finished = false;
      function restore() {
        if (finished) return;
        finished = true;
        if (animations.get(node)?.cancel === cancel) animations.delete(node);
        for (const [prop, value, priority] of saved) {
          if (value) node.style.setProperty(prop, value, priority);
          else node.style.removeProperty(prop);
        }
      }
      function cancel() {
        try { handle?.cancel(); } finally { restore(); }
      }
      try {
        handle = M.animate(node, values, options);
        animations.set(node, { cancel });
        handle.then(restore, restore);
      } catch { restore(); }
    }
    function reveal(node, delay = 0, distance = 20) {
      if (seen.has(node) || !node.isConnected) return;
      seen.add(node);
      effect(node, { opacity: [.30, 1], transform: ['translateY(' + distance + 'px)', 'translateY(0px)'] },
        { duration: .55, delay, ease });
    }
    function observe(nodes, distance) {
      if (!nodes.length) return;
      if (typeof M.inView !== 'function') { nodes.slice(0, 6).forEach((node, i) => reveal(node, i * .05, distance)); return; }
      const order = new Map(nodes.map((n,i) => [n,i]));
      try {
        cleanups.push(M.inView(nodes, node => reveal(node, Math.min((order.get(node) || 0) * .045, .18), distance),
          { amount: 'some', margin: '0px 0px -24px 0px' }));
      } catch { nodes.slice(0, 6).forEach((node, i) => reveal(node, i * .05, distance)); }
    }

    if (!preference.matches) {
      // Only animate article/side cards and archive rows, not their layout parents.
      // Avoid animating the About card, whose own animation controller owns it.
      const cards = select('.column-main > .card, .column-main > .pagination, .column-main > .post-navigation, .column-left > .card, .column-right > .card, .column-right-shadow > .card', columns)
        .filter(node => !node.querySelector('.mogic-about'));
      if (!location.hash) {
        observe(cards, 24);
        observe(select('.column-main .timeline > .media, .column-main .timeline .media', columns), 10);
        if (initial) {
          const nav = select('.navbar-main .navbar-logo, .navbar-main .navbar-end > .navbar-item');
          nav.forEach((node,i) => effect(node, { opacity: [.35,1], transform: ['translateY(-8px)','translateY(0px)'] },
            { duration: .36, delay: Math.min(i * .05,.16), ease }));
        }
      }
      // Spring hover uses the independent CSS translate property. It doesn't
      // fight an in-flight reveal animation of the transform property.
      const listCards = cards.filter(node => node.matches('.widget') ||
        node.querySelector('article[role="article"] > p.title a, .timeline'));
      listCards.forEach(node => node.classList.add('motion-ui-hover'));
      if (finePointer.matches && typeof M.hover === 'function') {
        try { cleanups.push(M.hover(listCards, node => {
          const move = y => {
            if (disposed || preference.matches) return;
            try {
              floats.get(node)?.stop();
              floats.set(node, M.animate(node, { '--motion-lift': y + 'px' },
                { type: 'spring', stiffness: 430, damping: 27, mass: .75 }));
            } catch {}
          };
          move(-3);
          return () => move(0);
        })); } catch {}
      }

      // Article reading progress is driven by actual scroll, with no timer
      // or additional interception of wheel/touch events.
      const article = columns.querySelector('.column-main article[role="article"] > h1.title')?.closest('article');
      if (article && !article.querySelector('.mogic-about') && typeof M.scroll === 'function') {
        try {
          readRail.style.opacity = '1';
          cleanups.push(M.scroll(progress => {
          if (!Number.isFinite(progress)) return;
          readRail.firstElementChild.style.transform = 'scaleX(' + Math.max(0, Math.min(1, progress)) + ')';
          }));
        } catch { readRail.style.opacity = '0'; }
      }
      // Use the existing open/close state of Icarus, not new click handlers.
      const search = document.querySelector('.searchbox');
      const nav = document.querySelector('.navbar-main');
      if (typeof MutationObserver === 'function') {
        if (search) {
          let opened = search.classList.contains('show');
          const animation = () => effect(search.querySelector('.searchbox-container'),
            { opacity: [.3,1], transform: ['translateY(-10px) scale(.98)', 'translateY(0px) scale(1)'] },
            { duration: .27, ease });
          if (opened) animation();
          const observer = new MutationObserver(() => {
            const next = search.classList.contains('show');
            if (next && !opened) animation();
            opened = next;
          });
          observer.observe(search, { attributes: true, attributeFilter: ['class'] });
          cleanups.push(() => observer.disconnect());
        }
        if (nav) {
          let opened = nav.classList.contains('is-open');
          const observer = new MutationObserver(() => {
            const next = nav.classList.contains('is-open');
            if (next && !opened) effect(nav.querySelector('.navbar-menu'), { opacity: [.3, 1] }, { duration: .22, ease });
            opened = next;
          });
          observer.observe(nav, { attributes: true, attributeFilter: ['class'] });
          cleanups.push(() => observer.disconnect());
        }
      }
    }
    return {
      columns,
      dispose() {
        disposed = true;
        cleanups.forEach(fn => { try { fn(); } catch {} });
        [...animations.values()].forEach(a => a.cancel());
        floats.forEach((handle, node) => {
          try { handle.stop(); } catch {}
          node.style.removeProperty('--motion-lift');
        });
        select('.motion-ui-hover', columns).forEach(node => node.classList.remove('motion-ui-hover'));
        readRail.style.opacity = '0';
        readRail.firstElementChild.style.transform = 'scaleX(0)';
      }
    };
  }
  function refresh(force = false) {
    const columns = document.querySelector('body > .section > .container > .columns');
    if (!columns || (page?.columns === columns && !force)) return;
    page?.dispose();
    page = mount(columns, first);
    first = false;
  }
  function init() {
    if (routeRail) return;
    routeRail = rail('motion-ui-route-rail');
    readRail = rail('motion-ui-read-rail');
    refresh();
    document.addEventListener('pjax:send', routeStart);
    document.addEventListener('pjax:complete', () => { routeEnd(); refresh(true); });
    document.addEventListener('pjax:error', stopRoute);
    preference.addEventListener?.('change', () => {
      if (preference.matches) stopRoute();
      refresh(true);
    });
  }
  window[KEY] = { refresh };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
