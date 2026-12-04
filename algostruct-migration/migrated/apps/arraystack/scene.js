import { Scene } from '../../core/Scene.js';
import { VisualObject, circle, cross, line, rect, text } from '../../core/visualObjects.js';
import { THEMES, VISUAL_STANDARD as S } from '../../core/theme.js';

const BASE = {
  structX: 210, structY: 170, arrayX: 325, arrayY: 170,
  oldY: 115, newY: 330, ghostY: 45
};

function colorForLabel(color, theme) {
  if (color === 'muted') return theme.TEXT_MUTED;
  if (color === 'greenLabel') return theme.GREEN;
  return theme.TEXT_DARK;
}

function add(scene, id, zIndex, parts, extras = {}) {
  scene.add(new VisualObject({ id, zIndex, parts, ...extras }));
}

function textObject(scene, id, x, y, value, style = {}, zIndex = 30) {
  add(scene, id, zIndex, [text(x, y, value, style)]);
}

function cellId(cell) {
  return cell.fromId ?? cell.id ?? `c${cell.i}`;
}

export function buildArrayStackScene(snapshot, themeName = 'light') {
  const theme = THEMES[themeName] ?? THEMES.light;
  const meta = snapshot?.meta ?? {};
  const cells = meta.cells ?? [];
  const size = meta.size ?? 0;
  const scene = new Scene();

  const structX = BASE.structX, structY = BASE.structY;
  const structRows = [
    { key: 'elements', y: structY, fill: theme.NODE_PTR_BG, text: '' },
    { key: 'size', y: structY + S.cell + 4, fill: theme.NODE_VAL_BG, text: String(size), flash: meta.flashSize }
  ];
  for (const row of structRows) {
    const style = row.key === 'size' && row.flash
      ? { fill: theme.STRUCT_META_BG, stroke: theme.STRUCT_META_BG }
      : { fill: row.fill, stroke: row.fill };
    add(scene, `struct:${row.key}`, 20, [
      rect(structX, row.y, S.cell, S.cell, { radius: S.radius, lineWidth: 2, ...style,
        dotColor: row.key === 'elements' ? theme.PTR_BLUE : undefined, dotR: S.dotR }),
      text(structX - 10, row.y + S.cellCenter, row.key, {
        font: S.fonts.structLabel, color: theme.TEXT_DARK, align: 'right', baseline: 'middle'
      }),
      ...(row.key === 'size' ? [text(structX + S.cellCenter, row.y + S.cellCenter, row.text, {
        font: S.fonts.structValue, color: theme.STRUCT_META_TEXT, align: 'center', baseline: 'middle'
      })] : [])
    ]);
  }

  const stackArrowFrom = {
    x: structX + S.struct.headerOffsetX + S.cellCenter,
    y: structY + S.struct.headerOffsetY + S.cellCenter
  };
  add(scene, 'ptr:stack', 20, [
    rect(stackArrowFrom.x - S.cellCenter, stackArrowFrom.y - S.cellCenter, S.cell, S.cell, {
      fill: theme.HANDLE_BG, stroke: theme.HANDLE_BG, radius: S.radius, dotColor: theme.HANDLE_ARROW, dotR: S.dotR
    })
  ]);
  textObject(scene, 'label:stack', stackArrowFrom.x - S.cellCenter - 10, stackArrowFrom.y, 'stack', {
    font: S.fonts.handleLabel, color: theme.HANDLE_ARROW, align: 'right', baseline: 'middle'
  });
  add(scene, 'arrow:stack', 10, [line(stackArrowFrom.x, stackArrowFrom.y, structX, structY, {
    color: theme.HANDLE_ARROW, lineWidth: 3, head: 16
  })]);

  let firstArrayCell = null;
  if (meta.arrayPointer !== false || meta.arrayPointerId !== undefined ||
      (meta.arrayPtrTipX !== undefined && meta.arrayPtrTipY !== undefined)) {
    firstArrayCell = cells.find(cell => cell.id === meta.arrayPointerId) ?? cells[0] ?? null;
  }
  if (firstArrayCell || (meta.arrayPtrTipX !== undefined && meta.arrayPtrTipY !== undefined)) {
    const targetX = meta.arrayPtrTipX ?? firstArrayCell.x ?? BASE.arrayX + (firstArrayCell.i ?? 0) * S.arrayPitch;
    const targetY = meta.arrayPtrTipY ?? ((firstArrayCell.y ?? BASE.arrayY) + S.cellCenter);
    add(scene, 'arrow:elements', 10, [line(structX + S.cell - 29, structY + S.cellCenter,
      targetX, targetY, { color: theme.PTR_BLUE, lineWidth: 3, head: 16 })]);
  }

  const greenRefs = new Set(meta.greenReferenceCells ?? []);
  const flashCells = new Set(meta.flashCells ?? []);
  const flashValueCells = new Set(meta.flashValueCells ?? []);
  const flashCellIds = new Set(meta.flashCellIds ?? []);
  const crossCells = new Set(meta.crossCells ?? []);
  const cellLabels = new Map((meta.cellLabels ?? []).map(label => [label.i, label]));

  for (const cell of cells) {
    const id = cellId(cell);
    const x = cell.x ?? BASE.arrayX + cell.i * S.arrayPitch;
    const y = cell.y ?? BASE.arrayY;
    const active = cell.active !== undefined ? cell.active : cell.i < size;
    const isNull = cell.v === null || cell.v === undefined;
    const hasValue = active && !isNull;
    const hasGarbage = cell.garbageV !== undefined;
    const displayedValue = hasValue ? cell.v : hasGarbage ? cell.garbageV : '';
    const referenced = hasValue;
    const pointerColor = greenRefs.has(cell.i) ? theme.GREEN : theme.PTR_BLUE;
    const valueY = y + S.cell + S.objectGap;
    const valueFill = flashValueCells.has(cell.i) ? theme.STRUCT_META_BG : theme.NODE_VAL_BG;
    const valueStroke = flashValueCells.has(cell.i) ? theme.STRUCT_META_BG : theme.NODE_VAL_STROKE;
    const parts = [
      rect(x, y, S.cell, S.cell, {
        fill: theme.NODE_PTR_BG, stroke: theme.NODE_PTR_BG, lineWidth: S.stroke.cellBorderWidth,
        radius: S.radius, dotColor: pointerColor, dotR: S.dotR
      }),
      text(x + S.cellCenter, y + 12, cell.i, {
        font: S.fonts.indexLabel, color: theme.TEXT_DARK, align: 'center', baseline: 'alphabetic'
      }),
      rect(x, valueY, S.cell, S.cell, {
        fill: displayedValue === '' ? 'rgba(0,0,0,0)' : valueFill,
        stroke: displayedValue === '' ? 'rgba(0,0,0,0)' : valueStroke,
        lineWidth: 2, radius: S.radius,
        text: displayedValue,
        textColor: theme.VAL_TEXT ?? (theme.IS_DARK ? '#FF8A80' : '#E60000'),
        font: '700 28px "Segoe UI", Arial, sans-serif'
      })
    ];
    const hitParts = [];
    if (active || hasGarbage) {
      hitParts.push(rect(x, y, S.cell, S.cell), rect(x, valueY, S.cell, S.cell));
    }
    const payload = { i: cell.i, v: hasValue ? cell.v : hasGarbage ? displayedValue : null };
    const tooltip = active || hasGarbage
      ? { text: `elements[${cell.i}] = ${displayedValue} (click to copy)`, color: theme.PTR_BLUE }
      : null;
    add(scene, `cell:${id}`, 20, parts, { hitParts, payload, tooltip });

    if (referenced) {
      add(scene, `arrow:cell:${id}`, 10, [line(x + S.cellCenter, y + S.cellCenter,
        x + S.cellCenter, valueY, {
          color: pointerColor, lineWidth: greenRefs.has(cell.i) ? 4 : 3, head: 16
        })]);
    }
    if (flashCells.has(cell.i) || flashCellIds.has(cell.id)) {
      add(scene, `flash:cell:${id}`, 40, [circle(x + S.cellCenter, y + S.cellCenter,
        S.flashRadius, { stroke: theme.RED, lineWidth: 5 })]);
    }
    if (flashValueCells.has(cell.i)) {
      add(scene, `flash:value:${id}`, 40, [circle(x + S.cellCenter, valueY + S.cellCenter,
        S.flashRadius, { stroke: theme.GREEN, lineWidth: 5 })]);
    }
    if (crossCells.has(cell.i)) {
      add(scene, `cross:${id}`, 45, [cross(x + S.cellCenter, valueY + S.cellCenter,
        { color: theme.RED, size: 23, lineWidth: 6 })]);
    }
    const label = cellLabels.get(cell.i);
    if (label) textObject(scene, `cell-label:${id}`, x + S.cellCenter, y - 40, label.text, {
      font: S.fonts.indexLabel, color: theme.TEXT_DARK, align: 'center'
    });
  }

  for (const ghost of meta.ghosts ?? []) {
    const x = ghost.x ?? BASE.arrayX + ghost.i * S.arrayPitch;
    const y = ghost.y ?? BASE.ghostY;
    add(scene, `ghost:${ghost.id}`, 25, [rect(x, y, S.cell, S.cell, {
      radius: ghost.border === false ? 0 : S.radius,
      fill: theme.NODE_VAL_BG, stroke: ghost.border === false ? null : theme.NODE_VAL_STROKE,
      text: ghost.v, textColor: theme.TEXT_DARK, font: '700 28px "Segoe UI", Arial, sans-serif'
    })]);
  }

  for (const label of meta.labels ?? []) {
    textObject(scene, `label:${label.text}`, label.x, label.y, label.text, {
      font: label.font ?? S.fonts.roleLabel,
      color: label.color && label.color.startsWith?.('#') ? label.color : colorForLabel(label.color, theme),
      align: label.align ?? 'center',
      baseline: label.baseline ?? 'alphabetic'
    });
  }

  if (size > 0) {
    const top = cells.find(cell => cell.i === size - 1);
    if (top) textObject(scene, 'label:top', (top.x ?? BASE.arrayX + top.i * S.arrayPitch) + S.cellCenter,
      (top.y ?? BASE.arrayY) + S.cell * 2 + S.objectGap + 24, size > 1 ? 'top' : 'top/bottom', {
        font: S.fonts.roleLabel, color: theme.TEXT_DARK
      });
  }
  if (size >= 2) {
    const bottom = cells.find(cell => cell.i === 0);
    if (bottom) textObject(scene, 'label:bottom', (bottom.x ?? BASE.arrayX) + S.cellCenter,
      (bottom.y ?? BASE.arrayY) + S.cell * 2 + S.objectGap + 24, 'bottom', {
        font: S.fonts.roleLabel, color: theme.TEXT_DARK
      });
  }
  return scene;
}

export { THEMES };
