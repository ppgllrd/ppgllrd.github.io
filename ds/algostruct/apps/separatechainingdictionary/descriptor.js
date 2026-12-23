(function (root) {
  const domain = root.AlgoStruct.domains.separatechainingdictionary;
  domain.descriptor = {
    id: 'separatechainingdictionary',
    shortLabel: 'Separate Chaining Dictionary',
    fullTitle: 'Hash Dictionary<K, V> · Separate Chaining',
    subtitle: 'Generic separate-chaining hash dictionary storing Node<Entry<K, V>> records with vertical staggered Entry, Key, and Value objects, Finder lookup, load-factor rehashing, and entry Iterator',
    drawerTitle: 'Buckets & Entries',
    defaultStatus: 'Ready. Click any entry to populate Key/Value, wheel to zoom, drag to pan.',
    helpTitle: 'Hash Dictionary<K, V> (Separate Chaining)',
    getLegendItems() {
      return [
        { id: 'bucket', label: 'Bucket / Node.next* / Entry [key* | val*]', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'entry-ptr', label: 'Node.elem* (Entry Pointer)', swatchKind: 'colorBox', colorKey: 'STRUCT_ELEM_PTR_BG' },
        { id: 'key', label: 'Key (K)', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'val', label: 'Value (V)', swatchKind: 'colorBox', colorKey: 'DICT_VAL_BG' },
        { id: 'compare', label: 'Comparing', swatchKind: 'colorBox', colorKey: 'CHECK' },
        { id: 'hit', label: 'Found / Inserted', swatchKind: 'colorBox', colorKey: 'FOUND' },
        { id: 'update', label: 'Updated Value', swatchKind: 'colorBox', colorKey: 'UPDATE_BG' },
        { id: 'miss', label: 'Miss', swatchKind: 'colorBox', colorKey: 'DELETE' },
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
          'Hash Dictionary (Separate Chaining) maps generic hashable keys of type K to values of type V across an array of bucket heads. Each bucket points to a singly linked chain of Node<Entry<K, V>> records whose keys hash to the same index h(k) mod capacity.',
          'Each node holds [next* | elem*] with next* aligned down the vertical bucket spine and elem* pointing below-right to an Entry<K, V> [key* | val*]. Key sits directly under key*, while Value sits staggered one level lower under val* so dense chains stay compact and never cross.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Insert(k, v):', text: 'Hashes k to its bucket chain; updates entry.value in place if k already exists or inserts a new Node<Entry<K, V>> at the bucket head, rehashing when size / capacity exceeds Max alpha.', complexity: 'O(1) expected / O(chain length)' },
          { lead: 'valueOf(k) / isDefinedAt(k):', text: 'Walks the bucket chain with a Finder comparing each Entry key against k, returning the mapped value (or null) or true/false.', complexity: 'O(1) expected / O(chain length)' },
          { lead: 'Delete(k):', text: 'Unlinks the matching Node<Entry<K, V>> from its bucket chain and slides remaining nodes upward.', complexity: 'O(1) expected / O(chain length)' },
          { lead: 'Iterate():', text: 'Scans non-empty chains with a single current node pointer and skips empty buckets to yield all (key, value) entry pairs.', complexity: 'O(capacity + n)' },
          { lead: 'Rehash / Clear():', text: 'Migrates all nodes into a larger prime-sized bucket table when overloaded (O(n)), or resets all buckets to null (O(capacity)).', complexity: 'O(n) / O(capacity)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Node<Entry<K, V>> cascade:', text: 'Nodes store only references [next* | elem*]; the Entry<K, V> record stores [key* | val*] separately, allowing in-place value replacement without moving Node or Key.' },
          { lead: 'Garbage collection (×):', text: 'Overwritten value objects, unlinked nodes/entries, completed iterators, and replaced bucket arrays during rehash become eligible for GC.' }
        ]
      }
    ]
  };
})(globalThis);
