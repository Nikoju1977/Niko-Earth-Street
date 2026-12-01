import {mergeArchives} from "./sectorMerge";
import type {SceneArchive} from "./sceneArchive";
import type {Pose} from "./meshStitch";
self.addEventListener("message",(e:MessageEvent<{reference:SceneArchive;incoming:SceneArchive;pose:Pose}>)=>{try{self.postMessage({ok:true,result:mergeArchives(e.data.reference,e.data.incoming,e.data.pose)});}catch(err){self.postMessage({ok:false,error:err instanceof Error?err.message:"Fusion impossible"});}});
