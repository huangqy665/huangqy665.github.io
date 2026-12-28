/* About-only portfolio animation. Motion 15.0.3, with native fallback. */
(() => {
  'use strict';
  const KEY = 'MogicAboutAnimation';
  if (window[KEY]) {
    window[KEY].scan();
    return;
  }
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let controller = null;

  function element(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  }

  function mount(root) {
    const zh = root.dataset.aboutLanguage === 'zh-CN';
    const engine = typeof window.Motion?.animate === 'function' ? window.Motion : null;
    if (engine) root.dataset.animationEngine = 'motion';
    const name = root.querySelector('.about-hero h1')?.textContent.trim().replace(/\s+/g, ' ') || 'Mogic';
    const projectCount = root.querySelectorAll('.about-project').length;
    const teamCount = root.querySelectorAll('.about-list li').length;
    const key = 'mogic-about-animated-v2:' + root.dataset.aboutLanguage;
    const copy = zh ? {
      title: 'MOGIC / PROFILE TERMINAL', skip: '跳过动画', replay: '重播动画', running: '加载中', ready: '就绪',
      label: '个人主页启动动画',
      lines: [
        ['➜', './profile --lang zh-CN', 'command'],
        ['[OK]', '读取身份：' + name, 'success'],
        ['[OK]', '载入个人项目经历 ' + projectCount + ' 项 / 团队项目经历 ' + teamCount + ' 项', 'success'],
        ['[OK]', '研究方向与经历已就绪', 'success']
      ]
    } : {
      title: 'MOGIC / PROFILE TERMINAL', skip: 'Skip animation', replay: 'Replay animation', running: 'Loading', ready: 'Ready',
      label: 'Portfolio introduction animation',
      lines: [
        ['➜', './profile --lang en', 'command'],
        ['[OK]', 'Identity: ' + name, 'success'],
        ['[OK]', 'Loaded ' + projectCount + ' personal / ' + teamCount + ' collaborative projects', 'success'],
        ['[OK]', 'Research and experience ready', 'success']
      ]
    };
    const terminal = element('section', 'about-terminal');
    terminal.setAttribute('aria-label', copy.label);
    const bar = element('div', 'about-terminal-bar');
    const title = element('div', 'about-terminal-title');
    const dots = element('span', 'about-terminal-dots');
    dots.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 3; i++) dots.append(element('i'));
    title.append(dots, element('span', '', copy.title));
    const actions = element('div', 'about-terminal-actions');
    const status = element('span', 'about-terminal-status', copy.ready);
    status.setAttribute('role', 'status');
    const button = element('button', 'about-terminal-button', copy.replay);
    button.type = 'button';
    actions.append(status, button);
    bar.append(title, actions);
    const log = element('div', 'about-terminal-log');
    log.setAttribute('aria-hidden', 'true');
    const rows = copy.lines.map(([prefix, text, tone]) => {
      const row = element('div', 'about-terminal-row');
      row.dataset.tone = tone;
      const pre = element('span', 'about-terminal-prefix', prefix);
      const body = element('span', '', '');
      row.append(pre, body);
      log.append(row);
      return { row, pre, body, text, chars: Array.from(text) };
    });
    terminal.append(bar, log);
    root.prepend(terminal);

    let frame = 0, stopVisibility = null, running = false, disposed = false;
    let stopHover = null, stopScroll = null;
    const animations = new Set(), hoverAnimations = new Map();
    const timeline = root.querySelector('.about-timeline');
    const ease = [.2, .8, .2, 1];

    function cancelAnimations() {
      if (stopVisibility) stopVisibility();
      stopVisibility = null;
      for (const cancel of [...animations]) cancel();
      animations.clear();
    }
    // Motion owns the interpolation; snapshots restore transient inline styles
    // on completion/skip/navigation. Native Web Animations is the fallback.
    function animate(node, frames, options) {
      if (!node || motion.matches || disposed) return;
      const props = Object.keys(frames[0]);
      const old = props.map(prop => [prop, node.style.getPropertyValue(prop), node.style.getPropertyPriority(prop)]);
      let handle, finished = false;
      function restore() {
        if (finished) return;
        finished = true;
        animations.delete(cancel);
        for (const [prop, value, priority] of old) {
          if (value) node.style.setProperty(prop, value, priority);
          else node.style.removeProperty(prop);
        }
      }
      function cancel() {
        try { handle?.cancel(); } finally { restore(); }
      }
      try {
        if (engine) {
          const values = Object.fromEntries(props.map(prop => [prop, frames.map(key => key[prop])]));
          handle = engine.animate(node, values, {
            duration: options.duration / 1000,
            delay: (options.delay || 0) / 1000,
            ease,
          });
          animations.add(cancel);
          handle.then(restore, restore);
          return;
        }
      } catch { /* Leave static content readable if the optional engine fails. */ }
      if (typeof node.animate !== 'function') { restore(); return; }
      handle = node.animate(frames, options);
      animations.add(cancel);
      handle.onfinish = restore;
      handle.oncancel = restore;
    }
    function reveal(node, delay = 0, offset = 22) {
      animate(node,
        [{ opacity: .18, transform: 'translateY(' + offset + 'px)' }, { opacity: 1, transform: 'translateY(0px)' }],
        { duration: 620, delay, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
    }
    function phaseReveal() {
      const nodes = [...root.querySelectorAll('.about-kicker, .about-identity h1, .about-lead, .about-intro, .about-links')];
      const stagger = engine?.stagger?.(.095, { startDelay: .10 });
      nodes.forEach((node, i) => reveal(node, stagger ? stagger(i, nodes.length) * 1000 : 100 + 95 * i));
      animate(root.querySelector('.about-portrait'),
        [{ opacity: .25, transform: 'translateY(16px) scale(.93)' }, { opacity: 1, transform: 'translateY(0px) scale(1)' }],
        { duration: 820, delay: 220, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
    }
    function watchSections() {
      if (motion.matches || disposed) return;
      const nodes = [...root.querySelectorAll('.about-section-title, .about-project, .about-list li, .about-timeline li, .about-tags')];
      const show = node => {
        reveal(node, 0, 25);
        [...node.querySelectorAll('.about-flow > span, .about-flow > b')].forEach((part, i) =>
          animate(part,
            [{ opacity: .18, transform: 'translateX(-11px)' }, { opacity: 1, transform: 'translateX(0px)' }],
            { duration: 440, delay: 200 + i * 95, fill: 'backwards', easing: 'ease-out' }));
        if (node.matches('.about-tags')) {
          [...node.children].forEach((tag, i) => reveal(tag, 105 + i * 70, 10));
        }
      };
      if (engine?.inView) {
        try { stopVisibility = engine.inView(nodes, show, { amount: .12 }); return; } catch {}
      }
      if (!('IntersectionObserver' in window)) return;
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer.unobserve(entry.target);
          show(entry.target);
        }
      }, { threshold: .12 });
      nodes.forEach(node => observer.observe(node));
      stopVisibility = () => observer.disconnect();
    }
    function stopInteractions() {
      stopHover?.();
      stopScroll?.();
      stopHover = stopScroll = null;
      for (const [node, handle] of hoverAnimations) {
        handle.stop();
        node.style.removeProperty('transform');
      }
      hoverAnimations.clear();
      if (timeline) {
        timeline.classList.remove('about-motion-timeline');
        timeline.style.removeProperty('--about-track-progress');
      }
    }
    function setupInteractions() {
      if (!engine || motion.matches || disposed) return;
      stopInteractions();
      // A small physical spring accents card focus without moving its layout.
      if (engine.hover) {
        stopHover = engine.hover([...root.querySelectorAll('.about-project')], card => {
          const index = card.querySelector('.about-project-index');
          if (!index) return;
          const move = x => {
            if (disposed || motion.matches) return;
            hoverAnimations.get(index)?.stop();
            hoverAnimations.set(index, engine.animate(index,
              { transform: 'translateX(' + x + 'px)' },
              { type: 'spring', stiffness: 480, damping: 27, mass: .7 }));
          };
          move(8);
          return () => move(0);
        });
      }
      // The progress rail tracks scroll rather than elapsed animation time.
      if (timeline && engine.scroll) {
        timeline.classList.add('about-motion-timeline');
        stopScroll = engine.scroll(progress => {
          timeline.style.setProperty('--about-track-progress', String(Math.min(1, Math.max(0, progress))));
        }, { target: timeline, offset: ['start 0.85', 'end 0.45'] });
      }
    }
    function markSeen() { try { sessionStorage.setItem(key, '1'); } catch {} }
    function finish(stopEffects) {
      cancelAnimationFrame(frame);
      frame = 0;
      running = false;
      rows.forEach(({ row, pre, body, text }) => {
        pre.style.visibility = '';
        body.textContent = text;
        row.removeAttribute('data-current');
      });
      terminal.dataset.state = 'ready';
      button.textContent = copy.replay;
      status.textContent = copy.ready;
      if (stopEffects) cancelAnimations();
      if (motion.matches) stopInteractions();
      markSeen();
    }
    function play() {
      if (disposed) return;
      cancelAnimationFrame(frame);
      cancelAnimations();
      if (motion.matches) { finish(true); return; }
      running = true;
      status.textContent = copy.running;
      button.textContent = copy.skip;
      terminal.dataset.state = 'running';
      rows.forEach(({ row, pre, body }) => { pre.style.visibility = 'hidden'; body.textContent = ''; row.removeAttribute('data-current'); });
      phaseReveal();
      watchSections();
      const durations = rows.map(row => Math.max(390, row.chars.length * 22));
      const starts = durations.map((_, i) => durations.slice(0, i).reduce((a, b) => a + b + 130, 180));
      const end = starts[starts.length - 1] + durations[durations.length - 1];
      let zero;
      function tick(now) {
        if (disposed || !root.isConnected) { dispose(); return; }
        zero ??= now;
        const t = now - zero;
        rows.forEach(({ row, pre, body, chars }, i) => {
          if (t >= starts[i]) pre.style.visibility = '';
          const fraction = Math.min(1, Math.max(0, (t - starts[i]) / durations[i]));
          const value = chars.slice(0, Math.floor(chars.length * fraction)).join('');
          if (body.textContent !== value) body.textContent = value;
          if (t >= starts[i] && t < starts[i] + durations[i]) row.dataset.current = 'true';
          else row.removeAttribute('data-current');
        });
        if (t < end) frame = requestAnimationFrame(tick);
        else finish(false);
      }
      frame = requestAnimationFrame(tick);
    }
    function dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(frame);
      cancelAnimations();
      stopInteractions();
    }
    button.addEventListener('click', () => running ? finish(true) : play());
    let seen = false;
    try { seen = sessionStorage.getItem(key) === '1'; } catch {}
    if (seen || motion.matches || location.hash) finish(true);
    else play();
    setupInteractions();
    return { root, dispose, finish, setupInteractions };
  }

  function scan() {
    const root = document.querySelector('.mogic-about[data-about-language]');
    if (controller && controller.root !== root) {
      controller.dispose();
      controller = null;
    }
    if (root && !controller) controller = mount(root);
  }

  window[KEY] = { scan };
  document.addEventListener('pjax:complete', scan);
  if (typeof motion.addEventListener === 'function') {
    motion.addEventListener('change', event => { if (!controller) return; if (event.matches) controller.finish(true); else controller.setupInteractions(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan, { once: true });
  else scan();
})();
