(function (root) {
  const domain = root.AlgoStruct.domains.separatechainingbag;
  domain.descriptor = {
    id: 'separatechainingbag',
    shortLabel: 'Separate Chaining Bag',
    fullTitle: 'HashBag<T> · Separate Chaining',
    subtitle: 'Generic unordered separate-chaining hash multiset storing Node<Entry<T>> chains with distinct Entry [elem* | count] records, Occurrences lookup, decrement-or-unlink deletion, load-factor rehashing, and multi-copy Iterator',
    drawerTitle: 'Buckets & Multiplicities',
    defaultStatus: 'Ready. Click any entry to populate Value, wheel to zoom, drag to pan.',
    helpTitle: 'HashBag<T> (Separate Chaining)',
    getLegendItems() {
      return [
        { id: 'bucket', label: 'Bucket / Node.next* / Entry.elem*', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'entry-ptr', label: 'Node.elem* (Entry Pointer)', swatchKind: 'colorBox', colorKey: 'STRUCT_ELEM_PTR_BG' },
        { id: 'elem', label: 'Element (T) & Count', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'compare', label: 'Comparing', swatchKind: 'colorBox', colorKey: 'CHECK' },
        { id: 'hit', label: 'Found / Inserted (×1)', swatchKind: 'colorBox', colorKey: 'FOUND' },
        { id: 'inc', label: 'Incremented Count', swatchKind: 'colorBox', colorKey: 'NEW' },
        { id: 'dec-miss', label: 'Decremented / Miss', swatchKind: 'colorBox', colorKey: 'DELETE' },
        { id: 'fly', label: 'Rehashing Node', swatchKind: 'colorBox', colorKey: 'FLY_BG' },
        { id: 'pointer', label: 'Bucket / next / elem / Entry pointer', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'handle', label: 'Struct / Iterator Handle', swatchKind: 'line', colorKey: 'HANDLE_ARROW' },
        { id: 'target', label: 'Target / Scanned Bucket', swatchKind: 'line', colorKey: 'VISIT' },
        { id: 'gc', label: 'Garbage Collected', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'HashBag (Separate Chaining) is an unordered generic multiset pairing distinct hashable elements of type T with positive multiplicity counts across an array of bucket chains. Each bucket points to a singly linked list of Node<Entry<T>> records whose elements map to h(x) mod capacity.',
          'Each node holds [next* | elem*] down the vertical bucket spine, pointing to an Entry<T> [elem* | count] whose purple elem* cell references the Element box below. Load factor α = distinct / capacity counts unique nodes so repeated insertions increment count without growing chains.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Insert(x):', text: 'Hashes x to its bucket chain; increments entry.count if x already exists (size + 1, distinct unchanged), or inserts a new Node<Entry<T>> (count = 1) at the head, rehashing when distinct / capacity > Max alpha.', complexity: 'O(1) expected / O(chain length)' },
          { lead: 'Occurrences(x):', text: 'Walks the bucket chain comparing each Entry element against x, returning entry.count (or 0 if missing).', complexity: 'O(1) expected / O(chain length)' },
          { lead: 'Delete(x):', text: 'If entry.count > 1, decrements count in place; if entry.count == 1, unlinks the Node<Entry<T>> from the bucket chain and slides remaining nodes upward.', complexity: 'O(1) expected / O(chain length)' },
          { lead: 'Iterate():', text: 'Multi-copy iterator tracking (current, copies) across non-empty chains, yielding each element entry.count times before advancing.', complexity: 'O(capacity + n)' },
          { lead: 'Rehash / Clear():', text: 'Re-hashes distinct nodes preserving multiplicities into a >= 2× prime table (O(d)), or resets all buckets to null (O(capacity)).', complexity: 'O(d) / O(capacity)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Distinct Entry records:', text: 'Nodes store [next* | elem*] pointing to Entry<T> [elem* | count], so duplicate elements share one node and Entry record while incrementing count.' },
          { lead: 'Garbage collection (×):', text: 'Nodes and entries unlinked when count reaches 0, finished iterators, and old bucket arrays after rehash become eligible for GC.' }
        ]
      }
    ]
  };
})(globalThis);
