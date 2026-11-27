import {esc, fmt, icon} from './plot.mjs';

export const number = (key,label,min,max,step=.1)=>({type:'number',key,label,min,max,step});
export const select = (key,label,options)=>({type:'select',key,label,options});
export const toggle = (key,label)=>({type:'toggle',key,label});
export const field = (key,label,placeholder='')=>({type:'text',key,label,placeholder});
export const group = (label,children)=>({type:'group',label,children});
export const grid = (label,keys,columns,min=-5,max=5,step=.1,sliders=true)=>({type:'grid',label,keys,columns,min,max,step,sliders});
export const hint = label=>({type:'hint',label});
const optionList=(options,value)=>options.map(o=>{
  const [v,label]=Array.isArray(o)?o:[o,o];
  return `<option value="${esc(v)}" ${String(v)===String(value)?'selected':''}>${esc(label)}</option>`;
}).join('');
function render(c,s){
  const k=esc(c.key),label=esc(c.label),value=esc(s[c.key]);
  const bounds=`min="${c.min}" max="${c.max}" step="${c.step}"`;
  if(c.type==='group')return `<fieldset><legend>${label}</legend>${c.children.map(child=>render(child,s)).join('')}</fieldset>`;
  if(c.type==='hint')return `<p class="hint">${label}</p>`;
  if(c.type==='grid')return `<fieldset><legend>${label}</legend><div class="matrix-fields" style="--columns:${c.columns}">${c.keys.map((key,i)=>{
    const entry=c.keys.length===c.columns?(i+1):(`row ${Math.floor(i/c.columns)+1}, column ${i%c.columns+1}`);
    const title=label+' entry '+entry;
    return `<div class="matrix-cell"><input data-key="${key}" type="number" aria-label="${title}" value="${esc(s[key])}" ${bounds}>${c.sliders?`<input data-key="${key}" type="range" aria-label="${title} slider" value="${esc(s[key])}" ${bounds}>`:''}</div>`;
  }).join('')}</div></fieldset>`;
  if(c.type==='select') return `<div class="field"><label for="param-${k}">${label}</label><select id="param-${k}" data-key="${k}">${optionList(c.options,s[c.key])}</select></div>`;
  if(c.type==='toggle')return `<label class="toggle"><input type="checkbox" data-key="${k}" ${s[c.key]?'checked':''}>${label}</label>`;
  if(c.type==='text')return `<div class="field"><label for="param-${k}">${label}</label><input type="text" id="param-${k}" data-key="${k}" value="${value}" placeholder="${esc(c.placeholder)}" maxlength="160" spellcheck="false" autocomplete="off"></div>`;
  return `<div class="field"><div class="item-row"><label for="param-${k}">${label}</label><input id="param-${k}" type="number" data-key="${k}" value="${value}" ${bounds}></div><input type="range" data-key="${k}" value="${value}" ${bounds} aria-label="${label} slider"></div>`;
}
export function parameterPanel(topic,s,preset=''){
  const presets=Object.keys(topic.presets||{});
  return `<h2>Parameters</h2><div class="param-body">${presets.length?`<div class="field"><label for="preset">Example</label><select id="preset" data-action="preset">${optionList([['','Custom or default'],...presets],preset)}</select></div>`:''}${topic.controls(s).map(c=>render(c,s)).join('')}<button class="btn reset" data-action="reset">${icon('reset')} Reset to default</button><p class="field-error" id="input-error" role="status" hidden></p></div>`;
}
export function playback(def,state,speed){
  const value=state[def.key];
  return `<div class="card playback" aria-label="Animation playback"><button class="icon-button" type="button" data-action="play" aria-label="Play" title="Play">${icon('play')}</button><button class="icon-button" type="button" data-action="restart" aria-label="Restart animation" title="Restart animation">${icon('reset')}</button><button class="icon-button" type="button" data-action="step-back" aria-label="Step backward" title="Step backward">${icon('prev')}</button><button class="icon-button" type="button" data-action="step-next" aria-label="Step forward" title="Step forward">${icon('next')}</button><input type="range" data-action="scrub" aria-label="${esc(def.label)}" min="${def.min}" max="${def.max}" step="${def.step}" value="${value}"><output id="timeline-output">${esc(def.format?.(value)??fmt(value))}</output><select data-action="speed" aria-label="Playback speed">${optionList([['.5','0.5×'],['1','1×'],['1.5','1.5×'],['2','2×']],speed)}</select></div>`;
}
export const equation=(formula,items=[],extra='')=>`<section class="card math-card"><div class="equation">${esc(formula)}</div>${items.length?'<div class="live-data">'+items.map(([label,value])=>`<span>${esc(label)} <b>${esc(value)}</b></span>`).join('')+'</div>':''}${extra}</section>`;
export const warning=message=>`<p class="warning" role="status">${esc(message)}</p>`;
export const anim=(key,label,min,max,step,options={})=>({key,label,min,max,step,...options});
