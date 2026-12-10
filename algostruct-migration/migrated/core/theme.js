export const VISUAL_STANDARD = Object.freeze({
  cell: 58, cellCenter: 29, arrayPitch: 62, objectGap: 30,
  radius: 7, dotR: 7.5, flashRadius: 28,
  fonts: Object.freeze({
    valueFamily: '"Segoe UI", Arial, sans-serif',
    codeFamily: '"Consolas", monospace',
    structValue: '700 30px "Segoe UI", Arial, sans-serif',
    structLabel: '25px "Consolas", monospace',
    indexLabel: '20px "Consolas", monospace',
    roleLabel: '22px "Consolas", monospace'
  }),
  stroke: Object.freeze({ cellBorderWidth: 2, normalWidth: 3, highlightWidth: 4, flashWidth: 5, crossWidth: 6, arrowHeadLength: 16 }),
  struct: Object.freeze({ headerOffsetX: -125, headerOffsetY: -108 })
});

export const THEMES = Object.freeze({
  light: Object.freeze({
    IS_DARK: false, BG_DOT: 'rgba(15, 23, 42, 0.10)', TEXT_DARK: '#1F2328', VAL_TEXT: '#E60000', RING_FOCUS: '#1565C0',
    TEXT_MUTED: '#64748B', NODE_VAL_BG: '#B6F8B6', NODE_VAL_STROKE: '#66BB6A',
    NODE_PTR_BG: '#91F4F4', NODE_PTR_BORDER: '#0097A7', HANDLE_BG: '#C78CFF',
    HANDLE_ARROW: '#8D35C9', STRUCT_META_BG: '#FFF95B', STRUCT_META_TEXT: '#C60000',
    PTR_BLUE: '#1565C0', GREEN: '#00B843', RED: '#E60000'
  }),
  dark: Object.freeze({
    IS_DARK: true, BG_DOT: 'rgba(226, 232, 240, 0.08)', TEXT_DARK: '#E6EDF3', VAL_TEXT: '#FF8A80', RING_FOCUS: '#58A6FF',
    TEXT_MUTED: '#9DA7B3', NODE_VAL_BG: '#235334', NODE_VAL_STROKE: '#4CAF50',
    NODE_PTR_BG: '#0D4F5C', NODE_PTR_BORDER: '#26C6DA', HANDLE_BG: '#4A236E',
    HANDLE_ARROW: '#CE93D8', STRUCT_META_BG: '#9E8C1C', STRUCT_META_TEXT: '#FFFDE7',
    PTR_BLUE: '#58A6FF', GREEN: '#4ADE80', RED: '#FF5252'
  })
});
