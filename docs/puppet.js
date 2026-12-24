/* Screen-space marionette rig: the supplied artwork is never redrawn. */
(()=>{
const view=document.querySelector('#puppetCanvas'),intro=document.querySelector('#intro');if(!view||!intro)return;
const g=view.getContext('2d',{alpha:true});if(!g)return;
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),W=2048,H=1152;view.width=W;view.height=H;
const img=new Image(),surface=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const trace=(c,pts,dx=0,dy=0)=>{c.beginPath();c.moveTo(pts[0][0]-dx,pts[0][1]-dy);for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0]-dx,pts[i][1]-dy);c.closePath()};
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
let base,parts=[],raf=0,last=0,targetX=0,targetY=0,x=0,y=0,ready=false;
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
function keyBackground(src){
 const c=src.getContext('2d',{willReadFrequently:true}),data=c.getImageData(0,0,W,H),px=data.data,count=W*H;
 const seen=new Uint8Array(count),transparent=new Uint8Array(count),queue=new Int32Array(count);
 const white=i=>{const p=i*4,r=px[p],v=px[p+1],b=px[p+2];return Math.min(r,v,b)>231&&Math.max(r,v,b)-Math.min(r,v,b)<18};
 for(let i=0;i<count;i++){
  if(seen[i]||!white(i))continue;
  let read=0,end=1;queue[0]=i;seen[i]=1;
  while(read<end){const k=queue[read++],col=k%W;const n=[col>0?k-1:-1,col<W-1?k+1:-1,k>=W?k-W:-1,k<count-W?k+W:-1];for(const z of n){if(z>=0&&!seen[z]&&white(z)){seen[z]=1;queue[end++]=z}}}
  if(end>110){
   let minX=W,maxX=0,minY=H,maxY=0;
   for(let j=0;j<end;j++){const v=queue[j],cx=v%W,cy=(v/W)|0;minX=Math.min(minX,cx);maxX=Math.max(maxX,cx);minY=Math.min(minY,cy);maxY=Math.max(maxY,cy)}
   // Preserve the light paint and teeth: enclosed bright areas within the face
   // belong to the artwork, not the studio backdrop.
   const onFace=minX>=1160&&maxX<=1560&&minY>=95&&maxY<=450;
   if(!onFace)for(let k=0;k<end;k++)transparent[queue[k]]=1;
  }
 }
 for(let i=0;i<count;i++)if(transparent[i])px[i*4+3]=0;
 for(let i=0;i<count;i++){
  if(transparent[i])continue;
  const col=i%W,p=i*4,r=px[p],v=px[p+1],b=px[p+2],lo=Math.min(r,v,b),hi=Math.max(r,v,b);
  const adj=(col>0&&transparent[i-1])||(col<W-1&&transparent[i+1])||(i>=W&&transparent[i-W])||(i<count-W&&transparent[i+W]);
  if(adj&&lo>165&&hi-lo<36){const a=clamp((240-lo)/75,.05,1);px[p+3]=Math.round(255*a);for(let j=0;j<3;j++)px[p+j]=clamp(Math.round((px[p+j]-255*(1-a))/a),0,255)}
 }
 c.putImageData(data,0,0);
}
function cut(src,r){
 const xs=r.points.map(p=>p[0]),ys=r.points.map(p=>p[1]),left=Math.max(0,Math.floor(Math.min(...xs))-5),top=Math.max(0,Math.floor(Math.min(...ys))-5);
 const width=Math.min(W-left,Math.ceil(Math.max(...xs))-left+5),height=Math.min(H-top,Math.ceil(Math.max(...ys))-top+5);
 const s=surface(width,height),c=s.getContext('2d');trace(c,r.points,left,top);c.clip();c.drawImage(src,-left,-top);
 return {...r,s,left,top,next:performance.now()+900+Math.random()*4800,start:0,amp:0,duration:1};
}
function compile(){
 if(ready)return;
 const src=surface(W,H),c=src.getContext('2d',{willReadFrequently:true});c.drawImage(img,0,0,W,H);keyBackground(src);
 base=surface(W,H);const b=base.getContext('2d');b.drawImage(src,0,0);b.globalCompositeOperation='destination-out';
 parts=regions.map(r=>cut(src,r));for(const p of parts){trace(b,p.points);b.fill()}
 ready=true;view.classList.add('rig-ready');render(performance.now(),true);wake();
}
function render(t,still=false){
 if(!ready)return;
 const dt=last?Math.min(60,t-last):16;last=t;
 if(still||reduced.matches){x=0;y=0}else{const a=1-Math.exp(-dt/510);x+=(targetX-x)*a;y+=(targetY-y)*a}
 g.clearRect(0,0,W,H);g.drawImage(base,0,0);
 for(const p of parts){
  let angle=0,dx=0,dy=0,sx=1,skew=0;
  if(p.name==='head'){angle=x*.061+y*.012;dy=y*8;dx=x*10;sx=1-Math.abs(x)*.025;skew=x*.039}
  else if(!still&&!reduced.matches){
    if(t>p.next){p.start=t;p.duration=240+Math.random()*340;p.amp=(Math.random()>.5?1:-1)*(.018+Math.random()*.042);p.next=t+1600+Math.random()*6100}
    const f=(t-p.start)/p.duration;if(p.start&&f>=0&&f<1){angle=p.amp*Math.sin(f*3.1*Math.PI)*Math.pow(1-f,1.25);dy=Math.sin(f*Math.PI*2)*2}
  }
  const [px,py]=p.pivot;g.save();g.translate(px+dx,py+dy);g.rotate(angle);g.transform(sx,0,skew,1,0,0);g.drawImage(p.s,p.left-px,p.top-py);g.restore();
 }
}
function tick(t){raf=0;if(!ready||intro.hidden||!intro.classList.contains('open')||document.hidden||reduced.matches)return;render(t);raf=requestAnimationFrame(tick)}
function wake(){if(raf)cancelAnimationFrame(raf);raf=0;last=0;if(ready){render(performance.now(),reduced.matches);if(!intro.hidden&&intro.classList.contains('open')&&!document.hidden&&!reduced.matches)raf=requestAnimationFrame(tick)}}
new MutationObserver(wake).observe(intro,{attributes:true,attributeFilter:['class','hidden']});
document.addEventListener('visibilitychange',wake);reduced.addEventListener?.('change',wake);
document.addEventListener('pointermove',e=>{if(intro.hidden||!intro.classList.contains('open'))return;const r=view.getBoundingClientRect();if(!r.width||!r.height)return;targetX=clamp((e.clientX-r.left-r.width*.659)/(innerWidth*.46),-1,1);targetY=clamp((e.clientY-r.top-r.height*.258)/(innerHeight*.44),-1,1)},{passive:true});
document.addEventListener('pointerout',e=>{if(!e.relatedTarget){targetX=0;targetY=0}});
img.onload=()=>{try{compile()}catch(e){console.error('Puppet rig failed',e)}};
img.src='assets/puppet-reference.webp';if(img.complete&&img.naturalWidth&&!ready)img.onload();
})();
