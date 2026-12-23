(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const lpt = (domains.linearprobingtombstones = domains.linearprobingtombstones || {});

  lpt.descriptor = {
    id: 'linearprobingtombstones',
    shortLabel: 'Linear Probing (Tombstones)',
    fullTitle: 'Hash Table<K> · Linear Probing with Tombstones',
    subtitle: 'Generic open-addressing hash table using lazy tombstone deletion, first-tombstone reuse on insert, duplicate detection past tombstones, and tombstone-clearing rehashing',
    drawerTitle: 'Hash Table Metrics & Entries',
    defaultStatus: 'Ready. Click any key to copy, drag to pan, scroll to zoom.',
    helpTitle: 'Hash Table<K> (Linear Probing · Tombstones)',
    getLegendItems() {
      return [
        { id: 'slot-arr', label: 'Array Slot (keys[i])', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'data-box', label: 'Stored Key', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'tombstone', label: 'Tombstone (DEL)', swatchKind: 'colorBox', colorKey: 'EMPTY_FILL' },
        { id: 'saved-tomb', label: 'Saved First Tombstone', swatchKind: 'colorBox', colorKey: 'UPDATE_BG' },
        { id: 'checking', label: 'Collision / Skipping DEL', swatchKind: 'colorBox', colorKey: 'CHECK' },
        { id: 'hit', label: 'Hit / Inserted', swatchKind: 'colorBox', colorKey: 'FOUND' },
        { id: 'miss', label: 'Empty Null / Miss', swatchKind: 'colorBox', colorKey: 'DELETE' },
        { id: 'pointer', label: 'Reference Pointer', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'handle', label: 'Struct / Iterator Handle', swatchKind: 'line', colorKey: 'HANDLE_ARROW' },
        { id: 'probe-arc', label: 'Linear Probe Step', swatchKind: 'line', colorKey: 'VISIT' },
        { id: 'reuse-arc', label: 'Reuse Saved Tombstone', swatchKind: 'line', colorKey: 'DANGLING' },
        { id: 'gc', label: 'Discarded / GC', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' },
        { id: 'dist-badge', label: 'Home Hash & Offset', swatchKind: 'hashBadge' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'Hash Table (Linear Probing with Tombstones) is a generic open-addressing hash table storing keys in a contiguous array keys[0 .. capacity − 1] where deleted entries are marked with a special Tombstone sentinel (DEL) instead of null.',
          'Keeping DEL markers preserves probe chains so later keys remain reachable during search, while tracking both active size and tombstone count.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Search(k):', text: 'Probes forward from h(k) mod capacity, skipping tombstones (DEL) and stopping only on matching k or a true null slot.', complexity: 'O(1) expected / O(n)' },
          { lead: 'Insert(k):', text: 'Remembers the first tombstone seen, continues probing to prevent duplicates, updates in place if found, or reuses the saved tombstone on reaching null.', complexity: 'O(1) expected / O(n)' },
          { lead: 'Delete(k):', text: 'Locates k (skipping DEL) and lazily replaces it with a tombstone marker without shifting any neighbor keys.', complexity: 'O(1) expected / O(n)' },
          { lead: 'Iterate():', text: 'Skips both null and DEL slots using (currentIndex, yielded) counters and stops as soon as yielded == size.', complexity: 'O(capacity)' },
          { lead: 'Rehash / Clear():', text: 'Triggers when effective load (size + tombstones) / capacity exceeds Max α. If active α ≤ Max α and tombstones exist, prunes tombstones in place on the same array and re-inserts affected cluster keys; otherwise allocates a ≥ 2× prime table and copies live keys.', complexity: 'O(n) / O(capacity)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Effective load factor:', text: 'Tombstones consume probe-chain length just like live keys, so (size + tombstones) / capacity governs rehashing to avoid long degraded runs.' },
          { lead: 'Lazy deletion & garbage collection (×):', text: 'A deleted slot transitions from live key to the shared DEL sentinel; in-place pruning disconnects and fades DEL markers before relocating affected cluster keys, while growing Rehash crosses out (×) discarded tombstones.' }
        ]
      }
    ]
  };
})(globalThis);
