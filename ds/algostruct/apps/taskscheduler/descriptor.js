(function (root) {
  const domain = root.AlgoStruct.domains.taskscheduler;
  domain.descriptor = {
    id: 'taskscheduler',
    shortLabel: 'TaskScheduler (C)',
    fullTitle: 'TaskScheduler (C) · Circular Linked Scheduler',
    subtitle: 'Weighted round-robin task scheduler built on a C circular singly linked list with p_last pointer and O(1) rotation',
    drawerTitle: 'Scheduler State',
    defaultStatus: 'Sample WRR scheduler initialized. Select an operation.',
    helpTitle: 'TaskScheduler (C)',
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
      {
        title: 'Data Structure',
        paragraphs: [
          'A C weighted round-robin task scheduler implemented as a circular singly linked list. Each heap node stores a Task struct (id, name, quantum) and a p_next pointer.',
          'The scheduler maintains a single pointer p_last to the last node in the cycle (or NULL when empty), giving immediate O(1) access to both the tail (p_last) and the front (p_last->p_next).'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'New:', text: 'Initializes an empty scheduler with p_last = NULL.', complexity: 'O(1)' },
          { lead: 'Enqueue(task):', text: 'Allocates a node storing a copy of task, inserts it after p_last, and advances p_last.', complexity: 'O(1)' },
          { lead: 'First():', text: 'Reads and copies the front task at p_last->p_next without modifying the cycle.', complexity: 'O(1)' },
          { lead: 'Dequeue():', text: 'Unlinks and frees the front node p_last->p_next (setting p_last = NULL if it was the only node).', complexity: 'O(1)' },
          { lead: 'Run first:', text: 'Simulates one weighted round-robin turn by advancing p_last = p_last->p_next.', complexity: 'O(1)' },
          { lead: 'Size() / Print():', text: 'Traverses the circular ring once from p_last->p_next back to p_last.', complexity: 'O(n)' },
          { lead: 'Clear():', text: 'Breaks the cycle and frees every heap node sequentially, setting p_last = NULL.', complexity: 'O(n)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Value copy & heap nodes:',
            text: 'Each node embeds its Task fields directly on the heap; enqueue copies task data into the new node and dequeue frees the unlinked node (×).'
          },
          {
            lead: 'Circular invariant:',
            text: 'For any non-empty scheduler, p_last->p_next points to the front node (even a single node points to itself), eliminating the need for a separate p_first pointer.'
          }
        ]
      }
    ]
  };
})(globalThis);
