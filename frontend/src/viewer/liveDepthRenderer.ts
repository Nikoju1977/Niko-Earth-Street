// Bounded WebGL overlay, using tracked local-floor coordinates, not camera texture.
export class LiveDepthRenderer{
 private gl:WebGLRenderingContext;private program:WebGLProgram;private vertices:WebGLBuffer;private triangles:WebGLBuffer;private edges:WebGLBuffer;private samples:WebGLBuffer;private sampleCount=0;private boundary:WebGLBuffer;private boundaryCount=0;private missing:WebGLBuffer;private missingCount=0;
 private location:number;private projection:WebGLUniformLocation;private view:WebGLUniformLocation;private tint:WebGLUniformLocation;
 private count=0;private edgeCount=0;
 constructor(gl:WebGLRenderingContext){
  this.gl=gl;
  const shader=(type:number,source:string)=>{const s=gl.createShader(type);if(!s)throw Error("Shader allocation");gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const error=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(error??"Shader compile");}return s;};
  const vs=shader(gl.VERTEX_SHADER,"attribute vec3 aPosition; uniform mat4 uProjection,uView; void main(){gl_Position=uProjection*uView*vec4(aPosition,1.0);gl_PointSize=3.0;}");
  const fs=shader(gl.FRAGMENT_SHADER,"precision mediump float; uniform vec4 uTint; void main(){gl_FragColor=uTint;}");
  const p=gl.createProgram();if(!p)throw Error("Program allocation");gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);gl.deleteShader(vs);gl.deleteShader(fs);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p)??"Shader link");this.program=p;this.location=gl.getAttribLocation(p,"aPosition");const proj=gl.getUniformLocation(p,"uProjection"),view=gl.getUniformLocation(p,"uView"),tint=gl.getUniformLocation(p,"uTint");if(this.location<0||!proj||!view||!tint)throw Error("Shader locations");this.projection=proj;this.view=view;this.tint=tint;
  const v=gl.createBuffer(),t=gl.createBuffer(),e=gl.createBuffer(),samples=gl.createBuffer(),boundary=gl.createBuffer(),missing=gl.createBuffer();if(!v||!t||!e||!samples||!boundary||!missing)throw Error("Buffer allocation");this.vertices=v;this.triangles=t;this.edges=e;this.samples=samples;this.boundary=boundary;this.missing=missing;
 }
 upload(geometry:{positions:Float32Array;indices:Uint16Array},samples:Float32Array,boundary?:Float32Array,missing?:Uint16Array){
  const g=this.gl;if(geometry.positions.length>180000||geometry.indices.length>360000||geometry.indices.length%3!==0||geometry.positions.length%3!==0)throw Error("Mesh budget");
  const ix=geometry.indices,edgeLength=ix.length<=90000?ix.length:0,edges=new Uint16Array(edgeLength*2);for(let i=0;i<edgeLength;i+=3){const j=i*2;edges.set([ix[i],ix[i+1],ix[i+1],ix[i+2],ix[i+2],ix[i]],j);}
  g.bindBuffer(g.ARRAY_BUFFER,this.vertices);g.bufferData(g.ARRAY_BUFFER,geometry.positions,g.DYNAMIC_DRAW);
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,this.triangles);g.bufferData(g.ELEMENT_ARRAY_BUFFER,ix,g.DYNAMIC_DRAW);
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,this.edges);g.bufferData(g.ELEMENT_ARRAY_BUFFER,edges,g.DYNAMIC_DRAW);
  if(samples.length>180000||samples.length%3!==0)throw Error("Point budget");g.bindBuffer(g.ARRAY_BUFFER,this.samples);g.bufferData(g.ARRAY_BUFFER,samples,g.DYNAMIC_DRAW);this.sampleCount=samples.length/3;
  this.boundaryCount=0;if(boundary&&boundary.length<=36000&&boundary.length%6===0){g.bindBuffer(g.ARRAY_BUFFER,this.boundary);g.bufferData(g.ARRAY_BUFFER,boundary,g.DYNAMIC_DRAW);this.boundaryCount=boundary.length/3;}
  this.missingCount=0;if(missing&&missing.length<=18000&&missing.length%3===0){g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,this.missing);g.bufferData(g.ELEMENT_ARRAY_BUFFER,missing,g.DYNAMIC_DRAW);this.missingCount=missing.length;}
  this.count=ix.length;this.edgeCount=edges.length;
 }
 draw(projection:Float32Array,view:Float32Array,viewport:{x:number;y:number;width:number;height:number}){
  if(!this.count&&!this.sampleCount)return;const g=this.gl;g.viewport(viewport.x,viewport.y,viewport.width,viewport.height);g.useProgram(this.program);g.uniformMatrix4fv(this.projection,false,projection);g.uniformMatrix4fv(this.view,false,view);g.bindBuffer(g.ARRAY_BUFFER,this.vertices);g.enableVertexAttribArray(this.location);g.vertexAttribPointer(this.location,3,g.FLOAT,false,0,0);
  g.enable(g.BLEND);g.blendFuncSeparate(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.ONE,g.ONE_MINUS_SRC_ALPHA);g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.disable(g.CULL_FACE);g.depthMask(true);g.enable(g.POLYGON_OFFSET_FILL);g.polygonOffset(1,1);
  g.uniform4f(this.tint,.08,.75,.48,.20);g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,this.triangles);g.drawElements(g.TRIANGLES,this.count,g.UNSIGNED_SHORT,0);g.disable(g.POLYGON_OFFSET_FILL);
  if(this.missingCount){g.depthMask(false);g.uniform4f(this.tint,1,.12,.05,.72);g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,this.missing);g.drawElements(g.TRIANGLES,this.missingCount,g.UNSIGNED_SHORT,0);}
  g.depthMask(false);g.uniform4f(this.tint,.28,1,.69,.70);g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,this.edges);g.drawElements(g.LINES,this.edgeCount,g.UNSIGNED_SHORT,0);if(this.sampleCount){g.bindBuffer(g.ARRAY_BUFFER,this.samples);g.vertexAttribPointer(this.location,3,g.FLOAT,false,0,0);g.uniform4f(this.tint,.36,1,.75,.9);g.drawArrays(g.POINTS,0,this.sampleCount);}if(this.boundaryCount){g.bindBuffer(g.ARRAY_BUFFER,this.boundary);g.vertexAttribPointer(this.location,3,g.FLOAT,false,0,0);g.uniform4f(this.tint,1,.48,.12,.95);g.drawArrays(g.LINES,0,this.boundaryCount);}g.depthMask(true);g.disableVertexAttribArray(this.location);g.disable(g.BLEND);
 }
 dispose(){const g=this.gl;g.deleteBuffer(this.vertices);g.deleteBuffer(this.triangles);g.deleteBuffer(this.edges);g.deleteBuffer(this.samples);g.deleteBuffer(this.boundary);g.deleteBuffer(this.missing);g.deleteProgram(this.program);}
}
