// Spatial grid of road segments expanded by a safety margin for procedural vegetation.
type Point = readonly [number, number];
type Segment = { a: Point; b: Point; radius: number; owner?: number };
export function roadClearance(cellSize = 32) {
  const cells = new Map<string, Segment[]>();
  const key = (x: number, z: number) => x + ":" + z;
  return {
    add(a: Point, b: Point, width: number, margin = 3, owner?: number) {
      if (![...a, ...b, width, margin].every(Number.isFinite) || width <= 0) return;
      const radius = width / 2 + margin;
      const segment = {a, b, radius, owner};
      for (let x = Math.floor((Math.min(a[0], b[0])-radius)/cellSize); x <= Math.floor((Math.max(a[0], b[0])+radius)/cellSize); x++) {
        for (let z = Math.floor((Math.min(a[1], b[1])-radius)/cellSize); z <= Math.floor((Math.max(a[1], b[1])+radius)/cellSize); z++) {
          const k = key(x,z), bucket = cells.get(k);
          if (bucket) bucket.push(segment); else cells.set(k,[segment]);
        }
      }
    },
    blocks(x: number, z: number, ignoreOwner?: number) {
      const bucket = cells.get(key(Math.floor(x/cellSize),Math.floor(z/cellSize)));
      if (!bucket) return false;
      for (const {a,b,radius,owner} of bucket) {
        if(ignoreOwner !== undefined && owner === ignoreOwner)continue;
        const dx=b[0]-a[0], dz=b[1]-a[1], len=dx*dx+dz*dz;
        const t=len>0?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/len)):0;
        const ex=x-a[0]-t*dx, ez=z-a[1]-t*dz;
        if(ex*ex+ez*ez<=radius*radius)return true;
      }
      return false;
    }
  };
}
