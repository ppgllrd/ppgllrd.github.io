(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const lpb = (domains.linearprobingbag = domains.linearprobingbag || {});

  lpb.descriptor = {
    id: 'linearprobingbag',
    shortLabel: 'Linear Probing Bag',
    fullTitle: 'HashBag<T> · Linear Probing Open Addressing',
    subtitle: 'Generic unordered open-addressing hash multiset storing distinct Entry<T> [elem* | count] records with linear probing, Occurrences lookup, decrement-or-repair deletion, rehashing, and multi-copy iterator',
    drawerTitle: 'Hash Bag Metrics & Multiplicities',
    defaultStatus: 'Ready. Click any entry to populate Value, drag to pan, scroll to zoom.',
    helpTitle: 'HashBag<T> (Linear Probing)',
    getLegendItems() {
      return [
        { id: 'slot-arr', label: 'Array Slot (table[i])', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'entry-box', label: 'Entry [elem* | count]', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG', borderColorKey: 'NODE_PTR_BORDER' },
        { id: 'elem-box', label: 'Element & Count', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'checking', label: 'Collision / Checking', swatchKind: 'colorBox', colorKey: 'CHECK' },
        { id: 'hit', label: 'Found / Inserted (×1)', swatchKind: 'colorBox', colorKey: 'FOUND' },
        { id: 'inc', label: 'Incremented Count', swatchKind: 'colorBox', colorKey: 'NEW' },
        { id: 'dec-miss', label: 'Decremented / Miss', swatchKind: 'colorBox', colorKey: 'DELETE' },
        { id: 'hole', label: 'Deleted Slot Hole', swatchKind: 'colorBox', colorKey: 'EMPTY_FILL' },
        { id: 'pointer', label: 'Reference Pointer', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'handle', label: 'Struct / Iterator Handle', swatchKind: 'line', colorKey: 'HANDLE_ARROW' },
        { id: 'probe-arc', label: 'Linear Probe Step', swatchKind: 'line', colorKey: 'VISIT' },
        { id: 'shift', label: 'Backward Shift', swatchKind: 'line', colorKey: 'DANGLING' },
        { id: 'gc', label: 'Garbage Collected', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' },
        { id: 'dist-badge', label: 'Home Hash & Offset', swatchKind: 'hashBadge' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'HashBag (Linear Probing) is an unordered generic multiset storing distinct elements paired with positive occurrence counts inside a contiguous array table[0 .. capacity − 1] of Entry [elem* | count] records.',
          'Load factor α = distinct / capacity measures occupied slots so repeated elements increment count in O(1) expected time without lengthening probe clusters. Being unordered, it omits Minimum and Maximum operations.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Insert(x):', text: 'Probes from h(x) mod capacity; increments count when x already exists, or allocates a new Entry [x* | 1] at the first null slot, rehashing if distinct / capacity > Max alpha.', complexity: 'O(1) expected / O(d)' },
          { lead: 'Occurrences(x):', text: 'Follows the linear probe cluster from h(x) to return entry.count (or 0 if a null slot is reached).', complexity: 'O(1) expected / O(d)' },
          { lead: 'Delete(x):', text: 'If count > 1, decrements count with no cluster hole; when count == 1, removes the entry and repairs the cluster via Rehash Cluster or Backward Shift.', complexity: 'O(1) expected / O(d)' },
          { lead: 'Iterate():', text: 'Multi-copy iterator using (index, copies, yielded) across table[] to yield each element entry.count times.', complexity: 'O(capacity + n)' },
          { lead: 'Rehash / Clear():', text: 'Allocates a >= 2× prime table and re-inserts distinct entries preserving counts (O(d)), or resets all slots to null (O(capacity)).', complexity: 'O(d) / O(capacity)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Distinct Entry records:', text: 'Each occupied slot points to an Entry [elem* | count] struct combining an element reference and an inline multiplicity counter.' },
          { lead: 'Garbage collection (×):', text: 'Entries whose count drops to 0 become eligible for GC, and deleted slots revert to null.' }
        ]
      }
    ]
  };
})(globalThis);
