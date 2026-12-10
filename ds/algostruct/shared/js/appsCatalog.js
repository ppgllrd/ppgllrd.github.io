(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});

  AlgoStruct.CATALOG = [
    {
      id: 'singly',
      href: 'singly.html',
      shortLabel: 'Singly Linked List (C)',
      fullTitle: 'Singly Linked List · Linked List and Pointers',
      subtitle: 'C linked-list structure with single pointer to first node'
    },
    {
      id: 'clinkedlist',
      href: 'clinkedlist.html',
      shortLabel: 'LinkedList (C)',
      fullTitle: 'LinkedList (C) · Linked List and Pointers',
      subtitle: 'C linked-list structure with first, last and size fields'
    },    
    {
      id: 'carraylist',
      href: 'carraylist.html',
      shortLabel: 'ArrayList (C)',
      fullTitle: 'ArrayList (C) · Contiguous and Dynamic Array',
      subtitle: 'C dynamic array storage with size, capacity and reallocation'
    },
    {
      id: 'taskscheduler',
      href: 'taskscheduler.html',
      shortLabel: 'TaskScheduler (C)',
      fullTitle: 'TaskScheduler (C) · Circular Linked Scheduler',
      subtitle: 'Weighted round-robin scheduling with circular C pointers'
    },
    {
      id: 'playlist',
      href: 'playlist.html',
      shortLabel: 'Doubly Linked PlayList (C)',
      fullTitle: 'PlayList (C) · Doubly Linked List',
      subtitle: 'C doubly linked list with previous and next pointers'
    },{
      id: 'arraystack',
      href: 'arraystack.html',
      shortLabel: 'ArrayStack',
      fullTitle: 'ArrayStack · Contiguous LIFO Stack',
      subtitle: 'LIFO stack over resizable object reference array with push/pop/top, GC lifecycle & capacity doubling'
    },
    {
      id: 'arrayqueue',
      href: 'arrayqueue.html',
      shortLabel: 'ArrayQueue',
      fullTitle: 'ArrayQueue · Circular FIFO Queue',
      subtitle: 'FIFO queue on a modular circular array with wrap-around flow & capacity doubling'
    },
    {
      id: 'sortedarraypriorityqueue',
      href: 'sortedarraypriorityqueue.html',
      shortLabel: 'SortedArrayPriorityQueue',
      fullTitle: 'SortedArrayPriorityQueue · Reverse-Sorted Priority Queue',
      subtitle: 'Reverse-sorted array for O(1) dequeue, binary-search ordered enqueue & capacity doubling'
    },
    {
      id: 'arraylist',
      href: 'arraylist.html',
      shortLabel: 'ArrayList',
      fullTitle: 'ArrayList · Resizable Object Reference Array',
      subtitle: 'Dynamic doubling array with reference-to-object boxes, shifts, GC lifecycle & capacity doubling'
    },    
    {
      id: 'sortedarrayset',
      href: 'sortedarrayset.html',
      shortLabel: 'SortedArraySet',
      fullTitle: 'SortedArraySet · Sorted Reference Array & Binary Search',
      subtitle: 'Sorted unique elements with binary-search Finder, shifting inserts/deletes, GC lifecycle & capacity doubling'
    },
    {
      id: 'sortedarraydictionary',
      href: 'sortedarraydictionary.html',
      shortLabel: 'SortedArrayDictionary',
      fullTitle: 'SortedArrayDictionary<K, V> · Sorted Array Dictionary',
      subtitle: 'Contiguous pointer array to (key, value) Entry structs with binary-search Finder, shifting & capacity doubling'
    },
    {
      id: 'sortedarraybag',
      href: 'sortedarraybag.html',
      shortLabel: 'SortedArrayBag',
      fullTitle: 'SortedArrayBag<T> · Sorted Array Bag',
      subtitle: 'Contiguous pointer array to Entry[elem | count] structs, capacity doubling, binary-search Finder & multi-copy Iterator'
    },
    {
      id: 'linkedstack',
      href: 'linkedstack.html',
      shortLabel: 'LinkedStack',
      fullTitle: 'LinkedStack · Linked LIFO Stack',
      subtitle: 'Linked stack with reference-to-object boxes, reference assignments and garbage collection'
    },
    {
      id: 'linkedqueue',
      href: 'linkedqueue.html',
      shortLabel: 'LinkedQueue',
      fullTitle: 'LinkedQueue · Linked FIFO Queue',
      subtitle: 'Linked queue with reference-to-object boxes, reference assignments and garbage collection'
    },
    {
      id: 'sortedlinkedpriorityqueue',
      href: 'sortedlinkedpriorityqueue.html',
      shortLabel: 'SortedLinkedPriorityQueue',
      fullTitle: 'SortedLinkedPriorityQueue · Sorted Linked Priority Queue',
      subtitle: 'Ascending sorted linked priority queue with first/size, previous & current ordered enqueue & O(1) dequeue'
    },
    {
      id: 'linkedlist',
      href: 'linkedlist.html',
      shortLabel: 'LinkedList',
      fullTitle: 'LinkedList · Linked List',
      subtitle: 'Indexed linked-list with reference-to-object boxes, reference assignments and garbage collection'
    },
    {
      id: 'sortedlinkedset',
      href: 'sortedlinkedset.html',
      shortLabel: 'SortedLinkedSet',
      fullTitle: 'SortedLinkedSet · Sorted Linked Set',
      subtitle: 'Sorted linked set with unique elements, Finder and garbage collection'
    },
    {
      id: 'sortedlinkeddictionary',
      href: 'sortedlinkeddictionary.html',
      shortLabel: 'SortedLinkedDictionary',
      fullTitle: 'SortedLinkedDictionary<K, V> · Sorted Linked Dictionary',
      subtitle: 'Sorted linked dictionary with external (key, value) Entry structs, Finder, and garbage collection'
    },
    {
      id: 'sortedlinkedbag',
      href: 'sortedlinkedbag.html',
      shortLabel: 'SortedLinkedBag',
      fullTitle: 'SortedLinkedBag<T> · Sorted Linked Bag',
      subtitle: 'Sorted multiset storing unique elements paired with occurrence counts, Finder, multi-copy Iterator & GC'
    },
    {
      id: 'heap',
      href: 'heap.html',
      shortLabel: 'Binary Heap',
      fullTitle: 'Binary Min-Heap · Tree & Contiguous Array',
      subtitle: 'Complete binary tree with Floyd O(n) build & interactive level-to-array mapping'
    },
    {
      id: 'leftist',
      href: 'leftist.html',
      shortLabel: 'Leftist Heap',
      fullTitle: 'Weight-Biased Leftist Min-Heap · Crane / Tarjan Mergeable Heap',
      subtitle: 'Right-spine recursive merge with weight-biased child swaps and pairwise O(n) build'
    },
    {
      id: 'maxiphobic',
      href: 'maxiphobic.html',
      shortLabel: 'Maxiphobic Heap',
      fullTitle: 'Maxiphobic Min-Heap · Okasaki Mergeable Heap',
      subtitle: 'Mergeable min-heap placing heaviest subtree left, with pairwise O(n) build'
    },
    {
      id: 'bst',
      href: 'bst.html',
      shortLabel: 'BST',
      fullTitle: 'Binary Search Tree (BST)',
      subtitle: 'Unbalanced binary search tree'
    },
    {
      id: 'avl',
      href: 'avl.html',
      shortLabel: 'AVL Tree',
      fullTitle: 'Adelson-Velskii & Landis (AVL) Tree',
      subtitle: 'Self-balancing binary search tree'
    },
    {
      id: 'avldictionary',
      href: 'avldictionary.html',
      shortLabel: 'AVL Dictionary',
      fullTitle: 'AVLDictionary<K, V> · Sorted Dictionary',
      subtitle: 'Self-balancing AVL tree storing ordered (key, value) entries with memory struct view'
    },
    {
      id: 'avlbag',
      href: 'avlbag.html',
      shortLabel: 'AVL Bag',
      fullTitle: 'AVLBag<T> · Sorted Bag (Multiset)',
      subtitle: 'Self-balancing AVL tree storing unique elements with occurrence counts and 3-level struct view'
    },
    {
      id: 'separatechaining',
      href: 'separatechaining.html',
      shortLabel: 'Separate Chaining',
      fullTitle: 'Hash Table · Separate Chaining',
      subtitle: 'Hash table with linked collision chains, Finder and rehashing'
    },
    {
      id: 'linearprobing',
      href: 'linearprobing.html',
      shortLabel: 'LinearProbing',
      fullTitle: 'Hash Table · Linear Probing Open Addressing',
      subtitle: 'Open-addressing hash table with linear probing, cluster deletion & rehashing'
    },
    {
      id: 'dft',
      href: 'dft.html',
      shortLabel: 'DFT (Graphs)',
      fullTitle: 'DFTPaths<V> · Depth-First Traversal',
      subtitle: 'Undirected graph depth-first traversal with stack, spanning tree, parentOf dictionary & pathTo'
    },
    {
      id: 'bft',
      href: 'bft.html',
      shortLabel: 'BFT (Graphs)',
      fullTitle: 'BFTPaths<V> · Breadth-First Traversal',
      subtitle: 'Undirected graph breadth-first traversal with queue, shortest-path spanning tree, parentOf dictionary & pathTo'
    },
    {
      id: 'dijkstra',
      href: 'dijkstra.html',
      shortLabel: 'Dijkstra (Graphs)',
      fullTitle: 'DijkstraPaths<V> · Shortest Paths',
      subtitle: 'Weighted graph shortest paths with min-priority queue, directed/undirected mode, costOpt dictionary & pathTo'
    },
    {
      id: 'unionfind',
      href: 'unionfind.html',
      shortLabel: 'Union-Find',
      fullTitle: 'Union-Find · Equivalence Classes & Parent Array',
      subtitle: 'Disjoint-set equivalence class graphs with root self-loops, parent[] array, union by size/rank & path compression'
    }
  ];

  AlgoStruct.apps = AlgoStruct.apps || {};

  AlgoStruct.executeAppUndo = function executeAppUndo(plugin, engine, domainState, toolbarApi) {
    if (!plugin || !engine) return;
    if (typeof plugin._rawOnUndo === 'function') {
      return plugin._rawOnUndo(engine, domainState, toolbarApi);
    }
    const spec = plugin.undo;
    if (!spec || typeof spec.buildSnapshots !== 'function') return;
    if (engine.isBusy?.()) return;
    const restored = engine.restoreHistory?.();
    if (restored === undefined) return;
    const nextState = typeof spec.mapNextState === 'function' ? spec.mapNextState(restored) : restored;
    const snapshots = spec.buildSnapshots(restored, domainState, engine);
    spec.onRestored?.(restored, toolbarApi);
    toolbarApi?.syncControls?.(restored);
    engine.runOperation(snapshots, {
      nextState,
      instant: spec.instant !== undefined ? Boolean(spec.instant) : true,
      recordHistory: false,
      logText: spec.logText || 'Undo'
    });
  };

  AlgoStruct.normalizeAppPlugin = function normalizeAppPlugin(id, plugin) {
    if (!plugin || typeof plugin !== 'object') return plugin;
    if (!plugin.id) plugin.id = id;
    if (AlgoStruct.core?.CORE_THEMES) {
      plugin.themes = AlgoStruct.core.CORE_THEMES;
    }
    if (!plugin.initialViewOpts) plugin.initialViewOpts = {};
    if (!plugin.viewOptionDefs) plugin.viewOptionDefs = [];

    if (typeof plugin.onUndo === 'function' && !plugin.undo && !plugin._normalizedUndo) {
      plugin._rawOnUndo = plugin.onUndo;
    }
    plugin._normalizedUndo = true;
    plugin.onUndo = (engine, domainState, toolbarApi) =>
      AlgoStruct.executeAppUndo(plugin, engine, domainState, toolbarApi);
    return plugin;
  };

  AlgoStruct.registerApp = function registerApp(id, plugin) {
    AlgoStruct.apps[id] = AlgoStruct.normalizeAppPlugin(id, plugin);
  };

  AlgoStruct.getApp = function getApp(id) {
    return AlgoStruct.apps[id] || null;
  };
})(globalThis);
