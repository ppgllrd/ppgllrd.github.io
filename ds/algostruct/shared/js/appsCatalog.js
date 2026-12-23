(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});

  AlgoStruct.CATALOG_CATEGORIES = [
    { id: 'c', label: 'C / Manual Memory', shortLabel: 'C Memory' },
    { id: 'array', label: 'Array Structures', shortLabel: 'Arrays' },
    { id: 'linked', label: 'Linked Structures', shortLabel: 'Linked' },
    { id: 'heap', label: 'Priority Heaps', shortLabel: 'Heaps' },
    { id: 'tree', label: 'Search Trees', shortLabel: 'Trees' },
    { id: 'hash', label: 'Hash Tables', shortLabel: 'Hash' },
    { id: 'graph', label: 'Graphs & Union-Find', shortLabel: 'Graphs' }
  ];

  AlgoStruct.CATALOG = [
    {
      id: 'singly',
      category: 'c',
      href: 'singly.html',
      shortLabel: 'Singly Linked List (C)',
      fullTitle: 'Singly Linked List (C) · Heap Nodes & Pointers',
      subtitle: 'C singly linked list of integers represented solely by p_first, with step-by-step malloc/free node lifecycle and dangling pointer detection'
    },
    {
      id: 'clinkedlist',
      category: 'c',
      href: 'clinkedlist.html',
      shortLabel: 'LinkedList (C)',
      fullTitle: 'LinkedList (C) · First, Last & Size Struct',
      subtitle: 'C integer linked list maintaining p_first, p_last, and size for O(1) ends, indexed traversal, and explicit node deallocation'
    },
    {
      id: 'carraylist',
      category: 'c',
      href: 'carraylist.html',
      shortLabel: 'ArrayList (C)',
      fullTitle: 'ArrayList (C) · Contiguous Dynamic Array',
      subtitle: 'C dynamic integer array storing elements contiguously with size, capacity, index shifts, and 2× heap reallocation'
    },
    {
      id: 'taskscheduler',
      category: 'c',
      href: 'taskscheduler.html',
      shortLabel: 'TaskScheduler (C)',
      fullTitle: 'TaskScheduler (C) · Circular Linked Scheduler',
      subtitle: 'Weighted round-robin task scheduler built on a C circular singly linked list with p_last pointer and O(1) rotation'
    },
    {
      id: 'playlist',
      category: 'c',
      href: 'playlist.html',
      shortLabel: 'Doubly Linked PlayList (C)',
      fullTitle: 'PlayList (C) · Doubly Linked List',
      subtitle: 'C doubly linked song playlist with p_prev/p_next pointers, p_first, p_playing cursor, bidirectional navigation, and bubble sort'
    },
    {
      id: 'arraystack',
      category: 'array',
      href: 'arraystack.html',
      shortLabel: 'ArrayStack',
      fullTitle: 'ArrayStack<T> · Resizable Array LIFO Stack',
      subtitle: 'Generic LIFO stack backed by a resizable array of element references with O(1) push/pop/top, capacity doubling, and GC clearing'
    },
    {
      id: 'arrayqueue',
      category: 'array',
      href: 'arrayqueue.html',
      shortLabel: 'ArrayQueue',
      fullTitle: 'ArrayQueue<T> · Circular Array FIFO Queue',
      subtitle: 'Generic FIFO queue on a modular circular reference array with wrap-around indexing, O(1) enqueue/dequeue, and capacity doubling'
    },
    {
      id: 'arraydeque',
      category: 'array',
      href: 'arraydeque.html',
      shortLabel: 'ArrayDeque',
      fullTitle: 'ArrayDeque<T> · Circular Array Double-Ended Queue',
      subtitle: 'Generic double-ended queue on a modular circular reference array with O(1) operations at both ends, wrap-around indexing, and capacity doubling'
    },
    {
      id: 'sortedarraypriorityqueue',
      category: 'array',
      href: 'sortedarraypriorityqueue.html',
      shortLabel: 'SortedArrayPriorityQueue',
      fullTitle: 'SortedArrayPriorityQueue<T> · Reverse-Sorted Priority Queue',
      subtitle: 'Generic priority queue on a reverse-sorted array for O(1) first/dequeue, binary-search ordered enqueue, and capacity doubling'
    },
    {
      id: 'arraylist',
      category: 'array',
      href: 'arraylist.html',
      shortLabel: 'ArrayList',
      fullTitle: 'ArrayList<T> · Resizable Reference Array List',
      subtitle: 'Generic indexed list over a resizable reference array with O(1) random access, shifting insertions/deletions, capacity doubling, and Iterator'
    },
    {
      id: 'sortedarrayset',
      category: 'array',
      href: 'sortedarrayset.html',
      shortLabel: 'SortedArraySet',
      fullTitle: 'SortedArraySet<T> · Sorted Array Set',
      subtitle: 'Generic ordered set of unique elements using a binary-search Finder, shifting updates, capacity doubling, and O(n + m) set merges'
    },
    {
      id: 'sortedarraydictionary',
      category: 'array',
      href: 'sortedarraydictionary.html',
      shortLabel: 'SortedArrayDictionary',
      fullTitle: 'SortedArrayDictionary<K, V> · Sorted Array Dictionary',
      subtitle: 'Generic ordered key-value dictionary backed by a sorted array of Entry<K, V> references with binary-search Finder and capacity doubling'
    },
    {
      id: 'sortedarraybag',
      category: 'array',
      href: 'sortedarraybag.html',
      shortLabel: 'SortedArrayBag',
      fullTitle: 'SortedArrayBag<T> · Sorted Array Bag (Multiset)',
      subtitle: 'Generic ordered multiset pairing distinct elements with occurrence counts in a sorted reference array, with binary-search Finder and multi-copy Iterator'
    },
    {
      id: 'bitset',
      category: 'array',
      href: 'bitset.html',
      shortLabel: 'BitSet',
      fullTitle: 'BitSet · Bit-Array Set Representation',
      subtitle:
        'Set of non-negative integers packed into an array of binary words (8-bit words visually; real implementations typically use 64-bit longs), with animated bit masks, dynamic resizing, iterator, and set operations'
    },
    {
      id: 'linkedstack',
      category: 'linked',
      href: 'linkedstack.html',
      shortLabel: 'LinkedStack',
      fullTitle: 'LinkedStack<T> · Linked LIFO Stack',
      subtitle: 'Generic linked LIFO stack with top and size fields, O(1) push/pop/top reference updates, and garbage-collected nodes'
    },
    {
      id: 'linkedqueue',
      category: 'linked',
      href: 'linkedqueue.html',
      shortLabel: 'LinkedQueue',
      fullTitle: 'LinkedQueue<T> · Linked FIFO Queue',
      subtitle: 'Generic linked FIFO queue maintaining first, last, and size for O(1) enqueue/dequeue/first and automatic garbage collection'
    },
    {
      id: 'linkeddeque',
      category: 'linked',
      href: 'linkeddeque.html',
      shortLabel: 'LinkedDeque',
      fullTitle: 'LinkedDeque<T> · Doubly Linked Deque',
      subtitle: 'Generic double-ended queue backed by doubly linked nodes with first, last, and size for O(1) operations at both ends and automatic GC'
    },
    {
      id: 'sortedlinkedpriorityqueue',
      category: 'linked',
      href: 'sortedlinkedpriorityqueue.html',
      shortLabel: 'SortedLinkedPriorityQueue',
      fullTitle: 'SortedLinkedPriorityQueue<T> · Sorted Linked Priority Queue',
      subtitle: 'Generic ascending linked priority queue with first and size fields, ordered previous/current enqueue, and O(1) first/dequeue'
    },
    {
      id: 'linkedlist',
      category: 'linked',
      href: 'linkedlist.html',
      shortLabel: 'LinkedList',
      fullTitle: 'LinkedList<T> · Singly Linked List',
      subtitle: 'Generic indexed linked list with first, last, and size fields, O(1) ends, sequential traversal, and Iterator support'
    },
    {
      id: 'doublelinkedlist',
      category: 'linked',
      href: 'doublelinkedlist.html',
      shortLabel: 'DoubleLinkedList',
      fullTitle: 'DoubleLinkedList<T> · Doubly Linked List',
      subtitle: 'Generic doubly linked list with first, last, and size fields, O(1) ends, bidirectional traversal, and Iterator support'
    },
    {
      id: 'circulardoublelinkedlist',
      category: 'linked',
      href: 'circulardoublelinkedlist.html',
      shortLabel: 'CircularDoubleLinkedList',
      fullTitle: 'CircularDoubleLinkedList<T> · Circular Doubly Linked List',
      subtitle: 'Generic circular doubly linked list with first and size fields (tail via first.previous), wrap-around prev/next links, O(1) ends, bidirectional traversal, and Iterator support'
    },
    {
      id: 'unrolledlinkedlist',
      category: 'linked',
      href: 'unrolledlinkedlist.html',
      shortLabel: 'Unrolled Linked List',
      fullTitle: 'UnrolledLinkedList<T> · Array-Chunked Linked List',
      subtitle:
        'Java-style generic UnrolledLinkedList<T> where each linked node holds a fixed-capacity array chunk, improving CPU cache locality with animated node splits, borrows, merges, and pointer-hop tracking'
    },
    {
      id: 'sortedlinkedset',
      category: 'linked',
      href: 'sortedlinkedset.html',
      shortLabel: 'SortedLinkedSet',
      fullTitle: 'SortedLinkedSet<T> · Sorted Linked Set',
      subtitle: 'Generic ordered set of unique elements in an ascending linked chain with Finder search, Iterator, and O(n + m) set operations'
    },
    {
      id: 'sortedlinkeddictionary',
      category: 'linked',
      href: 'sortedlinkeddictionary.html',
      shortLabel: 'SortedLinkedDictionary',
      fullTitle: 'SortedLinkedDictionary<K, V> · Sorted Linked Dictionary',
      subtitle: 'Generic ordered key-value dictionary in an ascending linked chain with first/last extremes, Entry<K, V> structs, Finder, and Iterator'
    },
    {
      id: 'sortedlinkedbag',
      category: 'linked',
      href: 'sortedlinkedbag.html',
      shortLabel: 'SortedLinkedBag',
      fullTitle: 'SortedLinkedBag<T> · Sorted Linked Bag (Multiset)',
      subtitle: 'Generic ordered multiset over an ascending linked chain storing distinct elements with occurrence counts, Finder, and multi-copy Iterator'
    },
    {
      id: 'heap',
      category: 'heap',
      href: 'heap.html',
      shortLabel: 'Binary Heap',
      fullTitle: 'Binary Min-Heap<T> · Tree & Contiguous Array',
      subtitle: 'Generic min-priority heap over a complete binary tree mapped to a contiguous array, featuring Floyd’s O(n) bottom-up build and sift operations'
    },
    {
      id: 'leftist',
      category: 'heap',
      href: 'leftist.html',
      shortLabel: 'Leftist Heap',
      fullTitle: 'Weight-Biased Leftist Min-Heap<T> · Mergeable Heap',
      subtitle: 'Generic mergeable min-heap maintaining weight(left) ≥ weight(right) along the right spine for O(log n) merge and O(n) pairwise build'
    },
    {
      id: 'maxiphobic',
      category: 'heap',
      href: 'maxiphobic.html',
      shortLabel: 'Maxiphobic Heap',
      fullTitle: 'Maxiphobic Min-Heap<T> · Okasaki Mergeable Heap',
      subtitle: 'Generic mergeable min-heap keeping the heaviest subtree unmerged on the left for O(log n) merge and O(n) bottom-up pairwise build'
    },
    {
      id: 'skewheap',
      category: 'heap',
      href: 'skewheap.html',
      shortLabel: 'Skew Heap',
      fullTitle: 'Skew Min-Heap<T> · Self-Adjusting Mergeable Heap',
      subtitle: 'Generic self-adjusting mergeable min-heap with no balance metadata that unconditionally swaps left and right children on every merge for amortized O(log n) operations'
    },
    {
      id: 'pairingheap',
      category: 'heap',
      href: 'pairingheap.html',
      shortLabel: 'Pairing Heap',
      fullTitle: 'Pairing Min-Heap<T> · Self-Adjusting Multi-Way Heap',
      subtitle: 'Generic self-adjusting multi-way mergeable min-heap with O(1) insert and merge, two-pass pairing deleteMin, and left-child next-sibling memory struct view'
    },
    {
      id: 'bst',
      category: 'tree',
      href: 'bst.html',
      shortLabel: 'BST',
      fullTitle: 'Binary Search Tree (BST<T>)',
      subtitle: 'Generic ordered binary search tree with recursive search, successor deletion, min/max extremes, traversals, and memory-struct view'
    },
    {
      id: 'avl',
      category: 'tree',
      href: 'avl.html',
      shortLabel: 'AVL Tree',
      fullTitle: 'AVL Tree<T> · Self-Balancing Binary Search Tree',
      subtitle: 'Generic self-balancing search tree enforcing balance factor ∈ {-1, 0, 1} via single and double rotations for guaranteed O(log n) operations'
    },
    {
      id: 'avlset',
      category: 'tree',
      href: 'avlset.html',
      shortLabel: 'AVL Set',
      fullTitle: 'AVLSet<T> · Self-Balancing Sorted Set',
      subtitle: 'Generic sorted set of unique elements backed by a height-balanced AVL tree with O(log n) Contains, Insert, Delete, Minimum/Maximum, and In-Order Iterator'
    },
    {
      id: 'avldictionary',
      category: 'tree',
      href: 'avldictionary.html',
      shortLabel: 'AVL Dictionary',
      fullTitle: 'AVLDictionary<K, V> · Self-Balancing Sorted Dictionary',
      subtitle: 'Generic ordered key-value dictionary backed by a height-balanced AVL tree with O(log n) lookups, rotations, and 3-level struct view'
    },
    {
      id: 'avlbag',
      category: 'tree',
      href: 'avlbag.html',
      shortLabel: 'AVL Bag',
      fullTitle: 'AVLBag<T> · Self-Balancing Sorted Bag (Multiset)',
      subtitle: 'Generic ordered multiset backed by an AVL tree pairing distinct elements with occurrence counts in O(log d) time and 3-level struct view'
    },
    {
      id: 'rbtree',
      category: 'tree',
      href: 'rbtree.html',
      shortLabel: 'Red-Black Tree',
      fullTitle: 'Red-Black Tree<T> · Self-Balancing Binary Search Tree',
      subtitle: 'Generic self-balancing search tree maintaining black-height and no red-red invariants via recoloring and rotations, with duplicate updates and memory struct view'
    },
    {
      id: 'treap',
      category: 'tree',
      href: 'treap.html',
      shortLabel: 'Treap',
      fullTitle: 'Treap<T> · Randomized BST & Min-Heap',
      subtitle: 'Generic randomized binary search tree combining BST ordering on keys with min-heap ordering on priorities via animated rotations and memory struct view'
    },
    {
      id: 'splaytree',
      category: 'tree',
      href: 'splaytree.html',
      shortLabel: 'Splay Tree',
      fullTitle: 'Splay Tree<T> · Self-Adjusting Binary Search Tree',
      subtitle: 'Generic self-adjusting binary search tree that splays every accessed, inserted, or deleted node to the root via Zig, Zig-Zig, and Zig-Zag rotations for amortized O(log n) performance'
    },
    {
      id: 'twothreetree',
      category: 'tree',
      href: 'twothreetree.html',
      shortLabel: '2-3 Tree',
      fullTitle: '2-3 Tree<T> · Balanced Multi-Way Search Tree',
      subtitle: 'Generic perfectly balanced search tree with 2-nodes and 3-nodes, animated 4-node splits, sibling borrows, merges, and all leaves at identical depth'
    },
    {
      id: 'bplustree',
      category: 'tree',
      href: 'bplustree.html',
      shortLabel: 'B+ Tree',
      fullTitle: 'B+ Tree<T> · Balanced Multi-Way Index',
      subtitle: 'Generic B+ Tree<T> storing ordered unique comparable elements, with linked leaves, copy-up/push-up splits, sibling borrow/merge, and range scans'
    },
    {
      id: 'trie',
      category: 'tree',
      href: 'trie.html',
      shortLabel: 'Trie',
      fullTitle: 'Trie · Prefix Tree',
      subtitle: 'Alphabetical prefix tree for lowercase words with animated character descent, end-of-word markers, prefix autocomplete, longest prefix match, pruning deletion, and struct view'
    },
    {
      id: 'patriciatrie',
      category: 'tree',
      href: 'patriciatrie.html',
      shortLabel: 'Patricia Trie',
      fullTitle: 'Patricia Trie · Compressed Radix Prefix Tree',
      subtitle: 'Space-optimized compressed trie collapsing single-child chains into multi-character edges, with animated edge splits, merge-on-delete compression, prefix autocomplete, and struct view'
    },
    {
      id: 'skiplist',
      category: 'tree',
      href: 'skiplist.html',
      shortLabel: 'Skip List',
      fullTitle: 'Skip List<T> · Probabilistic Express-Lane List',
      subtitle: 'Generic ordered Skip List<T> implemented in Java style with Node<T>[] next pointer arrays, animated coin-flip tower heights, update[] linking, range scans, and memory struct view'
    },
    {
      id: 'segmenttree',
      category: 'tree',
      href: 'segmenttree.html',
      shortLabel: 'Segment Tree',
      fullTitle: 'Segment Tree · Range Query & Point Update',
      subtitle: 'Array-backed binary segment tree supporting Sum, Min, and Max range queries over [L, R], O(log n) point updates, recursive interval decomposition, and synchronized tree + A[] / tree[] mapping'
    },
    {
      id: 'quadtree',
      category: 'tree',
      href: 'quadtree.html',
      shortLabel: 'Quadtree',
      fullTitle: 'Quadtree · 2D Point-Region Spatial Index',
      subtitle: 'Point-Region (PR) Quadtree partitioning a 2D [0..100]² plane into NW, NE, SW, and SE quadrants with animated subdivision, merge-on-delete, rectangular range queries, and Implementation struct view'
    },
    /*
    {
      id: 'separatechaining',
      category: 'hash',
      href: 'separatechaining.html',
      shortLabel: 'Separate Chaining',
      fullTitle: 'Hash Table<K> · Separate Chaining',
      subtitle: 'Generic hash table resolving collisions with linked bucket chains, Finder search, load-factor rehashing, and bucket-skipping Iterator'
    },
    */
    {
      id: 'separatechaininggeneric',
      category: 'hash',
      href: 'separatechaininggeneric.html',
      shortLabel: 'Separate Chaining Table',
      fullTitle: 'Hash Table<K> · Separate Chaining',
      subtitle: 'Generic hash table resolving collisions with Node<K> records storing separate element and next pointers, Finder search, load-factor rehashing, and bucket-skipping Iterator'
    },
    {
      id: 'separatechainingdictionary',
      category: 'hash',
      href: 'separatechainingdictionary.html',
      shortLabel: 'Separate Chaining Dictionary',
      fullTitle: 'Hash Dictionary<K, V> · Separate Chaining',
      subtitle: 'Generic separate-chaining hash dictionary storing Node<Entry<K, V>> records with vertical staggered Entry, Key, and Value objects, Finder lookup, load-factor rehashing, and entry Iterator'
    },
    {
      id: 'separatechainingset',
      category: 'hash',
      href: 'separatechainingset.html',
      shortLabel: 'Separate Chaining Set',
      fullTitle: 'HashSet<T> · Separate Chaining',
      subtitle: 'Generic unordered separate-chaining hash set storing Node<T> chains with [next* | elem*] records, in-place duplicate updates, Contains lookup, load-factor rehashing, and bucket-skipping Iterator'
    },
    {
      id: 'separatechainingbag',
      category: 'hash',
      href: 'separatechainingbag.html',
      shortLabel: 'Separate Chaining Bag',
      fullTitle: 'HashBag<T> · Separate Chaining',
      subtitle: 'Generic unordered separate-chaining hash multiset storing Node<Entry<T>> chains with distinct Entry [elem* | count] records, Occurrences lookup, decrement-or-unlink deletion, load-factor rehashing, and multi-copy Iterator'
    },
    {
      id: 'linearprobing',
      category: 'hash',
      href: 'linearprobing.html',
      shortLabel: 'Linear Probing Table',
      fullTitle: 'Hash Table<K> · Linear Probing Open Addressing',
      subtitle: 'Generic open-addressing hash table probing sequentially modulo capacity, with displacement tracking, cluster/backward-shift deletion, and rehashing'
    },
    {
      id: 'linearprobingtombstones',
      category: 'hash',
      href: 'linearprobingtombstones.html',
      shortLabel: 'Linear Probing (Tombstones)',
      fullTitle: 'Hash Table<K> · Linear Probing with Tombstones',
      subtitle: 'Generic open-addressing hash table using lazy tombstone deletion, first-tombstone reuse on insert, duplicate detection past tombstones, and tombstone-clearing rehashing'
    },
    {
      id: 'linearprobingdictionary',
      category: 'hash',
      href: 'linearprobingdictionary.html',
      shortLabel: 'Linear Probing Dictionary',
      fullTitle: 'Hash Dictionary<K, V> · Linear Probing Open Addressing',
      subtitle: 'Generic open-addressing hash dictionary storing Entry<K, V> records with staggered Key and Value objects, sequential linear probing, cluster/backward-shift deletion, rehashing, and entry iterator'
    },
    {
      id: 'linearprobingset',
      category: 'hash',
      href: 'linearprobingset.html',
      shortLabel: 'Linear Probing Set',
      fullTitle: 'HashSet<T> · Linear Probing Open Addressing',
      subtitle: 'Generic unordered open-addressing hash set probing sequentially modulo capacity, with in-place duplicate updates, Contains lookup, cluster/backward-shift deletion, rehashing, and element iterator'
    },
    {
      id: 'linearprobingbag',
      category: 'hash',
      href: 'linearprobingbag.html',
      shortLabel: 'Linear Probing Bag',
      fullTitle: 'HashBag<T> · Linear Probing Open Addressing',
      subtitle: 'Generic unordered open-addressing hash multiset storing distinct Entry<T> [elem* | count] records with linear probing, Occurrences lookup, decrement-or-repair deletion, rehashing, and multi-copy iterator'
    },
    {
      id: 'robinhood',
      category: 'hash',
      href: 'robinhood.html',
      shortLabel: 'Robin Hood Hashing',
      fullTitle: 'Hash Table<K> · Robin Hood Open Addressing',
      subtitle: 'Generic open-addressing hash table minimizing probe variance via Robin Hood swaps when incoming PSL exceeds resident PSL, early-exit lookup, backward-shift deletion, and rehashing'
    },
    {
      id: 'undirectedgraph',
      category: 'graph',
      href: 'undirectedgraph.html',
      shortLabel: 'Undirected Graph',
      fullTitle: 'Undirected Graph<V> · Adjacency Dictionary Mapping',
      subtitle: 'Generic simple undirected graph backed by a V → Set<V> dictionary with mathematical mapping diagram, symmetric edges, and isolated vertices'
    },
    {
      id: 'directedgraph',
      category: 'graph',
      href: 'directedgraph.html',
      shortLabel: 'Directed Graph',
      fullTitle: 'Directed Graph<V> · Adjacency Dictionary Mapping',
      subtitle:
        'Generic directed graph (DictionaryDiGraph<V>) backed by a successorsOf : V → Set<V> dictionary with arrowed directed edges, bidirectional curved arcs, and predecessor/degree queries'
    },
    {
      id: 'weightedgraph',
      category: 'graph',
      href: 'weightedgraph.html',
      shortLabel: 'Weighted Graph',
      fullTitle: 'Weighted Graph<V, W> · Nested Dictionary Mapping',
      subtitle:
        'Simple undirected weighted graph backed by a nested dictionary V → Dictionary<V, W> with arrow entries, symmetric edges, weight pills, and isolated vertices'
    },
    {
      id: 'weighteddigraph',
      category: 'graph',
      href: 'weighteddigraph.html',
      shortLabel: 'Weighted DiGraph',
      fullTitle: 'Weighted DiGraph<V, W> · Nested Dictionary Mapping',
      subtitle:
        'Directed weighted graph backed by a nested dictionary successorsOf : V → Dictionary<V, W> with arrowed edges, curved antiparallel arcs, weight pills, self-loops, and weighted successor/predecessor queries'
    },
    /*
    {
      id: 'matrixgraph',
      category: 'graph',
      href: 'matrixgraph.html',
      shortLabel: 'Undirected Graph (Matrix)',
      fullTitle: 'Undirected Graph<V> · Adjacency Matrix & Free-Index Pool',
      subtitle:
        'Generic simple undirected graph backed by a boolean[][] adjacency matrix, vertexToIndex map, indexToVertex[] array, and freeIndices min-priority queue without stored vertex or edge counts'
    },
    {
      id: 'matrixbitsetgraph',
      category: 'graph',
      href: 'matrixbitsetgraph.html',
      shortLabel: 'Undirected Graph (BitSet Matrix)',
      fullTitle: 'Undirected Graph<V> · Adjacency Matrix & BitSet',
      subtitle:
        'Generic simple undirected graph backed by a boolean[][] adjacency matrix, vertexToIndex dictionary, indexToVertex[] array, and occupiedIndices BitSet without stored edge count'
    },*/
    {
      id: 'matrixcompactgraph',
      category: 'graph',
      href: 'matrixcompactgraph.html',
      shortLabel: 'Undirected Graph (Adjacency Matrix)',
      fullTitle: 'Undirected Graph<V> · Adjacency Matrix',
      subtitle:
        'Generic simple undirected graph backed by a boolean[][] adjacency matrix, vertexToIndex dictionary, indexToVertex[] array, and numVertices compact prefix [0..numVertices-1] without stored edge count'
    },
    {
      id: 'dft',
      category: 'graph',
      href: 'dft.html',
      shortLabel: 'DFT (Graphs)',
      fullTitle: 'DFTPaths<V> · Depth-First Graph Traversal',
      subtitle: 'Generic depth-first traversal on undirected graphs with explicit edge stack, spanning tree, parentOf dictionary, and path reconstruction'
    },
    {
      id: 'bft',
      category: 'graph',
      href: 'bft.html',
      shortLabel: 'BFT (Graphs)',
      fullTitle: 'BFTPaths<V> · Breadth-First Graph Traversal',
      subtitle: 'Generic breadth-first traversal with FIFO edge queue, shortest-edge spanning tree, parentOf dictionary, and shortest unweighted paths'
    },
    {
      id: 'dijkstra',
      category: 'graph',
      href: 'dijkstra.html',
      shortLabel: 'Dijkstra (Graphs)',
      fullTitle: 'DijkstraPaths<V> · Weighted Shortest Paths',
      subtitle: 'Generic shortest-path algorithm for non-negatively weighted directed or undirected graphs using a min-priority queue and optional path recovery'
    },
    {
      id: 'prim',
      category: 'graph',
      href: 'prim.html',
      shortLabel: 'Prim MST (Graphs)',
      fullTitle: 'PrimMST<V> · Minimum Spanning Tree',
      subtitle: 'Generic minimum spanning tree algorithm for weighted undirected graphs using a min-priority queue, spanningTree dictionary, and progressive vertex coloring'
    },
    {
      id: 'kruskal',
      category: 'graph',
      href: 'kruskal.html',
      shortLabel: 'Kruskal MST (Graphs)',
      fullTitle: 'KruskalMST<V> · Minimum Spanning Tree',
      subtitle: 'Generic minimum spanning tree algorithm for weighted undirected graphs using a min-priority queue of edges, Union-Find disjoint sets, and cycle rejection'
    },
    {
      id: 'isforest',
      category: 'graph',
      href: 'isforest.html',
      shortLabel: 'Forest Check',
      fullTitle: 'IsForest<V> · Connected-Component Forest Detector',
      subtitle: 'Checks whether an undirected graph is a forest by extracting each component via DFT/BFT in one step, building its induced subgraph, and verifying |E| = |V| − 1'
    },
    {
      id: 'bicolor',
      category: 'graph',
      href: 'bicolor.html',
      shortLabel: '2-Coloring (Graphs)',
      fullTitle: 'BiColor<V> · Bipartite 2-Coloring Checker',
      subtitle: 'Determines whether an undirected graph is 2-colorable using step-by-step DFT/BFT over (parent → v, color) triples, a colorOf dictionary, and contradiction detection'
    },
    {
      id: 'findcycle',
      category: 'graph',
      href: 'findcycle.html',
      shortLabel: 'Cycle Finder',
      fullTitle: 'FindCycle<V> · Undirected Cycle Detection & Extraction',
      subtitle: 'Finds and extracts a simple cycle in an undirected graph via step-by-step DFT/BFT over (parent → v) edges, parentOf dictionary, unprocessed set, and LCA trace'
    },
    {
      id: 'kahn',
      category: 'graph',
      href: 'kahn.html',
      shortLabel: 'Kahn (Topo Sort)',
      fullTitle: 'Kahn<V> · Topological Sort & Directed Cycle Detection',
      subtitle: 'Computes a topological ordering on a directed graph via live inDegree dictionary, FIFO Queue or lexicographical Min-PQ, relaxed edge dimming, and blocked-subgraph cycle detection'
    },
    {
      id: 'unionfind',
      category: 'graph',
      href: 'unionfind.html',
      shortLabel: 'Union-Find',
      fullTitle: 'Union-Find · Disjoint-Set Equivalence Classes',
      subtitle: 'Disjoint-set partition forest with root self-loops, synchronized parent[] array, union by size/rank, and path compression'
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
