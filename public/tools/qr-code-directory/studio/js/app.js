/*
 * PVH Table Tent Studio
 * ---------------------
 * Vanilla JavaScript, no build step and no runtime dependencies.
 * All artwork is drawn by one canvas function, draw(ctx, w, h), used for the live preview
 * (1588 x 2246) and for the 300 DPI export (2480 x 3508). Design units are 794 x 1123.
 * Default photo, logo, QR and icon names come from js/assets.js (PVH_ASSETS).
 * See README.md for integration notes.
 */
'use strict';
/* ---------- assets ---------- */
const PHOTO_SRC=PVH_ASSETS.photo;
const LOGO_SRC=PVH_ASSETS.logoWhite;
const QR_PATH=PVH_ASSETS.qrPath;
const ICON_NAMES=PVH_ASSETS.iconNames;

/* ---------- constants (design units: 794 x 1123, A4 portrait) ---------- */
const W=794,H=1123;
const NAVY='#1A2942',PAPER='#FAF8F4';
const FT="'Google Sans Flex','Figtree',sans-serif";
const MS='"Material Symbols Outlined"';
const OUT_W=2480,OUT_H=3508; // A4 at 300 DPI
const MAX_ICONS=8;
const STORE_KEY='pvh-tent-studio-v1';

const BG_DEF={zoom:1,px:.5,py:.35}; // framing of the default photo
const DEFAULTS=()=>({
  heading:'Welcome to your stay',
  sub:'Scan me for all the details.',
  address:'3501 - Downtown Dubai Address Residences Opera - Tower 2, Dubai 0000',
  contact:'',
  credit:'POWERED BY SERVROOM',
  bg:{zoom:BG_DEF.zoom,px:BG_DEF.px,py:BG_DEF.py,overlay:100,custom:null},
  qr:{custom:null},
  weight:200,
  showIcons:true,
  icons:[
    {label:'Spa & Wellness',kind:'m',name:'spa'},
    {label:'Tour Desk',kind:'m',name:'explore'},
    {label:'Car Rental',kind:'m',name:'directions_car'},
    {label:'Late Checkout',kind:'m',name:'schedule'}
  ]
});
let S=DEFAULTS();

/* ---------- images ---------- */
function loadImg(src){return new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=src;});}
let photoImg=null,logoImg=null,fontsOK=false;
const fileToURL=f=>URL.createObjectURL(f);

/* ---------- canvas helpers ---------- */
function rr(ctx,x,y,w,h,tl,tr,br,bl){
  ctx.beginPath();ctx.moveTo(x+tl,y);ctx.lineTo(x+w-tr,y);ctx.arcTo(x+w,y,x+w,y+tr,tr);
  ctx.lineTo(x+w,y+h-br);ctx.arcTo(x+w,y+h,x+w-br,y+h,br);ctx.lineTo(x+bl,y+h);ctx.arcTo(x,y+h,x,y+h-bl,bl);
  ctx.lineTo(x,y+tl);ctx.arcTo(x,y,x+tl,y,tl);ctx.closePath();
}
const hasLS=typeof CanvasRenderingContext2D!=='undefined'&&'letterSpacing' in CanvasRenderingContext2D.prototype;
function font(ctx,wt,size,ls){ctx.font=`${wt} ${size}px ${FT}`;if(hasLS)ctx.letterSpacing=(ls||0)+'px';}
function vmetrics(ctx){const m=ctx.measureText('Hg');
  return {a:m.fontBoundingBoxAscent!=null?m.fontBoundingBoxAscent:m.actualBoundingBoxAscent,d:m.fontBoundingBoxDescent!=null?m.fontBoundingBoxDescent:m.actualBoundingBoxDescent};}
// baseline of a text line laid out like CSS (line box of height lh starting at top)
function baseline(ctx,top,lh){const v=vmetrics(ctx);return top+(lh-(v.a+v.d))/2+v.a;}
function wrap(ctx,text,maxW){
  const out=[];
  for(const para of String(text).split(/\n/)){
    const words=para.split(/\s+/).filter(Boolean);
    if(!words.length){out.push('');continue;}
    let cur='';
    for(let word of words){
      while(word.length>1&&ctx.measureText(word).width>maxW){
        let k=word.length;while(k>1&&ctx.measureText(word.slice(0,k)).width>maxW)k--;
        if(cur){out.push(cur);cur='';}
        out.push(word.slice(0,k));word=word.slice(k);
      }
      const t=cur?cur+' '+word:word;
      if(!cur||ctx.measureText(t).width<=maxW)cur=t;else{out.push(cur);cur=word;}
    }
    out.push(cur);
  }
  return out;
}
function fitOne(ctx,text,wt,size,ls_em,maxW,minSize){
  let s=size;
  for(;s>minSize;s-=1){font(ctx,wt,s,ls_em*s);if(ctx.measureText(text).width<=maxW)break;}
  font(ctx,wt,s,ls_em*s);return s;
}
function ellipsize(ctx,text,maxW){
  if(ctx.measureText(text).width<=maxW)return text;
  let t=text;while(t.length>1&&ctx.measureText(t+'\u2026').width>maxW)t=t.slice(0,-1);return t.trimEnd()+'\u2026';
}

/* ---------- icon drawing ---------- */
const tintCache=new WeakMap();
function tinted(entry){
  if(!entry.tint)return entry.img;
  if(tintCache.has(entry.img))return tintCache.get(entry.img);
  const iw=entry.img.naturalWidth||256,ih=entry.img.naturalHeight||256;
  const sc=Math.min(1,512/Math.max(iw,ih))||1, w=Math.max(1,Math.round(iw*sc)), h=Math.max(1,Math.round(ih*sc));
  const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');
  x.drawImage(entry.img,0,0,w,h);x.globalCompositeOperation='source-in';x.fillStyle=NAVY;x.fillRect(0,0,w,h);
  tintCache.set(entry.img,c);return c;
}
function drawGlyph(ctx,ic,cx,cy,box){
  if(ic.kind==='m'){
    ctx.save();
    ctx.font=`${S.weight} ${box}px ${MS}`;if(hasLS)ctx.letterSpacing='0px';
    ctx.fillStyle=NAVY;ctx.textAlign='center';ctx.textBaseline='alphabetic';
    const m=ctx.measureText(ic.name);
    const fa=m.fontBoundingBoxAscent!=null?m.fontBoundingBoxAscent:box*.9, fd=m.fontBoundingBoxDescent!=null?m.fontBoundingBoxDescent:box*.1;
    ctx.fillText(ic.name,cx,cy+(fa-fd)/2);
    ctx.restore();
  }else if(ic.img){
    const src=tinted(ic),iw=src.naturalWidth||src.width||256,ih=src.naturalHeight||src.height||256;
    const k=Math.min(box*.92/iw,box*.92/ih),dw=iw*k,dh=ih*k;
    ctx.save();ctx.imageSmoothingQuality='high';ctx.drawImage(src,cx-dw/2,cy-dh/2,dw,dh);ctx.restore();
  }
}
function iconLayout(n){
  // returns {cols,tile,radius,glyph,labelSize,gapLabel,rowGap,twoLine}
  if(n<=4)return {cols:2,tile:112,radius:28,glyph:56,label:15,gap:12,rowGap:32,labelLH:20};
  if(n<=6)return {cols:3,tile:84,radius:21,glyph:42,label:13.5,gap:10,rowGap:30,labelLH:17};
  return {cols:4,tile:66,radius:17,glyph:33,label:12.5,gap:8,rowGap:34,labelLH:16};
}

/* ---------- main renderer: draws the whole design into ctx at (w x h) ---------- */
function draw(ctx,w,h){
  ctx.save();
  ctx.scale(w/W,h/H);
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.textBaseline='alphabetic';
  // page
  ctx.fillStyle=NAVY;ctx.fillRect(0,0,W,H);

  // photo, cover-fit into the top area with zoom and pan
  const bgImg=S.bg.custom||photoImg;
  const PH=560;
  if(bgImg){
    const iw=bgImg.naturalWidth||bgImg.width,ih=bgImg.naturalHeight||bgImg.height;
    const base=Math.max(W/iw,PH/ih),sc=base*S.bg.zoom,dw=iw*sc,dh=ih*sc;
    const ox=-(dw-W)*S.bg.px,oy=-(dh-PH)*S.bg.py;
    ctx.save();ctx.beginPath();ctx.rect(0,0,W,PH+40);ctx.clip();
    ctx.drawImage(bgImg,ox,oy,dw,dh);
    ctx.restore();
  }
  // overlay gradient
  const k=S.bg.overlay/100;
  const g=ctx.createLinearGradient(0,0,0,640);
  const a=v=>`rgba(26,41,66,${Math.min(1,v*k).toFixed(3)})`;
  g.addColorStop(0,a(.88));g.addColorStop(.38,a(.62));g.addColorStop(.75,a(.10));g.addColorStop(1,a(.30));
  ctx.fillStyle=g;ctx.fillRect(0,0,W,640);

  // logo
  if(logoImg)ctx.drawImage(logoImg,322,60,150,73);

  // heading
  ctx.fillStyle='#fff';ctx.textAlign='center';
  const heading=S.heading.trim();
  if(heading){
    let size=76,lines;
    for(;size>=40;size-=2){font(ctx,400,size,-0.025*size);lines=wrap(ctx,heading,482);
      if(lines.length<=2&&lines.every(l=>ctx.measureText(l).width<=484))break;}
    if(size<40){size=40;font(ctx,400,size,-0.025*size);lines=wrap(ctx,heading,482).slice(0,3);}
    const top=275-lines.length*size/2;
    lines.forEach((l,i)=>ctx.fillText(l,397,baseline(ctx,top+i*size,size)));
  }

  // navy sheet
  ctx.fillStyle=NAVY;rr(ctx,0,519,W,H-519,44,44,0,0);ctx.fill();

  // sub-heading
  const sub=S.sub.trim();
  if(sub){
    ctx.fillStyle='rgba(255,255,255,0.9)';
    fitOne(ctx,sub,400,28,-0.005,700,16);
    // optically centred between the photo edge (519) and the QR tile (644): cap-height is about 0.72em
    const szm=parseFloat(ctx.font.match(/([\d.]+)px/)[1]);
    ctx.fillText(sub,397,(519+644)/2+0.36*szm);
  }

  // footer text blocks (measured first so the QR can avoid them)
  const addr=S.address.trim(),contact=S.contact.trim(),credit=S.credit.trim().toUpperCase();
  font(ctx,300,15,0);
  const aL=addr?wrap(ctx,addr,682).slice(0,3):[];
  const cL=contact?wrap(ctx,contact,682).slice(0,2):[];
  const hh=aL.length*21+(cL.length?(aL.length?3:0)+cL.length*21:0)+(credit?((aL.length||cL.length)?6:0)+14:0);
  const footTop=1071-hh;

  // QR tile: left of the icons, or centred and larger when the icon area is hidden
  let tx=53,tile=336;
  if(!S.showIcons){tile=Math.max(300,Math.min(372,footTop-26-644));tx=(W-tile)/2;}
  ctx.fillStyle=PAPER;rr(ctx,tx,644,tile,tile,28,28,28,28);ctx.fill();
  const qx=tx+8,qy=652,qs=tile-16;
  if(S.qr.custom){
    const q=S.qr.custom,iw=q.naturalWidth||q.width||qs,ih=q.naturalHeight||q.height||qs;
    const kq=Math.min(qs/iw,qs/ih),dw=iw*kq,dh=ih*kq;
    ctx.save();ctx.imageSmoothingEnabled=(iw*(w/W)*kq)>(iw)?false:true;
    ctx.drawImage(q,qx+(qs-dw)/2,qy+(qs-dh)/2,dw,dh);ctx.restore();
  }else{
    ctx.save();ctx.translate(qx,qy);ctx.scale(qs/41,qs/41);ctx.translate(4,4);
    ctx.fillStyle=NAVY;ctx.fill(qrPath);ctx.restore();
  }

  // icons
  const icons=S.icons,n=S.showIcons?icons.length:0;
  if(n){
    const L=iconLayout(n);
    const regionX=413,regionW=328,colW=regionW/L.cols;
    const maxW=colW-(L.cols===2?8:5);
    font(ctx,300,L.label,0);
    const wrapped=icons.map(ic=>{const lb=(ic.label||'').trim();if(!lb)return [];let ls=wrap(ctx,lb,maxW);
      if(ls.length>2)ls=[ls[0],ls.slice(1).join(' ')];
      return ls.map(s=>ellipsize(ctx,s,maxW));});
    const maxLines=Math.max(1,...wrapped.map(l=>l.length));
    const rows=Math.ceil(n/L.cols);
    const rowH=L.tile+L.gap+maxLines*L.labelLH;
    const total=rows*rowH+(rows-1)*L.rowGap;
    const y0=812-total/2;
    icons.forEach((ic,i)=>{
      const r=Math.floor(i/L.cols),c=i%L.cols;
      const inRow=Math.min(L.cols,n-r*L.cols);
      const rowX=regionX+(regionW-inRow*colW)/2;
      const cx=rowX+colW*(c+.5);
      const ty=y0+r*(rowH+L.rowGap);
      ctx.fillStyle=PAPER;rr(ctx,cx-L.tile/2,ty,L.tile,L.tile,L.radius,L.radius,L.radius,L.radius);ctx.fill();
      drawGlyph(ctx,ic,cx,ty+L.tile/2,L.glyph);
      ctx.fillStyle='#fff';ctx.textAlign='center';font(ctx,300,L.label,0);
      wrapped[i].forEach((t,j)=>ctx.fillText(t,cx,baseline(ctx,ty+L.tile+L.gap+j*L.labelLH,L.labelLH)));
    });
  }

  // footer, anchored to the bottom
  ctx.fillStyle='rgba(255,255,255,0.88)';ctx.textAlign='center';
  let y=footTop;
  font(ctx,300,15,0);
  aL.forEach(t=>{ctx.fillText(t,397,baseline(ctx,y,21));y+=21;});
  if(cL.length){if(aL.length)y+=3;cL.forEach(t=>{ctx.fillText(t,397,baseline(ctx,y,21));y+=21;});}
  if(credit){
    if(aL.length||cL.length)y+=6;
    font(ctx,500,11,2.2);
    ctx.fillText(credit,397+(hasLS?1.1:0),baseline(ctx,y,14));
  }
  ctx.restore();
}
let qrPath=null;
try{qrPath=new Path2D(QR_PATH);}catch(e){qrPath=new Path2D();}

/* ---------- preview ---------- */
const prev=document.getElementById('preview');
const pctx=prev.getContext('2d');
let queued=false;
function schedule(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;if(fontsOK)draw(pctx,prev.width,prev.height);});}
function fitStage(){
  const st=document.getElementById('stage'),sh=document.getElementById('sheet');
  const narrow=window.matchMedia('(max-width:900px)').matches;
  const aw=st.clientWidth-(narrow?32:56),ah=narrow?1e9:st.clientHeight-56;
  const wById=Math.min(aw,ah*W/H);
  sh.style.width=Math.max(220,wById)+'px';sh.style.height=Math.max(220,wById)*H/W+'px';
}
window.addEventListener('resize',fitStage);

/* ---------- font loading ---------- */
async function loadFonts(){
  const jobs=[
    document.fonts.load(`${200} 56px ${MS}`,'spa explore'),
    document.fonts.load(`${300} 28px ${MS}`,'search'),
  ];
  for(const wt of [300,400,500])jobs.push(document.fonts.load(`${wt} 20px ${FT}`,'Welcome 0123'));
  await Promise.allSettled(jobs);
  try{await document.fonts.ready;}catch(e){}
  fontsOK=true;
  document.getElementById('loading').style.display='none';
  schedule();renderIconList();
}
if(document.fonts&&document.fonts.addEventListener)document.fonts.addEventListener('loadingdone',()=>{schedule();});

/* ---------- toast ---------- */
let tt=0;
function toast(msg,ms){const t=document.getElementById('toast');t.textContent=msg;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),ms||3200);}

/* ---------- state persistence (text and library icons only) ---------- */
function persist(){
  try{
    const o={heading:S.heading,sub:S.sub,address:S.address,contact:S.contact,credit:S.credit,weight:S.weight,showIcons:S.showIcons,
      icons:S.icons.filter(i=>i.kind==='m').map(i=>({label:i.label,kind:'m',name:i.name,custom:!!i.custom}))};
    localStorage.setItem(STORE_KEY,JSON.stringify(o));
  }catch(e){}
}
function restore(){
  try{
    const o=JSON.parse(localStorage.getItem(STORE_KEY)||'null');if(!o)return;
    for(const k of ['heading','sub','address','contact','credit'])if(typeof o[k]==='string')S[k]=o[k];
    if(typeof o.weight==='number')S.weight=o.weight;
    if(typeof o.showIcons==='boolean')S.showIcons=o.showIcons;
    if(Array.isArray(o.icons)&&o.icons.length)S.icons=o.icons.slice(0,MAX_ICONS).filter(i=>i&&typeof i.name==='string').map(i=>({label:String(i.label||''),kind:'m',name:i.name,custom:!!i.custom}));
  }catch(e){}
}
/* ---------- undo / redo ---------- */
const snap=(s=S)=>({heading:s.heading,sub:s.sub,address:s.address,contact:s.contact,credit:s.credit,weight:s.weight,showIcons:s.showIcons,bg:{...s.bg},qr:{...s.qr},icons:s.icons.map(i=>({...i}))});
const _ids=new WeakMap();let _nid=1;
const oid=o=>{if(!o)return 0;if(!_ids.has(o))_ids.set(o,_nid++);return _ids.get(o);};
const sig=s=>JSON.stringify([s.heading,s.sub,s.address,s.contact,s.credit,s.weight,s.showIcons,s.bg.zoom,s.bg.px,s.bg.py,s.bg.overlay,oid(s.bg.custom),oid(s.qr.custom),s.icons.map(i=>[i.label,i.kind,i.name||'',oid(i.img),!!i.tint])]);
let hist=[],redoStack=[],lastSnap=null,lastSig='',commitTimer=0;
function commit(){
  clearTimeout(commitTimer);commitTimer=0;
  const cur=snap(),cs=sig(cur);
  if(cs===lastSig){updateHist();return;}
  if(lastSnap){hist.push(lastSnap);if(hist.length>100)hist.shift();}
  redoStack=[];lastSnap=cur;lastSig=cs;updateHist();
}
function updateHist(){
  $('undoBtn').disabled=!(hist.length||(lastSnap&&sig(snap())!==lastSig));
  $('redoBtn').disabled=!redoStack.length;
}
function applySnap(s){S=snap(s);lastSnap=snap(S);lastSig=sig(S);syncFields();persist();schedule();updateHist();}
function undo(){
  commit();if(!hist.length)return;
  redoStack.push(snap());applySnap(hist.pop());
}
function redo(){
  commit();if(!redoStack.length)return;
  hist.push(snap());applySnap(redoStack.pop());
}
function changed(now){
  persist();schedule();
  if(now)commit();else{clearTimeout(commitTimer);commitTimer=setTimeout(commit,500);}
  updateHist();
}
document.addEventListener('keydown',e=>{
  if(!(e.metaKey||e.ctrlKey)||e.altKey)return;
  const k=e.key.toLowerCase();if(k!=='z'&&k!=='y')return;
  const tag=(e.target&&e.target.tagName)||'';
  if((tag==='INPUT'&&e.target.type==='text')||tag==='TEXTAREA')return; // native text undo
  e.preventDefault();
  if(k==='y'||e.shiftKey)redo();else undo();
});

/* ---------- text fields ---------- */
const $=id=>document.getElementById(id);
const textMap={tHeading:'heading',tSub:'sub',tAddress:'address',tContact:'contact',tCredit:'credit'};
function syncFields(){
  for(const id in textMap)$(id).value=S[textMap[id]];
  $('bgZoom').value=Math.round(S.bg.zoom*100);$('bgX').value=Math.round(S.bg.px*100);$('bgY').value=Math.round(S.bg.py*100);$('bgOv').value=S.bg.overlay;
  $('icW').value=S.weight;
  $('showIcons').checked=S.showIcons;$('iconBody').hidden=!S.showIcons;
  rangeOut();
  $('bgThumb').src=S.bg.custom?S.bg.custom.src:PHOTO_SRC;
  $('qrThumb').src=S.qr.custom?S.qr.custom.src:qrThumbURL();
  $('bgWarn').hidden=true;$('qrWarn').hidden=true;
  renderIconList();
}
function rangeOut(){
  $('bgZoomO').textContent=$('bgZoom').value+'%';$('bgXO').textContent=$('bgX').value;$('bgYO').textContent=$('bgY').value;$('bgOvO').textContent=$('bgOv').value+'%';$('icWO').textContent=$('icW').value;
}
for(const id in textMap)$(id).addEventListener('input',e=>{S[textMap[id]]=e.target.value;changed();});
$('bgZoom').addEventListener('input',e=>{S.bg.zoom=e.target.value/100;rangeOut();changed();});
$('bgX').addEventListener('input',e=>{S.bg.px=e.target.value/100;rangeOut();changed();});
$('bgY').addEventListener('input',e=>{S.bg.py=e.target.value/100;rangeOut();changed();});
$('bgOv').addEventListener('input',e=>{S.bg.overlay=+e.target.value;rangeOut();changed();});
$('showIcons').addEventListener('change',e=>{S.showIcons=e.target.checked;$('iconBody').hidden=!S.showIcons;if(S.showIcons)renderIconList();changed(true);});
$('icW').addEventListener('input',e=>{S.weight=+e.target.value;rangeOut();changed();renderIconList();});

let _qrThumb=null;
function qrThumbURL(){
  if(_qrThumb)return _qrThumb;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 41 41"><rect x="-4" y="-4" width="41" height="41" fill="#FAF8F4"/><path fill="#1A2942" d="${QR_PATH}"/></svg>`;
  _qrThumb='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);return _qrThumb;
}

/* ---------- background + QR uploads ---------- */
$('bgUp').onclick=()=>$('bgFile').click();
$('qrUp').onclick=()=>$('qrFile').click();
$('bgReset').onclick=()=>{S.bg.custom=null;S.bg.zoom=BG_DEF.zoom;S.bg.px=BG_DEF.px;S.bg.py=BG_DEF.py;syncFields();changed(true);};
$('qrReset').onclick=()=>{S.qr.custom=null;syncFields();changed(true);};
$('bgFile').addEventListener('change',async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{
    const img=await loadImg(fileToURL(f));S.bg.custom=img;S.bg.zoom=1;S.bg.px=.5;S.bg.py=.5;
    syncFields();
    const need=2480;if((img.naturalWidth||0)<need*.8){$('bgWarn').textContent=`This image is ${img.naturalWidth} px wide. It may look soft in print; around 2500 px or more is ideal.`;$('bgWarn').hidden=false;}
    changed(true);
  }catch(err){toast('That image could not be opened. Try a JPG, PNG or WebP file.');}
});
$('qrFile').addEventListener('change',async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{
    const img=await loadImg(fileToURL(f));S.qr.custom=img;syncFields();
    const nw=img.naturalWidth||0,nh=img.naturalHeight||0;
    const msgs=[];
    if(nw&&nh&&Math.abs(nw/nh-1)>.08)msgs.push('This image is not square, so it will be fitted inside the QR box.');
    if(!/svg/.test(f.type)&&nw&&nw<600)msgs.push(`This image is only ${nw} px wide. Use at least 600 px so the code stays crisp when printed.`);
    if(msgs.length){$('qrWarn').textContent=msgs.join(' ');$('qrWarn').hidden=false;}
    changed(true);
  }catch(err){toast('That QR image could not be opened. Try a PNG, JPG or SVG file.');}
});

/* ---------- icon list ---------- */
function glyphNode(ic){
  if(ic.kind==='m'){const s=document.createElement('span');s.className='ms';s.style.fontVariationSettings=`'wght' ${Math.max(200,Math.min(400,S.weight))},'FILL' 0`;s.textContent=ic.name;return s;}
  const c=document.createElement('canvas');c.width=56;c.height=56;const x=c.getContext('2d');
  if(ic.img){const src=tinted(ic),iw=src.naturalWidth||src.width||56,ih=src.naturalHeight||src.height||56,k=Math.min(52/iw,52/ih);x.drawImage(src,28-iw*k/2,28-ih*k/2,iw*k,ih*k);}
  return c;
}
function renderIconList(){
  const list=$('iconList');list.textContent='';
  S.icons.forEach((ic,i)=>{
    const row=document.createElement('div');row.className='irow';
    const tile=document.createElement('button');tile.type='button';tile.className='tile';tile.title='Change icon';tile.setAttribute('aria-label','Change icon '+(i+1));
    tile.appendChild(glyphNode(ic));tile.onclick=()=>openPicker(i);
    const inp=document.createElement('input');inp.type='text';inp.value=ic.label;inp.placeholder='Label';inp.setAttribute('aria-label','Icon '+(i+1)+' label');
    inp.addEventListener('input',()=>{ic.label=inp.value;ic.custom=true;changed();});
    const ctrl=document.createElement('div');ctrl.className='ctrl';
    const mk=(icon,title,fn,dis)=>{const b=document.createElement('button');b.type='button';b.className='iconbtn';b.title=title;b.setAttribute('aria-label',title);b.disabled=!!dis;b.innerHTML=`<span class="ms">${icon}</span>`;b.onclick=fn;return b;};
    ctrl.append(
      mk('arrow_upward','Move up',()=>{move(i,-1)},i===0),
      mk('arrow_downward','Move down',()=>{move(i,1)},i===S.icons.length-1),
      mk('close','Remove icon',()=>{S.icons.splice(i,1);renderIconList();changed(true);},S.icons.length<=1)
    );
    row.append(tile,inp,ctrl);list.appendChild(row);
  });
  $('iconCount').textContent=`(${S.icons.length} of ${MAX_ICONS})`;
  $('addIcon').disabled=S.icons.length>=MAX_ICONS;
}
function move(i,d){const j=i+d;if(j<0||j>=S.icons.length)return;[S.icons[i],S.icons[j]]=[S.icons[j],S.icons[i]];renderIconList();changed(true);}
$('addIcon').onclick=()=>{
  if(S.icons.length>=MAX_ICONS)return;
  S.icons.push({label:'New service',kind:'m',name:'star'});renderIconList();changed(true);
  openPicker(S.icons.length-1);
};

/* ---------- icon picker ---------- */
let pickIdx=-1,shown=0,matches=[];
const PAGE=180;
function openPicker(i){
  pickIdx=i;$('scrim').classList.add('on');setTab('m');$('iq').value='';runSearch();
  setTimeout(()=>$('iq').focus(),30);
}
function closePicker(){$('scrim').classList.remove('on');pickIdx=-1;}
$('mClose').onclick=closePicker;
$('scrim').addEventListener('mousedown',e=>{if(e.target===$('scrim'))closePicker();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('scrim').classList.contains('on'))closePicker();});
function setTab(t){
  $('tabM').setAttribute('aria-selected',t==='m');$('tabU').setAttribute('aria-selected',t==='u');
  $('paneM').hidden=t!=='m';$('paneU').hidden=t!=='u';
}
$('tabM').onclick=()=>setTab('m');$('tabU').onclick=()=>setTab('u');
function runSearch(){
  const q=$('iq').value.trim().toLowerCase().replace(/\s+/g,'_');
  if(!q)matches=ICON_NAMES.slice();
  else{
    const starts=[],has=[];
    for(const n of ICON_NAMES){const k=n.indexOf(q);if(k===0)starts.push(n);else if(k>0)has.push(n);}
    matches=starts.concat(has);
  }
  shown=0;$('igrid').textContent='';more();
}
function more(){
  const g=$('igrid'),end=Math.min(matches.length,shown+PAGE);
  if(!matches.length){g.innerHTML='<div class="empty" style="grid-column:1/-1">No icons match that search. Try a simpler word.</div>';$('imore').hidden=true;return;}
  const frag=document.createDocumentFragment();
  for(let i=shown;i<end;i++){
    const n=matches[i],b=document.createElement('button');b.type='button';b.className='cell';b.title=n.replace(/_/g,' ');
    const s=document.createElement('span');s.className='ms';s.textContent=n;
    const l=document.createElement('span');l.className='n';l.textContent=n.replace(/_/g,' ');
    b.append(s,l);b.onclick=()=>choose({kind:'m',name:n});frag.appendChild(b);
  }
  g.appendChild(frag);shown=end;$('imore').hidden=shown>=matches.length;
  $('imore').textContent=`Show more (${matches.length-shown} left)`;
}
let _qt=0;$('iq').addEventListener('input',()=>{clearTimeout(_qt);_qt=setTimeout(runSearch,120);});
$('imore').onclick=more;
function choose(spec){
  if(pickIdx<0)return;
  const cur=S.icons[pickIdx];
  // the label follows the chosen icon's Google name until the person types their own text
  const pretty=s=>{s=String(s||'').replace(/[_\-]+/g,' ').replace(/\s+/g,' ').trim();return s?s.charAt(0).toUpperCase()+s.slice(1):'';};
  const auto=spec.kind==='m'?pretty(spec.name):pretty(spec.fname);
  const next=Object.assign({label:cur.label,custom:cur.custom},spec);
  if(!cur.custom&&auto)next.label=auto;
  S.icons[pickIdx]=next;
  closePicker();renderIconList();changed(true);
}
/* uploaded icon */
let upImg=null,upName='';
$('icUp').onclick=()=>$('icFile').click();
$('icFile').addEventListener('change',async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  upName=(f.name||'').replace(/\.[^.]+$/,'');
  try{upImg=await loadImg(fileToURL(f));$('upPrev').hidden=false;paintUp();}
  catch(err){toast('That icon could not be opened. Try an SVG or PNG file.');}
});
$('icTint').addEventListener('change',paintUp);
function paintUp(){
  if(!upImg)return;
  const c=$('upCanvas'),x=c.getContext('2d');x.clearRect(0,0,c.width,c.height);
  const e={img:upImg,tint:$('icTint').checked},src=tinted(e),iw=src.naturalWidth||src.width||168,ih=src.naturalHeight||src.height||168,k=Math.min(150/iw,150/ih);
  x.drawImage(src,84-iw*k/2,84-ih*k/2,iw*k,ih*k);
}
$('icUse').onclick=()=>{if(upImg){choose({kind:'u',img:upImg,tint:$('icTint').checked,fname:upName});upImg=null;$('upPrev').hidden=true;}};

/* ---------- reset ---------- */
$('resetAll').onclick=()=>{
  if(!$('resetAll').dataset.arm){$('resetAll').dataset.arm='1';$('resetAll').lastChild.textContent='Click again to confirm';setTimeout(()=>{delete $('resetAll').dataset.arm;$('resetAll').lastChild.textContent='Reset everything';},3000);return;}
  delete $('resetAll').dataset.arm;$('resetAll').lastChild.textContent='Reset everything';
  S=DEFAULTS();syncFields();changed(true);toast('Reset to the approved design.');
};

/* ---------- export ---------- */
function renderFull(){
  const c=document.createElement('canvas');c.width=OUT_W;c.height=OUT_H;
  const x=c.getContext('2d');draw(x,OUT_W,OUT_H);return c;
}
const toBlob=(c,type,q)=>new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error('encode failed')),type,q));
const crcT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
function crc32(b){let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=crcT[(c^b[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}
function setDpiPng(u8){
  // insert pHYs (11811 px/m = 300 dpi) after IHDR
  const body=new Uint8Array(9),dv=new DataView(body.buffer);dv.setUint32(0,11811);dv.setUint32(4,11811);body[8]=1;
  const type=new Uint8Array([0x70,0x48,0x59,0x73]);
  const crcIn=new Uint8Array(13);crcIn.set(type,0);crcIn.set(body,4);
  const chunk=new Uint8Array(21),cd=new DataView(chunk.buffer);cd.setUint32(0,9);chunk.set(type,4);chunk.set(body,8);cd.setUint32(17,crc32(crcIn));
  const at=33,out=new Uint8Array(u8.length+21);out.set(u8.subarray(0,at),0);out.set(chunk,at);out.set(u8.subarray(at),at+21);return out;
}
function setDpiJpeg(u8){
  // JFIF APP0: marker FFE0, length, "JFIF\0", ver(2), units, Xd(2), Yd(2)
  if(u8[2]===0xFF&&u8[3]===0xE0&&u8[6]===0x4A&&u8[7]===0x46){u8[13]=1;u8[14]=300>>8;u8[15]=300&255;u8[16]=300>>8;u8[17]=300&255;return u8;}
  const app=new Uint8Array([0xFF,0xE0,0,16,0x4A,0x46,0x49,0x46,0,1,1,1,1,0x2C,1,0x2C,0,0]);
  const out=new Uint8Array(u8.length+app.length);out.set(u8.subarray(0,2),0);out.set(app,2);out.set(u8.subarray(2),2+app.length);return out;
}
function makePdf(jpeg,pxW,pxH){
  const enc=new TextEncoder(),parts=[],offs=[];let len=0;
  const push=b=>{const u=typeof b==='string'?enc.encode(b):b;parts.push(u);len+=u.length;};
  const mw=595.28,mh=841.89;
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const obj=(n,s)=>{offs[n]=len;push(`${n} 0 obj\n${s}\nendobj\n`);};
  obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
  obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${mw} ${mh}] /TrimBox [0 0 ${mw} ${mh}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>`);
  const cs=`q ${mw} 0 0 ${mh} 0 0 cm /Im0 Do Q`;
  obj(4,`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`);
  offs[5]=len;push(`5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pxW} /Height ${pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);push(jpeg);push('\nendstream\nendobj\n');
  obj(6,'<< /Title (PVH Table Tent) /Producer (PVH Table Tent Studio) >>');
  const xr=len;let x=`xref\n0 7\n0000000000 65535 f \n`;
  for(let i=1;i<=6;i++)x+=String(offs[i]).padStart(10,'0')+' 00000 n \n';
  push(x+`trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xr}\n%%EOF\n`);
  const out=new Uint8Array(len);let p=0;for(const u of parts){out.set(u,p);p+=u.length;}return out;
}
async function saveFile(name,blob){
  let dl=null;
  try{if(window.claude&&claude.use)dl=await Promise.race([claude.use('downloads'),new Promise(r=>setTimeout(()=>r(null),4000))]);}catch(e){}
  if(dl){
    try{await dl.save({filename:name,data:blob});return 'saved';}
    catch(e){if(e&&e.code==='declined')return 'declined';if(e&&e.code==='host_unavailable')return 'host';}
  }
  try{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},4000);return 'anchor';}catch(e){return 'fail';}
}
let busy=false;
async function doExport(kind){
  if(busy||!fontsOK)return;busy=true;
  const btns=['exJpg','exPng','exPdf'].map($);btns.forEach(b=>b.disabled=true);
  toast('Rendering at 300 DPI\u2026',8000);
  try{
    await new Promise(r=>setTimeout(r,30));
    const c=renderFull();let blob,name;
    const stamp='pvh-table-tent';
    if(kind==='png'){
      const b=await toBlob(c,'image/png');const u=setDpiPng(new Uint8Array(await b.arrayBuffer()));
      blob=new Blob([u],{type:'image/png'});name=stamp+'.png';
    }else{
      const b=await toBlob(c,'image/jpeg',0.95);const u=setDpiJpeg(new Uint8Array(await b.arrayBuffer()));
      if(kind==='jpg'){blob=new Blob([u],{type:'image/jpeg'});name=stamp+'.jpg';}
      else{blob=new Blob([makePdf(u,OUT_W,OUT_H)],{type:'application/pdf'});name=stamp+'.pdf';}
    }
    const r=await saveFile(name,blob);
    if(r==='saved'||r==='anchor')toast(`Saved ${name}`);
    else if(r==='declined')toast('Download cancelled.');
    else toast('This view cannot save files. Open the tool in a browser to download.');
  }catch(err){toast('Export failed. Try a smaller background image.');console.error(err);}
  finally{busy=false;btns.forEach(b=>b.disabled=false);}
}
$('undoBtn').onclick=undo;$('redoBtn').onclick=redo;
$('exJpg').onclick=()=>doExport('jpg');$('exPng').onclick=()=>doExport('png');$('exPdf').onclick=()=>doExport('pdf');

/* ---------- test hook ---------- */
window.__tent={S:()=>S,draw,renderFull,setState:o=>{Object.assign(S,o);syncFields();schedule();},schedule};

/* ---------- boot ---------- */
(async function boot(){
  restore();
  fitStage();syncFields();lastSnap=snap();lastSig=sig(lastSnap);updateHist();
  try{[photoImg,logoImg]=await Promise.all([loadImg(PHOTO_SRC),loadImg(LOGO_SRC)]);}catch(e){}
  await loadFonts();
  fitStage();
})();
new ResizeObserver(fitStage).observe(document.getElementById('stage'));
