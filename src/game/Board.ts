import { KINDS, UnitKind } from '../data';

export const COLS = 8;
export const ROWS = 8;

export type Cell = [number, number]; // [fila, columna]

export interface Piece {
  cells: Cell[];
  kind: UnitKind;
  painted?: boolean; // ya se gastó pintura en ella: seguir cambiando es gratis
  w: number;
  h: number;
}

const RAW_SHAPES: { cells: Cell[]; weight: number }[] = [
  { cells: [[0, 0]], weight: 2 },
  { cells: [[0, 0], [0, 1]], weight: 3 },
  { cells: [[0, 0], [1, 0]], weight: 3 },
  { cells: [[0, 0], [0, 1], [0, 2]], weight: 3 },
  { cells: [[0, 0], [1, 0], [2, 0]], weight: 3 },
  { cells: [[0, 0], [0, 1], [0, 2], [0, 3]], weight: 2 },
  { cells: [[0, 0], [1, 0], [2, 0], [3, 0]], weight: 2 },
  { cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], weight: 1 },
  { cells: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], weight: 1 },
  { cells: [[0, 0], [0, 1], [1, 0], [1, 1]], weight: 3 },
  { cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]], weight: 1 },
  // L pequeñas
  { cells: [[0, 0], [1, 0], [1, 1]], weight: 2 },
  { cells: [[0, 1], [1, 0], [1, 1]], weight: 2 },
  { cells: [[0, 0], [0, 1], [1, 0]], weight: 2 },
  { cells: [[0, 0], [0, 1], [1, 1]], weight: 2 },
  // L grandes
  { cells: [[0, 0], [1, 0], [2, 0], [2, 1]], weight: 1 },
  { cells: [[0, 1], [1, 1], [2, 1], [2, 0]], weight: 1 },
  { cells: [[0, 0], [0, 1], [0, 2], [1, 0]], weight: 1 },
  { cells: [[0, 0], [0, 1], [0, 2], [1, 2]], weight: 1 },
  // T
  { cells: [[0, 0], [0, 1], [0, 2], [1, 1]], weight: 1 },
  { cells: [[1, 0], [1, 1], [1, 2], [0, 1]], weight: 1 },
  // S / Z
  { cells: [[0, 1], [0, 2], [1, 0], [1, 1]], weight: 1 },
  { cells: [[0, 0], [0, 1], [1, 1], [1, 2]], weight: 1 },
];

const TOTAL_WEIGHT = RAW_SHAPES.reduce((a, s) => a + s.weight, 0);

export function randomPiece(): Piece {
  let r = Math.random() * TOTAL_WEIGHT;
  let shape = RAW_SHAPES[0];
  for (const s of RAW_SHAPES) {
    r -= s.weight;
    if (r <= 0) {
      shape = s;
      break;
    }
  }
  const w = Math.max(...shape.cells.map((c) => c[1])) + 1;
  const h = Math.max(...shape.cells.map((c) => c[0])) + 1;
  const kind = KINDS[Math.floor(Math.random() * KINDS.length)];
  return { cells: shape.cells, kind, w, h };
}

/** Pieza al azar que ayuda un poco: siempre cabe si algo cabe y a veces completa una línea. */
export function helpfulPiece(board: Board, luck: number): Piece {
  let fallback: Piece | null = null;
  const wantClear = Math.random() < luck;
  for (let i = 0; i < 14; i++) {
    const p = randomPiece();
    if (!board.fitsAnywhere(p)) continue;
    if (!wantClear || board.canClearWith(p)) return p;
    fallback ??= p;
  }
  return fallback ?? randomPiece();
}

export interface ClearResult {
  lines: number;
  cells: { r: number; c: number; kind: UnitKind }[];
}

export class Board {
  grid: (UnitKind | null)[][] = [];

  constructor() {
    this.reset();
  }

  reset(): void {
    this.grid = Array.from({ length: ROWS }, () => Array<UnitKind | null>(COLS).fill(null));
  }

  canPlace(p: Piece, row: number, col: number): boolean {
    for (const [r, c] of p.cells) {
      const rr = row + r;
      const cc = col + c;
      if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS) return false;
      if (this.grid[rr][cc] !== null) return false;
    }
    return true;
  }

  place(p: Piece, row: number, col: number): void {
    for (const [r, c] of p.cells) this.grid[row + r][col + c] = p.kind;
  }

  clearLines(): ClearResult {
    const fullRows: number[] = [];
    const fullCols: number[] = [];
    for (let r = 0; r < ROWS; r++) if (this.grid[r].every((v) => v !== null)) fullRows.push(r);
    for (let c = 0; c < COLS; c++) {
      let full = true;
      for (let r = 0; r < ROWS; r++) if (this.grid[r][c] === null) full = false;
      if (full) fullCols.push(c);
    }
    const seen = new Set<string>();
    const cells: ClearResult['cells'] = [];
    const add = (r: number, c: number) => {
      const k = `${r},${c}`;
      if (seen.has(k)) return;
      seen.add(k);
      cells.push({ r, c, kind: this.grid[r][c] as UnitKind });
    };
    for (const r of fullRows) for (let c = 0; c < COLS; c++) add(r, c);
    for (const c of fullCols) for (let r = 0; r < ROWS; r++) add(r, c);
    for (const cell of cells) this.grid[cell.r][cell.c] = null;
    return { lines: fullRows.length + fullCols.length, cells };
  }

  /** ¿Hay algún lugar donde esta pieza complete una fila o columna? */
  canClearWith(p: Piece): boolean {
    for (let r = 0; r <= ROWS - p.h; r++)
      for (let c = 0; c <= COLS - p.w; c++) {
        if (!this.canPlace(p, r, c)) continue;
        const has = (a: number, b: number) => this.grid[a][b] !== null || p.cells.some(([x, y]) => x + r === a && y + c === b);
        for (let i = 0; i < ROWS; i++) {
          let row = true;
          let col = true;
          for (let j = 0; j < COLS; j++) {
            row &&= has(i, j);
            col &&= has(j, i);
          }
          if (row || col) return true;
        }
      }
    return false;
  }

  fitsAnywhere(p: Piece): boolean {
    for (let r = 0; r <= ROWS - p.h; r++)
      for (let c = 0; c <= COLS - p.w; c++) if (this.canPlace(p, r, c)) return true;
    return false;
  }
}
