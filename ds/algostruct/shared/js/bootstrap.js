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
        el('a', { className: 'nav-pill', href: item.href, textContent: item.shortLabel })
      )
    );

    const header = el('header', { className: 'app-header' }, [
      el('a', { className: 'brand-link', href: 'index.html', textContent: 'AlgoStruct Studio' }),
      nav,
      el('div', { className: 'header-actions' }, [themeBtn])
    ]);

    const cards = el(
      'section',
      { 'aria-label': 'Available Visualizers', className: 'hub-grid' },
      catalog.map(item =>
        el('a', { className: 'hub-card', href: item.href }, [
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

    const note = el('section', { className: 'hub-note' }, [
      el('h3', { textContent: 'Zero-Build Multi-Page Architecture' }),
      el('p', {}, [
        'Each visualizer runs directly from its standalone HTML entry point using shared scripts in ',
        el('code', { textContent: 'shared/' }),
        ' and domain modules in ',
        el('code', { textContent: 'apps/<name>/' }),
        '. Open any ',
        el('code', { textContent: '*.html' }),
        ' file locally or host the repository statically on GitHub Pages without Node.js.'
      ])
    ]);

    const shell = el('div', { className: 'hub-shell' }, [
      header,
      el('main', { className: 'hub-main' }, [
        el('section', { className: 'hub-hero' }, [
          el('h1', { textContent: 'AlgoStruct Studio' }),
          el('p', {
            textContent:
              'Interactive data-structure and C-style pointer visualizers sharing a unified scene engine, step-by-step playback bar, camera navigation, and theme system.'
          })
        ]),
        cards,
        note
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
