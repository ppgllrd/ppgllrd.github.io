(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const linearprobing = (domains.linearprobing = domains.linearprobing || {});

  linearprobing.descriptor = {
    id: 'linearprobing',
    shortLabel: 'Linear Probing Table',
    fullTitle: 'Hash Table<K> · Linear Probing Open Addressing',
    subtitle: 'Generic open-addressing hash table probing sequentially modulo capacity, with displacement tracking, cluster/backward-shift deletion, and rehashing',
    drawerTitle: 'Hash Table Metrics & Entries',
    defaultStatus: 'Ready. Click any key to copy, drag to pan, scroll to zoom.',
    helpTitle: 'Hash Table<K> (Linear Probing)',
    getLegendItems() {
      return [
        { id: 'slot-arr', label: 'Array Slot (keys[i])', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'data-box', label: 'Stored Key', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'checking', label: 'Collision / Checking', swatchKind: 'colorBox', colorKey: 'CHECK' },
        { id: 'hit', label: 'Hit / Inserted', swatchKind: 'colorBox', colorKey: 'FOUND' },
        { id: 'update', label: 'Updated Existing Key', swatchKind: 'colorBox', colorKey: 'UPDATE_BG' },
        { id: 'miss', label: 'Empty Null / Miss', swatchKind: 'colorBox', colorKey: 'DELETE' },
        { id: 'hole', label: 'Deleted Slot Hole', swatchKind: 'colorBox', colorKey: 'MISS_CELL_BG' },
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
          'Hash Table (Linear Probing) is a generic open-addressing hash table storing hashable keys of type K directly inside a contiguous array of slots keys[0 .. capacity − 1].',
          'Collisions probe sequentially modulo capacity along (h(k) + i) mod capacity until matching k or reaching an empty null slot (sample integers and strings shown are illustrative examples).'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Search(k):', text: 'Starts at h(k) mod capacity and probes forward until matching k or hitting a null slot.', complexity: 'O(1) expected / O(n)' },
          { lead: 'Insert(k):', text: 'Probes along the cluster; updates an existing key in place or stores k in the first null slot, triggering Rehash when alpha exceeds Max alpha.', complexity: 'O(1) expected / O(n)' },
          { lead: 'Delete(k):', text: 'Removes k without tombstones by either Rehash Cluster (re-inserting subsequent cluster keys) or Backward Shift (pulling eligible keys back into the hole).', complexity: 'O(1) expected / O(n)' },
          { lead: 'Iterate():', text: 'Maintains (currentIndex, yielded) counters and stops as soon as yielded == size.', complexity: 'O(capacity)' },
          { lead: 'Rehash / Clear():', text: 'Allocates a >= 2× prime table and re-inserts active keys (O(n)), or nulls all slots (O(capacity)).', complexity: 'O(n) / O(capacity)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Contiguous open addressing:', text: 'Only the backing reference array keys[] is allocated—no linked-list Node objects—with home-hash displacement determined purely by modular offsets.' },
          { lead: 'Garbage collection (×):', text: 'Deleted slots are set back to null, and old backing arrays become eligible for GC after rehashing.' }
        ]
      }
    ]
  };
})(globalThis);
