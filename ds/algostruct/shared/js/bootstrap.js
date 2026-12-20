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
    const categories = AlgoStruct.CATALOG_CATEGORIES || [];
    const catById = new Map(categories.map(c => [c.id, c]));

    const switcher = ui.createAppSwitcher({
      currentId: null,
      triggerLabel: `All ${catalog.length} Structures`,
      showHomeLink: false
    });

    const header = el('header', { className: 'app-header' }, [
      el('div', { className: 'header-left' }, [
        el('a', { className: 'brand-link', href: 'index.html', title: 'AlgoStruct Studio Home', textContent: 'AlgoStruct Studio' }),
        el('span', { className: 'header-sep', 'aria-hidden': 'true', textContent: '/' }),
        switcher.element
      ]),
      el('div', { className: 'header-actions' }, [themeBtn])
    ]);

    let activeCategory = 'all';
    const filterButtons = [];

    const mkFilterBtn = (id, label, count) => {
      const btn = el(
        'button',
        {
          type: 'button',
          className: `hub-filter-btn${id === 'all' ? ' is-active' : ''}`,
          'aria-pressed': String(id === 'all'),
          onClick: () => {
            activeCategory = id;
            for (const entry of filterButtons) {
              const active = entry.id === activeCategory;
              entry.btn.classList.toggle('is-active', active);
              entry.btn.setAttribute('aria-pressed', String(active));
            }
            applyHubFilter();
          }
        },
        `${label} (${count})`
      );
      filterButtons.push({ id, btn });
      return btn;
    };

    const filterTabs = el('div', { className: 'hub-filter-tabs', role: 'group', 'aria-label': 'Filter by structure family' }, [
      mkFilterBtn('all', 'All', catalog.length),
      ...categories
        .map(cat => ({ cat, count: catalog.filter(item => item.category === cat.id).length }))
        .filter(g => g.count > 0)
        .map(g => mkFilterBtn(g.cat.id, g.cat.shortLabel || g.cat.label, g.count))
    ]);

    const hubSearchInput = el('input', {
      type: 'search',
      className: 'hub-search-input',
      placeholder: 'Filter cards...',
      'aria-label': 'Filter data structure cards',
      autocomplete: 'off',
      spellcheck: 'false'
    });
    const hubSearchWrap = el('div', { className: 'hub-search-wrap' }, [
      ui.createIcon ? ui.createIcon('search', 'icon-svg app-mega-search-icon') : null,
      hubSearchInput
    ]);

    const hubControls = el('div', { className: 'hub-controls' }, [filterTabs, hubSearchWrap]);

    const cardEntries = catalog.map(item => {
      const cat = catById.get(item.category);
      const metaText = cat ? `${cat.label} · ${item.href}` : item.href;
      const card = el('a', { className: 'hub-card', href: item.href, title: `Open ${item.fullTitle || item.shortLabel}` }, [
        el('div', {}, [
          el('span', { className: 'hub-card-tag', textContent: metaText }),
          el('h2', { textContent: item.shortLabel }),
          el('p', { textContent: item.subtitle })
        ]),
        el('div', { className: 'hub-card-footer' }, [
          el('span', { textContent: `Open ${item.shortLabel}` }),
          ui.createIcon('arrowRight', 'icon-svg')
        ])
      ]);
      const haystack = `${item.shortLabel} ${item.fullTitle || ''} ${item.subtitle || ''} ${item.id} ${cat?.label || ''}`
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      return { item, card, haystack };
    });

    const cards = el(
      'section',
      { 'aria-label': 'Available Visualizers', className: 'hub-grid' },
      cardEntries.map(e => e.card)
    );
    const hubEmpty = el('p', {
      className: 'hub-empty',
      textContent: 'No data structures match the current filter.',
      hidden: true
    });

    function applyHubFilter() {
      const q = hubSearchInput.value
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      let visibleCount = 0;
      for (const entry of cardEntries) {
        const catOk = activeCategory === 'all' || entry.item.category === activeCategory;
        const textOk = !q || entry.haystack.includes(q);
        const show = catOk && textOk;
        entry.card.hidden = !show;
        if (show) visibleCount++;
      }
      hubEmpty.hidden = visibleCount > 0;
    }

    hubSearchInput.addEventListener('input', applyHubFilter);

    const shell = el('div', { className: 'hub-shell' }, [
      header,
      el('main', { className: 'hub-main' }, [
        el('section', { className: 'hub-hero' }, [
          el('h1', { textContent: 'AlgoStruct Studio' }),
          el('p', {
            textContent:
              `Explore ${catalog.length} interactive visualizers covering C pointer & array implementations, generic linear ADTs, priority queues, heaps, BST, AVL, Red-Black, Treap, Splay & 2-3 search trees, Tries, hash tables, undirected & directed graphs, traversals, Dijkstra, Prim MST, Kruskal MST, Forest Check, 2-Coloring, Cycle Finder, and Union-Find.`
          })
        ]),
        hubControls,
        cards,
        hubEmpty
      ]),
      ui.createAuthorFooter()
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
