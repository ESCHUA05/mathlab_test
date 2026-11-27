import {lin,harmonics,harmonicValue} from './math.mjs';
import {icon,esc,fmt,defaultCamera} from './plot.mjs';
import {parameterPanel,playback,warning} from './controls.mjs';
import {vectors,matrix,eigenvectors,determinants} from './linear.mjs';
import {superposition,fourierSeries,transform,filtering,continuousConvolution,discreteConvolution} from './signals.mjs';
import {derivatives,taylorTopic,gradient,integral} from './analysis.mjs';
import {functionSandbox,matrixSandbox,signalSandbox} from './sandbox.mjs';

const modules=[
  {id:'linear',icon:'matrix',title:'Linear Algebra',desc:'Vectors, geometry and the behavior of linear maps.',entries:{
    vectors,matrix,eigenvectors,determinants
  }},
  {id:'signals',icon:'wave',title:'Signals & Systems',desc:'Waveforms, frequency content, filters and convolution.',entries:{
    superposition,'fourier-series':fourierSeries,'fourier-transform':transform,filtering,
    'continuous-convolution':continuousConvolution,'discrete-convolution':discreteConvolution
  }},
  {id:'analysis',icon:'curve',title:'Mathematical Analysis',desc:'Local slopes, polynomial approximations and accumulation.',entries:{
    derivatives,taylor:taylorTopic,gradient,integral
  }},
  {id:'sandbox',icon:'lab',title:'Mathematics Sandbox',desc:'Bring your own functions, matrices and signals.',entries:{
    'function-sandbox':functionSandbox,'matrix-sandbox':matrixSandbox,'signal-sandbox':signalSandbox
  }}
];
const topics=Object.fromEntries(modules.flatMap(m=>Object.entries(m.entries).map(([id,topic])=>[id,{...topic,id,module:m}])));
const root=document.querySelector('#app');
const match=window.matchMedia('(prefers-color-scheme: dark)');
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
const storage={
  read(key,fallback){
    try {const raw=localStorage.getItem('mathlab.v1.'+key);return raw!==null?JSON.parse(raw):fallback;}
    catch{return fallback;}
  },
  save(key,value){try{localStorage.setItem('mathlab.v1.'+key,JSON.stringify(value));}catch{}}
};
const saved={};
const views={}, cameras={}, plotMeta={};
const ctx={views,cameras,plotMeta};
const navOpen=new Set(['linear','signals','analysis','sandbox']);
let topic, state, preset='', speed=1, theme=storage.read('theme',match.matches?'dark':'light');
let sidebarHidden=false, sidebarMobile=false, mobileParams=false, focus=false;
let frame=0, lastTime=0, carried=0, plotFrame=0, drag=null;
let currentControlSignature='', currentPlaybackSignature='';
const get=selector=>root.querySelector(selector);
const bound=(v,a,b)=>Math.min(b,Math.max(a,v));
const removeKeys=map=>Object.keys(map).forEach(key=>delete map[key]);
const applyTheme=()=>{document.documentElement.dataset.theme=theme==='dark'?'dark':'light';};
applyTheme();

const homeLink=()=>`<a class="nav-link" href="#overview" ${!topic?'aria-current="page"':''}>${icon('home')} Overview</a>`;
const navItem=(id,t)=>`<a class="nav-link" href="#${id}" ${topic?.id===id?'aria-current="page"':''}>${esc(t.nav)}</a>`;
function sidebar(){
  return `<aside class="side" aria-label="MathLab navigation"><a class="brand" href="#overview"><img src="./mark.svg" alt="">MathLab</a><nav aria-label="Experiments">${homeLink()}${modules.map(m=>
    `<details class="nav-group" data-module="${m.id}" ${navOpen.has(m.id)?'open':''}><summary>${icon(m.icon)} ${esc(m.title)}<span class="chevron">${icon('down')}</span></summary><div class="nav-topics">${Object.entries(m.entries).map(([id,t])=>navItem(id,t)).join('')}</div></details>`).join('')}</nav><div class="side-foot">${themeButton()}</div></aside>`;
}
function themeButton(){
  return `<button class="theme-button" data-action="theme" aria-label="Switch to ${theme==='light'?'dark':'light'} mode">${icon(theme==='light'?'moon':'sun')} ${theme==='light'?'Dark mode':'Light mode'}</button>`;
}
function topbar(){
  return `<header class="top"><div class="top-left"><button class="icon-button" data-action="sidebar" aria-label="Toggle navigation" title="Toggle navigation">${icon('menu')}</button>
  <div class="crumb">${topic?`<a class="crumb-prefix" href="#overview">Overview</a><b>/</b><span class="crumb-prefix">${esc(topic.module.title)}</span><b>/</b><span>${esc(topic.nav)}</span>`:'<span>Overview</span>'}</div></div>
  <div class="top-actions"><button class="icon-button" data-action="theme" aria-label="Switch color theme" title="Switch color theme">${icon(theme==='light'?'moon':'sun')}</button>
  ${topic?`<button class="btn mobile-params" data-action="mobile-params" aria-label="Toggle parameters" aria-expanded="${mobileParams}">${icon('sliders')}<span class="text">Parameters</span></button><button class="btn" data-action="focus" aria-pressed="${focus}" aria-label="Focus mode" title="Focus mode">${icon('focus')}<span class="text">Focus</span></button>`:''}</div></header>`;
}
function heroGraph(){
  const hs=harmonics('Square',5,1), w=520,h=320;
  const wave=lin(-.96,1.33,740).map((t,i)=>`${i===0?'M':'L'}${(i/(739)*490+12).toFixed(1)} ${(161-65*hs.reduce((sum,v)=>sum+harmonicValue(v,t),0)).toFixed(1)}`).join(' ');
  const steps=[[-.96,1],[-.5,1],[-.5,-1],[0,-1],[0,1],[.5,1],[.5,-1],[1,-1],[1,1],[1.33,1]];
  const target=steps.map(([x,y],i)=>`${i===0?'M':'L'}${(12+(x+.96)/2.29*490).toFixed(2)} ${161-y*65}`).join(' ');
  const grid=Array.from({length:12},(_,i)=>`M${14+i*44} 24v272`).join(' ')+' '+Array.from({length:7},(_,i)=>`M14 ${29+i*44}h488`).join(' ');
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Square wave and its five-term Fourier approximation"><path d="${grid}" fill="none" stroke="#34466c" stroke-width="1" opacity=".59"/><path d="M14 161h488" fill="none" stroke="#607398" opacity=".55"/><path d="${target}" fill="none" stroke="#8eacff" stroke-width="2" stroke-dasharray="5 6" opacity=".75"/><path d="${wave}" fill="none" stroke="#69e1c4" stroke-width="2.6"/><circle cx="162" cy="29" r="3" fill="#8eacff"/><text x="173" y="33" fill="#c6d5f6" font-size="13">Square wave</text><circle cx="290" cy="29" r="3" fill="#69e1c4"/><text x="301" y="33" fill="#c6d5f6" font-size="13">5-term approximation</text></svg>`;
}
function mini(m){
  const pictures={
    linear:'<path d="M15 46V13m0 33h86M15 46l59-25m0 0-12 1m12-1-8 8"/><path d="M15 46 48 14l35 6-33 32z" stroke-dasharray="3 4" opacity=".57"/>',
    signals:'<path d="M11 37h94" opacity=".3"/><path d="M12 37c9 0 9-22 18-22s9 43 20 43 10-42 20-42 10 21 21 21h12"/>',
    analysis:'<path d="M14 54V13m0 41h88" opacity=".35"/><path d="M18 50c25 0 32-13 44-23s22-11 37-12"/><path d="m27 61 64-51" stroke-dasharray="3 4" opacity=".6"/><circle cx="59" cy="35" r="3" fill="currentColor"/>',
    sandbox:'<path d="M15 20h88M15 35h88M15 50h88" opacity=".52"/><circle cx="45" cy="20" r="5" fill="var(--soft)"/><circle cx="77" cy="35" r="5" fill="var(--soft)"/><circle cx="57" cy="50" r="5" fill="var(--soft)"/>'
  };
  const c={linear:'blue',signals:'purple',analysis:'green',sandbox:'orange'};
  return `<svg class="mini" viewBox="0 0 118 70" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" style="color:var(--${c[m.id]})" aria-hidden="true">${pictures[m.id]}</svg>`;
}
function dashboard(){
  return `<div class="hero"><div class="hero-copy"><h1>MathLab</h1><p>Interactive engineering mathematics. Explore signals, visualize linear maps and see calculus in action.</p><a class="btn hero-action" href="#fourier-series">${icon('wave')} Explore Fourier series</a></div><div class="hero-graph">${heroGraph()}</div></div>
  <h2 class="section-head">Explore by topic</h2><div class="module-grid">${modules.map(m=>`<section class="module-card card"><div><h3>${esc(m.title)}</h3><p>${esc(m.desc)}</p></div>${mini(m)}<div class="module-links">${Object.entries(m.entries).map(([id,t])=>`<a href="#${id}">${esc(t.nav)}</a>`).join('')}</div></section>`).join('')}</div>`;
}
const helpTitles=['Mathematical intuition','Mathematical definition','What to observe','Electrical engineering application'];
function topicMarkup(){
  return `<header class="page-head"><h1>${esc(topic.title)}</h1><p>${esc(topic.description)}</p></header><div class="experiment"><div class="plots"><div id="playback"></div><div id="plot-content"></div></div>
  <aside class="params card ${mobileParams?'mobile-open':''}" aria-label="Experiment parameters"></aside></div><div class="help-grid">${topic.help.map((p,i)=>`<details class="card educate" ${i===0?'open':''}><summary>${helpTitles[i]}<span class="chevron">${icon('down')}</span></summary><p>${esc(p)}</p></details>`).join('')}</div>`;
}
function renderShell(){
  root.innerHTML=`<div class="shell ${sidebarHidden?'sidebar-hidden':''} ${sidebarMobile?'sidebar-mobile':''} ${focus?'focus':''}">${sidebar()}<div>${topbar()}<main class="layout-body" id="main" tabindex="-1">${topic?topicMarkup():dashboard()}</main></div></div>`;
  if(topic){
    currentControlSignature='';
    currentPlaybackSignature='';
    renderParams(true);
    refreshPlayback(true);
    draw();
  }
}
function draw(){
  if(!topic||!get('#plot-content'))return;
  try{
    get('#plot-content').innerHTML=topic.render(ctx,state);
  }catch(error){
    console.error('MathLab could not render '+topic.id,error);
    get('#plot-content').innerHTML=warning('This experiment could not draw its current configuration. Reset the parameters to try again.');
  }
}
function queuePlot(){
  if(plotFrame)return;
  plotFrame=requestAnimationFrame(()=>{plotFrame=0;draw();});
}
function makeState(t,existing){
  const target={...t.defaults};
  if(existing&&typeof existing==='object')for(const [k,v] of Object.entries(target)){
    if(Object.hasOwn(existing,k)&&typeof existing[k]===typeof v&&(typeof v!=='number'||Number.isFinite(existing[k])))target[k]=existing[k];
  }
  return target;
}
function persist(){
  if(!topic)return;
  saved[topic.id]={...state};
  if(topic.module.id==='sandbox')storage.save(topic.id,state);
}
function navigate(){
  stop();
  if(plotFrame) {cancelAnimationFrame(plotFrame);plotFrame=0;}
  const id=location.hash.slice(1);
  if(id==='main')return;
  const next=Object.hasOwn(topics,id)?topics[id]:null;
  if(next!==topic||!root.firstChild){
    topic=next;
    preset='';mobileParams=false;focus=false;
    removeKeys(views);removeKeys(cameras);removeKeys(plotMeta);
    if(topic){
      navOpen.add(topic.module.id);
      const previous=saved[topic.id]??(topic.module.id==='sandbox'?storage.read(topic.id,null):null);
      state=makeState(topic,previous);
      normalize();
    } else state=null;
  }
  sidebarMobile=false;
  document.title=topic?topic.nav+' · MathLab':'MathLab · Interactive Engineering Mathematics';
  renderShell();
  window.scrollTo(0,0);
}
function normalize(){
  const controls=topic.controls(state);
  const walk=all=>all.forEach(c=>{
    if(c.type==='group')walk(c.children);
    if(c.type==='number') {
      const v=bound(state[c.key],c.min,c.max);
      state[c.key]=c.step===1?Math.round(v):v;
    }
    if(c.type==='grid')for(const k of c.keys)state[k]=bound(state[k],c.min,c.max);
    if(c.type==='select'){
      const options=c.options.map(a=>Array.isArray(a)?a[0]:a);
      if(!options.includes(state[c.key]))state[c.key]=options.includes(topic.defaults[c.key])?topic.defaults[c.key]:options[0];
    }
  });
  walk(controls);
  const a=topic.animation?.(state);
  if(a)state[a.key]=bound(state[a.key],a.min,a.max);
}
function renderParams(force=false,source){
  const pane=get('.params');
  const signature=JSON.stringify(topic.controls(state));
  if(force||signature!==currentControlSignature) {
    const replaced=source?.closest('.params')===pane;
    const key=source?.dataset.key, type=source?.type;
    const active=replaced&&document.activeElement===source;
    pane.innerHTML=parameterPanel(topic,state,preset);
    currentControlSignature=signature;
    if(active&&key) {
      [...pane.querySelectorAll('[data-key]')].find(el=>el.dataset.key===key&&el.type===type)?.focus({preventScroll:true});
    }
  }else{
    for(const el of pane.querySelectorAll('[data-key]')){
      if(el===source)continue;
      const v=state[el.dataset.key];
      if(el.type==='checkbox')el.checked=v;
      else if(el.value!==String(v))el.value=v;
    }
    const el=get('#preset');
    if(el&&el.value!==preset)el.value=preset;
  }
}
function refreshPlayback(force=false){
  const box=get('#playback'), def=topic.animation?.(state);
  const signature=def?JSON.stringify([def.key,def.min,def.max,def.step]):'';
  if(force||signature!==currentPlaybackSignature){
    box.innerHTML=def?playback(def,state,speed):'';
    currentPlaybackSignature=signature;
  }
  if(!def)return;
  const input=get('[data-action=scrub]'), value=state[def.key];
  input.value=value;
  input.disabled=def.min===def.max;
  get('#timeline-output').textContent=def.format?.(value)??fmt(value);
  const button=get('[data-action=play]'), label=frame?'Pause':'Play';
  button.disabled=def.min===def.max;
  get('[data-action=step-back]').disabled=value<=def.min;
  get('[data-action=step-next]').disabled=value>=def.max;
  if(button.getAttribute('aria-label')!==label){
    button.setAttribute('aria-label',label);
    button.title=label;
    button.innerHTML=icon(frame?'pause':'play');
  }
}
function stop(){
  if(frame)cancelAnimationFrame(frame);
  frame=0;lastTime=0;carried=0;
  if(topic&&get('#playback'))refreshPlayback();
}
function timeline(value){
  const a=topic?.animation?.(state);
  if(!a)return;
  state[a.key]=value<=a.min+1e-8?a.min:value>=a.max-1e-8?a.max:Number(value.toFixed(8));
  renderParams();
  refreshPlayback();
  queuePlot();
  persist();
}
function play(time){
  const a=topic?.animation?.(state);
  if(!a){stop();return;}
  const v=state[a.key], end=a.reverse?a.min:a.max;
  const elapsed=lastTime?Math.min(100,time-lastTime):0;
  lastTime=time;
  carried+=elapsed*speed;
  const stepMs=Math.max(reduced.matches?200:36,(a.duration||6)*1000*a.step/(a.max-a.min||1));
  if(carried>=stepMs){
    const count=Math.floor(carried/stepMs);
    carried-=count*stepMs;
    timeline(a.reverse?Math.max(end,v-a.step*count):Math.min(end,v+a.step*count));
  }
  if(state[a.key]===end){stop();return;}
  frame=requestAnimationFrame(play);
}
function changeParameter(el){
  const key=el.dataset.key;
  if(!Object.hasOwn(state,key))return;
  const isNumber=el.type==='range'||el.type==='number';
  const value=el.type==='checkbox'?el.checked:isNumber?el.valueAsNumber:el.value;
  if(isNumber&&(!Number.isFinite(value)||value<Number(el.min)||value>Number(el.max)||(el.step==='1'&&!Number.isInteger(value)))){
    el.setAttribute('aria-invalid','true');
    const err=get('#input-error');
    err.hidden=false;
    err.textContent='Enter a '+(el.step==='1'?'whole number':'number')+' between '+fmt(+el.min)+' and '+fmt(+el.max)+'.';
    return;
  }
  if(isNumber){el.removeAttribute('aria-invalid');get('#input-error').hidden=true;}
  if(value===state[key])return;
  stop();
  preset='';
  state[key]=value;
  normalize();
  renderParams(false,el);
  refreshPlayback();
  queuePlot();
  persist();
}
function reset(name=''){
  stop();
  const values=Object.hasOwn(topic.presets||{},name)?topic.presets[name]:{};
  preset=name;
  state=makeState(topic,values);
  removeKeys(views);removeKeys(cameras);removeKeys(plotMeta);
  normalize();
  renderParams(true);
  (name?get('#preset'):get('.reset'))?.focus({preventScroll:true});
  refreshPlayback(true);
  draw();
  persist();
}
function updateShell(){
  const s=get('.shell');
  s.classList.toggle('sidebar-hidden',sidebarHidden);
  s.classList.toggle('sidebar-mobile',sidebarMobile);
  s.classList.toggle('focus',focus);
  get('.params')?.classList.toggle('mobile-open',mobileParams);
  get('[data-action=focus]')?.setAttribute('aria-pressed',focus);
  get('[data-action=mobile-params]')?.setAttribute('aria-expanded',mobileParams);
}
function chartAction(key,id){
  const is3d=!!root.querySelector('[data-orbit="'+id+'"]');
  const store=is3d?cameras:views;
  const v=store[id]??(is3d?{...defaultCamera}:{u:0,v:0,z:1});
  store[id]=v;
  if(key==='reset-plot')delete store[id];
  if(key==='zoom-in'||key==='zoom-out')v.z=bound(v.z*(key==='zoom-in'?1.25:.8),.25,15);
  if(key==='orbit-left')v.az-=.22;
  if(key==='orbit-up')v.el=bound(v.el+.16,-1.48,1.48);
  queuePlot();
}
root.addEventListener('click',event=>{
  const el=event.target.closest('button[data-action]');
  if(!el)return;
  const action=el.dataset.action;
  if(el.dataset.chart){chartAction(action,el.dataset.chart);return;}
  if(action==='theme'){
    theme=theme==='dark'?'light':'dark';
    applyTheme();storage.save('theme',theme);
    get('.side-foot').innerHTML=themeButton();
    const button=get('.top [data-action=theme]');
    button.innerHTML=icon(theme==='light'?'moon':'sun');
    if(el.closest('.top'))button.focus({preventScroll:true});
    else get('.side-foot [data-action=theme]').focus({preventScroll:true});
    return;
  }
  if(action==='sidebar'){
    if(focus)focus=false;
    if(window.innerWidth<=810)sidebarMobile=!sidebarMobile;
    else sidebarHidden=!sidebarHidden;
    updateShell();
    return;
  }
  if(action==='focus'){focus=!focus;sidebarMobile=false;updateShell();return;}
  if(action==='mobile-params'){focus=false;mobileParams=!mobileParams;updateShell();return;}
  if(!topic)return;
  if(action==='reset'){reset();return;}
  const def=topic.animation?.(state);
  if(!def)return;
  if(action==='play'){
    if(frame){stop();return;}
    if(state[def.key]===(def.reverse?def.min:def.max))timeline(def.reverse?def.max:def.min);
    frame=requestAnimationFrame(play);
    refreshPlayback();
    return;
  }
  stop();
  if(action==='restart')timeline(def.reverse?def.max:def.min);
  if(action==='step-next')timeline(state[def.key]+def.step);
  if(action==='step-back')timeline(state[def.key]-def.step);
});
root.addEventListener('input',event=>{
  const el=event.target;
  if(!topic||!(el instanceof HTMLInputElement))return;
  if(el.dataset.action==='scrub'){stop();timeline(el.valueAsNumber);return;}
  if(el.dataset.key)changeParameter(el);
});
root.addEventListener('change',event=>{
  const el=event.target;
  if(!topic||!(el instanceof HTMLSelectElement))return;
  if(el.dataset.action==='preset'){if(el.value)reset(el.value);else preset='';return;}
  if(el.dataset.action==='speed'){speed=Number(el.value);return;}
  if(el.dataset.key)changeParameter(el);
});
root.addEventListener('toggle',event=>{
  const el=event.target,key=el.dataset?.module;
  if(key&&!el.open)navOpen.delete(key);
  else if(key)navOpen.add(key);
},true);
root.addEventListener('pointerdown',event=>{
  if(event.button!==0)return;
  const el=event.target.closest('[data-pan],[data-orbit]');
  if(!el)return;
  const vectorIndex=event.target.dataset.vector, id=el.dataset.pan||el.dataset.orbit;
  const v=el.dataset.orbit?(cameras[id]??{...defaultCamera}):(views[id]??{u:0,v:0,z:1});
  const rect=el.getBoundingClientRect();
  drag={id, vectorIndex, orbit:!!el.dataset.orbit, rect, v:{...v}, m:plotMeta[id], left:event.clientX, top:event.clientY, pointer:event.pointerId};
  root.setPointerCapture(event.pointerId);
  el.classList.add('dragging');
  event.preventDefault();
});
root.addEventListener('pointermove',event=>{
  if(!drag||event.pointerId!==drag.pointer)return;
  const {id,vectorIndex,orbit,rect,v,m,left,top}=drag, dx=event.clientX-left,dy=event.clientY-top;
  if(orbit)cameras[id]={...v,az:v.az+dx*.012,el:bound(v.el+dy*.012,-1.48,1.48)};
  else if(vectorIndex!==undefined&&m){
    const x=(event.clientX-rect.left)*m.W/rect.width,y=(event.clientY-rect.top)*m.H/rect.height;
    const vx=m.xx[0]+(x-m.L)/(m.R-m.L)*(m.xx[1]-m.xx[0]), vy=m.yy[1]-(y-m.T)/(m.B-m.T)*(m.yy[1]-m.yy[0]);
    state['v'+vectorIndex+'0']=bound(Number(vx.toFixed(2)),-4,4);
    state['v'+vectorIndex+'1']=bound(Number(vy.toFixed(2)),-4,4);
    preset='';
    renderParams();
    persist();
  }else if(m){
    const ratioX=(m.xx[1]-m.xx[0])/(m.baseX[1]-m.baseX[0]),ratioY=(m.yy[1]-m.yy[0])/(m.baseY[1]-m.baseY[0]);
    views[id]={...v,u:bound(v.u-dx/rect.width*m.W/(m.R-m.L)*ratioX,-20,20),v:bound(v.v+dy/rect.height*m.H/(m.B-m.T)*ratioY,-20,20)};
  }
  queuePlot();
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(type,()=>{
  drag=null;get('.dragging')?.classList.remove('dragging');
});
root.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&(focus||sidebarMobile||mobileParams)){focus=false;sidebarMobile=false;mobileParams=false;updateShell();}
});
document.querySelector('.skip').addEventListener('click',event=>{
  event.preventDefault();get('#main')?.focus();
});
window.addEventListener('hashchange',navigate);
window.addEventListener('resize',()=>{if(topic)queuePlot();},{passive:true});
navigate();
