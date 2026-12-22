function renderer(canvas){
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'})
 if(!gl)return null
 function program(vertex,fragment){
  const prog=gl.createProgram()
  for(let [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const s=gl.createShader(type)
   gl.shaderSource(s,src);gl.compileShader(s)
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
   gl.attachShader(prog,s)
  }
  gl.linkProgram(prog)
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
  const uniforms={}
  for(let i=0;i<gl.getProgramParameter(prog,gl.ACTIVE_UNIFORMS);i++){
   const name=gl.getActiveUniform(prog,i).name
   uniforms[name]=gl.getUniformLocation(prog,name)
  }
  return values=>{
   gl.useProgram(prog)
   for(const [key,loc] of Object.entries(uniforms)){
    const val=values[key]
    if(['noiseTex','atlas'].includes(key))gl.uniform1i(loc,val)
    else if(val?.length===9)gl.uniformMatrix3fv(loc,false,val)
    else if(val?.length===2)gl.uniform2fv(loc,val)
    else gl.uniform1f(loc,val)
   }
  }
 }
 const sky=program(screenVS,skyFS),grass=program(meadowVS,meadowFS)
 const rnd=random()
 for(let i=0;i<2;i++){
  gl.activeTexture(gl.TEXTURE0+i)
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  if(i===0)gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,Uint8Array.from({length:65536},()=>rnd()*256))
  else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,makeAtlas())
  if(i)gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,i?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
 }
 const vao=gl.createVertexArray(),buffer=gl.createBuffer()
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
 for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,36,i*12)}
 let count=0,heads=0,cache=''
 return s=>{
  const key=s.ratio.toFixed(2)+s.quality
  gl.viewport(0,0,canvas.width,canvas.height)
  gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST)
  gl.bindVertexArray(null)
  sky({...s,noiseTex:0,atlas:1,px:[1/canvas.width,1/canvas.height]})
  gl.drawArrays(gl.TRIANGLES,0,3)
  gl.bindVertexArray(vao)
  if(key!==cache){
   cache=key
   const geo=landscape(s.ratio,!s.quality);count=geo.triangles;heads=geo.flowers
   gl.bufferData(gl.ARRAY_BUFFER,geo.packed,gl.STATIC_DRAW)
  }
  const uniforms={...s,noiseTex:0,px:[1/canvas.width,1/canvas.height],flowers:0}
  gl.enable(gl.DEPTH_TEST);grass(uniforms);gl.drawArrays(gl.TRIANGLES,0,count)
  gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
  grass({...uniforms,flowers:1});gl.drawArrays(gl.POINTS,count,heads)
  gl.disable(gl.BLEND);gl.depthMask(true)
 }
}
