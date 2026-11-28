import type {Point} from "./depthCloud";
/** Inspect connectivity without closing holes or merging unrelated surfaces. */
export function meshTopology(vertices:readonly number[][],faces:readonly number[][]){
 const edges=new Map<string,number>(),parent=new Int32Array(vertices.length).fill(-1);
 const root=(i:number):number=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
 for(const f of faces){
  if(f.length!==3||f.some(i=>!Number.isInteger(i)||i<0||i>=vertices.length))continue;
  for(const i of f)if(parent[i]===-1)parent[i]=i;
  for(let k=0;k<3;k++){
   const a=f[k],b=f[(k+1)%3],key=Math.min(a,b)+":"+Math.max(a,b);edges.set(key,(edges.get(key)??0)+1);
   const x=root(a),y=root(b);if(x!==y)parent[y]=x;
  }
 }
 const components=new Set<number>();for(let i=0;i<parent.length;i++)if(parent[i]>=0)components.add(root(i));
 const boundary:Point[]=[];let boundaryEdges=0,nonManifoldEdges=0;
 for(const [key,n] of edges){if(n>2)nonManifoldEdges++;if(n===1){boundaryEdges++;if(boundary.length<12000){const [a,b]=key.split(":").map(Number);boundary.push(vertices[a] as Point,vertices[b] as Point);}}}
 return {components:components.size,boundaryEdges,nonManifoldEdges,boundary};
}
