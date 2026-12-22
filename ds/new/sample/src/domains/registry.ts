import type { HelpSection, InspectorRow, LegendSampleItem } from '../core/types';

export type VisualizerDomainId = 'avl' | 'avlset' | 'avldictionary' | 'bst' | 'linkedstack' | 'linkedqueue' | 'javalinkedlist' | 'javaarraystack' | 'javaarrayqueue' | 'javaarraylist' | 'bft' | 'dft' | 'leftist' | 'maxiphobic' | 'hashfunctions' | 'dijkstra' | 'dijkstraopt' | 'linearprobing' | 'separatechaining' | 'sortedarrayset' | 'sortedlinkedset' | 'singly' | 'linked' | 'playlist' | 'heap' | 'arraylist' | 'scheduler' | 'binaryheap';

export interface DomainDescriptor {
  id: VisualizerDomainId;
  shortLabel: string;
  fullTitle: string;
  subtitle: string;
  drawerTitle: string;
  defaultStatus: string;
  getLegendItems: (viewOpts: Record<string, boolean>) => LegendSampleItem[];
  helpTitle: string;
  helpSections: HelpSection[];
}

export const DOMAIN_DESCRIPTORS: Record<VisualizerDomainId, DomainDescriptor> = {
  sortedarrayset: {
    id: 'sortedarrayset', shortLabel: 'Sorted Array Set', fullTitle: 'Sorted Array Set',
    subtitle: 'A sorted set backed by a resizable array', drawerTitle: 'Set',
    defaultStatus: 'Ready. Click a value to select it.', helpTitle: 'Sorted Array Set',
    getLegendItems: () => [
      { id: 'reference', label: 'Reference', swatchKind: 'colorBox', color: '#99FFFF' },
      { id: 'value', label: 'Element', swatchKind: 'colorBox', color: '#B0F9B0' },
      { id: 'focus', label: 'Current element', swatchKind: 'colorBox', color: '#00E676' }
    ],
    helpSections: [{ title: 'Sorted set', paragraphs: ['Elements are unique and sorted. Binary search finds an element or its insertion point.'],
      }, { title: 'Set operations', paragraphs: ['Union, intersection and difference merge two ordered sets and replace the current set with the result.'] }]
  },
  sortedlinkedset: {
    id: 'sortedlinkedset', shortLabel: 'Sorted Linked Set', fullTitle: 'Sorted Linked Set',
    subtitle: 'A sorted set backed by linked nodes', drawerTitle: 'Set',
    defaultStatus: 'Ready. Click a value to select it.', helpTitle: 'Sorted Linked Set',
    getLegendItems: () => DOMAIN_DESCRIPTORS.sortedarrayset.getLegendItems({}),
    helpSections: [{ title: 'Sorted set', paragraphs: ['Elements are unique and sorted. Finder walks the linked list until it finds the target or its insertion point.'] },
      { title: 'Set operations', paragraphs: ['Union, intersection and difference merge two ordered sets and replace the current set with the result.'] }]
  },
  linearprobing: {
    id: 'linearprobing', shortLabel: 'Linear Probing', fullTitle: 'Linear Probing Hash Table',
    subtitle: 'Resolve collisions by probing consecutive slots', drawerTitle: 'Table',
    defaultStatus: 'Ready. Click a key to copy it.', helpTitle: 'Linear Probing Hash Table',
    getLegendItems: () => [
      { id: 'cell', label: 'Array slot', swatchKind: 'colorBox', color: '#99FFFF' },
      { id: 'key', label: 'Stored key', swatchKind: 'colorBox', color: '#B0F9B0' },
      { id: 'check', label: 'Probe check', swatchKind: 'colorBox', color: '#E1BEE7' },
      { id: 'hit', label: 'Match / insert', swatchKind: 'colorBox', color: '#00E676' },
      { id: 'miss', label: 'Miss / hole', swatchKind: 'colorBox', color: '#D32F2F' },
      { id: 'path', label: 'Probe path', swatchKind: 'line', color: '#7F00FF' }
    ],
    helpSections: [{ title: 'Linear probing', paragraphs: ['Keys are stored in the next available slot after their home hash. Deleting a key repairs the cluster by rehashing or backward shifting.'] },
      { title: 'Resizing', paragraphs: ['When the load factor exceeds the configured threshold, keys are rehashed into a larger prime-sized array.'] }]
  },
  separatechaining: {
    id: 'separatechaining', shortLabel: 'Separate Chaining', fullTitle: 'Separate Chaining Hash Table',
    subtitle: 'Resolve collisions using linked chains', drawerTitle: 'Table',
    defaultStatus: 'Ready. Click a key to copy it.', helpTitle: 'Separate Chaining Hash Table',
    getLegendItems: () => DOMAIN_DESCRIPTORS.linearprobing.getLegendItems({}),
    helpSections: [{ title: 'Separate chaining', paragraphs: ['Each bucket points to a linked list. Search traverses the list; insertion adds a new node at its head.'] },
      { title: 'Resizing', paragraphs: ['When the load factor exceeds the configured threshold, nodes are rehashed into a larger prime-sized array.'] }]
  },
  dijkstra: {
    id: 'dijkstra', shortLabel: 'Dijkstra', fullTitle: 'Dijkstra Shortest Paths',
    subtitle: 'Find shortest paths from a source', drawerTitle: 'Shortest Paths',
    defaultStatus: 'Choose a source and start the algorithm.', helpTitle: 'Dijkstra Shortest Paths',
    getLegendItems: () => [
      { id: 'unoptimized', label: 'Unoptimized vertex', swatchKind: 'dot', color: '#99FFFF' },
      { id: 'optimized', label: 'Optimized vertex', swatchKind: 'dot', color: '#B0F9B0' },
      { id: 'active', label: 'Processing vertex', swatchKind: 'dot', color: '#fef08a' },
      { id: 'edge', label: 'Active edge', swatchKind: 'line', color: '#f97316' },
      { id: 'tree', label: 'Optimal path edge', swatchKind: 'line', color: '#e11d48' }
    ],
    helpSections: [{ title: 'Dijkstra', paragraphs: ['For non-negative weights, repeatedly choose the cheapest extension from an optimized vertex to an unoptimized vertex.'] }]
  },
  dijkstraopt: {
    id: 'dijkstraopt', shortLabel: 'Dijkstra Optimized', fullTitle: 'Dijkstra Shortest Paths · Optimized',
    subtitle: 'Explore a persistent priority queue on editable graphs', drawerTitle: 'Shortest Paths',
    defaultStatus: 'Edit the graph or choose a source and start.', helpTitle: 'Dijkstra Shortest Paths · Optimized',
    getLegendItems: () => DOMAIN_DESCRIPTORS.dijkstra.getLegendItems({}),
    helpSections: [{ title: 'Optimized Dijkstra', paragraphs: ['Keep extensions in a priority queue. When an extension reaches an already optimized vertex, discard it as stale. Directed and disconnected graphs are supported.'] }]
  },
  hashfunctions: {
    id: 'hashfunctions', shortLabel: 'Hash Functions', fullTitle: 'Hash Functions Lab',
    subtitle: 'Compare the distribution of hash functions', drawerTitle: 'Distribution',
    defaultStatus: 'Choose a configuration and run the simulation.', helpTitle: 'Hash Functions Lab',
    getLegendItems: () => [
      { id: 'expected', label: 'Expected value (N/M)', swatchKind: 'line', color: '#AA00FF' },
      { id: 'uniform', label: 'Uniform (≤ 50% deviation)', swatchKind: 'colorBox', color: '#388E3C' },
      { id: 'moderate', label: 'Moderate deviation (> 50%)', swatchKind: 'colorBox', color: '#F57C00' },
      { id: 'high', label: 'High clustering (> 100%)', swatchKind: 'colorBox', color: '#D32F2F' }
    ],
    helpSections: [{ title: 'Hash functions', paragraphs: ['Compare modular, multiply-add-divide (MAD), and polynomial string hashing using different table sizes and key patterns.'] },
      { title: 'Distribution', paragraphs: ['The histogram shows bucket counts and the expected value N/M. Standard deviation and coefficient of variation quantify clustering.'] }]
  },
  leftist: {
    id: 'leftist', shortLabel: 'Leftist Heap', fullTitle: 'Weight-Biased Leftist Heap',
    subtitle: 'A mergeable minimum heap', drawerTitle: 'Heap Details',
    defaultStatus: 'Ready. Click a node to copy its value.', helpTitle: 'Leftist Heap',
    getLegendItems: () => [
      { id: 'default', label: 'First heap', swatchKind: 'dot', color: '#58a6ff' },
      { id: 'second', label: 'Second heap', swatchKind: 'dot', color: '#ce93d8' },
      { id: 'compare', label: 'Comparing', swatchKind: 'dot', color: '#ffb300' },
      { id: 'weight', label: 'Subtree weight', swatchKind: 'symbol', symbol: 'w' }
    ],
    helpSections: [{ title: 'Weight-biased leftist heap', paragraphs: ['Merge recursively follows right children and swaps children when necessary to keep the left subtree at least as large as the right subtree.'] },
      { title: 'Operations', paragraphs: ['Insert, delete minimum and merge are logarithmic; minimum is constant time. Bottom-up construction merges pairs of singleton heaps.'] }]
  },
  maxiphobic: {
    id: 'maxiphobic', shortLabel: 'Maxiphobic Heap', fullTitle: 'Maxiphobic Heap',
    subtitle: 'A mergeable minimum heap', drawerTitle: 'Heap Details',
    defaultStatus: 'Ready. Click a node to copy its value.', helpTitle: 'Maxiphobic Heap',
    getLegendItems: () => DOMAIN_DESCRIPTORS.leftist.getLegendItems({}),
    helpSections: [{ title: 'Maxiphobic heap', paragraphs: ['After choosing the smaller root, merge keeps the largest of the three remaining subtrees and recursively merges the other two.'] },
      { title: 'Operations', paragraphs: ['Insert, delete minimum and merge are logarithmic; minimum is constant time. Bottom-up construction merges pairs of singleton heaps.'] }]
  },
  bft: {
    id: 'bft', shortLabel: 'BFT', fullTitle: 'Breadth-First Traversal',
    subtitle: 'Traverse a graph using a queue', drawerTitle: 'Traversal Details',
    defaultStatus: 'Choose a graph and source, then start the traversal.', helpTitle: 'Breadth-First Traversal',
    getLegendItems: () => [
      { id: 'default', label: 'Unvisited', swatchKind: 'dot', color: '#B0F9B0' },
      { id: 'visited', label: 'Visited', swatchKind: 'dot', color: '#FFFF33' },
      { id: 'current', label: 'Current', swatchKind: 'dot', color: '#CC99FF' },
      { id: 'tree', label: 'Traversal tree edge', swatchKind: 'line', color: '#cc0000' },
      { id: 'considered', label: 'Considering neighbor', swatchKind: 'line', color: '#7F00FF' }
    ],
    helpSections: [{ title: 'Breadth-first traversal', paragraphs: ['A queue stores source-destination pairs. Vertices are marked when removed from the queue, and the parent map records the traversal tree.'] },
      { title: 'Complexity', paragraphs: ['O(V + E) for adjacency-list traversal.'] }]
  },
  dft: {
    id: 'dft', shortLabel: 'DFT', fullTitle: 'Depth-First Traversal',
    subtitle: 'Traverse a graph using a stack', drawerTitle: 'Traversal Details',
    defaultStatus: 'Choose a graph and source, then start the traversal.', helpTitle: 'Depth-First Traversal',
    getLegendItems: () => DOMAIN_DESCRIPTORS.bft.getLegendItems({}),
    helpSections: [{ title: 'Depth-first traversal', paragraphs: ['A stack stores source-destination pairs. Vertices are marked when removed from the stack, and the parent map records the traversal tree.'] },
      { title: 'Complexity', paragraphs: ['O(V + E) for adjacency-list traversal.'] }]
  },
  javaarraylist: {
    id: 'javaarraylist', shortLabel: 'Array List (Java)', fullTitle: 'ArrayList · Java References',
    subtitle: 'A resizable indexed list of object references', drawerTitle: 'List Details',
    defaultStatus: 'Ready. Click a slot to copy its index and value.', helpTitle: 'Array List',
    getLegendItems: () => DOMAIN_DESCRIPTORS.linkedstack.getLegendItems({}),
    helpSections: [
      { title: 'Array list', paragraphs: ['The backing array stores object references. Insertion and deletion shift references, and a full array is replaced with a larger one.'] },
      { title: 'Operations', bullets: [
        { lead: 'Get / Set:', text: 'Access an index directly', complexity: 'O(1)' },
        { lead: 'Append:', text: 'Insert at the end, resizing when necessary', complexity: 'O(1) amortized' },
        { lead: 'Insert / Delete / Iterate:', text: 'Shift or visit elements', complexity: 'O(n)' }
      ] }
    ]
  },
  javaarrayqueue: {
    id: 'javaarrayqueue', shortLabel: 'Array Queue', fullTitle: 'ArrayQueue · Java References',
    subtitle: 'A resizable circular array-backed queue', drawerTitle: 'Queue Details',
    defaultStatus: 'Ready. Click a value to copy it.', helpTitle: 'Array Queue',
    getLegendItems: () => DOMAIN_DESCRIPTORS.linkedstack.getLegendItems({}),
    helpSections: [
      { title: 'Circular array queue', paragraphs: ['The first and last indices wrap around the array. When the array fills, its references are copied in queue order into a larger array.'] },
      { title: 'Operations', bullets: [
        { lead: 'Enqueue:', text: 'Insert at the last index, resizing when necessary', complexity: 'O(1) amortized' },
        { lead: 'Dequeue / First / Size / isEmpty:', text: 'Use the indices and size field', complexity: 'O(1)' },
        { lead: 'Clear:', text: 'Null the active references', complexity: 'O(n)' }
      ] }
    ]
  },
  javaarraystack: {
    id: 'javaarraystack', shortLabel: 'Array Stack', fullTitle: 'ArrayStack · Java References',
    subtitle: 'A resizable array-backed stack of object references', drawerTitle: 'Stack Details',
    defaultStatus: 'Ready. Click a value to copy it.', helpTitle: 'Array Stack',
    getLegendItems: () => DOMAIN_DESCRIPTORS.linkedstack.getLegendItems({}),
    helpSections: [
      { title: 'Array stack', paragraphs: ['The backing array stores references to objects. When full, it doubles in capacity and copies those references into a new array.'] },
      { title: 'Operations', bullets: [
        { lead: 'Push:', text: 'Insert at the top, resizing when necessary', complexity: 'O(1) amortized' },
        { lead: 'Pop / Top / Size / isEmpty:', text: 'Use the size field directly', complexity: 'O(1)' },
        { lead: 'Clear:', text: 'Null the active references', complexity: 'O(n)' }
      ] }
    ]
  },
  javalinkedlist: {
    id: 'javalinkedlist', shortLabel: 'Linked List (Java)', fullTitle: 'LinkedList · Java References',
    subtitle: 'An indexed linked list with an iterator', drawerTitle: 'List Details',
    defaultStatus: 'Ready. Click a node to copy its element.', helpTitle: 'Linked List',
    getLegendItems: () => DOMAIN_DESCRIPTORS.linkedstack.getLegendItems({}),
    helpSections: [
      { title: 'Linked list', paragraphs: ['The first and last references mark the ends of the list. An iterator advances through the nodes using its current reference.'] },
      { title: 'Operations', bullets: [
        { lead: 'Append / Prepend:', text: 'Insert at either end', complexity: 'O(1)' },
        { lead: 'Insert / Get / Set / Delete:', text: 'Traverse to the requested index', complexity: 'O(n)' },
        { lead: 'Iterate:', text: 'Visit each element in order', complexity: 'O(n)' }
      ] }
    ]
  },
  linkedqueue: {
    id: 'linkedqueue', shortLabel: 'Linked Queue', fullTitle: 'LinkedQueue · Java References',
    subtitle: 'A linked FIFO queue with first and last references', drawerTitle: 'Queue Details',
    defaultStatus: 'Ready. Click a node to copy its element.', helpTitle: 'Linked Queue',
    getLegendItems: () => DOMAIN_DESCRIPTORS.linkedstack.getLegendItems({}),
    helpSections: [
      { title: 'Linked queue', paragraphs: ['The first and last references mark the ends of the queue. Removed nodes become unreachable and can be reclaimed by the Java garbage collector.'] },
      { title: 'Operations', bullets: [
        { lead: 'Enqueue / Dequeue / First:', text: 'Use the end references directly', complexity: 'O(1)' },
        { lead: 'Clear:', text: 'Set both references to null and size to zero', complexity: 'O(1)' }
      ] }
    ]
  },
  linkedstack: {
    id: 'linkedstack', shortLabel: 'Linked Stack', fullTitle: 'LinkedStack · Java References',
    subtitle: 'A linked LIFO stack and its object references', drawerTitle: 'Stack Details',
    defaultStatus: 'Ready. Click a node to copy its element.', helpTitle: 'Linked Stack',
    getLegendItems: () => [
      { id: 'value', label: 'Element object / size', swatchKind: 'colorBox', color: '#B6F8B6' },
      { id: 'reference', label: 'Object reference', swatchKind: 'ptrArrow' },
      { id: 'null', label: 'Null reference', swatchKind: 'ptrNull' },
      { id: 'uninitialized', label: 'Uninitialized reference', swatchKind: 'ptrBox' },
      { id: 'read', label: 'Reading', swatchKind: 'dot', color: '#00B843' },
      { id: 'write', label: 'Writing', swatchKind: 'dot', color: '#E60000' }
    ],
    helpSections: [
      { title: 'Linked stack', paragraphs: ['The top reference points to the first node; each node references its element and the next node. Removed nodes become unreachable and can be reclaimed by the garbage collector.'] },
      { title: 'Operations', bullets: [
        { lead: 'Push / Pop / Top:', text: 'Operate directly on the top reference', complexity: 'O(1)' },
        { lead: 'Clear:', text: 'Set top to null and size to zero', complexity: 'O(1)' }
      ] }
    ]
  },
  avldictionary: {
    id: 'avldictionary', shortLabel: 'AVL Dictionary', fullTitle: 'AVL Dictionary · Key-Value Tree',
    subtitle: 'A dictionary of entries backed by an AVL tree', drawerTitle: 'Dictionary Views',
    defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, click a node to copy its key and value.',
    helpTitle: 'AVL Dictionary Operations',
    getLegendItems: viewOpts => [
      { id: 'entry', label: viewOpts.structView ? 'Entry: key / value; elem / H / L / R' : 'Key / value', swatchKind: 'dot', color: '#B0F9B0' },
      ...DOMAIN_DESCRIPTORS.avl.getLegendItems(viewOpts).slice(1)
    ],
    helpSections: [
      { title: 'Dictionary', paragraphs: ['Keys are unique integers. Inserting an existing key replaces its value; AVL rotations maintain logarithmic height.'] },
      { title: 'Operations', bullets: [
        { lead: 'insert / delete / valueOf / isDefinedAt:', text: 'Search by key', complexity: 'O(log n)' },
        { lead: 'minimum / maximum:', text: 'Find the entry with the smallest or largest key', complexity: 'O(log n)' },
        { lead: 'Implementation:', text: 'Inspect the entry pair and the tree pointers.' }
      ] }
    ]
  },
  bst: {
    id: 'bst', shortLabel: 'BST', fullTitle: 'Binary Search Tree',
    subtitle: 'Unbalanced binary search tree with traversal and memory views',
    drawerTitle: 'Tree Traversals', defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, click a node to copy its value.',
    helpTitle: 'Binary Search Tree',
    getLegendItems: viewOpts => [
      { id: 'normal', label: viewOpts.structView ? 'Value / Elem / Left / Right' : 'Tree node', swatchKind: 'dot', color: '#B0F9B0' },
      { id: 'visit', label: 'Visiting', swatchKind: 'dot', color: '#1E88E5' },
      { id: 'new', label: 'Inserted', swatchKind: 'dot', color: '#43A047' },
      { id: 'found', label: 'Found', swatchKind: 'dot', color: '#00C853' },
      { id: 'delete', label: 'Deleting', swatchKind: 'dot', color: '#E53935' },
      { id: 'processed', label: 'Processed', swatchKind: 'dot', color: '#00ACC1' },
      { id: 'path', label: 'Active path', swatchKind: 'line', color: '#FF8F00' }
    ],
    helpSections: [
      { title: 'Search tree', paragraphs: ['Each node is greater than its left subtree and less than its right subtree. The tree is not automatically balanced.'] },
      { title: 'Operations', bullets: [
        { lead: 'Insert / Delete / Search:', text: 'Follow the search path', complexity: 'O(h)' },
        { lead: 'InOrder:', text: 'Visit nodes in sorted order', complexity: 'O(n)' },
        { lead: 'Skewed O(n):', text: 'Insert sorted values to demonstrate worst-case height.' }
      ] }
    ]
  },
  avlset: {
    id: 'avlset', shortLabel: 'AVL Set', fullTitle: 'AVL Set · Self-Balancing Search Tree',
    subtitle: 'Set operations backed by an AVL tree', drawerTitle: 'Set Views',
    defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, click a node to copy its value.',
    helpTitle: 'AVL Set Operations',
    getLegendItems: viewOpts => DOMAIN_DESCRIPTORS.avl.getLegendItems(viewOpts),
    helpSections: [
      { title: 'AVL set', paragraphs: ['A set of unique integers stored in an AVL-balanced binary search tree.'] },
      { title: 'Operations', bullets: [
        { lead: 'insert / delete / contains:', text: 'Search and rebalance as needed', complexity: 'O(log n)' },
        { lead: 'minimum / maximum:', text: 'Follow left or right links', complexity: 'O(log n)' }
      ] }
    ]
  },
  binaryheap: {
    id: 'binaryheap', shortLabel: 'Binary Heap',
    fullTitle: 'Binary Min-Heap · Tree & Array',
    subtitle: 'Complete binary tree mapped to contiguous array indices',
    drawerTitle: 'Heap State', defaultStatus: 'Ready. Hover a node or array cell to inspect its index mapping.',
    helpTitle: 'Binary Min-Heap', getLegendItems: () => [
      { id: 'normal', label: 'Heap element', swatchKind: 'dot', color: '#B0F9B0' },
      { id: 'new', label: 'Inserted / parent', swatchKind: 'dot', color: '#CE93D8' },
      { id: 'compare', label: 'Comparing', swatchKind: 'dot', color: '#80DEEA' },
      { id: 'satisfied', label: 'Order satisfied', swatchKind: 'dot', color: '#00C853' },
      { id: 'heapified', label: 'Heapified', swatchKind: 'dot', color: '#FFF176' },
      { id: 'delete', label: 'Deleting', swatchKind: 'dot', color: '#E53935' }
    ],
    helpSections: [
      { title: 'Array mapping', paragraphs: ['For index i, the parent is floor((i - 1) / 2), and the children are at 2i + 1 and 2i + 2.'] },
      { title: 'Operations', bullets: [
        { lead: 'Insert / Delete Min:', text: 'Sift up or down', complexity: 'O(log n)' },
        { lead: 'Minimum:', text: 'Read the root', complexity: 'O(1)' },
        { lead: 'Build Heap:', text: 'Bottom-up Floyd heap construction', complexity: 'O(n)' }
      ] }
    ]
  },
  scheduler: {
    id: 'scheduler', shortLabel: 'Task Scheduler',
    fullTitle: 'Task Scheduler · Circular Linked List',
    subtitle: 'Weighted round-robin scheduling with circular C pointers',
    drawerTitle: 'Scheduler State', defaultStatus: 'Ready. Click a task to copy its fields.',
    helpTitle: 'Task Scheduler',
    getLegendItems: () => [
      { id: 'task', label: 'Task fields', swatchKind: 'colorBox', color: '#FFF59D' },
      { id: 'pointer', label: 'Initialized pointer', swatchKind: 'ptrArrow' },
      { id: 'null', label: 'NULL pointer', swatchKind: 'ptrNull' },
      { id: 'uninit', label: 'Uninitialized pointer', swatchKind: 'ptrBox' },
      { id: 'read', label: 'Read / traversal', swatchKind: 'dot', color: '#00B843' },
      { id: 'write', label: 'Write', swatchKind: 'dot', color: '#E60000' },
      { id: 'dangling', label: 'Dangling pointer', swatchKind: 'dot', color: '#EF6C00' }
    ],
    helpSections: [
      { title: 'Circular scheduler', paragraphs: ['p_last points to the last node, whose p_next points back to the first. Each task has an ID, a name and a quantum.'] },
      { title: 'Operations', bullets: [
        { lead: 'Enqueue / First / Dequeue:', text: 'Use the tail pointer for direct access', complexity: 'O(1)' },
        { lead: 'Run first:', text: 'Rotate the tail pointer to schedule the next task', complexity: 'O(1)' },
        { lead: 'Size / Print / Clear:', text: 'Traverse the circular list', complexity: 'O(n)' }
      ] }
    ]
  },
  arraylist: {
    id: 'arraylist',
    shortLabel: 'ArrayList',
    fullTitle: 'ArrayList · C-Style Contiguous Storage',
    subtitle: 'Dynamic array storage, resizing and indexed operations',
    drawerTitle: 'ArrayList State',
    defaultStatus: 'Ready. Click a cell to copy its value and index.',
    helpTitle: 'ArrayList Operations',
    getLegendItems: () => [
      { id: 'active', label: 'Active element', swatchKind: 'colorBox', color: '#B6F8B6' },
      { id: 'unused', label: 'Unused allocated cell', swatchKind: 'colorBox', color: '#FFF7B3' },
      { id: 'pointer', label: 'Pointer', swatchKind: 'ptrArrow' },
      { id: 'write', label: 'Write / shift', swatchKind: 'dot', color: '#E60000' }
    ],
    helpSections: [
      { title: 'Storage', paragraphs: ['The elements pointer refers to a contiguous buffer. Size counts active values; capacity counts allocated cells. Clearing retains the buffer.'] },
      { title: 'Operations', bullets: [
        { lead: 'Get / Set:', text: 'Direct indexed access', complexity: 'O(1)' },
        { lead: 'Append:', text: 'Double capacity when full', complexity: 'O(1) amortized' },
        { lead: 'Insert / Delete:', text: 'Shift subsequent elements', complexity: 'O(n)' }
      ] }
    ]
  },
  avl: {
    id: 'avl',
    shortLabel: 'AVL Tree',
    fullTitle: 'Adelson-Velskii & Landis (AVL) Tree',
    subtitle: 'Self-balancing binary search tree with live memory-structure inspection',
    drawerTitle: 'Tree Traversals',
    defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, click a node to copy its value.',
    helpTitle: 'AVL Tree Algorithms & Controls',
    getLegendItems: viewOpts => {
      const structView = Boolean(viewOpts.structView);
      return [
        structView
          ? { id: 'sample-struct', label: 'Val / Elem / H / L / R', swatchKind: 'avlStruct' }
          : { id: 'sample-circle', label: 'BF / Value / Height', swatchKind: 'avlCircle' },
        { id: 'balanced', label: 'Balanced Node', swatchKind: 'dot', color: '#B0F9B0', borderColor: '#66BB6A' },
        { id: 'visiting', label: 'Visiting', swatchKind: 'dot', color: '#1E88E5' },
        { id: 'check', label: 'Checking Balance', swatchKind: 'dot', color: '#CE93D8', borderColor: '#8E24AA' },
        { id: 'new', label: 'New / Replaced', swatchKind: 'dot', color: '#43A047' },
        { id: 'found', label: 'Found', swatchKind: 'dot', color: '#00C853' },
        { id: 'delete', label: 'Deleting', swatchKind: 'dot', color: '#E53935' },
        { id: 'pivot', label: 'Pivot', swatchKind: 'dot', color: '#F4511E' },
        { id: 'child', label: 'Child', swatchKind: 'dot', color: '#FFB300' },
        { id: 'active-path', label: 'Active Path', swatchKind: 'line', color: '#FF8F00' },
        { id: 'unbalanced', label: 'Unbalanced Path', swatchKind: 'line', color: '#AA00FF', thick: true },
        { id: 'rot', label: 'Rotation', swatchKind: 'symbol', symbol: '↻', color: '#D50000' },
        { id: 'rep', label: 'Value Replacement', swatchKind: 'symbol', symbol: '→', color: '#D50000' },
        structView
          ? { id: 'null-ptr', label: 'Null Pointer', swatchKind: 'ptrNull' }
          : { id: 'null-link', label: 'Null Link', swatchKind: 'line', color: '#1976D2' }
      ];
    },
    helpSections: [
      {
        title: 'AVL Property',
        paragraphs: [
          'An AVL tree is a self-balancing Binary Search Tree (BST) where the height difference between left and right subtrees is at most 1 for every node.',
          'Balance Factor (BF) = Height(Left) − Height(Right). Valid values are in {-1, 0, 1}.'
        ]
      },
      {
        title: 'Complexity',
        bullets: [
          { lead: 'Search:', text: 'Balanced binary search', complexity: 'O(log n)' },
          { lead: 'Insert:', text: 'BST insert + at most one single or double rotation', complexity: 'O(log n)' },
          { lead: 'Delete:', text: 'BST delete + ancestor rebalancing', complexity: 'O(log n)' }
        ]
      },
      {
        title: 'Rotations & Views',
        bullets: [
          { lead: 'Right (LL) / Left (RR):', text: 'Single rotation when child leans in the same direction.' },
          { lead: 'Left-Right (LR) / Right-Left (RL):', text: 'Double rotation for zig-zag imbalance.' },
          { lead: 'Implementation View:', text: 'Toggle Implementation to inspect memory records (value box, elem pointer, height, left/right pointers, root).' }
        ]
      }
    ]
  },
  singly: {
    id: 'singly',
    shortLabel: 'Singly Linked List',
    fullTitle: 'Singly Linked List · C-Style Memory & Pointers',
    subtitle: 'Step-by-step C pointer assignments, heap node lifecycle & dangling references',
    drawerTitle: 'List State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click node to copy value & index.',
    helpTitle: 'Singly Linked List (C-Style Memory & Pointers)',
    getLegendItems: () => [
      { id: 'sll-val', label: 'element / size', swatchKind: 'colorBox', color: '#B6F8B6', borderColor: '#66BB6A' },
      { id: 'sll-uninit', label: 'uninitialized pointer', swatchKind: 'ptrBox' },
      { id: 'sll-null', label: 'null pointer (no arrow)', swatchKind: 'ptrNull' },
      { id: 'sll-init', label: 'initialized pointer', swatchKind: 'ptrArrow' },
      { id: 'sll-idle', label: 'idle / normal reference', swatchKind: 'dot', color: '#1565C0' },
      { id: 'sll-read', label: 'read / traversal / source', swatchKind: 'dot', color: '#00B843' },
      { id: 'sll-write', label: 'write / modified target', swatchKind: 'dot', color: '#E60000' },
      { id: 'sll-dangling', label: 'dangling pointer', swatchKind: 'dot', color: '#EF6C00' }
    ],
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'A singly linked list is a chain of heap-allocated nodes. Each node stores an element field and a p_next pointer (or NULL at the tail). The list itself is represented solely by p_first (a pointer to the first node, or NULL when empty).'
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Pointer states:', text: 'Uninitialized pointer boxes are empty inside; NULL pointers display a centered dot without an arrow; initialized pointers display a centered dot and an arrow to their target node.' },
          { lead: 'Reference colors:', text: 'Blue indicates an idle reference, green highlights a pointer/value being read or traversed (source), and red highlights a pointer/field being written (target).' },
          { lead: 'Heap vs. Local stack pointers:', text: 'Nodes stay on the heap until explicitly freed. Local pointers (p_current, p_previous, p_last, p_delete, p_node) are deallocated when the operation returns.' },
          { lead: 'Dangling pointer (orange):', text: 'Still holds the address of a freed node; accessing it is invalid until reassigned or cleared.' }
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'New:', text: 'Empty list (p_first = NULL)', complexity: 'O(1)' },
          { lead: 'Prepend:', text: 'Allocates node and updates p_first', complexity: 'O(1)' },
          { lead: 'Append:', text: 'Traverses from p_first to the tail with p_last and links the new node', complexity: 'O(n)' },
          { lead: 'Insert / Sorted Insert / Delete:', text: 'Traverses with p_previous and p_current and updates links', complexity: 'O(n)' },
          { lead: 'Get / Set / Size:', text: 'Traverses from p_first to index i or NULL', complexity: 'O(n)' },
          { lead: 'Clear:', text: 'Frees every heap node sequentially, then sets p_first = NULL', complexity: 'O(n)' }
        ]
      }
    ]
  },
  linked: {
    id: 'linked',
    shortLabel: 'Linked List',
    fullTitle: 'Linked List · C-Style Memory & Pointers',
    subtitle: 'A singly linked list with first and last pointers and a size field',
    drawerTitle: 'List State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click node to copy value & index.',
    helpTitle: 'Linked List (C-Style Memory & Pointers)',
    getLegendItems: () => [
      { id: 'value', label: 'element / size', swatchKind: 'colorBox', color: '#B6F8B6', borderColor: '#66BB6A' },
      { id: 'list', label: 'pointer to list', swatchKind: 'colorBox', color: '#C78CFF', borderColor: '#8D35C9' },
      { id: 'uninit', label: 'uninitialized pointer', swatchKind: 'ptrBox' },
      { id: 'null', label: 'null pointer (no arrow)', swatchKind: 'ptrNull' },
      { id: 'init', label: 'initialized pointer', swatchKind: 'ptrArrow' },
      { id: 'idle', label: 'idle / normal reference', swatchKind: 'dot', color: '#1565C0' },
      { id: 'read', label: 'read / traversal / source', swatchKind: 'dot', color: '#00B843' },
      { id: 'write', label: 'write / modified target', swatchKind: 'dot', color: '#E60000' },
      { id: 'dangling', label: 'dangling pointer', swatchKind: 'dot', color: '#EF6C00' }
    ],
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: ['A singly linked list of heap nodes, with p_first, p_last and size stored in a list struct. The tail pointer allows direct tail access and constant-time appends.']
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Append / Prepend:', text: 'Update the first or last pointer', complexity: 'O(1)' },
          { lead: 'Insert / Delete:', text: 'Traverse to the selected index', complexity: 'O(n)' },
          { lead: 'Get / Set:', text: 'Traverse to the index; tail access is direct', complexity: 'O(n)' },
          { lead: 'Clear:', text: 'Free each node and reset the fields', complexity: 'O(n)' }
        ]
      },
      {
        title: 'Pointer States',
        paragraphs: ['Empty boxes are uninitialized, dots without arrows are NULL, and orange references point to freed memory. Green marks reads and red marks writes.']
      }
    ]
  },
  playlist: {
    id: 'playlist',
    shortLabel: 'Doubly Linked PlayList',
    fullTitle: 'PlayList · Doubly Linked List',
    subtitle: 'Step-by-step C pointer semantics, malloc/free lifecycle & dangling references',
    drawerTitle: 'PlayList State',
    defaultStatus: 'Ready. Click node to copy Target, right-click to copy Song.',
    helpTitle: 'Doubly Linked PlayList',
    getLegendItems: () => [
      { id: 'song', label: 'songName', swatchKind: 'colorBox', color: '#FFF59D', borderColor: '#D4B106' },
      { id: 'plist', label: 'pointer to PlayList', swatchKind: 'colorBox', color: '#C78CFF', borderColor: '#8D35C9' },
      { id: 'uninit', label: 'uninitialized pointer', swatchKind: 'ptrBox' },
      { id: 'null', label: 'null pointer (no arrow)', swatchKind: 'ptrNull' },
      { id: 'init', label: 'initialized pointer', swatchKind: 'ptrArrow' },
      { id: 'idle', label: 'idle / normal reference', swatchKind: 'dot', color: '#1565C0' },
      { id: 'read', label: 'read / traversal / source', swatchKind: 'dot', color: '#00B843' },
      { id: 'write', label: 'write / modified target', swatchKind: 'dot', color: '#E60000' },
      { id: 'dangling', label: 'dangling pointer', swatchKind: 'dot', color: '#EF6C00' }
    ],
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'The playlist is implemented as a doubly linked list. Each node stores songName, p_prev, and p_next. The PlayList struct stores p_first and p_playing.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Insert front / Delete front:', text: 'Constant-time head update', complexity: 'O(1)' },
          { lead: 'Insert end / in order / after / before / Delete song:', text: 'Linear pointer traversal', complexity: 'O(n)' },
          { lead: 'Previous / Next / Playing song:', text: 'Direct p_playing navigation', complexity: 'O(1)' },
          { lead: 'Sort:', text: 'Bubble-sorts song names across passes', complexity: 'O(n²)' }
        ]
      },
      {
        title: 'Pointer Tracing & Controls',
        bullets: [
          { lead: '4-Phase Assignment:', text: 'Every pointer write highlights read sources (green), flashes the target, commits the write (red), and restores colors.' },
          { lead: 'Step-by-step Mode:', text: 'Pauses at each logical algorithm step while automatically running layout alignment shifts.' }
        ]
      }
    ]
  },
  heap: {
    id: 'heap',
    shortLabel: 'Binary Min-Heap',
    fullTitle: 'Binary Min-Heap · Tree & Contiguous Array',
    subtitle: 'Complete binary tree backed by index-mapped contiguous array storage',
    drawerTitle: 'Heap State',
    defaultStatus: 'Ready. Insert numbers or build a heap to inspect tree and array sync.',
    helpTitle: 'Binary Min-Heap Algorithms & Controls',
    getLegendItems: () => [
      { id: 'balanced', label: 'Heap Element', swatchKind: 'dot', color: '#B0F9B0', borderColor: '#66BB6A' },
      { id: 'new', label: 'Inserted Element', swatchKind: 'dot', color: '#43A047' },
      { id: 'visit', label: 'Comparing', swatchKind: 'dot', color: '#1E88E5' },
      { id: 'pivot', label: 'Sifting Element', swatchKind: 'dot', color: '#F4511E' },
      { id: 'child', label: 'Swapped Neighbor', swatchKind: 'dot', color: '#FFB300' },
      { id: 'found', label: 'Heap Order Verified', swatchKind: 'dot', color: '#00C853' },
      { id: 'delete', label: 'Extracting Min', swatchKind: 'dot', color: '#E53935' },
      { id: 'active-edge', label: 'Active Comparison Edge', swatchKind: 'line', color: '#FF8F00' }
    ],
    helpSections: [
      {
        title: 'Heap Invariant & Array Mapping',
        paragraphs: [
          'A Binary Min-Heap is a complete binary tree where every parent is less than or equal to its children: arr[i] <= arr[2i + 1] and arr[i] <= arr[2i + 2].',
          'Because the tree is complete, it maps directly onto a contiguous array without pointers: parent(i) = floor((i - 1) / 2).'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Insert (Sift Up):', text: 'Append to end and bubble up', complexity: 'O(log n)' },
          { lead: 'Extract Min (Sift Down):', text: 'Move last item to root and sink down', complexity: 'O(log n)' },
          { lead: 'Build Heap (Floyd):', text: 'Bottom-up heapify from floor(n/2) - 1', complexity: 'O(n)' }
        ]
      }
    ]
  }
};

export interface DomainInspectorSummary {
  statusMeta: string;
  rows: InspectorRow[];
}
