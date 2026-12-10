(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const linearprobing = (domains.linearprobing = domains.linearprobing || {});

  linearprobing.descriptor = {
    id: 'linearprobing',
    shortLabel: 'Linear Probing',
    fullTitle: 'Hash Table · Linear Probing Open Addressing',
    subtitle: 'Open-addressing hash table with probe arcs, displacement badges, cluster-rehash & backward-shift deletion',
    drawerTitle: 'Hash Table Metrics & Entries',
    defaultStatus: 'Ready. Click any key to copy, drag to pan, scroll to zoom.',
    helpTitle: 'Linear Probing Hash Table · Operations & Controls',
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
        title: 'Hash Table (Linear Probing)',
        paragraphs: [
          'Linear probing is an open-addressing collision resolution strategy where all keys are stored directly inside a single contiguous table array. Collisions advance sequentially: (h(k) + i) mod capacity.'
        ]
      },
      {
        title: 'Hash & Collision Handling',
        bullets: [
          { lead: 'Integers:', text: '(key & 0x7fffffff) mod capacity.' },
          { lead: '1-Char Strings:', text: 'ASCII charCode mod capacity.' },
          { lead: 'Multi-Char Strings:', text: 'Java 31-multiplier polynomial hashCode mod capacity.' },
          { lead: 'Updates:', text: 'Inserting an existing key updates it in place without increasing table size or triggering a rehash.' }
        ]
      },
      {
        title: 'Deletion Modes (No Tombstones)',
        bullets: [
          {
            lead: 'Rehash Cluster:',
            text: 'Clears the deleted slot and re-inserts every subsequent key in the cluster cleanly in order.'
          },
          {
            lead: 'Backward Shift:',
            text: 'Scans forward through the cluster and shifts back the first key whose home hash distance allows moving into the hole.'
          }
        ]
      },
      {
        title: 'Iterator',
        bullets: [
          {
            lead: 'Fields:',
            text: 'Maintains two counters: currentIndex (next array slot to inspect) and yielded (number of keys already returned).'
          },
          {
            lead: 'hasNext() & next():',
            text: 'Stops as soon as yielded == size without scanning trailing empty slots.',
            complexity: 'O(capacity)'
          }
        ]
      },
      {
        title: 'Automatic Rehashing',
        bullets: [
          {
            lead: 'Trigger:',
            text: 'When load factor size / capacity exceeds Max α, allocates a new prime table (>= 2 * capacity) and re-hashes every active key.',
            complexity: 'O(n)'
          }
        ]
      }
    ]
  };
})(globalThis);
