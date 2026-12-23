(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const lpd = (domains.linearprobingdictionary = domains.linearprobingdictionary || {});

  lpd.descriptor = {
    id: 'linearprobingdictionary',
    shortLabel: 'Linear Probing Dictionary',
    fullTitle: 'Hash Dictionary<K, V> · Linear Probing Open Addressing',
    subtitle: 'Generic open-addressing hash dictionary storing Entry<K, V> records with staggered Key and Value objects, sequential linear probing, cluster/backward-shift deletion, rehashing, and entry iterator',
    drawerTitle: 'Hash Dictionary Metrics & Entries',
    defaultStatus: 'Ready. Click any entry to populate Key/Value, drag to pan, scroll to zoom.',
    helpTitle: 'Hash Dictionary<K, V> (Linear Probing)',
    getLegendItems() {
      return [
        { id: 'slot-arr', label: 'Array Slot (table[i])', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'entry-box', label: 'Entry<K, V> [key* | val*]', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG', borderColorKey: 'NODE_PTR_BORDER' },
        { id: 'key-box', label: 'Key (K)', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'val-box', label: 'Value (V)', swatchKind: 'colorBox', colorKey: 'DICT_VAL_BG' },
        { id: 'checking', label: 'Collision / Checking', swatchKind: 'colorBox', colorKey: 'CHECK' },
        { id: 'hit', label: 'Hit / Inserted', swatchKind: 'colorBox', colorKey: 'FOUND' },
        { id: 'update', label: 'Updated Value', swatchKind: 'colorBox', colorKey: 'UPDATE_BG' },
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
          'Hash Dictionary (Linear Probing) is a generic open-addressing dictionary mapping hashable keys K to values V via a contiguous backing array table[0 .. capacity − 1] of Entry<K, V> references.',
          'Each occupied slot points to an Entry<K, V> record holding separate key and value pointers staggered vertically so dense probe clusters remain legible without crossing arrows.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Insert(k, v):', text: 'Probes from h(k) mod capacity; updates the value in place when k exists or stores a new Entry<K, V> at the first null slot, rehashing if alpha > Max alpha.', complexity: 'O(1) expected / O(n)' },
          { lead: 'valueOf(k) / isDefinedAt(k):', text: 'Follows the linear probe cluster from h(k) until matching k (returning its value or true) or hitting a null slot (null or false).', complexity: 'O(1) expected / O(n)' },
          { lead: 'Delete(k):', text: 'Removes k without tombstones by either Rehash Cluster or Backward Shift cluster repair.', complexity: 'O(1) expected / O(n)' },
          { lead: 'Iterate():', text: 'Single entry iterator scanning (currentIndex, yielded) across table[] to yield all active (key, value) pairs.', complexity: 'O(capacity)' },
          { lead: 'Rehash / Clear():', text: 'Allocates a >= 2× prime table and re-inserts entries (O(n)), or resets all slots to null (O(capacity)).', complexity: 'O(n) / O(capacity)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Staggered Entry<K, V> layout:', text: 'Each occupied slot points to an Entry[key* | val*] record whose key and value objects sit on two distinct vertical levels directly under their pointers.' },
          { lead: 'Garbage collection (×):', text: 'Deleted slots revert to null, overwritten values and old backing arrays become eligible for GC after updates or rehashing.' }
        ]
      }
    ]
  };
})(globalThis);
