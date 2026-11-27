import {cylindrical,gray,chain,blend} from './pano-engine.mjs';
self.onmessage=({data:m})=>{try{
 const {images,fov}=m;if(!Array.isArray(images)||!images.length||images.length>12)throw Error('1 à 12 photos requises');
 const small=[],full=[];for(const im of images){const a=cylindrical(new Uint8ClampedArray(im.small),im.sw,im.sh,fov),b=cylindrical(new Uint8ClampedArray(im.full),im.w,im.h,fov);small.push({...a,g:gray(a.data,a.w,a.h)});full.push(b);}
 self.postMessage({progress:'Recherche des recouvrements…'});const c=chain(small);
 if(images.length>1&&c.placed.length<2)throw Error('Aucun recouvrement fiable. Photographiez depuis le même point, avec 30 à 60 % de chevauchement.');
 const scale=full[0].f/small[0].f,placed=c.placed.map(p=>({...p,x:Math.round(p.x*scale),y:Math.round(p.y*scale)}));
 self.postMessage({progress:'Fusion des photographies…'});const out=blend(full,placed);
 const angular=Math.min(360,out.w/full[0].f*180/Math.PI);self.postMessage({result:{...out,angular,f:full[0].f,used:placed.map(p=>p.i),unused:c.unused}},[out.data.buffer]);
}catch(e){self.postMessage({error:String(e.message||e)});}};