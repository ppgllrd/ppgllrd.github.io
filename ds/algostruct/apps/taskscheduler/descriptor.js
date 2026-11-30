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
        { id: 'task', label: 'task fields', swatchKind: 'colorBox', color: '#fff59d' },
        { id: 'pointer', label: 'pointer field', swatchKind: 'colorBox', color: '#91f4f4' },
        { id: 'scalar', label: 'scalar value', swatchKind: 'colorBox', color: '#b6f8b6' },
        { id: 'read', label: 'pointer read', swatchKind: 'dot', color: '#00b843' },
        { id: 'write', label: 'pointer write / free', swatchKind: 'dot', color: '#e60000' }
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
