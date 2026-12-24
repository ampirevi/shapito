/* SHAPITO: continuous joint deformation, no detached image fragments. */
(()=>{
'use strict';
let view=document.querySelector('#puppetCanvas');const intro=document.querySelector('#intro');
if(!view||!intro)return;
const W=2048,H=1152;view.width=Math.min(W,Math.max(1000,Math.round(innerWidth*1.12)));view.height=Math.round(view.width*H/W);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const surface=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const regions=[
{name:'head',pivot:[1205,332],points:[[1048,0],[1830,0],[1830,790],[1590,790],[1580,613],[1588,430],[1576,350],[1493,378],[1403,420],[1315,444],[1241,443],[1194,430],[1167,405],[1173,362],[1185,308],[1198,259],[1220,205],[1223,173],[1190,137],[1149,113],[1105,123],[1043,153],[1015,170],[1019,98]]},
{name:'leftPinky',pivot:[187,791],points:[[174,777],[210,784],[207,809],[190,848],[176,882],[179,916],[201,950],[189,976],[159,965],[143,932],[141,894],[160,849]]},
{name:'leftRing',pivot:[222,804],points:[[205,779],[240,790],[247,823],[233,862],[222,904],[219,940],[242,979],[251,1027],[235,1053],[215,1041],[195,1002],[181,961],[190,917],[195,861]]},
{name:'leftMiddle',pivot:[275,808],points:[[249,784],[292,783],[299,822],[288,874],[269,912],[265,958],[272,1015],[293,1063],[312,1112],[311,1152],[270,1152],[260,1117],[245,1083],[232,1060],[225,1014],[221,965],[225,918],[240,861]]},
{name:'leftIndex',pivot:[333,784],points:[[308,758],[359,758],[365,794],[351,845],[341,877],[344,920],[350,964],[352,1004],[363,1055],[363,1100],[348,1124],[333,1121],[318,1094],[308,1056],[302,1020],[300,980],[297,939],[303,900],[310,855]]},
{name:'leftThumb',pivot:[447,746],points:[[407,705],[456,710],[481,740],[488,773],[493,808],[510,830],[511,855],[501,878],[503,905],[497,942],[494,959],[475,962],[464,945],[464,910],[467,879],[475,852],[454,819],[449,786],[431,762]]},
 {name:'rightThumb',pivot:[1534,969],points:[[1518,950],[1551,951],[1555,980],[1555,1012],[1561,1045],[1567,1075],[1556,1101],[1530,1110],[1515,1098],[1537,1086],[1537,1055],[1530,1020],[1527,995]]},
 {name:'rightInner',pivot:[1579,1001],points:[[1559,981],[1590,985],[1599,1009],[1596,1044],[1593,1077],[1583,1101],[1569,1129],[1556,1152],[1525,1152],[1553,1118],[1563,1085],[1568,1045],[1565,1013]]},
 {name:'rightMiddle',pivot:[1609,1020],points:[[1591,995],[1623,1000],[1633,1032],[1635,1063],[1630,1086],[1615,1110],[1603,1138],[1593,1152],[1573,1152],[1587,1122],[1598,1091],[1602,1058],[1598,1028]]},
 {name:'rightRing',pivot:[1640,1036],points:[[1621,1015],[1653,1018],[1664,1046],[1664,1074],[1665,1099],[1652,1130],[1649,1152],[1627,1152],[1630,1122],[1639,1088],[1634,1059],[1630,1040]]},
 {name:'rightPinky',pivot:[1672,1050],points:[[1652,1030],[1681,1033],[1695,1053],[1700,1080],[1697,1114],[1702,1152],[1681,1152],[1677,1120],[1678,1088],[1664,1061]]}
];

let ready=false,raf=0,last=0,targetX=0,targetY=0,x=0,y=0,renderer=null;
const img=new Image();
function matte(source){
 const c=source.getContext('2d',{willReadFrequently:true}),data=c.getImageData(0,0,W,H),px=data.data,N=W*H;
 const seen=new Uint8Array(N),mask=new Uint8Array(N),queue=new Int32Array(N);
 const white=i=>{const p=i*4,r=px[p],g=px[p+1],b=px[p+2];return Math.min(r,g,b)>220&&Math.max(r,g,b)-Math.min(r,g,b)<24};
 for(let i=0;i<N;i++){
  if(seen[i]||!white(i))continue;
  let read=0,end=1,minX=W,maxX=0,minY=H,maxY=0;queue[0]=i;seen[i]=1;
  while(read<end){
   const k=queue[read++],cx=k%W,cy=(k/W)|0;
   minX=Math.min(minX,cx);maxX=Math.max(maxX,cx);minY=Math.min(minY,cy);maxY=Math.max(maxY,cy);
   let z;
   if(cx>0){z=k-1;if(!seen[z]&&white(z)){seen[z]=1;queue[end++]=z}}
   if(cx<W-1){z=k+1;if(!seen[z]&&white(z)){seen[z]=1;queue[end++]=z}}
   if(cy>0){z=k-W;if(!seen[z]&&white(z)){seen[z]=1;queue[end++]=z}}
   if(cy<H-1){z=k+W;if(!seen[z]&&white(z)){seen[z]=1;queue[end++]=z}}
  }
  const edge=minX===0||maxX===W-1||minY===0||maxY===H-1;
  const maskPaint=(minX>=1150&&maxX<=1565&&minY>=80&&maxY<=470)||(minX>=1030&&maxX<=1375&&minY>=100&&maxY<=535)||(minX>=185&&maxX<=455&&minY>=560&&maxY<=810)||(minX>=1510&&maxX<=1635&&minY>=880&&maxY<=1025);
  if(edge||(!maskPaint&&end>=55))for(let j=0;j<end;j++)mask[queue[j]]=1;
 }
 // Distance to the removed backdrop. A narrow, luminance-aware matte removes
 // antialiasing and white spill while leaving the dark thin suspension strings.
 const dist=new Uint16Array(N);for(let i=0;i<N;i++)dist[i]=mask[i]?0:30000;
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const p=j*W+i;let v=dist[p];if(!v)continue;
  if(i)v=Math.min(v,dist[p-1]+3);
  if(j){v=Math.min(v,dist[p-W]+3);if(i)v=Math.min(v,dist[p-W-1]+4);if(i<W-1)v=Math.min(v,dist[p-W+1]+4)}
  dist[p]=v;
 }
 for(let j=H-1;j>=0;j--)for(let i=W-1;i>=0;i--){
  const p=j*W+i;let v=dist[p];if(!v)continue;
  if(i<W-1)v=Math.min(v,dist[p+1]+3);
  if(j<H-1){v=Math.min(v,dist[p+W]+3);if(i)v=Math.min(v,dist[p+W-1]+4);if(i<W-1)v=Math.min(v,dist[p+W+1]+4)}
  dist[p]=v;
 }
 for(let i=0;i<N;i++){
  const p=i*4,d=dist[i];if(d===0){px[p]=px[p+1]=px[p+2]=px[p+3]=0;continue}
  if(d>12)continue;
  const r=px[p],g=px[p+1],b=px[p+2],lo=Math.min(r,g,b),hi=Math.max(r,g,b);
  const neutral=1-clamp((hi-lo-9)/45,0,1),pale=clamp((lo-105)/130,0,1);
  const spill=neutral*pale*Math.pow(1-clamp((d-3)/12,0,1),1.35);
  const alpha=clamp(1-spill*.98,.025,1);
  if(alpha<.06){px[p]=px[p+1]=px[p+2]=px[p+3]=0;continue}
  if(alpha<.999){px[p+3]=Math.round(255*alpha);for(let k=0;k<3;k++)px[p+k]=clamp(Math.round((px[p+k]-255*(1-alpha))/alpha),0,255)}
 }
 c.putImageData(data,0,0);
}
const joints=regions.map((r,i)=>{
 const xx=r.points.map(p=>p[0]),yy=r.points.map(p=>p[1]),minX=Math.min(...xx),maxX=Math.max(...xx),minY=Math.min(...yy),maxY=Math.max(...yy);
 return {pivot:r.pivot,center:i===0?[1410,305]:[(minX+maxX)/2,(minY+maxY)/2],radii:i===0?[495,460]:[(maxX-minX)/2+10,(maxY-minY)/2+11],start:0,next:0,duration:1,amp:0};
});
function gpu(source){
 const gl=view.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false});
 if(!gl)return null;
 const n=joints.length;
 const f=v=>Number(v).toFixed(2);
 const vec=a=>'vec2('+a.map(f).join(',')+')';
 const code=joints.map((j,i)=>'delta += joint(p,'+vec(j.center)+','+vec(j.radii)+','+vec(j.pivot)+',uMotion['+i+']);').join('\n');
 const vertex='attribute vec2 aPos; varying vec2 uv; void main(){gl_Position=vec4(aPos,0.,1.);uv=vec2((aPos.x+1.)*.5,(1.-aPos.y)*.5);}';
 const fragment='precision highp float; varying vec2 uv; uniform sampler2D uImage; uniform vec3 uMotion['+n+'];\n'+
 'vec2 joint(vec2 p,vec2 c,vec2 r,vec2 pivot,vec3 motion){vec2 z=(p-c)/r;float influence=1.-smoothstep(.48,1.,length(z));if(influence<=0.)return vec2(0.);float a=motion.x;float s=sin(a),co=cos(a);vec2 q=p-pivot;vec2 inv=vec2(co*q.x+s*q.y,-s*q.x+co*q.y)+pivot-motion.yz;return (inv-p)*influence;}\n'+
 'void main(){vec2 size=vec2(2048.,1152.);vec2 p=uv*size;vec2 delta=vec2(0.);'+code+'vec2 at=(p+delta)/size;if(at.x<0.||at.x>1.||at.y<0.||at.y>1.){gl_FragColor=vec4(0.);return;}gl_FragColor=texture2D(uImage,at);}';
 const shader=(type,src)=>{const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh};
 const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
 const a=gl.getAttribLocation(program,'aPos');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
 const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
 gl.uniform1i(gl.getUniformLocation(program,'uImage'),0);
 const loc=gl.getUniformLocation(program,'uMotion[0]');gl.viewport(0,0,view.width,view.height);
 return motion=>{gl.uniform3fv(loc,motion);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)};
}
function cpu(source,canvas){
 const c=canvas.getContext('2d',{alpha:true});if(!c)return null;
 const groups=[[0],[1,2,3,4,5],[6,7,8,9,10]].map((ids,index)=>{
  const left=Math.max(0,Math.floor(Math.min(...ids.map(i=>joints[i].center[0]-joints[i].radii[0]))-4));
  const right=Math.min(W,Math.ceil(Math.max(...ids.map(i=>joints[i].center[0]+joints[i].radii[0]))+4));
  const top=Math.max(0,Math.floor(Math.min(...ids.map(i=>joints[i].center[1]-joints[i].radii[1]))-4));
  const bottom=Math.min(H,Math.ceil(Math.max(...ids.map(i=>joints[i].center[1]+joints[i].radii[1]))+4));
  const nx=index===0?10:index===1?13:10,ny=index===0?9:index===1?11:8,pts=[],tris=[];
  for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++)pts.push([left+(right-left)*x/nx,top+(bottom-top)*y/ny]);
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const a=y*(nx+1)+x,b=a+1,d=a+nx+1,e=d+1;tris.push([a,b,e],[a,e,d])}
  return {ids,left,top,w:right-left,h:bottom-top,pts,tris};
 });
 const smooth=(a,b,t)=>{const z=clamp((t-a)/(b-a),0,1);return z*z*(3-2*z)};
 // Forward deformation of a single continuous mesh. Joint influence fades
 // before each patch edge, so neither the neck nor the fingers detach.
 function deform(p,ids,m){
  let x=p[0],y=p[1],dx=0,dy=0;
  for(const i of ids){
   const j=joints[i],a=m[i*3],tx=m[i*3+1],ty=m[i*3+2];
   if(Math.abs(a)+Math.abs(tx)+Math.abs(ty)<.00001)continue;
   const d=Math.hypot((x-j.center[0])/j.radii[0],(y-j.center[1])/j.radii[1]),w=1-smooth(.48,1,d);if(!w)continue;
   const qx=x-j.pivot[0],qy=y-j.pivot[1],co=Math.cos(a),si=Math.sin(a);
   dx+=(co*qx-si*qy-qx+tx)*w;dy+=(si*qx+co*qy-qy+ty)*w;
  }
  return [x+dx,y+dy];
 }
 function triangle(s0,s1,s2,d0,d1,d2,g){
  const u=s1[0]-s0[0],v=s1[1]-s0[1],w=s2[0]-s0[0],z=s2[1]-s0[1],det=u*z-v*w;
  const ax=d1[0]-d0[0],ay=d1[1]-d0[1],bx=d2[0]-d0[0],by=d2[1]-d0[1];
  const a=(ax*z-bx*v)/det,b=(ay*z-by*v)/det,cc=(bx*u-ax*w)/det,d=(by*u-ay*w)/det,e=d0[0]-a*s0[0]-cc*s0[1],f=d0[1]-b*s0[0]-d*s0[1];
  c.save();
  // Half-pixel triangle overlap prevents antialiased mesh seams.
  const mx=(d0[0]+d1[0]+d2[0])/3,my=(d0[1]+d1[1]+d2[1])/3;
  const ext=p=>{const x=p[0]-mx,y=p[1]-my,l=Math.hypot(x,y)||1;return [p[0]+x/l*.8,p[1]+y/l*.8]};
  const p=ext(d0),q=ext(d1),r=ext(d2);
  c.beginPath();c.moveTo(...p);c.lineTo(...q);c.lineTo(...r);c.closePath();c.clip();
  c.transform(a,b,cc,d,e,f);c.drawImage(source,g.left,g.top,g.w,g.h,g.left,g.top,g.w,g.h);c.restore();
 }
 return m=>{
  c.clearRect(0,0,W,H);c.drawImage(source,0,0);
  for(const g of groups){
   if(!g.ids.some(i=>Math.abs(m[i*3])+Math.abs(m[i*3+1])+Math.abs(m[i*3+2])>.002))continue;
   const dst=g.pts.map(p=>deform(p,g.ids,m));c.save();c.beginPath();c.rect(g.left,g.top,g.w,g.h);c.clip();c.clearRect(g.left,g.top,g.w,g.h);
   for(const [a,b,d] of g.tris)triangle(g.pts[a],g.pts[b],g.pts[d],dst[a],dst[b],dst[d],g);
   c.restore();
  }
 };
}
const motion=new Float32Array(joints.length*3);
function render(t,still=false){
 if(!ready||!renderer)return;
 const dt=last?Math.min(100,t-last):33;last=t;
 if(still||reduced.matches){x=0;y=0}else{const k=1-Math.exp(-dt/510);x+=(targetX-x)*k;y+=(targetY-y)*k}
 motion.fill(0);
 // Slow neck tracking, slight delayed tilt and lateral parallax; no separate
 // head sprite or detached edges. Finger twitches use independent clocks.
 motion[0]=x*.090+y*.024;motion[1]=x*13;motion[2]=y*10;
 for(let i=1;i<joints.length;i++){
  if(still||reduced.matches)break;
  const j=joints[i];if(!j.next)j.next=t+900+Math.random()*5800;
  if(t>j.next){j.start=t;j.duration=260+Math.random()*290;j.amp=(Math.random()>.5?1:-1)*(.055+Math.random()*.045);j.next=t+2000+Math.random()*7000}
  const f=(t-j.start)/j.duration;if(j.start&&f>=0&&f<1){motion[i*3]=j.amp*Math.sin(f*3.1*Math.PI)*Math.pow(1-f,1.3);motion[i*3+2]=Math.sin(f*2*Math.PI)*1.8}
 }
 renderer(motion);
}
function tick(t){raf=0;if(!ready||intro.hidden||!intro.classList.contains('open')||document.hidden||reduced.matches)return;if(!last||t-last>=30)render(t);raf=requestAnimationFrame(tick)}
function wake(){if(raf)cancelAnimationFrame(raf);raf=0;last=0;if(!ready)return;render(performance.now(),reduced.matches);if(!intro.hidden&&intro.classList.contains('open')&&!document.hidden&&!reduced.matches)raf=requestAnimationFrame(tick)}
function compile(){
 if(ready)return;
 const src=surface(W,H),c=src.getContext('2d',{willReadFrequently:true});c.drawImage(img,0,0,W,H);matte(src);
 try{renderer=gpu(src)}catch(e){console.warn('Puppet GPU unavailable',e)}
 if(!renderer){
  // CPU mesh keeps the same choreography on browsers without WebGL.
  const fallback=surface(W,H);fallback.id=view.id;fallback.className=view.className;fallback.setAttribute('aria-hidden','true');view.replaceWith(fallback);view=fallback;renderer=cpu(src,view);if(!renderer)return;
 }
 ready=true;view.dataset.rig='continuous';render(performance.now(),true);view.classList.add('rig-ready');wake();
}
new MutationObserver(wake).observe(intro,{attributes:true,attributeFilter:['class','hidden']});
document.addEventListener('visibilitychange',wake);if(reduced.addEventListener)reduced.addEventListener('change',wake);
document.addEventListener('pointermove',e=>{if(intro.hidden||!intro.classList.contains('open'))return;const r=view.getBoundingClientRect();if(!r.width||!r.height)return;targetX=clamp((e.clientX-r.left-r.width*.659)/(innerWidth*.46),-1,1);targetY=clamp((e.clientY-r.top-r.height*.258)/(innerHeight*.44),-1,1)},{passive:true});
document.addEventListener('pointerout',e=>{if(!e.relatedTarget){targetX=0;targetY=0}});
img.onload=()=>{try{compile()}catch(e){console.error('Puppet preparation failed',e)}};
img.src='assets/puppet-reference.webp';
})();