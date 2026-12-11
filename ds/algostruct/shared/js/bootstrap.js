(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const ui = (AlgoStruct.ui = AlgoStruct.ui || {});

  AlgoStruct.bootstrapApp = function bootstrapApp(appId, rootEl = document.getElementById('app')) {
    const plugin = AlgoStruct.getApp(appId);
    if (!plugin || !rootEl) return null;
    const mounted = ui.mountWorkspace(rootEl, plugin);
    const cleanup = () => mounted?.destroy?.();
    root.addEventListener('beforeunload', cleanup, { once: true });
    return mounted;
  };

  AlgoStruct.bootstrapHub = function bootstrapHub(rootEl = document.getElementById('app')) {
    if (!rootEl) return;
    let isDark = ui.readSavedTheme();
    document.documentElement.classList.toggle('dark', isDark);

    const el = ui.el;
    const themeIconHost = el('span', { style: 'display:inline-flex;align-items:center' });
    const themeLabel = el('span', { textContent: isDark ? 'Light' : 'Dark' });
    const themeBtn = el('button', { type: 'button', className: 'icon-btn' }, [themeIconHost, themeLabel]);

    const syncThemeUi = () => {
      document.documentElement.classList.toggle('dark', isDark);
      themeIconHost.innerHTML = '';
      themeIconHost.appendChild(ui.createIcon(isDark ? 'sun' : 'moon', 'icon-svg'));
      themeLabel.textContent = isDark ? 'Light' : 'Dark';
      themeBtn.setAttribute('aria-label', isDark ? 'Switch to light theme' : 'Switch to dark theme');
      themeBtn.title = isDark ? 'Switch to light theme' : 'Switch to dark theme';
    };
    syncThemeUi();

    themeBtn.addEventListener('click', () => {
      isDark = !isDark;
      ui.saveTheme(isDark);
      syncThemeUi();
    });

    const catalog = AlgoStruct.CATALOG || [];
    const nav = el(
      'nav',
      { 'aria-label': 'Data Structure Modules', className: 'app-nav' },
      catalog.map(item =>
        el('a', {
          className: 'nav-pill',
          href: item.href,
          title: item.fullTitle || item.shortLabel,
          textContent: item.shortLabel
        })
      )
    );

    const header = el('header', { className: 'app-header' }, [
      el('a', { className: 'brand-link', href: 'index.html', title: 'AlgoStruct Studio Home', textContent: 'AlgoStruct Studio' }),
      nav,
      el('div', { className: 'header-actions' }, [themeBtn])
    ]);

    const cards = el(
      'section',
      { 'aria-label': 'Available Visualizers', className: 'hub-grid' },
      catalog.map(item =>
        el('a', { className: 'hub-card', href: item.href, title: `Open ${item.fullTitle || item.shortLabel}` }, [
          el('div', {}, [
            el('span', { className: 'hub-card-tag', textContent: item.href }),
            el('h2', { textContent: item.shortLabel }),
            el('p', { textContent: item.subtitle })
          ]),
          el('div', { className: 'hub-card-footer' }, [
            el('span', { textContent: `Open ${item.shortLabel}` }),
            ui.createIcon('arrowRight', 'icon-svg')
          ])
        ])
      )
    );

    const shell = el('div', { className: 'hub-shell' }, [
      header,
      el('main', { className: 'hub-main' }, [
        el('section', { className: 'hub-hero' }, [
          el('h1', { textContent: 'AlgoStruct Studio' }),
          el('p', {
            textContent:
              'Explore 33 interactive visualizers covering C pointer & array implementations, generic linear ADTs, priority queues, heaps, search trees, hash tables, undirected graphs, graph algorithms, and Union-Find.'
          })
        ]),
        cards
      ])
    ]);

    rootEl.innerHTML = '';
    rootEl.appendChild(shell);
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
      const appId = document.body?.dataset?.app;
      const pageKind = document.body?.dataset?.page;
      if (appId) {
        AlgoStruct.bootstrapApp(appId);
      } else if (pageKind === 'hub') {
        AlgoStruct.bootstrapHub();
      }
    });
  }
})(globalThis);
