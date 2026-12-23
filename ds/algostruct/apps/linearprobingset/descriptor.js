(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const lps = (domains.linearprobingset = domains.linearprobingset || {});

  lps.descriptor = {
    id: 'linearprobingset',
    shortLabel: 'Linear Probing Set',
    fullTitle: 'HashSet<T> · Linear Probing Open Addressing',
    subtitle: 'Generic unordered open-addressing hash set probing sequentially modulo capacity, with in-place duplicate updates, Contains lookup, cluster/backward-shift deletion, rehashing, and element iterator',
    drawerTitle: 'Hash Set Metrics & Elements',
    defaultStatus: 'Ready. Click any element to populate Value, drag to pan, scroll to zoom.',
    helpTitle: 'HashSet<T> (Linear Probing)',
    getLegendItems() {
      return [
        { id: 'slot-arr', label: 'Array Slot (elements[i])', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'data-box', label: 'Set Element', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'checking', label: 'Collision / Checking', swatchKind: 'colorBox', colorKey: 'CHECK' },
        { id: 'hit', label: 'Contains True / Inserted', swatchKind: 'colorBox', colorKey: 'FOUND' },
        { id: 'update', label: 'Updated Existing Element', swatchKind: 'colorBox', colorKey: 'UPDATE_BG' },
        { id: 'miss', label: 'Empty Null / Miss', swatchKind: 'colorBox', colorKey: 'DELETE' },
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
          'HashSet (Linear Probing) is an unordered generic set storing unique hashable elements of type T inside a contiguous array elements[0 .. capacity − 1].',
          'Collisions probe sequentially modulo capacity along (h(x) + i) mod capacity. Unlike sorted sets, hash sets maintain no element ordering and therefore provide no Minimum or Maximum queries.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Contains(x):', text: 'Probes from h(x) mod capacity until matching x (true) or hitting a null slot (false).', complexity: 'O(1) expected / O(n)' },
          { lead: 'Insert(x):', text: 'Probes along the cluster; updates an existing element in place without changing size or inserts x in the first null slot, rehashing when alpha exceeds Max alpha.', complexity: 'O(1) expected / O(n)' },
          { lead: 'Delete(x):', text: 'Removes x without tombstones via Rehash Cluster or Backward Shift cluster repair.', complexity: 'O(1) expected / O(n)' },
          { lead: 'Iterate():', text: 'Maintains (index, yielded) counters and yields each active element in backing-array order.', complexity: 'O(capacity)' },
          { lead: 'Rehash / Clear():', text: 'Allocates a >= 2× prime table and re-inserts all unique elements (O(n)), or resets all slots to null (O(capacity)).', complexity: 'O(n) / O(capacity)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Contiguous open addressing:', text: 'Only the backing reference array elements[] and element objects are allocated—no wrapper nodes or ordering links.' },
          { lead: 'Garbage collection (×):', text: 'Deleted slots reset to null and old backing arrays become eligible for GC after rehashing.' }
        ]
      }
    ]
  };
})(globalThis);
