import {fetchVectorStreet} from '../native/vector.mjs';
const places=[['Paris',48.8566,2.3522],['Lyon',45.764,4.8357]];
for(const [name,lat,lon] of places){
 const began=performance.now();
 const data=await fetchVectorStreet(lat,lon,AbortSignal.timeout(20000));
 const buildings=data.elements.filter(e=>e.tags.building).length, roads=data.elements.filter(e=>e.tags.highway).length;
 console.log(JSON.stringify({name,provider:data.provider,buildings,roads,partial:data.partial,ms:Math.round(performance.now()-began)}));
 if(!buildings||!roads)throw Error(name+': no decoded buildings or roads from the live service');
}
