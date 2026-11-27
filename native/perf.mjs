export function boundsOf(vertices){if(!vertices||vertices.length<5||vertices.length%5!==0)throw Error('Invalid vertices');let lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<vertices.length;i+=5)for(let k=0;k<3;k++){const v=vertices[i+k];if(!Number.isFinite(v))throw Error('Invalid vertex');lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v);}return {center:lo.map((x,k)=>(x+hi[k])*.5),radius:Math.hypot(...hi.map((x,k)=>(x-lo[k])*.5))};}

export function frustumPlanes(m){if(m.length!==16)throw Error('Invalid matrix');const planes=[];for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){const p=[0,1,2,3].map(i=>m[i*4+3]+sign*m[i*4+axis]);const l=Math.hypot(...p.slice(0,3));if(!Number.isFinite(l)||l<1e-10)throw Error('Invalid frustum');planes.push(p.map(x=>x/l));}return planes;}

export function inFrustum(bounds,planes){if(!bounds)return true;const [x,y,z]=bounds.center;return planes.every(p=>p[0]*x+p[1]*y+p[2]*z+p[3]>=-bounds.radius);}

export function elevationSignature(h){return h.map(x=>Math.round(x*10)).join(',');}

export function percentiles(samples){const a=samples.filter(x=>Number.isFinite(x)&&x>0).sort((a,b)=>a-b);const q=p=>a.length?a[Math.min(a.length-1,Math.ceil(p*a.length)-1)]:null;return {count:a.length,p50:q(.5),p95:q(.95),p99:q(.99)};}
