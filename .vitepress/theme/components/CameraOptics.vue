<script setup>
import { computed, getCurrentInstance, reactive, ref, watch } from 'vue'

const props = defineProps({
  title: { type: String, default: '相机光路交互实验' },
})
const root = ref(null)
const notice = ref('')
const instancePrefix = `camera-optics-${getCurrentInstance().uid}`
const domId = id => `${instancePrefix}-${id}`
const labels = reactive({})
const graphics = reactive({})
const detailGraphics = computed(() => (graphics.diagram || '').replaceAll(`${instancePrefix}-`, `${instancePrefix}-detail-`))
const textStyles = reactive({})
const attributes = reactive({})
const parameters = reactive({"zoom-refocus": false, "subject": 3.0, "f": 50.0, "s": 50.862325, "ap": 6.25, "c": 0.03, "sensor": 36.0, "height": 300.0, "preview-zoom": 16})
const limits = {"subject": {"min": 0.1, "max": 30.0}, "f": {"min": 14.0, "max": 200.0}, "s": {"min": 10.0, "max": 260.0}, "ap": {"min": 0.5, "max": 25.0}, "c": {"min": 0.005, "max": 0.05}, "sensor": {"min": 13.2, "max": 36.0}, "height": {"min": 0.0, "max": 800.0}}

// Rendered SVG are generated solely from local numeric parameters.
// Namespace SVG paint servers and clips so multiple component instances remain independent.
function namespaceSvg(markup) {
  return markup.replace(/id="([^"]+)"/g, (_, id) => `id="${domId(id)}"`)
    .replace(/url\(#([^)]+)\)/g, (_, id) => `url(#${domId(id)})`)
}
const models = new Map()
function $(id) {
  if (!models.has(id)) {
    textStyles[id] = {}
    attributes[id] = {}
    models.set(id, {
      get value() { return parameters[id] },
      set value(value) { parameters[id] = Number(value) },
      get checked() { return Boolean(parameters[id]) },
      get min() { return limits[id]?.min },
      get max() { return limits[id]?.max },
      get textContent() { return labels[id] ?? '' },
      set textContent(value) { labels[id] = value },
      get innerHTML() { return graphics[id] ?? '' },
      set innerHTML(value) { graphics[id] = namespaceSvg(value) },
      get style() { return textStyles[id] },
      setAttribute(key, value) { attributes[id][key] = value },
    })
  }
  return models.get(id)
}

const distance = x => Number.isFinite(x) ? x.toFixed(2) + ' m' : '∞';
let previousState=null;
function drawViewPreview(id,magnification,blur,width,height){
 const zoom=+$('preview-zoom').value;
 const scale=400/width*zoom, size=height*magnification*scale;
 const filterId=id+'-blur', clipId=id+'-clip';
 // Defocus is a qualitative Gaussian preview; the optical diagram retains exact blur diameter.
 const sigma=blur*scale/4;
 let svg=`<defs><clipPath id="${clipId}"><rect width="400" height="250"/></clipPath><filter id="${filterId}" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="${sigma}"/></filter></defs><rect width="400" height="250" fill="#f8fafc"/>`;
 svg+=`<g clip-path="url(#${clipId})"><g filter="url(#${filterId})"><g transform="translate(200 125) rotate(180) scale(${size/100})">`;
 // Object-space target: height is twice the half-height control, with a fine resolution pattern.
 svg+='<rect x="-65" y="-100" width="130" height="200" rx="6" fill="#94a3b8"/><rect x="-59" y="-94" width="118" height="188" rx="4" fill="#ffffff"/><path d="M0 -82 L30 -40 H12 V50 H-12 V-40 H-30Z" fill="#087f8c"/><circle cx="-42" cy="-76" r="9" fill="#2563eb"/><circle cx="42" cy="76" r="9" fill="#c83268"/>';
 for(let i=0;i<11;i++) svg+=`<rect x="${-48+i*9}" y="65" width="4" height="18" fill="#334155"/>`;
 svg+='</g></g></g><path d="M200 0V250 M0 125H400" stroke="#64748b33" stroke-dasharray="4 6"/><rect x="1" y="1" width="398" height="248" fill="none" stroke="#64748b"/>';
 $(id).innerHTML=svg;
}
function render() {
  // All optical calculations use millimetres. A separate mapping draws the schematic.
  const f=+$('f').value, v=+$('s').value, D=2*+$('ap').value, N=f/D;
  const L=+$('subject').value*1000, u=L-v, c=+$('c').value;
  if(u<=0){
    for(const key of Object.keys(labels)) labels[key]='';
    labels.status='物体需位于透镜前方（L > d）';
    labels['preview-status']='当前物体位置超出模型范围';
    textStyles.status={color:'#c83268'};
    const message='<text x="450" y="210" text-anchor="middle" fill="#c83268" font-size="22">请增大物体距离或减小镜片间距</text>';
    graphics.diagram=message;
    graphics['sensor-preview']='';graphics['ideal-preview']='';
    previousState=null;
    return;
  }
  const vu=Math.abs(u-f)<1e-9?Infinity:f*u/(u-f), q=1/f-1/v, s=q>1e-12?1/q:Infinity;
  const realImage=Number.isFinite(vu)&&vu>0;
  const b=D*Math.abs(1-v/vu);
  const tolerance=c/(D*v), upper=q+tolerance, lower=q-tolerance;
  const hasDepth=upper>0;
  const near=hasDepth?1/upper:Infinity, far=lower>0?1/lower:Infinity;
  const finiteFocus=Number.isFinite(s);
  const lengthLabel=mm=>!Number.isFinite(mm)?'∞':mm<1000?(mm/10).toFixed(2)+' cm':(mm/1000).toFixed(3)+' m';
  // Boundary positions use the fixed sensor as origin, matching the object slider.
  $('front-depth').textContent=finiteFocus?lengthLabel(s-near):'不适用';
  $('rear-depth').textContent=finiteFocus?lengthLabel(far-s):'不适用';
  $('front-range').textContent=finiteFocus?'近界 '+distance((near+v)/1000)+' → 合焦 '+distance((s+v)/1000):'没有有限距离的合焦平面';
  $('rear-range').textContent=finiteFocus?'合焦 '+distance((s+v)/1000)+' → 远界 '+distance((far+v)/1000):hasDepth?'可接受清晰区间 '+distance((near+v)/1000)+' → '+distance((far+v)/1000):'当前没有清晰区间';
  $('depth-note').textContent=hasDepth&&u>=near&&u<=far?'物体在景深内':'物体在景深外';
  $('depth-focus').textContent=finiteFocus?'合焦位置 '+distance((s+v)/1000):'无有限合焦位置';
  const exact=Math.abs(vu-v)<.001;
  $('preview-status').textContent=(b<=c?'可接受清晰':'模糊')+' | 光斑 '+(b*1000).toFixed(1)+' μm '+(b<=c?'≤':' > ')+' 阈值 '+(c*1000).toFixed(0)+' μm';
  $('preview-status').style.color=b<=c?'#087f8c':'#c83268';
  $('preview-scale-note').textContent='当前两图同步显示 '+$('preview-zoom').value+'×。这是显示放大，不改变光学参数。整图下光斑直径仅 '+(b*400/+$('sensor').value).toFixed(2)+' 个预览坐标像素，缩图后可能看不出失焦。';
  $('status').textContent=exact?'精确合焦 · 成像面与传感器重合':b<=c?'可接受清晰 · 光斑在容许范围内':'模糊 · 光斑超过容许弥散圆';
  $('status').style.color=b<=c?'#087f8c':'#c83268';
  if(previousState){
    const change=(n,unit)=>Math.abs(n)<.00005?'不变':(n>0?'+':'')+n.toFixed(3)+' '+unit;
    $('changes').textContent='本次变化：镜片间距 '+change(v-previousState.d,'mm')+'；像距 '+change(vu-previousState.image,'mm')+'；光斑 '+change((b-previousState.blur)*1000,'μm');
  }
  previousState={d:v,image:vu,blur:b};
  const objectHeight = +$('height').value;
  $('heightv').textContent = objectHeight + ' mm';
  const sensorWidthMM=+$('sensor').value;
  drawViewPreview('sensor-preview',v/u,b,sensorWidthMM,objectHeight);
  if(realImage) drawViewPreview('ideal-preview',vu/u,0,sensorWidthMM,objectHeight);
  else graphics['ideal-preview']='<text x="200" y="125" text-anchor="middle" fill="#64748b" font-size="16">'+(Number.isFinite(vu)?'虚像，不能由传感器直接承接':'出射光平行，像在无穷远')+'</text>';
  $('sensor-preview-info').textContent='主体像高 '+(2*objectHeight*v/u).toFixed(2)+' mm | 物方取景宽 '+(sensorWidthMM*u/v/1000).toFixed(2)+' m';
  $('ideal-preview-info').textContent='理想像高 '+(2*objectHeight*vu/u).toFixed(2)+' mm | 理想取景宽 '+(sensorWidthMM*u/vu/1000).toFixed(2)+' m';
  if(!realImage) labels['ideal-preview-info']=Number.isFinite(vu)?'虚像距 '+vu.toFixed(3)+' mm':'无有限成像平面';
  $('zoom-explanation').textContent='失焦预览用高斯模糊近似，精确光斑直径以下方光路数据为准。'+($('zoom-refocus').checked?'当前启用重新合焦：改变焦距会联动移动镜片，体现清晰的视野放大/缩小。':'当前独立调节：焦距改变不会自动移动镜片；可勾选联动或点击上方两个焦距示例作对比。');

  const values={apv:(D/2).toFixed(2)+' mm',fv:f.toFixed(0)+' mm',sv:v.toFixed(3)+' mm',
    subjectv:(L/1000).toFixed(2)+' m',cv:(c*1000).toFixed(0)+' μm',sensorv:$('sensor').value+' mm',
    diam:'f/'+N.toFixed(2),hyperf:distance(u/1000),near:hasDepth?distance(near/1000):'无',
    far:hasDepth?distance(far/1000):'无',dof:hasDepth?distance((far-near)/1000):'无清晰区间'};
  Object.entries(values).forEach(([id, value]) => $(id).textContent = value);
  // Sensor is attached to the camera body. The equivalent thin lens moves to focus.
  const sx=800, axis=210, sensorWidth=+$('sensor').value;
  const lens=sx-(80+.9*v);
  // Fixed monotonic display scales: never refit the drawing after a slider change.
  const imageScale = (sx-lens)/v, yScale=1.5;
  const ix = mm => lens + imageScale*mm;
  const ox = mm => Math.max(20,360-65*Math.log1p((mm+v)/1000));
  const radius=D*yScale/2, sensorHalf=sensorWidth*yScale/2;
  // Keep the glass compact, but always large enough for the actual pupil.
  const glassHalf=Math.max(58,radius+12), barrelHalf=glassHalf+9;
  let out = '';
  const line=(x1,y1,x2,y2,col,dash='') => out += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="2" ${dash ? 'stroke-dasharray="'+dash+'"' : ''}/>`;
  const text=(x,y,t,col='#475569',anchor='start',size=19) => out += `<text x="${x}" y="${y}" fill="${col}" text-anchor="${anchor}" font-size="${size}" font-weight="500" paint-order="stroke" stroke="#ffffff" stroke-width="2" stroke-linejoin="round">${t}</text>`;
  const circle=(x,y,r,col,fill='none',dash='') => out += `<circle cx="${x}" cy="${y}" r="${r}" stroke="${col}" fill="${fill}" ${dash ? 'stroke-dasharray="'+dash+'"' : ''}/>`;
  text(24,28,'光路 · 固定传感器');
  out += '<defs><clipPath id="optical-area"><rect x="12" y="90" width="865" height="250"/></clipPath><linearGradient id="lens-glass" x1="0" x2="1"><stop offset="0" stop-color="#7dd3fc" stop-opacity=".27"/><stop offset=".45" stop-color="#e0f2fe" stop-opacity=".07"/><stop offset="1" stop-color="#38bdf8" stop-opacity=".24"/></linearGradient></defs>';
  // Camera cutaway: fixed body, mount, rear panel, grip and top controls.
  out += '<g fill="none" stroke="#64748b" stroke-width="1.6" stroke-linejoin="round"><path d="M735 147 L745 132 H767 L778 117 H807 L819 132 H844 Q858 132 858 147 V276 Q858 288 846 288 H745 Q735 288 735 278 V260 M735 160 V147"/><path d="M735 160 V260 M742 153 V267" stroke="#64748b"/><rect x="838" y="151" width="12" height="117" rx="5"/><path d="M847 168 V249 M780 124 H803 M750 132 V125 H763 V132"/><rect x="820" y="125" width="17" height="7" rx="2"/><path d="M751 279 H827" stroke="#94a3b8"/><circle cx="827" cy="143" r="3"/></g>';
  // Open wireframe barrel leaves the ray paths visible.
  out += `<g fill="none" stroke="#94a3b8" stroke-width="1.3" stroke-linejoin="round"><path d="M ${lens-17} ${axis-barrelHalf} H ${lens+23} L 735 153 M ${lens-17} ${axis+barrelHalf} H ${lens+23} L 735 267"/><rect x="${lens-23}" y="${axis-barrelHalf}" width="8" height="${2*barrelHalf}" rx="3"/><path d="M ${lens+15} ${axis-barrelHalf+3} V ${axis-barrelHalf+15} M ${lens+15} ${axis+barrelHalf-3} V ${axis+barrelHalf-15}"/></g>`;
  text(840,315,'相机机身（剖面）','#64748b','end',16);
  // Object distance increases to the left. Front DOF is near..focus;
  // rear DOF is focus..far. Keep fills behind rays and the focus marker.
  const depthLeft=20, depthRight=lens-10;
  const depthX=mm=>Math.max(depthLeft,Math.min(depthRight,ox(mm)));
  const nearX=depthX(near), focusDepthX=depthX(s);
  const farX=Number.isFinite(far)?depthX(far):depthLeft;
  const depthBand=(left,right,color)=>{
    out += `<rect x="${left}" y="105" width="${Math.max(0,right-left)}" height="225" fill="${color}" fill-opacity=".16"/>`;
  };
  if(hasDepth){
    depthBand(farX,focusDepthX,'#7752b8'); depthBand(focusDepthX,nearX,'#087f8c');
    line(nearX,105,nearX,330,'#087f8c','3 5');
    if(Number.isFinite(far)) line(farX,105,farX,330,'#7752b8','3 5');
  }
  text(24,696,Number.isFinite(s)?'前景深（青色） '+distance(near/1000)+' → '+distance(s/1000):'当前镜片位置没有有限物距的精确合焦平面','#087f8c');
  text(24,721,hasDepth?(Number.isFinite(s)?'后景深（紫色） '+distance(s/1000)+' → '+distance(far/1000):'可接受清晰区间：'+distance(near/1000)+' → '+distance(far/1000)):'当前没有满足阈值的清晰区间','#7752b8');
  out += `<path d="M ${sx} ${axis-sensorHalf} L ${lens} ${axis} L ${sx} ${axis+sensorHalf} Z" fill="#087f8c0b" stroke="#087f8c" stroke-dasharray="3 5"/>`;
  line(20,axis,855,axis,'#cbd5e1','5 6');
  // Focus plane and object-side focusing distance, using the object-side display scale.
  if(Number.isFinite(s)){
    const focusX=ox(s);
    line(focusX,100,focusX,340,'#a35a08','6 5');
    text(focusX,90,'合焦位置（推导）','#a35a08','middle');
    text(24,410,'物方合焦距离 = '+distance(s/1000)+'（到透镜）','#a35a08');
  } else text(24,410,v===f?'平行光合焦 · 对焦无穷远':'d < f：实物不能精确合焦到传感器','#a35a08');
  out += `<path d="M ${lens} ${axis-glassHalf} Q ${lens-34} ${axis} ${lens} ${axis+glassHalf} Q ${lens+34} ${axis} ${lens} ${axis-glassHalf}Z" fill="url(#lens-glass)" stroke="#168696" stroke-width="1.8"/><path d="M ${lens-3} ${axis-glassHalf+13} Q ${lens-24} ${axis} ${lens-3} ${axis+glassHalf-13}" fill="none" stroke="#ffffff" stroke-opacity=".45" stroke-width="1"/>`;
  line(lens,axis-glassHalf,lens,axis-radius,'#a35a08'); line(lens,axis+radius,lens,axis+glassHalf,'#a35a08');
  text(lens,112,'孔半径 r = '+(D/2).toFixed(2)+' mm','#a35a08','middle');
  line(ix(f),axis-7,ix(f),axis+7,'#a35a08');
  text(Math.min(850,ix(f)),axis+65,'F（后焦点）','#a35a08','end',16);
  const hits=[];
  const bundle=(object, image, height, col, dashed=false) => {
    // Cartesian height is positive upwards. Thin-lens transfer:
    // outgoing slope = (apertureHeight-height)/object - apertureHeight/f.
    // At the sensor: y = apertureHeight*(1-v/image) - v*height/object.
    const objectY=axis-height*.12, imageY=axis+image*height/object*yScale;
    for (const fraction of [-1,0,1]) {
      const a=fraction*D/2, y=axis-a*yScale;
      const sensorY=axis-(a*(1-v/image)-v*height/object)*yScale;
      line(ox(object),objectY,lens,y,col,dashed?'3 5':'');
      line(lens,y,sx,sensorY,col,dashed?'3 5':'');
      if (Number.isFinite(image)&&image>v) line(sx,sensorY,ix(image),imageY,col,'3 5');
    }
    circle(ox(object),objectY,4,col,col);
    if(image>0&&image<=v) circle(ix(image),imageY,3,col,col);
    hits.push({position:-v*height/object,blur:D*Math.abs(1-v/image),col});
  };
  out += '<g clip-path="url(#optical-area)">';
  // Mark the actual conjugate image plane, including the part before the sensor.
  if(realImage) line(ix(vu),100,ix(vu),330,'#7752b8','6 4');
  line(ox(u),axis-objectHeight*.12,ox(u),axis+objectHeight*.12,'#2563eb');
  bundle(u,vu,objectHeight,'#2563eb');
  bundle(u,vu,-objectHeight,'#c83268');
  out += '</g>';
  const delta=vu-v;
  const planeLabel=!Number.isFinite(vu)?'像在无穷远':vu<0?'物体在焦内，形成虚像':Math.abs(delta)<1e-7?'成像面在传感器上':delta<0?'成像面在传感器前':'成像面在传感器后';
  text(24,52,planeLabel+' | 像距 v = '+vu.toFixed(3)+' mm | 偏移 '+Math.abs(delta).toFixed(3)+' mm','#7752b8');
  out += `<rect x="${sx-4}" y="${axis-sensorHalf}" width="8" height="${2*sensorHalf}" rx="3" fill="#263445"/>`;
  for(const hit of hits) {
    const y=axis-hit.position*yScale;
    const lo=Math.max(axis-sensorHalf,y-hit.blur*yScale/2);
    const hi=Math.min(axis+sensorHalf,y+hit.blur*yScale/2);
    if(lo<=hi) {
      line(sx,lo,sx,hi,hit.col);
      if(Math.abs(hit.position)<=sensorWidth/2) circle(sx,y,2,hit.col,hit.col);
    }
  }
  line(sx+22,axis-sensorHalf,sx+22,axis+sensorHalf,'#087f8c');
  line(sx+17,axis-sensorHalf,sx+27,axis-sensorHalf,'#087f8c');
  line(sx+17,axis+sensorHalf,sx+27,axis+sensorHalf,'#087f8c');
  text(sx-12,axis-sensorHalf-12,sensorWidth.toFixed(1)+' mm','#087f8c','end');
  text(sx,80,'传感器','#263445','middle');
  text(ox(u),355,'观察物点 '+distance(u/1000),'#2563eb');
  text(24,385,'物距 u = '+distance(u/1000)+' | 距传感器 L = '+distance(L/1000),'#2563eb');
  line(lens,420,sx,420,'#586779');
  text((lens+sx)/2,442,'镜片间距 d = '+v.toFixed(3)+' mm','#263445','middle');
  text(680,365,'焦距 f = '+f+' mm');
  text(680,390,'水平视角 '+(2*Math.atan(+$('sensor').value/(2*v))*180/Math.PI).toFixed(1)+'°');
  // Common nonlinear magnification preserves the b <= c comparison at every setting.
  const spot = mm => 70*Math.log1p(mm/.02)/Math.log1p(20/.02);
  out += '<rect x="20" y="465" width="860" height="210" rx="12" fill="#ffffff"/>';
  // A labelled, magnified inset makes small focus offsets visible without moving the sensor.
  const insetX=730, insetY=565, offset=95*Math.tanh(delta/2);
  text(730,510,'成像面位置放大','#7752b8','middle');
  line(625,insetY,845,insetY,'#94a3b8');
  line(insetX,530,insetX,610,'#263445');
  if(realImage) line(insetX+offset,535,insetX+offset,605,'#7752b8','4 3');
  else text(730,585,Number.isFinite(vu)?'无实像':'像在无穷远','#7752b8','middle');
  text(645,630,'前','#475569','middle');
  text(730,630,'传感器','#263445','middle');
  text(825,630,'后','#475569','middle');

  text(42,490,'传感器上的光斑（非线性放大）');
  circle(145,575,spot(b),'#2563eb','#2563eb25');
  circle(145,575,spot(c),'#a35a08','none','4 3');
  if (b < 1e-8) circle(145,575,1,'#2563eb','#2563eb');
  text(260,535,'光斑直径: '+(b*1000).toFixed(1)+' μm','#2563eb');
  text(260,565,'容许弥散圆: '+(c*1000).toFixed(0)+' μm','#a35a08');
  text(260,595,b<=c?'清晰 · b ≤ c':'模糊 · b > c',b<=c?'#087f8c':'#c83268');
  text(145,622,b<=c?'清晰':'模糊',b<=c?'#087f8c':'#c83268','middle',22);
  text(260,623,'像高: '+(-v*objectHeight/u).toFixed(2)+' mm'+(v*objectHeight/u>sensorWidth/2?' (超出画幅)':''));
  text(42,652,'');
  const svg=$('diagram'); svg.setAttribute('viewBox','0 0 900 460'); svg.innerHTML=out;
}
const explanations={
 subject:'移动了物体：相机和镜片不动，实际成像面与光斑随物距改变。',
 f:'改变了透镜焦距：镜片位置、透光孔半径不变；后焦点与成像面移动。',
 s:'移动了镜片：传感器和物体位置不变；镜片间距 d 与物距 u 同时改变。',
 ap:'改变了孔半径：光束变宽或变窄；汇聚位置不变，失焦光斑大小改变。',
 c:'改变了清晰标准：光线与实际光斑不变，清晰判断及景深范围改变。',
 sensor:'改变了画幅宽度：可记录的范围改变，光线的汇聚位置不变。',
 height:'改变了物体高度：倒像位置改变，合焦所需间距不变。'};
function changed(id){
 if(id==='f'&&$('zoom-refocus').checked){focusNow();return;}
 $('effect').textContent=explanations[id];
}
function focusNow(){
 notice.value='';
 const L=+$('subject').value*1000,f=+$('f').value;
 const discriminant=L*L-4*f*L;
 if(discriminant<0){notice.value='无法合焦：物体距离需满足 L ≥ 4f。';return;}
 const d=2*f*L/(L+Math.sqrt(discriminant));
 if(d<+$('s').min||d>+$('s').max){notice.value='无法合焦：需要镜片间距 '+d.toFixed(3)+' mm，超出行程。';return;}
 // Use exact state for the button; the range step is only the manual increment.
 $('s').value=d;
 $('effect').textContent='仅移动了镜片，保持物体、焦距和孔径不变。实际成像面已落到传感器上。';
}

function updateParameter(id, event) {
  notice.value='';
  const value = Number(event.target.value)
  if (!Number.isFinite(value) || event.target.value === '') {
    event.target.value = parameters[id]
    return
  }
  const bounds = limits[id]
  parameters[id] = bounds ? Math.max(bounds.min, Math.min(bounds.max, value)) : value
  event.target.value = parameters[id]
  changed(id)
}
function changeZoom(event) { parameters['preview-zoom'] = Number(event.target.value) }
function changeRefocus(event) {
  parameters['zoom-refocus'] = event.target.checked
  if (event.target.checked) focusNow()
}
function setFocalLength(value) { parameters.f = value; focusNow() }
function setScene(scene) {
  Object.assign(parameters, { f:50, ap:6.25, c:.03, sensor:36, height:300, subject:3 })
  focusNow()
  if (scene === 'before') parameters.subject = 6
  if (scene === 'after') parameters.subject = 1.5
  labels.effect = scene === 'reset'
    ? '清晰起点：逐个调节参数，观察哪些量随之改变。'
    : '相机设置不变，只移动物体；观察成像面与传感器的位置。'
}
function navigate(id) {
  const target = root.value?.querySelector(`[id="${domId(id)}"]`)
  target?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
}
focusNow()
labels.effect = '从清晰状态开始：先移动物体，再点击“移动镜片合焦”。'
render()
watch(parameters, render, { deep: true, flush: 'pre' })
// All state belongs to this setup instance; Vue disposes the watcher when unmounted.
</script>

<template>
<section ref="root" class="camera-optics vp-raw" :aria-label="props.title">



<section class="grid">
<aside class="card panel">
<div class="panel-heading"><h2>参数</h2><label class="zoom-option">
<input type="checkbox" :id="domId('zoom-refocus')" :checked="parameters['zoom-refocus']" @change="changeRefocus">变焦后自动合焦</label></div>
<div class="ctrl"><div class="row"><label :for="domId('subject')">物体位置 L</label><div class="control-value"><input type="number" aria-label="① 移动物体 · 距传感器 L精确数值" data-number="subject" min="0.1" max="30" step="0.01" :value="Number(parameters['subject'].toFixed(6))" @change="updateParameter('subject', $event)"><span>m</span></div></div><input :id="domId('subject')" type="range" min="0.1" max="30" step="0.01" :value="parameters['subject']" @input="updateParameter('subject', $event)"></div>
<div class="ctrl"><div class="row"><label :for="domId('f')">焦距 f</label><div class="control-value"><input type="number" aria-label="② 改变透镜焦距 f精确数值" data-number="f" min="14" max="200" step="1" :value="Number(parameters['f'].toFixed(6))" @change="updateParameter('f', $event)"><span>mm</span></div></div><input :id="domId('f')" type="range" min="14" max="200" step="1" :value="parameters['f']" @input="updateParameter('f', $event)"></div>
<div class="ctrl"><div class="row"><label :for="domId('s')">镜片间距 d</label><div class="control-value"><input type="number" aria-label="③ 移动镜片 · 距传感器 d精确数值" data-number="s" min="10" max="260" step="any" :value="Number(parameters['s'].toFixed(6))" @change="updateParameter('s', $event)"><span>mm</span></div></div><input :id="domId('s')" type="range" min="10" max="260" step="any" :value="parameters['s']" @input="updateParameter('s', $event)"></div>
<div class="ctrl"><div class="row"><label :for="domId('ap')">孔半径 r</label><div class="control-value"><input type="number" aria-label="④ 改变透光孔半径 r精确数值" data-number="ap" min="0.5" max="25" step="0.1" :value="Number(parameters['ap'].toFixed(6))" @change="updateParameter('ap', $event)"><span>mm</span></div></div><input :id="domId('ap')" type="range" min="0.5" max="25" step="0.1" :value="parameters['ap']" @input="updateParameter('ap', $event)"></div>
<div class="ctrl"><div class="row"><label :for="domId('c')">容许弥散圆 c</label><div class="control-value"><input type="number" aria-label="清晰判断阈值 · 容许弥散圆精确数值" data-number="c" min="0.005" max="0.05" step="0.001" :value="Number(parameters['c'].toFixed(6))" @change="updateParameter('c', $event)"><span>mm</span></div></div><input :id="domId('c')" type="range" min="0.005" max="0.05" step="0.001" :value="parameters['c']" @input="updateParameter('c', $event)"></div>
<div class="ctrl"><div class="row"><label :for="domId('sensor')">传感器宽度</label><div class="control-value"><input type="number" aria-label="传感器宽度精确数值" data-number="sensor" min="13.2" max="36" step="0.1" :value="Number(parameters['sensor'].toFixed(6))" @change="updateParameter('sensor', $event)"><span>mm</span></div></div><input :id="domId('sensor')" type="range" min="13.2" max="36" step="0.1" :value="parameters['sensor']" @input="updateParameter('sensor', $event)"></div>
<div class="ctrl"><div class="row"><label :for="domId('height')">物体半高</label><div class="control-value"><input type="number" aria-label="物体半高精确数值" data-number="height" min="0" max="800" step="10" :value="Number(parameters['height'].toFixed(6))" @change="updateParameter('height', $event)"><span>mm</span></div></div><input :id="domId('height')" type="range" min="0" max="800" step="10" :value="parameters['height']" @input="updateParameter('height', $event)"></div>
<div class="actions parameter-actions">
<button :id="domId('focus-now')" type="button" @click="focusNow">自动合焦</button>
<button type="button" @click="setScene('before')">像在传感器前</button>
<button type="button" @click="setScene('after')">像在传感器后</button>
<button type="button" @click="setScene('reset')">重置</button>
</div>
<p v-if="notice" class="notice" role="status">{{ notice }}</p>
<div class="metrics">
<div class="metric">
<small>光圈值</small>
<b :id="domId('diam')" :style="textStyles['diam']" v-text="labels['diam']">
</b>
</div>
<div class="metric">
<small>物距 u（到透镜）</small>
<b :id="domId('hyperf')" :style="textStyles['hyperf']" v-text="labels['hyperf']">
</b>
</div>
<div class="metric">
<small>景深近界（到透镜）</small>
<b :id="domId('near')" :style="textStyles['near']" v-text="labels['near']">
</b>
</div>
<div class="metric">
<small>景深远界（到透镜）</small>
<b :id="domId('far')" :style="textStyles['far']" v-text="labels['far']">
</b>
</div>
<div class="metric wide">
<small>景深总长</small>
<b :id="domId('dof')" :style="textStyles['dof']" v-text="labels['dof']">
</b>
</div>
</div>
</aside>

<article class="card diagram">

<div class="ray-toolbar">
<h2 :id="domId('ray-area')">光路</h2>
<strong class="focus-badge" :id="domId('status')" :style="textStyles['status']" v-text="labels['status']" role="status"></strong>
</div>

<svg :id="domId('diagram')" viewBox="0 0 900 470" aria-label="动态光路图" v-html="graphics['diagram'] || ''" v-bind="attributes['diagram']">
</svg>
</article>

</section>
<section class="optical-details" aria-label="光斑与景深读数">
<svg viewBox="0 465 900 275" role="img" aria-label="光斑、成像位置与景深" v-html="detailGraphics"></svg>
</section>
<section class="view-preview" :id="domId('view-top')">
<h3>取景预览</h3>

<div class="actions">
<button type="button" @click="setFocalLength(35)">35 mm 合焦</button>
<button type="button" @click="setFocalLength(85)">85 mm 合焦</button>
</div>
<div class="preview-verdict">
<strong :id="domId('preview-status')" :style="textStyles['preview-status']" v-text="labels['preview-status']">
</strong>
<label> 检查倍率 <select :id="domId('preview-zoom')" :value="parameters['preview-zoom']" @change="changeZoom">
<option value="1">1x 整幅</option>
<option value="16">16x 局部</option>
<option value="32">32x 局部</option>
</select>
</label>
</div>
<div class="preview-grid">
<div>
<h4>传感器画面</h4>
<svg :id="domId('sensor-preview')" viewBox="0 0 400 250" v-html="graphics['sensor-preview'] || ''" v-bind="attributes['sensor-preview']">
</svg>
<p class="preview-data" :id="domId('sensor-preview-info')" :style="textStyles['sensor-preview-info']" v-text="labels['sensor-preview-info']">
</p>
</div>
<div>
<h4>理想合焦参考</h4>
<svg :id="domId('ideal-preview')" viewBox="0 0 400 250" v-html="graphics['ideal-preview'] || ''" v-bind="attributes['ideal-preview']">
</svg>
<p class="preview-data" :id="domId('ideal-preview-info')" :style="textStyles['ideal-preview-info']" v-text="labels['ideal-preview-info']">
</p>
</div>
</div>
</section>


</section>
</template>

<style scoped>
.camera-optics { container-type:inline-size; margin:24px 0; padding:12px; color:#263445; background:#fff; border:1px solid #dce3eb; border-radius:12px; font:14px/1.6 "Segoe UI","Microsoft YaHei",sans-serif; color-scheme:light; }
.camera-optics * { box-sizing:border-box; }
.component-title { margin:0 0 8px; font-size:18px; font-weight:600; }
.component-help { margin:0 0 12px; font-size:12px; color:#586779; }
.grid { display:block; height:auto; }
.card { min-width:0; border:1px solid #dce3eb; border-radius:10px; background:#fff; }
.diagram,.panel { height:auto; max-height:none; overflow:visible; padding:12px; }
.panel{display:grid;grid-template-columns:1fr 1fr;gap:8px 20px;margin-bottom:14px}.panel>h2,.panel>.metrics{grid-column:1/-1}.diagram{border:0;padding:0}
h2,h3,h4,p { margin:0 0 10px; border:0; }
h2 {font-size:17px} h3{font-size:16px} h4{font-size:13px}
button,select,input {font:inherit}
button {cursor:pointer;background:#eff6ff;color:#1e40af;border:1px solid #cbd5e1;border-radius:6px;padding:6px 9px;font-size:12px;line-height:1.5}
button:hover {background:#e0edff;border-color:#2563eb}
button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid #2563eb;outline-offset:2px}
.workspace-nav{position:static;background:#fffffff5;display:flex;gap:6px;flex-wrap:wrap;padding:8px 0;margin-bottom:12px;border-bottom:1px solid #dce3eb}
.workspace-nav span{display:none}
.ctrl{padding:10px 0;border-top:1px solid #e2e8f0}.ctrl:focus-within{background:#f4f8ff}
.row{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px}.row label{font-size:13px;font-weight:600}.row small{font-size:11px;color:#586779;flex:1}
.val{color:#087f8c;white-space:nowrap;font-size:12px;font-variant-numeric:tabular-nums}
input[type=range]{display:block;width:100%;accent-color:#2563eb;margin:8px 0}
input[type=number]{width:98px;min-width:0;padding:4px 6px;border:1px solid #cbd5e1;background:#fff;color:#263445;border-radius:5px}
.panel>h2{position:static;background:#fff;padding:8px 0}
.actions{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}.zoom-option{display:flex;gap:8px;align-items:center;font-size:12px}
.view-preview,.depth-panel{margin:0 0 14px;padding:12px;border:1px solid #dce3eb;border-radius:10px;background:#fff}
.view-preview p,.foot,.lower p{font-size:12px;line-height:1.7;color:#526174}
.preview-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.preview-grid svg{display:block;width:100%;height:auto;background:#f8fafc;border-radius:6px}
.preview-grid p{font-size:11px;margin-top:6px}.preview-data{color:#087f8c!important;font-variant-numeric:tabular-nums}
.preview-verdict{background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:9px;margin:10px 0;font-size:12px}.preview-verdict strong{display:block}.preview-verdict label{display:block;margin:5px 0}.preview-verdict small{color:#526174}
select{background:#fff;color:#263445;border:1px solid #cbd5e1;border-radius:5px;padding:4px}
.live{padding:12px;background:#f0faf9;border:1px solid #087f8c40;border-radius:10px;margin:12px 0}.live p{font-size:12px;margin:5px 0}.live strong{color:#087f8c}
.depth-heading{display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;font-size:12px;margin-bottom:8px}.depth-cards{display:grid;grid-template-columns:1fr 1fr;gap:8px}.depth-cell{padding:10px;border-top:3px solid;border-radius:6px;font-size:12px}.depth-cell.front{color:#087f8c;background:#087f8c0f}.depth-cell.rear{color:#7752b8;background:#7752b80f}.depth-cell b{display:block;font-size:22px}.depth-cell small{display:block;color:#475569}.depth-panel p{font-size:12px;color:#586779;margin:8px 0 0}
.diagram>svg{display:block;width:100%;height:auto;background:#fff}.metrics{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}.metric{padding:8px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px}.metric small{display:block;font-size:11px;color:#586779}.metric b{font-size:16px}.wide{grid-column:1/-1}
.lower{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:14px 0}.lower .card{padding:10px}.lower h3{font-size:13px}
:deep(svg text){font-family:"Segoe UI","Microsoft YaHei",sans-serif}
@container(max-width:760px){.grid{display:block}.panel{grid-template-columns:1fr 1fr}.diagram,.panel{padding:8px}.workspace-nav{top:-8px}.panel>h2{top:-8px}.view-preview{padding:8px}.preview-grid p{font-size:10px}.depth-cell b{font-size:18px}.lower{grid-template-columns:1fr}}
@media print{.grid{display:block;height:auto}.diagram,.panel{overflow:visible}.workspace-nav{position:static}.actions{display:none}}
@container(max-width:520px){.panel{grid-template-columns:1fr}.preview-grid,.depth-cards{grid-template-columns:1fr}}

/* Compact controls; all sections remain expanded in the article flow. */
.component-title{font-size:17px;margin-bottom:8px}.panel-heading{grid-column:1/-1;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.panel-heading h2{font-size:14px;margin:0}.panel{gap:6px 18px;padding:12px;background:#f8fafc;border:1px solid #e2e8f0}.ctrl{padding:8px 0;border:0}.row{margin:0}.row label{font-size:12px}.control-value{display:flex;align-items:center;gap:5px}.control-value input{width:88px;text-align:right;font-variant-numeric:tabular-nums}.control-value span{width:24px;color:#64748b;font-size:11px}.metrics{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:0}.metric{padding:6px 8px;background:#fff}.metric.wide{grid-column:auto}.metric b{font-size:14px}.view-preview{border:0;padding:0;margin:18px 0}.view-preview h3{font-size:15px}.preview-verdict{display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 10px}.preview-verdict label{margin:0}.preview-grid h4{font-size:12px}.preview-grid p{font-size:11px}.live{padding:8px 10px;margin:8px 0}.live p{margin:3px 0}.depth-panel{padding:10px;margin:12px 0}.depth-cell{padding:8px}.depth-cell b{font-size:19px}.actions{margin:8px 0}.notice{font-size:12px;color:#b42318;background:#fff1f0;padding:8px 10px;border-radius:6px}.zoom-option{font-size:12px}.diagram{padding:0}.component-help{display:none}
@container(max-width:520px){.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.panel{padding:10px}.preview-grid{grid-template-columns:1fr 1fr}.preview-grid h4{font-size:11px}.preview-data{line-height:1.6}}

.depth-heading{font-size:14px}.depth-cell{font-size:14px}.depth-cell small{font-size:13px;line-height:1.7}.depth-cell b{font-size:24px}.depth-panel p{font-size:14px}.preview-grid h4{font-size:14px}.preview-grid .preview-data{font-size:13px;line-height:1.6}

/* Main workspace stays in normal document flow, without nested scrolling. */
.grid{display:grid;grid-template-columns:230px minmax(0,1fr);align-items:start;gap:12px;height:auto}
.panel{display:grid;grid-template-columns:1fr;gap:2px;padding:9px;margin:0}
.panel-heading{display:block;margin-bottom:6px}.panel-heading h2{margin-bottom:4px}.zoom-option{font-size:11px;gap:5px}
.ctrl{padding:4px 0}.row label{font-size:12px;white-space:nowrap}.control-value{gap:3px}.control-value input{width:72px;padding:2px 4px;font-size:12px}.control-value span{width:20px;font-size:10px}
input[type=range]{margin:5px 0;height:16px}.metrics{grid-template-columns:1fr 1fr;gap:4px;margin-top:5px}.metric{padding:4px 6px}.metric small{font-size:10px}.metric b{font-size:12px}
.diagram{padding:0;min-width:0}.diagram>h2{font-size:14px;margin:0 0 5px}.live{padding:6px 8px;margin:5px 0}.live strong{font-size:12px}.live p{font-size:11px;line-height:1.5}
.optical-details{margin:8px 0 14px;padding:0;border:1px solid #e2e8f0;border-radius:8px;background:#fff}.optical-details svg{display:block;width:100%;height:auto}
.view-preview{padding:12px 0 0;margin:10px 0 0;border-top:1px solid #e2e8f0;border-radius:0}.component-title{margin-bottom:6px}.actions{gap:5px;margin:6px 0}button{padding:5px 8px}
@container(max-width:940px){.grid{grid-template-columns:1fr;gap:10px}.panel{grid-template-columns:repeat(3,minmax(0,1fr));gap:3px 12px}.panel-heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:0}.panel-heading h2{margin:0}.panel>.metrics{grid-template-columns:repeat(5,minmax(0,1fr));margin-top:3px}.row label{font-size:11px}.control-value input{width:64px}.control-value span{width:18px}.metric small{font-size:10px}}
@container(max-width:640px){.panel{grid-template-columns:1fr 1fr;gap:3px 10px}.panel>.metrics{grid-template-columns:repeat(3,minmax(0,1fr))}.preview-grid{grid-template-columns:1fr 1fr}.row label{font-size:12px}.control-value input{width:68px}.preview-grid h4{font-size:12px}.preview-grid .preview-data{font-size:11px}}
@container(max-width:380px){.panel{grid-template-columns:1fr}.panel>.metrics{grid-template-columns:1fr 1fr}.preview-grid{grid-template-columns:1fr}}

/* Align the parameter heading and checkbox without theme heading margins. */
.panel .panel-heading{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:4px 12px;margin:0;padding:0;min-height:24px}
.panel .panel-heading h2{position:static;margin:0;padding:0;border:0;line-height:24px;font-size:14px}
.panel .panel-heading .zoom-option{display:inline-flex;align-items:center;gap:6px;margin:0;padding:0;line-height:24px;font-size:12px}
.panel .panel-heading input[type=checkbox]{display:block;flex:0 0 auto;width:14px;height:14px;margin:0;padding:0}
.panel{padding-top:8px}

.panel .parameter-actions{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 6px;padding:0}.panel>.notice{grid-column:1/-1;margin:0 0 6px}.camera-optics{padding-top:10px}

.ray-toolbar{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 6px}.ray-toolbar h2{font-size:14px;line-height:1.5;margin:0;padding:0;border:0;flex-shrink:0}.focus-badge{margin-left:auto;text-align:right;font-size:12px;font-weight:600;line-height:1.5;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:5px 8px}
</style>
