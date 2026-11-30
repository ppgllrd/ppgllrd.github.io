(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});

  AlgoStruct.CATALOG = [
    {
      id: 'avl',
      href: 'avl.html',
      shortLabel: 'AVL Tree',
      fullTitle: 'Adelson-Velskii & Landis (AVL) Tree',
      subtitle: 'Self-balancing binary search tree with live memory-structure inspection'
    },    
    {
      id: 'bst',
      href: 'bst.html',
      shortLabel: 'BST',
      fullTitle: 'Binary Search Tree (BST)',
      subtitle: 'Unbalanced binary search tree with recursive search, successor deletion and memory view'
    },
    {
      id: 'singly',
      href: 'singly.html',
      shortLabel: 'Singly Linked List',
      fullTitle: 'Singly Linked List · C-Style Memory & Pointers',
      subtitle: 'Step-by-step C pointer assignments, heap node lifecycle & dangling references'
    },
    {
      id: 'playlist',
      href: 'playlist.html',
      shortLabel: 'Doubly Linked PlayList',
      fullTitle: 'PlayList · Doubly Linked List',
      subtitle: 'Step-by-step C pointer semantics, malloc/free lifecycle & dangling references'
    },
    {
      id: 'taskscheduler',
      href: 'taskscheduler.html',
      shortLabel: 'TaskScheduler',
      fullTitle: 'TaskScheduler · Circular Linked Scheduler',
      subtitle: 'Weighted round-robin scheduling with circular C pointers'
    },
    {
      id: 'heap',
      href: 'heap.html',
      shortLabel: 'Binary Min-Heap',
      fullTitle: 'Binary Min-Heap · Tree & Contiguous Array',
      subtitle: 'Complete binary tree with Floyd O(n) build & interactive level-to-array mapping'
    },
    {
      id: 'leftist',
      href: 'leftist.html',
      shortLabel: 'Leftist Heap',
      fullTitle: 'Weight-Biased Leftist Min-Heap · Crane / Tarjan Mergeable Heap',
      subtitle: 'Right-spine recursive merge with weight-biased child swaps and pairwise build'
    },
    {
      id: 'maxiphobic',
      href: 'maxiphobic.html',
      shortLabel: 'Maxiphobic Heap',
      fullTitle: 'Maxiphobic Min-Heap · Okasaki Mergeable Heap',
      subtitle: 'Mergeable min-heap placing heaviest subtree left, with pairwise O(n) build & struct view'
    },
    {
      id: 'arraylist',
      href: 'arraylist.html',
      shortLabel: 'ArrayList',
      fullTitle: 'ArrayList · Resizable Object Reference Array',
      subtitle: 'Dynamic doubling array with reference-to-object boxes, shifts & GC lifecycle'
    },
    {
      id: 'carraylist',
      href: 'carraylist.html',
      shortLabel: 'ArrayList (C)',
      fullTitle: 'ArrayList (C) · Contiguous Integer Array',
      subtitle: 'C array storage with size, capacity and reallocation'
    },
    {
      id: 'arraystack',
      href: 'arraystack.html',
      shortLabel: 'ArrayStack',
      fullTitle: 'ArrayStack · Contiguous LIFO Stack',
      subtitle: 'Stack over resizable object reference array with push/pop/top, GC lifecycle & doubling'
    },
    {
      id: 'linkedstack',
      href: 'linkedstack.html',
      shortLabel: 'LinkedStack',
      fullTitle: 'LinkedStack · Linked LIFO Stack',
      subtitle: 'Push, pop and inspect a Java linked stack with reference assignments and garbage collection'
    },
    {
      id: 'linkedqueue',
      href: 'linkedqueue.html',
      shortLabel: 'LinkedQueue',
      fullTitle: 'LinkedQueue · Linked FIFO Queue',
      subtitle: 'Enqueue and dequeue Java nodes with first and last references'
    },
    {
      id: 'linkedlist',
      href: 'linkedlist.html',
      shortLabel: 'LinkedList',
      fullTitle: 'LinkedList · Java Linked List',
      subtitle: 'Indexed linked-list operations and iterator reference assignments'
    },
    {
      id: 'clinkedlist',
      href: 'clinkedlist.html',
      shortLabel: 'LinkedList (C)',
      fullTitle: 'LinkedList (C) · Linked List and Pointers',
      subtitle: 'C linked-list structure with first, last and size fields'
    },
    {
      id: 'sortedlinkedset',
      href: 'sortedlinkedset.html',
      shortLabel: 'SortedLinkedSet',
      fullTitle: 'SortedLinkedSet · Sorted Linked Set',
      subtitle: 'Sorted unique elements, Finder, iterator and linked-set merges'
    },
    {
      id: 'arrayqueue',
      href: 'arrayqueue.html',
      shortLabel: 'ArrayQueue',
      fullTitle: 'ArrayQueue · Circular Object Reference Queue',
      subtitle: 'FIFO queue on a modular circular array with wrap-around flow & capacity doubling'
    },
    {
      id: 'sortedarrayset',
      href: 'sortedarrayset.html',
      shortLabel: 'SortedArraySet',
      fullTitle: 'SortedArraySet · Sorted Reference Array & Binary Search',
      subtitle: 'Sorted unique elements with binary-search Finder, shifting inserts/deletes & two-pointer set merges'
    },
    {
      id: 'linearprobing',
      href: 'linearprobing.html',
      shortLabel: 'LinearProbing',
      fullTitle: 'Hash Table · Linear Probing Open Addressing',
      subtitle: 'Open-addressing hash table with linear probing and cluster deletion'
    },
    {
      id: 'separatechaining',
      href: 'separatechaining.html',
      shortLabel: 'Separate Chaining',
      fullTitle: 'Hash Table · Separate Chaining',
      subtitle: 'Hash table with linked collision chains, Finder and rehashing'
    }
  ];

  AlgoStruct.apps = AlgoStruct.apps || {};

  AlgoStruct.registerApp = function registerApp(id, plugin) {
    AlgoStruct.apps[id] = plugin;
  };

  AlgoStruct.getApp = function getApp(id) {
    return AlgoStruct.apps[id] || null;
  };
})(globalThis);
