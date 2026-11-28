export type SurveyManifest = {version:1;z:14;x:number;y:number;model:string;source:string;datum:string;grid:number;texture:number;kind:'lidar-dsm-ortho';scale:number;complete:true};
export function readSurveyManifest(data:unknown,x:number,y:number):SurveyManifest {
  const d=data as Partial<SurveyManifest>|null;
  if(!d||d.version!==1||d.z!==14||d.x!==x||d.y!==y||d.model!==`${x}-${y}.glb`||d.kind!=='lidar-dsm-ortho'||d.complete!==true||typeof d.source!=='string'||!d.source.trim()||typeof d.datum!=='string'||!d.datum.trim()||typeof d.scale!=='number'||!Number.isFinite(d.scale)||d.scale<=0||![129,257,513,1025].includes(d.grid??0)||![512,1024,2048,4096].includes(d.texture??0))throw new Error('Manifeste du relevé invalide');
  return d as SurveyManifest;
}
