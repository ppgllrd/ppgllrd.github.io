(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const arraylist = (domains.arraylist = domains.arraylist || {});

  arraylist.descriptor = {
    id: 'arraylist',
    shortLabel: 'ArrayList',
    fullTitle: 'ArrayList · Resizable Object Reference Array',
    subtitle: 'Dynamic doubling array with reference-to-object boxes, shifts & GC lifecycle',
    drawerTitle: 'ArrayList State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click cell to copy value & index.',
    helpTitle: 'ArrayList (Dynamic Array of Object References)',
    getLegendItems() {
      return [
        { id: 'al-list', label: 'list / iterator reference', swatchKind: 'colorBox', colorKey: 'HANDLE_BG' },
        { id: 'al-ref', label: 'reference cell (elements)', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'al-val', label: 'object value / size / index', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'al-idle', label: 'idle reference arrow', swatchKind: 'dot', colorKey: 'PTR_BLUE' },
        { id: 'al-read', label: 'source / read access', swatchKind: 'dot', colorKey: 'GREEN' },
        { id: 'al-write', label: 'modified reference / target', swatchKind: 'dot', colorKey: 'RED' },
        { id: 'al-gc', label: 'unreachable object (GC)', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'ArrayList stores an internal array (elements) of object references together with a logical size counter. Unused slots beyond size remain null until needed.'
        ]
      },
      {
        title: 'Memory & Reallocation',
        bullets: [
          {
            lead: 'Reference assignment:',
            text: 'Shifting elements copies references between array cells before any object is relocated or collected.'
          },
          {
            lead: 'Capacity doubling:',
            text: 'When size reaches capacity on append, prepend, or insert, a new array with double capacity is allocated and references are copied one by one.'
          },
          {
            lead: 'Garbage collection (×):',
            text: 'Deleting an element or calling clear nulls unused array slots so unreachable integer objects can be reclaimed.'
          }
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Get(i) / Set(i, x):', text: 'Direct indexed access through elements[i]', complexity: 'O(1)' },
          { lead: 'Append(x):', text: 'Writes at elements[size]; doubles array when full', complexity: 'O(1) amortized' },
          { lead: 'Prepend(x) / Insert(i, x):', text: 'Shifts elements right after ensuring capacity', complexity: 'O(n)' },
          { lead: 'Delete(i):', text: 'Shifts elements left and nulls the old last reference', complexity: 'O(n)' },
          { lead: 'Iterate / Clear:', text: 'Walks all active indices from 0 to size - 1', complexity: 'O(n)' }
        ]
      }
    ]
  };
})(globalThis);
