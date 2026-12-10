(function (root) {
  const domain = root.AlgoStruct.domains.sortedlinkedpriorityqueue;
  domain.descriptor = {
    id: 'sortedlinkedpriorityqueue',
    shortLabel: 'SortedLinkedPriorityQueue',
    fullTitle: 'SortedLinkedPriorityQueue · Sorted Linked Priority Queue',
    subtitle: 'Ascending linked chain with first and size fields, previous/current ordered enqueue & O(1) dequeue',
    drawerTitle: 'SortedLinkedPriorityQueue State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click node to copy Element.',
    helpTitle: 'SortedLinkedPriorityQueue',
    getLegendItems() {
      return [
        { id: 'queue', label: 'queue reference', swatchKind: 'colorBox', colorKey: 'HANDLE_BG' },
        { id: 'node', label: 'node / pointer reference', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'value', label: 'element / size', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'idle', label: 'normal reference', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'read', label: 'reference read / comparison', swatchKind: 'line', colorKey: 'GREEN' },
        { id: 'write', label: 'reference write', swatchKind: 'line', colorKey: 'RED' },
        { id: 'gc', label: 'Garbage Collected', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'SortedLinkedPriorityQueue maintains elements in ascending order so the highest-priority (smallest) element is always referenced directly by queue.first.',
          'The queue struct stores only first and size (no last field); nodes are linked singly in ascending order, with equal priorities placed behind existing equal elements via previous and current pointers.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Enqueue(x):', text: 'Traverses with previous and current until current == null or current.element > x, then links newNode in order.', complexity: 'O(n)' },
          { lead: 'First():', text: 'Returns first.element without removing the front node.', complexity: 'O(1)' },
          { lead: 'Dequeue():', text: 'Advances first = first.next and decrements size without returning a value.', complexity: 'O(1)' },
          { lead: 'Clear / Empty:', text: 'Resets first = null and size = 0; unreachable nodes are reclaimed by GC.', complexity: 'O(1)' }
        ]
      }
    ]
  };
})(globalThis);
