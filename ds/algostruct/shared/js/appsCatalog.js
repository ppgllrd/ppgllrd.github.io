(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});

  AlgoStruct.CATALOG = [
    {
      id: 'singly',
      href: 'singly.html',
      shortLabel: 'Singly Linked List (C)',
      fullTitle: 'Singly Linked List · · Linked List and Pointers',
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
      subtitle: 'Sorted unique elements with binary-search Finder, shifting inserts/deletes GC lifecycle & capacity doubling'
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
      subtitle: 'Right-spine recursive merge with weight-biased child swaps and pairwise O (n)build'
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
