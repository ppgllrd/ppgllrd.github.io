(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const qt = (domains.quadtree = domains.quadtree || {});

  qt.descriptor = {
    id: 'quadtree',
    shortLabel: 'Quadtree',
    fullTitle: 'Quadtree · 2D Point-Region Spatial Index',
    subtitle: 'Point-Region (PR) Quadtree partitioning a 2D [0..100]² plane into NW, NE, SW, and SE quadrants with animated subdivision, merge-on-delete, rectangular range queries, and Implementation struct view',
    drawerTitle: 'Quadtree Inspector',
    defaultStatus: 'Ready. Click a point or node to populate Point / Range, or toggle Implementation for memory structs.',
    helpTitle: 'Quadtree (Point-Region)',
    getLegendItems(viewOpts) {
      if (viewOpts?.structView) {
        return [
          { id: 'handle', label: 'root Handle Pointer', swatchKind: 'colorBox', colorKey: 'HANDLE_BG' },
          { id: 'pts-ptr', label: 'points[] Bucket Pointer', swatchKind: 'colorBox', colorKey: 'STRUCT_ELEM_PTR_BG' },
          { id: 'quad-ptr', label: 'NW / NE / SW / SE Pointers', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
          { id: 'pt-box', label: 'Point (x, y) Record', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
          { id: 'bounds', label: 'Quadrant Bounds Pill', swatchKind: 'colorBox', colorKey: 'WARM_CELL_BG' },
          { id: 'active-edge', label: 'Active Recursion Link', swatchKind: 'line', colorKey: 'PATH_EDGE' },
          { id: 'found', label: 'Matched / Covered Node', swatchKind: 'colorBox', colorKey: 'FOUND' },
          { id: 'updated', label: 'Split / Merged Node', swatchKind: 'colorBox', colorKey: 'UPDATE_BG' }
        ];
      }
      return [
        { id: 'plane', label: '2D Region Space', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'leaf', label: 'Leaf Bucket (count / cap)', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'internal', label: 'Subdivided Internal Node', swatchKind: 'colorBox', colorKey: 'SECONDARY_FILL' },
        { id: 'found', label: 'Matched / Covered Region', swatchKind: 'colorBox', colorKey: 'FOUND' },
        { id: 'updated', label: 'Split / Merge / New Point', swatchKind: 'colorBox', colorKey: 'UPDATE_BG' },
        { id: 'delete', label: 'Deleting Point / Leaf', swatchKind: 'colorBox', colorKey: 'DELETE' },
        { id: 'disjoint', label: 'Pruned Disjoint Quadrant', swatchKind: 'colorBox', colorKey: 'INACTIVE_FILL' },
        { id: 'active-edge', label: 'Active Recursion Path', swatchKind: 'line', colorKey: 'PATH_EDGE' },
        { id: 'ptr', label: 'Subdivision / Child Link', swatchKind: 'line', colorKey: 'PTR_BLUE' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'A Point-Region (PR) Quadtree recursively partitions the 2D plane [0, 100]² into four equal axis-aligned quadrants (NW, NE, SW, SE) whenever a leaf exceeds its bucket capacity C (up to max depth 5).',
          'Internal nodes store four child pointers (nw, ne, sw, se) and no points, while leaves hold at most C points covering their bounding box. Toggle Implementation to inspect the live QuadNode memory structs.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          {
            lead: 'Insert(x, y):',
            text: 'Descends NW/NE/SW/SE into the enclosing leaf; subdivides and redistributes points whenever the leaf reaches capacity.',
            complexity: 'O(depth)'
          },
          {
            lead: 'Delete(x, y):',
            text: 'Removes the point from its leaf and collapses sibling leaves back into their parent whenever combined points ≤ capacity.',
            complexity: 'O(depth)'
          },
          {
            lead: 'Search(x, y):',
            text: 'Follows a single quadrant branch at each level to locate (x, y) in the leaf bucket.',
            complexity: 'O(depth)'
          },
          {
            lead: 'Query(x1, y1, x2, y2):',
            text: 'Prunes disjoint quadrants immediately, takes all points from fully covered quadrants, and tests partial leaves.',
            complexity: 'O(log n + k)'
          }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'QuadNode struct:',
            text: 'Each node stores bounds (x, y, w, h), a points[] bucket pointer (purple cell, non-null on leaves), and four quadrant pointers [NW | NE | SW | SE] (cyan cells).'
          },
          {
            lead: 'Adaptive partitioning:',
            text: 'Dense clusters trigger deeper local subdivisions while sparse regions remain coarse single leaves (toggle Implementation to compare).'
          }
        ]
      }
    ]
  };
})(globalThis);
