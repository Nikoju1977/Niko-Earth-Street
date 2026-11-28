/** RAUS integration of the exact-vertex indexing approach from Open World.
 * Inspiration: Muhammad Hassnain, MIT, js/geometry.js (38812db2043b794412c01c0acc1eda21bab82575).
 * All attributes must match bit for bit: sharp edges, UV seams and colors remain intact.
 * Runs in RAUS's existing tile worker, never on the rendering thread.
 */
export interface IndexedMesh {
  pos: Float32Array; nor: Float32Array; uv: Float32Array; col: Float32Array;
  index?: Uint16Array | Uint32Array;
}
export function compactMesh(m: IndexedMesh): IndexedMesh {
  const n = m.pos.length / 3;
  if (m.index || n < 96 || n > 500_000 || n % 3 !== 0 ||
      m.nor.length !== n * 3 || m.uv.length !== n * 2 || m.col.length !== n * 3) return m;
  const arrays = [m.pos, m.nor, m.uv, m.col];
  const sizes = [3, 3, 2, 3];
  const bits = arrays.map(a => new Uint32Array(a.buffer, a.byteOffset, a.length));
  let cap = 1;
  while (cap < n * 2) cap *= 2;
  const table = new Uint32Array(cap);
  const source = new Uint32Array(n);
  const indices = new Uint32Array(n);
  let unique = 0;
  for (let i = 0; i < n; i++) {
    let h = 2166136261;
    for (let a = 0; a < 4; a++) for (let k = 0; k < sizes[a]; k++)
      h = Math.imul(h ^ bits[a][i * sizes[a] + k], 16777619);
    let slot = (h ^ (h >>> 16)) & (cap - 1);
    for (;;) {
      const entry = table[slot];
      if (!entry) {
        source[unique] = i;
        indices[i] = unique;
        table[slot] = ++unique;
        break;
      }
      const j = source[entry - 1];
      let equal = true;
      for (let a = 0; a < 4 && equal; a++) for (let k = 0; k < sizes[a]; k++) {
        if (bits[a][i * sizes[a] + k] !== bits[a][j * sizes[a] + k]) { equal = false; break; }
      }
      if (equal) { indices[i] = entry - 1; break; }
      slot = (slot + 1) & (cap - 1);
    }
  }
  const indexBytes = unique <= 65536 ? 2 : 4;
  const originalBytes = n * 44;
  if (unique * 44 + n * indexBytes >= originalBytes) return m;
  const compact = sizes.map((size, a) => {
    const out = new Float32Array(unique * size);
    const dst = new Uint32Array(out.buffer);
    for (let i = 0; i < unique; i++) for (let k = 0; k < size; k++)
      dst[i * size + k] = bits[a][source[i] * size + k];
    return out;
  });
  return { pos: compact[0], nor: compact[1], uv: compact[2], col: compact[3],
    index: indexBytes === 2 ? new Uint16Array(indices) : indices };
}
