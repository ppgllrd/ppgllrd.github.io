(function (root) {
  const domain = (root.AlgoStruct.domains.linkeddeque = root.AlgoStruct.domains.linkeddeque || {});
  domain.descriptor = {
    id: 'linkeddeque',
    shortLabel: 'LinkedDeque',
    fullTitle: 'LinkedDeque<T> · Doubly Linked Deque',
    subtitle: 'Generic double-ended queue backed by doubly linked nodes with first, last, and size for O(1) operations at both ends and automatic GC',
    drawerTitle: 'Deque State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click node to copy Element.',
    helpTitle: 'LinkedDeque<T>',
    getLegendItems() {
      return [
        { id: 'deque', label: 'deque reference', swatchKind: 'colorBox', colorKey: 'HANDLE_BG' },
        { id: 'node', label: 'node reference', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'value', label: 'element / size', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'idle', label: 'normal reference', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'read', label: 'reference read', swatchKind: 'line', colorKey: 'GREEN' },
        { id: 'write', label: 'reference write', swatchKind: 'line', colorKey: 'RED' },
        { id: 'dangling', label: 'dangling reference', swatchKind: 'line', colorKey: 'DANGLING' },
        { id: 'gc', label: 'Garbage Collected', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'LinkedDeque<T> is a generic Double-Ended Queue (Deque) backed by doubly linked Node<T> heap objects, each storing previous, element (reference of type T), and next pointers.',
          'The deque header maintains first, last, and size so elements can be inserted, inspected, or deleted at either end in O(1) time without shifting.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Empty():', text: 'Initializes an empty deque with first = null, last = null, and size = 0.', complexity: 'O(1)' },
          { lead: 'Prepend(x):', text: 'Allocates a new node before first (or sets both first and last when empty) and increments size.', complexity: 'O(1)' },
          { lead: 'Append(x):', text: 'Allocates a new node after last (or sets both first and last when empty) and increments size.', complexity: 'O(1)' },
          { lead: 'First() / Last():', text: 'Reads first.element or last.element without modifying the deque.', complexity: 'O(1)' },
          { lead: 'Del First():', text: 'Advances first = first.next, clears first.previous = null (or resets last = null if empty), and decrements size.', complexity: 'O(1)' },
          { lead: 'Del Last():', text: 'Retreats last = last.previous, clears last.next = null (or resets first = null if empty), and decrements size.', complexity: 'O(1)' },
          { lead: 'Clear():', text: 'Resets first = null, last = null, and size = 0; all unlinked nodes are collected by Java GC.', complexity: 'O(1)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Doubly linked endpoints:', text: 'Maintaining antiparallel previous and next pointers allows O(1) removal at the rear as well as the front, unlike a singly linked queue.' },
          { lead: 'Garbage collection (×) & dangling links:', text: 'Removed or cleared nodes lose all reachable references from the deque and are reclaimed by GC. During Clear, each node reclaims front-to-back while the next node briefly shows a dangling previous link until reclaimed.' }
        ]
      }
    ]
  };
})(globalThis);
