(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const robinhood = (domains.robinhood = domains.robinhood || {});

  robinhood.descriptor = {
    id: 'robinhood',
    shortLabel: 'Robin Hood Hashing',
    fullTitle: 'Hash Table<K> · Robin Hood Open Addressing',
    subtitle:
      'Generic open-addressing hash table minimizing probe variance via Robin Hood swaps when incoming PSL exceeds resident PSL, early-exit lookup, backward-shift deletion, and rehashing',
    drawerTitle: 'Hash Table Metrics & Entries',
    defaultStatus: 'Ready. Click any key to copy, drag to pan, scroll to zoom.',
    helpTitle: 'Hash Table<K> (Robin Hood Hashing)',
    getLegendItems() {
      return [
        { id: 'slot-arr', label: 'Array Slot (keys[i])', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'data-box', label: 'Stored Key', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'checking', label: 'Comparing PSL / Checking', swatchKind: 'colorBox', colorKey: 'CHECK' },
        { id: 'swap-in', label: 'Robin Hood Swap / Update', swatchKind: 'colorBox', colorKey: 'UPDATE_BG' },
        { id: 'hit', label: 'Hit / Landed', swatchKind: 'colorBox', colorKey: 'FOUND' },
        { id: 'miss', label: 'Early Stop / Null Miss', swatchKind: 'colorBox', colorKey: 'DELETE' },
        { id: 'hole', label: 'Deleted Slot Hole', swatchKind: 'colorBox', colorKey: 'MISS_CELL_BG' },
        { id: 'pointer', label: 'Reference Pointer', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'handle', label: 'Struct / Iterator Handle', swatchKind: 'line', colorKey: 'HANDLE_ARROW' },
        { id: 'probe-arc', label: 'Linear Probe Step', swatchKind: 'line', colorKey: 'VISIT' },
        { id: 'shift', label: 'Backward Shift (while PSL > 0)', swatchKind: 'line', colorKey: 'DANGLING' },
        { id: 'gc', label: 'Garbage Collected', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' },
        { id: 'dist-badge', label: 'Home Hash & PSL (+d)', swatchKind: 'hashBadge' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'Robin Hood Hashing is an open-addressing linear-probing hash table stored in a contiguous array keys[0 .. capacity − 1] that balances Probe Sequence Length (PSL = (i − h(k)) mod capacity) across all keys.',
          'When inserting, if the incoming key has probed farther than the current slot resident (PSL_in > PSL_res), the incoming key steals the slot and the displaced richer resident continues probing forward ("steal from the rich, give to the poor").'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          {
            lead: 'Search(k):',
            text: 'Probes from h(k) mod capacity and can terminate early with a miss as soon as searched PSL > resident PSL (since k could never have been pushed past a richer key).',
            complexity: 'O(1) expected / O(log n) max PSL'
          },
          {
            lead: 'Insert(k):',
            text: 'Updates existing keys in place; otherwise swaps whenever incoming PSL > resident PSL until settling in a null slot. Rehashes when alpha exceeds Max alpha.',
            complexity: 'O(1) expected'
          },
          {
            lead: 'Delete(k):',
            text: 'Removes k without tombstones and shifts subsequent keys back by one slot until reaching null or a key already at its home bucket (PSL = 0).',
            complexity: 'O(1) expected'
          },
          {
            lead: 'Iterate():',
            text: 'Maintains (currentIndex, yielded) counters over occupied slots and stops as soon as yielded == size.',
            complexity: 'O(capacity)'
          },
          {
            lead: 'Rehash / Clear():',
            text: 'Allocates a >= 2× prime table and re-inserts keys with Robin Hood swaps (O(n)), or nulls all slots (O(capacity)).',
            complexity: 'O(n) / O(capacity)'
          }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Tombstone-free open addressing:',
            text: 'Only the backing reference array keys[] is allocated; because entries remain ordered by home hash within each cluster, backward shifting stops immediately at PSL = 0 or null.'
          },
          {
            lead: 'Low probe variance & GC (×):',
            text: 'Equalizing PSL drastically reduces worst-case lookup length even at high load factors (e.g. alpha = 0.75–0.90), while old arrays after rehashing become eligible for GC.'
          }
        ]
      }
    ]
  };
})(globalThis);
