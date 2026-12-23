(function (root) {
  const domain = root.AlgoStruct.domains.separatechainingset;
  domain.descriptor = {
    id: 'separatechainingset',
    shortLabel: 'Separate Chaining Set',
    fullTitle: 'HashSet<T> · Separate Chaining',
    subtitle: 'Generic unordered separate-chaining hash set storing Node<T> chains with [next* | elem*] records, in-place duplicate updates, Contains lookup, load-factor rehashing, and bucket-skipping Iterator',
    drawerTitle: 'Buckets & Elements',
    defaultStatus: 'Ready. Click any element to populate Value, wheel to zoom, drag to pan.',
    helpTitle: 'HashSet<T> (Separate Chaining)',
    getLegendItems() {
      return [
        { id: 'bucket', label: 'Bucket / Node<T> pointer (next* | elem*)', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'elem', label: 'Set Element (T)', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'compare', label: 'Comparing', swatchKind: 'colorBox', colorKey: 'CHECK' },
        { id: 'hit', label: 'Contains True / Inserted', swatchKind: 'colorBox', colorKey: 'FOUND' },
        { id: 'update', label: 'Updated Existing Element', swatchKind: 'colorBox', colorKey: 'UPDATE_BG' },
        { id: 'miss', label: 'Miss / Empty Bucket', swatchKind: 'colorBox', colorKey: 'DELETE' },
        { id: 'fly', label: 'Rehashing Node', swatchKind: 'colorBox', colorKey: 'FLY_BG' },
        { id: 'pointer', label: 'Bucket / next / elem / current pointer', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'handle', label: 'Struct / Iterator Handle', swatchKind: 'line', colorKey: 'HANDLE_ARROW' },
        { id: 'target', label: 'Target / Scanned Bucket', swatchKind: 'line', colorKey: 'VISIT' },
        { id: 'gc', label: 'Garbage Collected', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'HashSet (Separate Chaining) is an unordered generic set storing unique hashable elements of type T across an array of bucket heads. Each bucket points to a singly linked chain of generic Node<T> records whose elements hash to the same index h(x) mod capacity.',
          'Each Node<T> stores two cyan references [next* | elem*]: next* drops vertically down the bucket spine while elem* points straight down to the external element object of type T. Unlike sorted sets, hash sets maintain no element ordering and therefore provide no Minimum or Maximum queries.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Insert(x):', text: 'Hashes x to its bucket chain; updates an existing element in place without changing size or inserts a new Node<T> at the bucket head, rehashing when size / capacity exceeds Max alpha.', complexity: 'O(1) expected / O(chain length)' },
          { lead: 'Contains(x):', text: 'Walks the bucket chain comparing each Node element against x, returning true on match or false at the end of the chain.', complexity: 'O(1) expected / O(chain length)' },
          { lead: 'Delete(x):', text: 'Unlinks the Node<T> matching x from its bucket chain and slides remaining nodes upward.', complexity: 'O(1) expected / O(chain length)' },
          { lead: 'Iterate():', text: 'Uses a current node pointer along non-empty chains and skips empty buckets until all size elements are yielded.', complexity: 'O(capacity + n)' },
          { lead: 'Rehash / Clear():', text: 'Migrates all Node<T> records into a >= 2× prime bucket table (O(n)), or resets all buckets to null and size = 0 (O(capacity)).', complexity: 'O(n) / O(capacity)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Generic Node<T> + external element:', text: 'Each node holds [next* | elem*] pointing directly to the unique element object T—no Entry wrapper or multiplicity counter is needed.' },
          { lead: 'Garbage collection (×):', text: 'Unlinked nodes, dereferenced element objects, finished iterators, and replaced bucket arrays during rehash become eligible for GC.' }
        ]
      }
    ]
  };
})(globalThis);
