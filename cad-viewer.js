let canvas=document.querySelector("#cad-canvas"); const viewport=document.querySelector("#cad-viewport"), status=document.querySelector("#cad-status");
const vertexSrc=`#version 300 es
precision highp float;
layout(location=0)in vec3 position;
layout(location=1)in vec3 normal;
uniform mat4 vp;
uniform vec3 offset;
out vec3 N;
out vec3 world;
void main(){world=position+offset; N=normal;gl_Position=vp*vec4(world,1.0);}
`;
const fragmentSrc=`#version 300 es
precision highp float;
in vec3 N;
in vec3 world;
uniform vec3 camera;
uniform vec3 metal;
uniform float emissive;
out vec4 frag;
float softbox(vec3 r,vec3 d,float power){return pow(max(dot(r,normalize(d)),0.0),power);}
void main(){
vec3 n=normalize(N);
vec3 v=normalize(camera-world);
if(dot(n,v)<0.0)n=-n;
vec3 r=reflect(-v,n);
float upper=smoothstep(-.65,.63,r.y);
vec3 env=mix(vec3(.09,.12,.20),vec3(.56,.64,.77),upper);
vec3 softWhite=vec3(.96,.98,1.);
env+=softWhite*(softbox(r,vec3(-.65,.85,1.),11.)*.93+softbox(r,vec3(.55,.3,-1.),14.)*.68);
env+=vec3(.74,.65,.94)*softbox(r,vec3(1.,.44,.40),8.)*.51;
env+=vec3(.98,.54,.75)*softbox(r,vec3(-.7,-.12,-.2),15.)*.28;
float stripe=exp(-pow((r.x+.36)/.19,2.0))*smoothstep(-.42,.3,r.y)*.21;
env+=stripe*softWhite;
float lighting=.23+.58*max(dot(n,normalize(vec3(-.6,.85,1.))),0.0)+.19*max(dot(n,normalize(vec3(.9,.25,-.6))),0.);
float fres=pow(1.-clamp(dot(n,v),0.,1.),3.0);
vec3 c=metal*(env*.79+lighting*.45)+vec3(.09,.10,.14)*fres;
c+=emissive*metal*.65;
c=pow(clamp(c,0.,1.0),vec3(.9));
frag=vec4(c,1.);
}
`;
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
const vec=(x,y,z)=>[x,y,z], sub=(a,b)=>a.map((v,i)=>v-b[i]), scale=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), length=a=>Math.hypot(...a), norm=a=>scale(a,1/(length(a)||1)), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function viewMatrix(eye,target,up){const z=norm(sub(eye,target)),x=norm(cross(up,z)),y=cross(z,x);return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]}
function perspective(fov,aspect,n,f){const k=1/Math.tan(fov/2);return [k/aspect,0,0,0,0,k,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0]}
function multiply(a,b){const out=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)out[c*4+r]+=a[k*4+r]*b[c*4+k];return out}
let gl,prog,uniforms,parts=[],ready=false,raf=0,last=0,software=false,ctx2d,depthBuffer,frameImage,fullParts=null,highlightMain=false;
const cinematic=document.body.classList.contains("cinema-page");
let yaw=.66,pitch=.24,targetYaw=yaw,targetPitch=pitch,zoom=1,targetZoom=1,explosion=0,targetExplosion=0,activeCamera="perspective";
const cameraPresets={perspective:[.66,.24],front:[0,0],side:[Math.PI/2,0],rear:[Math.PI,0],top:[0,Math.PI/2-.012]};
const colors=[[.77,.82,.9],[.30,.36,.49],[.72,.48,.64],[.88,.43,.66],[.72,.48,.64],[.88,.43,.66],[.22,.25,.34],[.22,.25,.34],[.22,.25,.34],[.37,.44,.57],[.24,.29,.40],[.24,.29,.40],[.39,.43,.51],[.39,.43,.51]];
const offsets=[[0,0,0],[0,0,.92],[1.08,-.09,-.03],[0,1.24,0],[-1.08,-.09,-.03],[1.12,-.09,.02],[0,0,1.27],[0,0,1.27],[0,0,1.27],[0,.82,-.02],[-.75,0,.6],[.75,0,.6],[-.78,.02,-.65],[.78,.02,-.65]];
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s}
function partColor(i){const c=colors[i]||colors[0];return highlightMain&&i!==0?scale(c,.42):c;}
function syncControls(){
 if(cinematic)return;
 const percent=Math.round(targetExplosion*100);
 document.querySelector("#cad-explode-range").value=percent;
 document.querySelector("#cad-explode-value").textContent=percent+"%";
 for(const [id,on] of [["cad-assembled",percent===0],["cad-exploded",percent!==0]]){const e=document.getElementById(id);e.classList.toggle("active",on);e.setAttribute("aria-pressed",String(on))}
 document.querySelectorAll(".cad-view-choice").forEach(e=>{const on=e.dataset.camera===activeCamera;e.classList.toggle("active",on);e.setAttribute("aria-pressed",String(on))})
}
function requestRender(){if(ready&&!raf){last=0;raf=requestAnimationFrame(render)}}
function render(t){
 raf=0;if(!ready)return;const dt=last?Math.min(.12,(t-last)/1000):.016;last=t;
 const lerp=1-Math.exp(-dt*13);
 yaw+=(targetYaw-yaw)*lerp;pitch+=(targetPitch-pitch)*lerp;zoom+=(targetZoom-zoom)*lerp;explosion+=(targetExplosion-explosion)*lerp;
 const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight),fit=Math.max(1,1/aspect),distance=(4.05+explosion*1.5)*fit/zoom;
 const eye=vec(Math.sin(yaw)*Math.cos(pitch)*distance,Math.sin(pitch)*distance,Math.cos(yaw)*Math.cos(pitch)*distance);
 const target=[0,explosion*.16,explosion*.18];
 const cam=eye.map((x,i)=>x+target[i]);const vp=multiply(perspective(.65,aspect,.10,30),viewMatrix(cam,target,[0,1,0]));
 const moving=Math.abs(yaw-targetYaw)+Math.abs(pitch-targetPitch)+Math.abs(zoom-targetZoom)+Math.abs(explosion-targetExplosion)>.001;
 if(software)drawSoftware(vp,cam,!moving);
 else{
  const dpr=Math.min(window.devicePixelRatio||1,1.65),width=Math.max(1,Math.round(canvas.clientWidth*dpr)),height=Math.max(1,Math.round(canvas.clientHeight*dpr));
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
  gl.viewport(0,0,width,height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(prog);
  gl.uniformMatrix4fv(uniforms.vp,false,vp);gl.uniform3fv(uniforms.camera,cam);
  for(const part of parts){const i=part.id;gl.bindVertexArray(part.vao);gl.uniform3fv(uniforms.offset,scale(offsets[i]||[0,0,0],explosion));gl.uniform3fv(uniforms.metal,partColor(i));gl.uniform1f(uniforms.emissive,(!highlightMain&&[2,3,4,5].includes(i))?.23:0);gl.drawElements(gl.TRIANGLES,part.indexCount,gl.UNSIGNED_INT,0)}
  gl.bindVertexArray(null);
 }
 if(moving)raf=requestAnimationFrame(render);
}
function selectCamera(name){const a=cameraPresets[name];if(!a)return;targetYaw=a[0]+Math.round((yaw-a[0])/(2*Math.PI))*2*Math.PI;targetPitch=a[1];activeCamera=name;syncControls();requestRender()}
function setExplosion(value){targetExplosion=clamp(value,0,1);syncControls();requestRender()}
function zoomBy(delta){targetZoom=clamp(targetZoom*delta,.68,1.65);requestRender()}
// Software renderer for browsers without hardware-accelerated WebGL.
const L1=norm([-.6,.85,1]),L2=norm([.9,.25,-.6]),B1=norm([-.65,.85,1]),B2=norm([.55,.3,-1]),B3=norm([1,.44,.40]),B4=norm([-.7,-.12,-.2]);
function softStep(a,b,v){const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)}
function shade(nx,ny,nz,px,py,pz,cam,color,glow){
 let vx=cam[0]-px,vy=cam[1]-py,vz=cam[2]-pz,iv=1/(Math.hypot(vx,vy,vz)||1);
 vx*=iv;vy*=iv;vz*=iv;let nv=nx*vx+ny*vy+nz*vz;
 if(nv<0){nx=-nx;ny=-ny;nz=-nz;nv=-nv}
 const rx=2*nv*nx-vx,ry=2*nv*ny-vy,rz=2*nv*nz-vz;
 const upper=softStep(-.65,.63,ry);
 const box=(d,p)=>Math.pow(Math.max(rx*d[0]+ry*d[1]+rz*d[2],0),p);
 const sw=box(B1,11)*.93+box(B2,14)*.68;
 const rim=box(B3,8)*.51,pink=box(B4,15)*.28;
 const stripe=Math.exp(-Math.pow((rx+.36)/.19,2))*softStep(-.42,.3,ry)*.21;
 const lit=.23+.58*Math.max(nx*L1[0]+ny*L1[1]+nz*L1[2],0)+.19*Math.max(nx*L2[0]+ny*L2[1]+nz*L2[2],0);
 const fres=Math.pow(1-clamp(nv,0,1),3);
 const red=(.09+.47*upper+sw*.96+rim*.74+pink*.98+stripe*.96);
 const green=(.12+.52*upper+sw*.98+rim*.65+pink*.54+stripe*.98);
 const blue=(.20+.57*upper+sw+rim*.94+pink*.75+stripe);
 const g=glow*.65;
 return [255*Math.pow(clamp(color[0]*(red*.79+lit*.45+g)+.09*fres,0,1),.9),255*Math.pow(clamp(color[1]*(green*.79+lit*.45+g)+.10*fres,0,1),.9),255*Math.pow(clamp(color[2]*(blue*.79+lit*.45+g)+.14*fres,0,1),.9)];
}
function drawSoftware(vp,cam,stationary=false){
 const cssw=canvas.clientWidth,cssh=canvas.clientHeight;
 const useFull=stationary&&!!fullParts;
 const pixelScale=Math.min(useFull?1.25:1,(useFull?880:540)/Math.max(cssw,cssh));
 const w=Math.max(1,Math.round(cssw*pixelScale)),h=Math.max(1,Math.round(cssh*pixelScale));
 if(canvas.width!==w||canvas.height!==h||!frameImage){canvas.width=w;canvas.height=h;frameImage=ctx2d.createImageData(w,h);depthBuffer=new Float32Array(w*h)}
 const pixels=frameImage.data;pixels.fill(0);depthBuffer.fill(Infinity);
 for(const part of (useFull?fullParts:parts)){
  const v=part.v,ind=part.ind,idx=part.id,ofs=offsets[idx],ex=ofs[0]*explosion,ey=ofs[1]*explosion,ez=ofs[2]*explosion,c=partColor(idx),g=(!highlightMain&&[2,3,4,5].includes(idx))?.23:0;
  const projected=part.projected,shades=part.shades;
  for(let i=0,k=0;i<v.length;i+=6,k+=3){
   const x=v[i]+ex,y=v[i+1]+ey,z=v[i+2]+ez;
   const sx=vp[0]*x+vp[4]*y+vp[8]*z+vp[12],sy=vp[1]*x+vp[5]*y+vp[9]*z+vp[13],sz=vp[2]*x+vp[6]*y+vp[10]*z+vp[14],cw=vp[3]*x+vp[7]*y+vp[11]*z+vp[15];
   const iw=1/cw;
   projected[k]=(sx*iw*.5+.5)*w;projected[k+1]=(.5-sy*iw*.5)*h;projected[k+2]=sz*iw;
   const rgb=shade(v[i+3],v[i+4],v[i+5],x,y,z,cam,c,g);shades[k]=rgb[0];shades[k+1]=rgb[1];shades[k+2]=rgb[2];
  }
  for(let t=0;t<ind.length;t+=3){
   const a=ind[t]*3,b=ind[t+1]*3,d=ind[t+2]*3;
   const ax=projected[a],ay=projected[a+1],az=projected[a+2],bx=projected[b],by=projected[b+1],bz=projected[b+2],dx=projected[d],dy=projected[d+1],dz=projected[d+2];
   const minx=Math.max(0,Math.floor(Math.min(ax,bx,dx))),maxx=Math.min(w-1,Math.ceil(Math.max(ax,bx,dx))),miny=Math.max(0,Math.floor(Math.min(ay,by,dy))),maxy=Math.min(h-1,Math.ceil(Math.max(ay,by,dy)));
   const area=(by-dy)*(ax-dx)+(dx-bx)*(ay-dy);if(Math.abs(area)<.001||minx>maxx||miny>maxy)continue;
   const ia=1/area,xA=(by-dy)*ia,yA=(dx-bx)*ia,xB=(dy-ay)*ia,yB=(ax-dx)*ia;
   const ra=shades[a],ga=shades[a+1],ba=shades[a+2],rb=shades[b],gb=shades[b+1],bb=shades[b+2],rd=shades[d],gd=shades[d+1],bd=shades[d+2];
   for(let yy=miny;yy<=maxy;yy++){
    let fa=xA*(minx+.5-dx)+yA*(yy+.5-dy),fb=xB*(minx+.5-dx)+yB*(yy+.5-dy),p=yy*w+minx;
    for(let xx=minx;xx<=maxx;xx++,p++,fa+=xA,fb+=xB){
     if(fa<-.0001||fb<-.0001||fa+fb>1.0001)continue;
     const fc=1-fa-fb,z=fa*az+fb*bz+fc*dz;if(z>=depthBuffer[p])continue;
     depthBuffer[p]=z;const j=p*4;pixels[j]=fa*ra+fb*rb+fc*rd;pixels[j+1]=fa*ga+fb*gb+fc*gd;pixels[j+2]=fa*ba+fb*bb+fc*bd;pixels[j+3]=255;
    }
   }
  }
 }
 ctx2d.putImageData(frameImage,0,0);
}
async function initSoftware(){
 software=true;parts=[];
 if(gl){const next=canvas.cloneNode(false);canvas.replaceWith(next);canvas=next;gl=null}
 ctx2d=canvas.getContext("2d",{alpha:true});if(!ctx2d)throw new Error("Canvas unavailable");
 const [meta,buffer]=await Promise.all([fetch("assets/nexa-cad-lite.json").then(r=>{if(!r.ok)throw new Error("CAD metadata unavailable");return r.json()}),fetch("assets/nexa-cad-lite.bin").then(r=>{if(!r.ok)throw new Error("CAD geometry unavailable");return r.arrayBuffer()})]);
 for(const part of meta.parts)parts.push({...part,v:new Float32Array(buffer,part.vertexOffset,part.vertexCount*6),ind:new Uint32Array(buffer,part.indexOffset,part.indexCount),projected:new Float32Array(part.vertexCount*3),shades:new Float32Array(part.vertexCount*3)});
 ready=true;status.hidden=true;requestRender();
 // Use the lightweight mesh while moving, then render the complete original tessellation at rest.
 Promise.all([fetch("assets/nexa-cad.json").then(r=>r.json()),fetch("assets/nexa-cad.bin").then(r=>r.arrayBuffer())]).then(([meta,buffer])=>{
   fullParts=meta.parts.map(part=>({...part,v:new Float32Array(buffer,part.vertexOffset,part.vertexCount*6),ind:new Uint32Array(buffer,part.indexOffset,part.indexCount),projected:new Float32Array(part.vertexCount*3),shades:new Float32Array(part.vertexCount*3)}));
   requestRender()
 }).catch(()=>{});
}
async function init(){
 try{
  gl=canvas.getContext("webgl2",{alpha:true,antialias:true,depth:true,premultipliedAlpha:true});
  if(!gl){await initSoftware();return;}
  const [meta,buffer]=await Promise.all([fetch("assets/nexa-cad.json").then(r=>{if(!r.ok)throw new Error("CAD metadata failed");return r.json()}),fetch("assets/nexa-cad.bin").then(r=>{if(!r.ok)throw new Error("CAD geometry failed");return r.arrayBuffer()})]);
  prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,vertexSrc));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,fragmentSrc));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(prog));
  uniforms={};for(const name of ["vp","offset","camera","metal","emissive"]) uniforms[name]=gl.getUniformLocation(prog,name);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  for(const part of meta.parts){
   const vao=gl.createVertexArray();gl.bindVertexArray(vao);
   const vbo=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(buffer,part.vertexOffset,part.vertexCount*6),gl.STATIC_DRAW);
   gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
   const ibo=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(buffer,part.indexOffset,part.indexCount),gl.STATIC_DRAW);
   parts.push({...part,vao,vbo,ibo});
  }
  gl.bindVertexArray(null);ready=true;status.hidden=true;requestRender();
 }catch(e){console.warn("CAD hardware rendering unavailable",e);try{await initSoftware();return;}catch(fallbackError){console.error("CAD explorer:",fallbackError);}status.textContent="The interactive 3D model isn't available on this device. The original rendered views are available below.";document.querySelector(".cad-control-panel")?.querySelectorAll("button,input").forEach(e=>e.disabled=true);document.querySelectorAll(".cad-view-choice,.cad-zoom button").forEach(e=>e.disabled=true)}
}
let pointer=null,x=0,y=0;
viewport.addEventListener("pointerdown",e=>{if(cinematic||!ready||pointer!==null||e.button!==0)return;pointer=e.pointerId;x=e.clientX;y=e.clientY;viewport.setPointerCapture(pointer);viewport.classList.add("dragging")});
viewport.addEventListener("pointermove",e=>{if(e.pointerId!==pointer)return;targetYaw+=(e.clientX-x)*.009;targetPitch=clamp(targetPitch+(e.clientY-y)*.008,-1.45,1.55);x=e.clientX;y=e.clientY;activeCamera="custom";syncControls();requestRender()});
function endDrag(e){if(e.pointerId!==pointer)return;pointer=null;viewport.classList.remove("dragging");if(viewport.hasPointerCapture(e.pointerId))viewport.releasePointerCapture(e.pointerId)}
viewport.addEventListener("pointerup",endDrag);viewport.addEventListener("pointercancel",endDrag);viewport.addEventListener("lostpointercapture",endDrag);
viewport.addEventListener("keydown",e=>{if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","+","-"].includes(e.key)||!ready)return;e.preventDefault();if(e.key==="+")zoomBy(1.12);else if(e.key==="-")zoomBy(.9);else{targetYaw+=(e.key==="ArrowRight"?1:e.key==="ArrowLeft"?-1:0)*.17;targetPitch=clamp(targetPitch+(e.key==="ArrowUp"?1:e.key==="ArrowDown"?-1:0)*.14,-1.45,1.55);activeCamera="custom";syncControls();requestRender()}});
document.querySelectorAll(".cad-view-choice").forEach(b=>b.addEventListener("click",()=>selectCamera(b.dataset.camera)));
document.querySelector("#cad-assembled")?.addEventListener("click",()=>setExplosion(0));
document.querySelector("#cad-exploded")?.addEventListener("click",()=>setExplosion(1));
document.querySelector("#cad-explode-range")?.addEventListener("input",e=>setExplosion(Number(e.target.value)/100));
document.querySelector("#cad-zoom-in")?.addEventListener("click",()=>zoomBy(1.13));document.querySelector("#cad-zoom-out")?.addEventListener("click",()=>zoomBy(1/1.13));
document.querySelector("#cad-reset")?.addEventListener("click",()=>{targetZoom=1;highlightMain=false;document.querySelector("#cad-highlight-main")?.setAttribute("aria-pressed","false");setExplosion(0);selectCamera("perspective")});
document.querySelector("#cad-highlight-main")?.addEventListener("click",e=>{highlightMain=!highlightMain;e.currentTarget.setAttribute("aria-pressed",String(highlightMain));requestRender()});
document.addEventListener("nexa-cinema-pose",e=>{if(!cinematic)return;const p=e.detail;targetYaw=p.yaw;targetPitch=p.pitch;targetZoom=p.zoom;targetExplosion=p.explosion;highlightMain=!!p.highlight;requestRender()});
new ResizeObserver(requestRender).observe(viewport);
canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();ready=false;status.hidden=false;status.textContent="3D graphics context lost. Reload the page to restore the model."});
init();
