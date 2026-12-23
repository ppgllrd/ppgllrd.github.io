(function (root) {
  const domain = root.AlgoStruct.domains.separatechaininggeneric;
  domain.descriptor = {
    id: 'separatechaininggeneric',
    shortLabel: 'Separate Chaining Table',
    fullTitle: 'Hash Table<K> · Separate Chaining',
    subtitle: 'Generic hash table resolving collisions with Node<K> records storing separate element and next pointers, Finder search, load-factor rehashing, and bucket-skipping Iterator',
    drawerTitle: 'Buckets',
    defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, click a key to select it.',
    helpTitle: 'Hash Table<K> (Separate Chaining)',
    getLegendItems() {
      return [
        { id: 'bucket', label: 'Bucket / Node<K> pointer (next | elem)', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'key', label: 'External element object', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'compare', label: 'Comparing', swatchKind: 'colorBox', colorKey: 'CHECK' },
        { id: 'hit', label: 'Found / inserted', swatchKind: 'colorBox', colorKey: 'FOUND' },
        { id: 'miss', label: 'Miss', swatchKind: 'colorBox', colorKey: 'DELETE' },
        { id: 'fly', label: 'Rehashing node', swatchKind: 'colorBox', colorKey: 'FLY_BG' },
        { id: 'pointer', label: 'Bucket / next / elem / current pointer', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'handle', label: 'Struct / Iterator handle', swatchKind: 'line', colorKey: 'HANDLE_ARROW' },
        { id: 'target', label: 'Target / scanned bucket', swatchKind: 'line', colorKey: 'VISIT' },
        { id: 'gc', label: 'Garbage collected', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'Hash Table (Separate Chaining) stores generic hashable keys of type K across an array of bucket heads. Each bucket points to a singly linked chain of generic Node<K> records whose keys hash to the same index h(k) mod capacity.',
          'Each Node<K> stores two references: a next pointer aligned vertically down the bucket spine and an elem pointer to an external element object positioned below-right of the node.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Insert(k) / Delete(k) / Search(k):', text: 'Hashes k to its bucket index and walks that chain with a Finder (previous, current, found), inspecting each node’s external element object.', complexity: 'O(1) expected / O(chain length)' },
          { lead: 'Iterate():', text: 'Uses a current node pointer along non-empty chains and skips empty buckets until size elements are yielded.', complexity: 'O(capacity + n)' },
          { lead: 'Rehash:', text: 'Triggered automatically when size / capacity exceeds Max alpha, migrating all Node<K> records into a larger prime-sized bucket table.', complexity: 'O(n)' },
          { lead: 'Clear():', text: 'Nulls all bucket references and resets size = 0.', complexity: 'O(capacity)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Generic Node<K> + external object:', text: 'Each node record contains only [next | elem] references; the key object lives outside the node, matching generic Java linked implementations.' },
          { lead: 'Garbage collection (×):', text: 'Unlinked nodes, dereferenced element objects, completed Iterators, and replaced bucket arrays during rehash become eligible for GC.' }
        ]
      }
    ]
  };
})(globalThis);
