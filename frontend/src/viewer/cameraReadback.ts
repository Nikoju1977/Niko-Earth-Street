// Copies the read-only, frame-synchronized XR camera texture into our own RGBA target.
export class CameraReadback{
 private program:WebGLProgram;
 private buffer:WebGLBuffer;
 private target:WebGLTexture;
 private fbo:WebGLFramebuffer;
 private location:number;
 private sampler:WebGLUniformLocation;
 private w=0;private h=0;
 private gl:WebGLRenderingContext;
 constructor(gl:WebGLRenderingContext){
  this.gl=gl;
  const shader=(type:number,source:string)=>{const s=gl.createShader(type);if(!s)throw Error("Camera shader");gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const e=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(e??"Camera shader");}return s;};
  const vs=shader(gl.VERTEX_SHADER,"attribute vec2 p; varying vec2 uv; void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}");
  const fs=shader(gl.FRAGMENT_SHADER,"precision mediump float; varying vec2 uv; uniform sampler2D camera; void main(){gl_FragColor=texture2D(camera,uv);}");
  const program=gl.createProgram(),buffer=gl.createBuffer(),target=gl.createTexture(),fbo=gl.createFramebuffer();if(!program||!buffer||!target||!fbo)throw Error("Camera allocation");
  this.program=program;this.buffer=buffer;this.target=target;this.fbo=fbo;
  gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error("Camera program");
  this.location=gl.getAttribLocation(program,"p");const sampler=gl.getUniformLocation(program,"camera");if(this.location<0||!sampler)throw Error("Camera uniforms");this.sampler=sampler;
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);gl.bindBuffer(gl.ARRAY_BUFFER,null);
 }
 capture(texture:WebGLTexture,width:number,height:number,max=2048):HTMLCanvasElement|null{
  const g=this.gl;if(!Number.isFinite(width)||!Number.isFinite(height)||width<64||height<64)return null;
  const scale=Math.min(1,max/Math.max(width,height)),w=Math.floor(width*scale),h=Math.floor(height*scale);
  const old=g.getParameter(g.FRAMEBUFFER_BINDING) as WebGLFramebuffer|null,viewport=g.getParameter(g.VIEWPORT) as Int32Array;
  try{
   g.activeTexture(g.TEXTURE0);g.bindFramebuffer(g.FRAMEBUFFER,this.fbo);g.bindTexture(g.TEXTURE_2D,this.target);
   if(w!==this.w||h!==this.h){g.texImage2D(g.TEXTURE_2D,0,g.RGBA,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);this.w=w;this.h=h;}
   g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,this.target,0);if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)return null;
   g.viewport(0,0,w,h);g.disable(g.DEPTH_TEST);g.disable(g.BLEND);g.disable(g.CULL_FACE);g.disable(g.SCISSOR_TEST);g.colorMask(true,true,true,true);
   g.useProgram(this.program);g.bindBuffer(g.ARRAY_BUFFER,this.buffer);g.enableVertexAttribArray(this.location);g.vertexAttribPointer(this.location,2,g.FLOAT,false,0,0);g.bindTexture(g.TEXTURE_2D,texture);g.uniform1i(this.sampler,0);g.drawArrays(g.TRIANGLE_STRIP,0,4);
   const bytes=new Uint8Array(w*h*4);g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,bytes);if(g.getError()!==g.NO_ERROR)return null;
   const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;const c=canvas.getContext("2d");if(!c)return null;
   const image=c.createImageData(w,h);for(let y=0;y<h;y++)image.data.set(bytes.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);c.putImageData(image,0,0);return canvas;
  }finally{g.disableVertexAttribArray(this.location);g.bindTexture(g.TEXTURE_2D,null);g.bindFramebuffer(g.FRAMEBUFFER,old);g.viewport(viewport[0],viewport[1],viewport[2],viewport[3]);}
 }
 dispose(){const g=this.gl;g.deleteProgram(this.program);g.deleteBuffer(this.buffer);g.deleteTexture(this.target);g.deleteFramebuffer(this.fbo);}
}
