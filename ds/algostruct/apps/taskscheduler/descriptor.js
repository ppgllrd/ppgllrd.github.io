(function (root) {
  const domain = root.AlgoStruct.domains.taskscheduler;
  domain.descriptor = {
    id: 'taskscheduler',
    shortLabel: 'TaskScheduler',
    fullTitle: 'TaskScheduler · Circular Linked Scheduler',
    subtitle: 'Weighted round-robin scheduling with circular C pointers',
    drawerTitle: 'Scheduler State',
    defaultStatus: 'Sample WRR scheduler initialized. Select an operation.',
    helpTitle: 'TaskScheduler',
    getLegendItems() {
      return [
        { id: 'task', label: 'task fields', swatchKind: 'colorBox', colorKey: 'WARM_CELL_BG' },
        { id: 'pointer', label: 'pointer field', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'scalar', label: 'scalar value', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'idle', label: 'normal pointer', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'read', label: 'pointer read', swatchKind: 'line', colorKey: 'GREEN' },
        { id: 'write', label: 'pointer write', swatchKind: 'line', colorKey: 'RED' },
        { id: 'free', label: 'freed node', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
      ];
    },
    helpSections: [
      { title: 'Data Structure', paragraphs: [
        'A circular singly linked list stores tasks. p_last points to the last node, whose p_next points to the first.'
      ] },
      { title: 'Operations & Complexity', bullets: [
        { lead: 'Enqueue / First / Dequeue / Run first:', text: 'Operate on the circular scheduler.', complexity: 'O(1)' },
        { lead: 'Size / Print / Clear:', text: 'Traverse the circular list.', complexity: 'O(n)' }
      ] }
    ]
  };
})(globalThis);
