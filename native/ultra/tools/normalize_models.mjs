import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root=fileURLToPath(new URL('../assets/models/',import.meta.url));
const records=JSON.parse(await readFile(join(root,'manifest.json'),'utf8'));
await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const hash=b=>createHash('sha256').update(b).digest('hex');
for(const row of records){
  if(!['muscle-car.glb','plane-tree.glb','scots-pine.glb'].includes(row.file))throw Error('Unexpected filename');
  const path=join(root,row.file), raw=await readFile(path);
  if(hash(raw)!==row.sha256)throw Error('source digest mismatch');
  const doc=await io.read(path);
  await doc.transform(dequantize());
  for(const ext of doc.getRoot().listExtensionsUsed()){
    if(ext.extensionName==='EXT_meshopt_compression')ext.dispose();
  }
  const bytes=Buffer.from(await io.writeBinary(doc));
  const len=bytes.readUInt32LE(12);
  const g=JSON.parse(bytes.subarray(20,20+len).toString('utf8'));
  if((g.extensionsUsed??[]).some(e=>['EXT_meshopt_compression','KHR_mesh_quantization'].includes(e)))throw Error('unsupported extension remains');
  if(bytes.length>40*1024*1024)throw Error('decoded model exceeds budget');
  let triangles=0;
  for(const m of g.meshes)for(const p of m.primitives){
    if(g.accessors[p.attributes.POSITION].componentType!==5126)throw Error('positions not decoded');
    triangles+=g.accessors[p.indices??p.attributes.POSITION].count/3;
  }
  if(triangles!==row.triangles)throw Error('triangle count changed');
  if(row.file==='muscle-car.glb'&&!['wheel_FL','wheel_FR','wheel_RL','wheel_RR'].every(n=>g.nodes.some(x=>x.name===n)))throw Error('wheel node missing');
  row.source_sha256=row.sha256;row.sha256=hash(bytes);row.output_extensions=g.extensionsRequired??[];
  row.conversion='glTF Transform 4.2.1, dequantize and decode meshopt; textures retained';
  await writeFile(path+'.tmp',bytes);await rename(path+'.tmp',path);
  console.log('ULTRA_MODEL_COMPAT',row.file,triangles,row.output_extensions);
}
await writeFile(join(root,'manifest.json'),JSON.stringify(records,null,2)+'\n');
