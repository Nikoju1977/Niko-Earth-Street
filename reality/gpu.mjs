// Optional real compute diagnostic; never switches the active rendering backend.
export async function testWebGPU(gpu=globalThis.navigator?.gpu){
 if(!gpu)return {ok:false,reason:'WebGPU absent'};
 let device,input,output,read;
 try{
  const adapter=await gpu.requestAdapter({powerPreference:'low-power'});if(!adapter)return {ok:false,reason:'Adaptateur indisponible'};
  device=await adapter.requestDevice();
  const B=globalThis.GPUBufferUsage,M=globalThis.GPUMapMode;if(!B||!M)throw Error('GPU constants unavailable');
  const start=new Float32Array([1,2,3,4]);input=device.createBuffer({size:16,usage:B.STORAGE|B.COPY_DST});output=device.createBuffer({size:16,usage:B.STORAGE|B.COPY_SRC});read=device.createBuffer({size:16,usage:B.COPY_DST|B.MAP_READ});device.queue.writeBuffer(input,0,start);
  const shader=device.createShaderModule({code:`@group(0) @binding(0) var<storage,read> x:array<f32>; @group(0) @binding(1) var<storage,read_write> y:array<f32>; @compute @workgroup_size(4) fn main(@builtin(global_invocation_id) id:vec3<u32>){let i=id.x;y[i]=x[i]*x[i];}`});
  const pipeline=await device.createComputePipelineAsync({layout:'auto',compute:{module:shader,entryPoint:'main'}});
  const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:input}},{binding:1,resource:{buffer:output}}]});
  const encoder=device.createCommandEncoder(),pass=encoder.beginComputePass();pass.setPipeline(pipeline);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(1);pass.end();encoder.copyBufferToBuffer(output,0,read,0,16);device.queue.submit([encoder.finish()]);await read.mapAsync(M.READ);const result=Array.from(new Float32Array(read.getMappedRange().slice(0)));read.unmap();return {ok:result.every((v,i)=>v===(i+1)**2),result};
 }catch(e){return {ok:false,reason:String(e.message||e)};}finally{for(const b of [input,output,read])try{b?.destroy();}catch{}try{device?.destroy();}catch{}}
}
