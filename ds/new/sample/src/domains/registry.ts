import type { HelpSection, InspectorRow, LegendSampleItem } from '../core/types';

export type VisualizerDomainId = 'avl' | 'singly' | 'playlist' | 'heap';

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
