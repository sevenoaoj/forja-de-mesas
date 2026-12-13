// Pure spatial grid math for tactical backpack inventories. Zero external dependencies.

export const BAG_PRESETS = Object.freeze({
  small: { id: 'small', label: 'Bolsa pequena (6×4)', cols: 6, rows: 4, unlimited: false },
  standard: { id: 'standard', label: 'Mochila padrão (8×6)', cols: 8, rows: 6, unlimited: false },
  large: { id: 'large', label: 'Cargueiro (10×8)', cols: 10, rows: 8, unlimited: false },
  unlimited: { id: 'unlimited', label: 'Sem limite (expansível)', cols: 8, rows: 6, unlimited: true }
});

export function defaultBagConfig(character, state) {
  const raw = character?.bagGrid || state?.bagGrid || BAG_PRESETS.standard;
  const cols = Math.max(4, Math.min(12, Math.trunc(Number(raw.cols)) || 8));
  const rows = Math.max(4, Math.min(12, Math.trunc(Number(raw.rows)) || 6));
  const unlimited = Boolean(raw.unlimited);
  return { cols, rows, unlimited };
}

export function validateBagConfig(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const cols = Number(raw.cols);
  const rows = Number(raw.rows);
  if (!Number.isInteger(cols) || cols < 4 || cols > 12) return null;
  if (!Number.isInteger(rows) || rows < 4 || rows > 12) return null;
  if (raw.unlimited !== undefined && typeof raw.unlimited !== 'boolean') return null;
  return { cols, rows, unlimited: Boolean(raw.unlimited) };
}

export function defaultItemSize(kind) {
  switch (kind) {
    case 'weapon': return { w: 1, h: 3 };
    case 'armor': return { w: 2, h: 3 };
    case 'gear':
    case 'bookPage': return { w: 2, h: 2 };
    case 'letter':
    case 'phone':
    case 'diaryPage':
    case 'record': return { w: 1, h: 2 };
    default: return { w: 1, h: 1 };
  }
}

export function itemSize(item) {
  const w = Number(item?.size?.w);
  const h = Number(item?.size?.h);
  if (Number.isInteger(w) && w >= 1 && w <= 4 && Number.isInteger(h) && h >= 1 && h <= 4) {
    return { w, h };
  }
  return defaultItemSize(item?.kind);
}

export function itemFootprint(item, rotatedOverride) {
  const { w, h } = itemSize(item);
  const rotated = rotatedOverride !== undefined ? Boolean(rotatedOverride) : Boolean(item?.bagPos?.rotated);
  return rotated ? { w: h, h: w, rotated: true } : { w, h, rotated: false };
}

function cellKey(x, y) {
  return x + ',' + y;
}

export function canPlaceInGrid(occupied, cols, maxRows, x, y, w, h, unlimited = false) {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0) return false;
  if (x + w > cols) return false;
  if (!unlimited && y + h > maxRows) return false;
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      if (occupied.has(cellKey(x + dx, y + dy))) return false;
    }
  }
  return true;
}

function markOccupied(occupied, x, y, w, h, id) {
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      occupied.set(cellKey(x + dx, y + dy), id);
    }
  }
}

function findFirstSlot(occupied, cols, maxRows, item, unlimited) {
  const base = itemSize(item);
  const orientations = base.w === base.h
    ? [{ w: base.w, h: base.h, rotated: false }]
    : [{ w: base.w, h: base.h, rotated: false }, { w: base.h, h: base.w, rotated: true }];
  const rowLimit = unlimited ? maxRows + 64 : maxRows;
  for (let y = 0; y < rowLimit; y++) {
    for (let x = 0; x < cols; x++) {
      for (const o of orientations) {
        if (canPlaceInGrid(occupied, cols, rowLimit, x, y, o.w, o.h, unlimited)) {
          return { x, y, w: o.w, h: o.h, rotated: o.rotated };
        }
      }
    }
  }
  return null;
}

export function resolveBagLayout(items, config) {
  const { cols, rows, unlimited } = defaultBagConfig({ bagGrid: config });
  const occupied = new Map();
  const placed = [];
  const pending = [];

  // Pass 1: honor valid saved bagPos coordinates
  for (const item of items) {
    const pos = item.bagPos;
    if (pos && Number.isInteger(pos.x) && Number.isInteger(pos.y)) {
      const fp = itemFootprint(item, Boolean(pos.rotated));
      if (canPlaceInGrid(occupied, cols, rows, pos.x, pos.y, fp.w, fp.h, unlimited)) {
        markOccupied(occupied, pos.x, pos.y, fp.w, fp.h, item.id);
        placed.push({ item, x: pos.x, y: pos.y, w: fp.w, h: fp.h, rotated: fp.rotated });
        continue;
      }
    }
    pending.push(item);
  }

  // Pass 2: auto-place items without valid positions
  const overflow = [];
  for (const item of pending) {
    const slot = findFirstSlot(occupied, cols, rows, item, unlimited);
    if (slot) {
      markOccupied(occupied, slot.x, slot.y, slot.w, slot.h, item.id);
      placed.push({ item, ...slot });
    } else {
      overflow.push(item);
    }
  }

  let maxBottom = 0;
  for (const p of placed) {
    if (p.y + p.h > maxBottom) maxBottom = p.y + p.h;
  }
  const displayRows = unlimited ? Math.max(rows, maxBottom + 1) : rows;
  const usedCells = placed.reduce((sum, p) => sum + p.w * p.h, 0);
  const totalCells = cols * displayRows;
  return { placed, overflow, cols, rows: displayRows, baseRows: rows, unlimited, usedCells, totalCells };
}

export function autoPackBag(items, config) {
  const { cols, rows, unlimited } = defaultBagConfig({ bagGrid: config });
  const sorted = [...items].sort((a, b) => {
    const sa = itemSize(a), sb = itemSize(b);
    return (sb.w * sb.h) - (sa.w * sa.h) || Math.max(sb.w, sb.h) - Math.max(sa.w, sa.h) || String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR');
  });
  const occupied = new Map();
  const positions = [];
  const overflow = [];
  for (const item of sorted) {
    const slot = findFirstSlot(occupied, cols, rows, item, unlimited);
    if (slot) {
      markOccupied(occupied, slot.x, slot.y, slot.w, slot.h, item.id);
      positions.push({ id: item.id, x: slot.x, y: slot.y, rotated: slot.rotated });
    } else {
      overflow.push(item.id);
    }
  }
  return { positions, overflow };
}
