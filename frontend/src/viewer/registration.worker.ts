import {suggestRegistration} from "./autoRegistration";
import type {V3} from "./meshStitch";
self.addEventListener("message",(event:MessageEvent<{world:V3[];scan:V3[];seed:{scan:V3;world:V3;yaw:number}}>)=>{
 try{const {world,scan,seed}=event.data;self.postMessage({ok:true,result:suggestRegistration(world,scan,seed)});}
 catch(e){self.postMessage({ok:false,error:e instanceof Error?e.message:"Recherche impossible"});}
});
