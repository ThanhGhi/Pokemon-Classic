export const COLS = 10;
export const ROWS = 8;
export const ICONS = [
    '/raiku1.png', '/raiku2.png', '/raiku3.png', '/raiku4.png',
    '/raiku5.png', '/raiku6.png', '/raiku7.png', '/raiku8.png',
    '/raiku9.png', '/raiku10.png', '/raiku11.png'
];

export type Point = { r: number, c: number };

export function shuffle<T>(a: T[]): T[] {
    const arr = [...a];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

export function generateBoard(): (string | null)[][] {
    const needed = Math.floor((COLS * ROWS) / 2);
    let pool: string[] = [];
    for (let i = 0; i < needed; i++) {
        const icon = ICONS[i % ICONS.length];
        pool.push(icon, icon);
    }
    while (pool.length < COLS * ROWS) {
        pool.push(pool[pool.length - 2], pool[pool.length - 1]);
    }
    pool = pool.slice(0, COLS * ROWS);
    pool = shuffle(pool);

    const board: (string | null)[][] = [];
    for (let r = 0; r < ROWS; r++) {
        board.push([]);
        for (let c = 0; c < COLS; c++) {
            board[r].push(pool[r * COLS + c]);
        }
    }
    return board;
}

export function isEmpty(r: number, c: number, board: (string | null)[][]): boolean {
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return true;
    return board[r][c] === null;
}

export function findPath(
    r1: number, c1: number,
    r2: number, c2: number,
    board: (string | null)[][]
): Point[] | null {
    const DR = [-1, 1, 0, 0];
    const DC = [0, 0, -1, 1];
    const start = { r: r1, c: c1, dir: -1, turns: 0, path: [{ r: r1, c: c1 }] };
    const visited = new Set<string>();
    const queue = [start];

    while (queue.length > 0) {
        const cur = queue.shift()!;
        for (let d = 0; d < 4; d++) {
            const nr = cur.r + DR[d];
            const nc = cur.c + DC[d];
            const newTurns = (cur.dir === -1 || cur.dir === d) ? cur.turns : cur.turns + 1;

            if (newTurns > 2) continue;
            if (nr < -1 || nr > ROWS || nc < -1 || nc > COLS) continue;

            const atTarget = (nr === r2 && nc === c2);
            if (!atTarget && !isEmpty(nr, nc, board)) continue;

            const k = `${nr},${nc},${d},${newTurns}`;
            if (visited.has(k)) continue;
            visited.add(k);

            const newPath = [...cur.path, { r: nr, c: nc }];
            if (atTarget) return newPath;
            queue.push({ r: nr, c: nc, dir: d, turns: newTurns, path: newPath });
        }
    }
    return null;
}
