// Surface module initialization errors instead of leaving a silent black screen.
const status=document.getElementById('status'),box=document.getElementById('recovery'),reason=document.getElementById('recovery-reason');
let failed=false;
function recover(message){
 if(failed)return;failed=true;status.textContent='Moteur 3D interrompu';reason.textContent=String(message||'Erreur graphique inconnue').slice(0,250);
 const u=new URL(location.href),coords=document.getElementById('telemetry').textContent.match(/^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
 if(coords){u.searchParams.set('lat',coords[1]);u.searchParams.set('lon',coords[2]);}
 u.searchParams.set('lite','1');u.searchParams.set('gpu','webgl');u.searchParams.set('game','1');u.searchParams.delete('view');document.getElementById('recovery-lite').href=u.href;
 const m=new URL('photo-map.html',location.href);for(const k of ['lat','lon'])if(u.searchParams.has(k))m.searchParams.set(k,u.searchParams.get(k));document.getElementById('recovery-map').href=m.href;box.hidden=false;
}
addEventListener('raus:engine-error',e=>recover(e.detail));
addEventListener('error',e=>{if(e.error)recover(e.error.message);});
import('./main.mjs').catch(e=>recover(e.message));
