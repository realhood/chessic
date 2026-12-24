// Where the reader is in a finished game: on one of its moves, or in a line of their own that leaves the game somewhere.
export function createCursor(main: string[]) {
  let ply = 0; // moves of the game played before the board's position (or before the side line starts)
  let side: { at: number; sans: string[] } = { at: 0, sans: [] };
  let depth = 0; // moves played inside the side line; 0 = in the game itself
  return {
    get ply() { return ply; },
    get depth() { return depth; },
    get side() { return side; },
    path: () => [...main.slice(0, ply), ...side.sans.slice(0, depth)],
    // each step is exactly one move by one side; false at either end
    next() {
      if (depth ? depth === side.sans.length : ply === main.length) return false;
      depth ? depth++ : ply++;
      return true;
    },
    prev() {
      if (!depth && !ply) return false;
      depth ? depth-- : ply--;
      return true;
    },
    first() { ply = depth = 0; },
    last() { depth ? (depth = side.sans.length) : (ply = main.length); },
    goto(p: number) { [ply, depth] = [Math.max(0, Math.min(main.length, p)), 0]; },
    gotoSide(d: number) { [ply, depth] = [side.at, Math.max(1, Math.min(side.sans.length, d))]; },
    // A move on the board: follows the game or the existing side line when it matches, otherwise starts a new line.
    play(san: string) {
      if (!depth && main[ply] === san) return void ply++;
      const before = depth || side.at === ply ? side.sans : [];
      if (before[depth] !== san) side = { at: ply, sans: [...before.slice(0, depth), san] };
      depth++;
    },
  };
}
