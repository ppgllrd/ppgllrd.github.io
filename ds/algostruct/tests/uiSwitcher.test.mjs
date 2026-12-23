import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

function createMockDom() {
  class MockClassList {
    constructor(node) {
      this.node = node;
      this.set = new Set();
    }
    syncFromString(str) {
      this.set = new Set(String(str || '').split(/\s+/).filter(Boolean));
    }
    _updateProp() {
      this.node._className = [...this.set].join(' ');
    }
    add(...tokens) {
      for (const t of tokens) if (t) this.set.add(t);
      this._updateProp();
    }
    remove(...tokens) {
      for (const t of tokens) this.set.delete(t);
      this._updateProp();
    }
    toggle(token, force) {
      const shouldAdd = force !== undefined ? Boolean(force) : !this.set.has(token);
      if (shouldAdd) this.set.add(token);
      else this.set.delete(token);
      this._updateProp();
      return shouldAdd;
    }
    contains(token) {
      return this.set.has(token);
    }
  }

  class MockElement {
    constructor(tagName, namespaceURI = null) {
      this.tagName = String(tagName || '').toUpperCase();
      this.namespaceURI = namespaceURI;
      this.children = [];
      this.parentNode = null;
      this.attributes = new Map();
      this.listeners = new Map();
      this.classList = new MockClassList(this);
      this._className = '';
      this._textContent = '';
      this._innerHTML = '';
      this.value = '';
      this.hidden = false;
      this.disabled = false;
      this.checked = false;
      this.focused = false;
      this.clicked = false;
    }
    get className() {
      return this._className;
    }
    set className(val) {
      this._className = String(val || '');
      this.classList.syncFromString(this._className);
    }
    get textContent() {
      if (this.children.length === 0) return this._textContent;
      return this.children.map(c => c.textContent).join('');
    }
    set textContent(val) {
      this.children = [];
      this._textContent = String(val ?? '');
    }
    get innerHTML() {
      return this._innerHTML;
    }
    set innerHTML(val) {
      this._innerHTML = String(val ?? '');
      if (val === '') {
        this.children = [];
        this._textContent = '';
      }
    }
    appendChild(child) {
      if (!child) return child;
      child.parentNode = this;
      this.children.push(child);
      return child;
    }
    setAttribute(name, value) {
      const val = String(value);
      this.attributes.set(name, val);
      if (name === 'class') this.className = val;
    }
    getAttribute(name) {
      return this.attributes.has(name) ? this.attributes.get(name) : null;
    }
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set());
      this.listeners.get(type).add(fn);
    }
    removeEventListener(type, fn) {
      this.listeners.get(type)?.delete(fn);
    }
    dispatchEvent(event) {
      const ev = {
        target: this,
        defaultPrevented: false,
        preventDefault() {
          this.defaultPrevented = true;
        },
        ...event
      };
      for (const fn of this.listeners.get(ev.type) || []) {
        fn(ev);
      }
      return !ev.defaultPrevented;
    }
    click() {
      this.clicked = true;
      this.dispatchEvent({ type: 'click', target: this });
    }
    focus() {
      this.focused = true;
    }
    select() {}
    querySelectorAll(selector) {
      const results = [];
      const cls = selector.startsWith('.') ? selector.slice(1) : null;
      const walk = node => {
        for (const child of node.children || []) {
          if (cls ? child.classList?.contains(cls) : child.tagName === selector.toUpperCase()) {
            results.push(child);
          }
          walk(child);
        }
      };
      walk(this);
      return results;
    }
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] || null;
    }
  }

  class MockTextNode {
    constructor(text) {
      this.textContent = String(text);
    }
  }

  const rootListeners = new Map();
  const doc = {
    documentElement: new MockElement('html'),
    body: new MockElement('body'),
    createElement: tag => new MockElement(tag),
    createElementNS: (ns, tag) => new MockElement(tag, ns),
    createTextNode: text => new MockTextNode(text),
    addEventListener() {},
    removeEventListener() {}
  };

  return {
    document: doc,
    windowProps: {
      document: doc,
      localStorage: {
        getItem: () => null,
        setItem: () => {}
      },
      requestAnimationFrame: fn => fn(),
      addEventListener: (type, fn) => {
        if (!rootListeners.has(type)) rootListeners.set(type, new Set());
        rootListeners.get(type).add(fn);
      },
      removeEventListener: (type, fn) => {
        rootListeners.get(type)?.delete(fn);
      },
      dispatchRootEvent: (type, event) => {
        const ev = {
          type,
          defaultPrevented: false,
          preventDefault() {
            this.defaultPrevented = true;
          },
          ...event
        };
        for (const fn of rootListeners.get(type) || []) {
          fn(ev);
        }
        return ev;
      },
      listenerCount: type => rootListeners.get(type)?.size || 0
    },
    MockElement
  };
}

function withMockBrowser(run) {
  const mock = createMockDom();
  const saved = {
    document: globalThis.document,
    localStorage: globalThis.localStorage,
    requestAnimationFrame: globalThis.requestAnimationFrame,
    addEventListener: globalThis.addEventListener,
    removeEventListener: globalThis.removeEventListener
  };

  Object.assign(globalThis, mock.windowProps);
  try {
    return run(mock);
  } finally {
    for (const [key, val] of Object.entries(saved)) {
      if (val === undefined) delete globalThis[key];
      else globalThis[key] = val;
    }
    delete globalThis.window;
  }
}

test('all 61 catalog structures belong to a valid non-empty category', () => {
  const AlgoStruct = loadAlgoStruct([]);
  const categories = AlgoStruct.CATALOG_CATEGORIES || [];
  const catalog = AlgoStruct.CATALOG || [];

  assert.equal(catalog.length, 61);
  assert.ok(categories.length >= 5);

  const catIds = new Set(categories.map(c => c.id));
  assert.equal(catIds.size, categories.length, 'Category IDs must be unique');

  for (const item of catalog) {
    assert.ok(catIds.has(item.category), `App ${item.id} has invalid category: ${item.category}`);
  }
  for (const cat of categories) {
    const members = catalog.filter(item => item.category === cat.id);
    assert.ok(members.length > 0, `Category ${cat.id} should not be empty`);
  }
});

test('createAppSwitcher groups structures, filters live, highlights current app, and cleans up listeners', () => {
  withMockBrowser(mock => {
    const AlgoStruct = loadAlgoStruct([
      'shared/js/ui/icons.js',
      'shared/js/ui/chrome.js'
    ]);

    const switcher = AlgoStruct.ui.createAppSwitcher({
      currentId: 'avl',
      triggerLabel: 'AVL Tree'
    });

    assert.equal(switcher.triggerBtn.querySelector('.app-switcher-label').textContent, 'AVL Tree');
    assert.equal(switcher.backdrop.hidden, true);
    assert.equal(mock.windowProps.listenerCount('keydown'), 1);

    const groups = switcher.backdrop.querySelectorAll('.app-mega-group');
    assert.equal(groups.length, AlgoStruct.CATALOG_CATEGORIES.length);

    const links = switcher.backdrop.querySelectorAll('.app-mega-link');
    assert.equal(links.length, 61);
    const currentLinks = links.filter(l => l.classList.contains('is-current'));
    assert.equal(currentLinks.length, 1);
    assert.equal(currentLinks[0].getAttribute('href'), 'avl.html');
    assert.equal(currentLinks[0].getAttribute('aria-current'), 'page');

    // Open via Ctrl+K
    mock.windowProps.dispatchRootEvent('keydown', { key: 'k', ctrlKey: true });
    assert.equal(switcher.isOpen(), true);
    assert.equal(switcher.backdrop.hidden, false);

    // Search for dijkstra
    switcher.searchInput.value = 'dijkstra';
    switcher.searchInput.dispatchEvent({ type: 'input', target: switcher.searchInput });

    const visibleLinks = links.filter(l => !l.hidden);
    assert.equal(visibleLinks.length, 1);
    assert.equal(visibleLinks[0].getAttribute('href'), 'dijkstra.html');
    const visibleGroups = groups.filter(g => !g.hidden);
    assert.equal(visibleGroups.length, 1);
    assert.equal(switcher.backdrop.querySelector('.app-mega-empty').hidden, true);

    // Search with no matches reveals empty state
    switcher.searchInput.value = 'nonexistent-structure-xyz';
    switcher.searchInput.dispatchEvent({ type: 'input', target: switcher.searchInput });
    assert.equal(links.filter(l => !l.hidden).length, 0);
    assert.equal(groups.filter(g => !g.hidden).length, 0);
    assert.equal(switcher.backdrop.querySelector('.app-mega-empty').hidden, false);

    // Close via Escape
    mock.windowProps.dispatchRootEvent('keydown', { key: 'Escape' });
    assert.equal(switcher.isOpen(), false);
    assert.equal(switcher.backdrop.hidden, true);

    // Destroy cleans up global listener
    switcher.destroy();
    assert.equal(mock.windowProps.listenerCount('keydown'), 0);
  });
});

test('bootstrapHub uses categorized switcher in header and filters hub cards by category and search', () => {
  withMockBrowser(mock => {
    const AlgoStruct = loadAlgoStruct([
      'shared/js/ui/icons.js',
      'shared/js/ui/session.js',
      'shared/js/ui/chrome.js',
      'shared/js/bootstrap.js'
    ]);

    const rootEl = new mock.MockElement('div');
    AlgoStruct.bootstrapHub(rootEl);

    assert.equal(rootEl.querySelector('.app-nav'), null);
    assert.ok(rootEl.querySelector('.app-switcher-btn'), 'Hub header should use compact app switcher');
    assert.equal(rootEl.querySelector('.app-mega-home-link'), null, 'Hub switcher omits redundant All Cards link');

    const cards = rootEl.querySelectorAll('.hub-card');
    assert.equal(cards.length, 61);
    const authorFooter = rootEl.querySelector('.author-footer');
    assert.ok(authorFooter, 'Hub page should display the author footer');
    assert.ok(authorFooter.textContent.includes('Pepe Gallardo'), 'Author footer should include author name');

    const filterBtns = rootEl.querySelectorAll('.hub-filter-btn');
    assert.equal(filterBtns.length, 1 + AlgoStruct.CATALOG_CATEGORIES.length);

    // Click the "Trees" / Search Trees filter button
    const treeCount = AlgoStruct.CATALOG.filter(c => c.category === 'tree').length;
    const treesBtn = filterBtns.find(b => b.textContent.includes(`(${treeCount})`) && b.textContent.includes('Trees'));
    assert.ok(treesBtn, 'Should render Search Trees category button');
    treesBtn.click();

    const visibleTreeCards = cards.filter(c => !c.hidden);
    assert.equal(visibleTreeCards.length, treeCount);

    // Narrow down further with search input
    const hubSearch = rootEl.querySelector('.hub-search-input');
    hubSearch.value = 'bag';
    hubSearch.dispatchEvent({ type: 'input', target: hubSearch });

    const visibleBagCards = cards.filter(c => !c.hidden);
    assert.equal(visibleBagCards.length, 1);
    assert.equal(visibleBagCards[0].getAttribute('href'), 'avlbag.html');
    assert.equal(rootEl.querySelector('.hub-empty').hidden, true);

    // Empty state when search has no hits in active category
    hubSearch.value = 'zzzz';
    hubSearch.dispatchEvent({ type: 'input', target: hubSearch });
    assert.equal(cards.filter(c => !c.hidden).length, 0);
    assert.equal(rootEl.querySelector('.hub-empty').hidden, false);
  });
});
