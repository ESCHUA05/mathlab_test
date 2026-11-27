import {lin, norm} from './math.mjs';

export const esc = value => String(value??'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function fmt(x,digits=3) {
  if(!Number.isFinite(x)) return 'undefined';
  if(x===0) return '0';
  if(Math.abs(x)<1e-3||Math.abs(x)>=1e5) return x.toExponential(2).replace('-','−');
  return Number(x.toFixed(digits)).toString().replace('-','−');
}
export const vector = a => '('+a.map(v=>fmt(v)).join(', ')+')';
export const color = name => 'var(--'+name+')';
export const line = (name,c,pts,options={})=>({name,c,pts,...options});
export const curve = (name,c,f,a,b,count=401,options={})=>line(name,c,lin(a,b,count).map(x=>[x,f(x)]),options);
const stroke=(s)=>`stroke="${color(s.c||'blue')}" stroke-width="${s.w||2.2}" ${s.dash?'stroke-dasharray="5 5"':''} ${s.opacity?'opacity="'+s.opacity+'"':''}`;
const pt=([x,y])=>x.toFixed(2)+','+y.toFixed(2);
export function icon(name) {
  const paths={
    menu:'<path d="M4 5h16v14H4zM9 5v14"/>', home:'<path d="m3 10 9-7 9 7v10H3zM9 20v-6h6v6"/>',
    matrix:'<path d="M8 4H5v16h3m8-16h3v16h-3M10 8h.01m4 0h.01M10 16h.01m4 0h.01"/>',
    wave:'<path d="M2 12h3c2 0 2-7 5-7s3 14 6 14 2-7 6-7"/>',
    curve:'<path d="M4 4v16h16M6 17c6 0 6-10 13-11"/>',
    lab:'<path d="M9 3h6m-5 0v7L5 18a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-8V3M8 15h8"/>',
    down:'<path d="m6 9 6 6 6-6"/>', sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
    moon:'<path d="M20.2 15.4A9 9 0 0 1 8.6 3.8 9 9 0 1 0 20.2 15.4z"/>',
    focus:'<path d="M8 4H4v4m12-4h4v4m0 8v4h-4M4 16v4h4"/>',
    sliders:'<path d="M4 7h7m4 0h5M4 17h3m4 0h9"/><circle cx="13" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    play:'<path d="m8 5 12 7-12 7z" fill="currentColor" stroke="none"/>',
    pause:'<path d="M9 5v14m6-14v14" stroke-width="3"/>',
    reset:'<path d="M4 11a8 8 0 1 1 2 6M4 5v6h6"/>',
    prev:'<path d="M6 6v12m12-12-8 6 8 6z"/>', next:'<path d="M18 6v12M6 6l8 6-8 6z"/>'
  };
  return `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]||''}</svg>`;
}
export function plotTools(id,orbit=false) {
  const buttons=[['zoom-in','+','Zoom in'],['zoom-out','−','Zoom out'],['reset-plot',icon('reset'),orbit?'Reset camera':'Reset chart view']];
  if(orbit) buttons.push(['orbit-left','↶','Rotate camera left'],['orbit-up','↥','Tilt camera up']);
  return '<div class="chart-actions">'+buttons.map(([cmd,label,title])=>`<button class="icon-button" data-chart="${id}" data-action="${cmd}" aria-label="${title}" title="${title}">${label}</button>`).join('')+'</div>';
}
function tickValues(low,high,count) {
  const raw=(high-low)/count, p=10**Math.floor(Math.log10(raw)), factor=[1,2,2.5,5,10].find(f=>f*p>=raw);
  const step=factor*p, start=Math.ceil(low/step-1e-9);
  return Array.from({length:Math.min(28,Math.max(0,Math.floor(high/step+1e-9)-start+1))},(_,i)=>Number(((start+i)*step).toPrecision(12)));
}
function autoRange(series) {
  const values=series.flatMap(s=>s.pts?.map(p=>p[1]).filter(v=>Number.isFinite(v)&&Math.abs(v)<1e100)||[]);
  const low=Math.min(0,...values), high=Math.max(0,...values);
  if(high===low)return [-1,1];
  const pad=.12*(high-low);
  return [low-pad,high+pad];
}
function equalRanges(x,y,ratio) {
  const [a,b]=x,[c,d]=y, xSpan=b-a,ySpan=d-c;
  if(xSpan/ySpan>ratio) {const pad=(xSpan/ratio-ySpan)/2;return [x,[c-pad,d+pad]];}
  const pad=(ySpan*ratio-xSpan)/2;
  return [[a-pad,b+pad],y];
}
function legendOf(series) {
  return '<div class="legend">'+series.filter(s=>s.name).map(s=>`<span ${s.dash?'class="dashed"':''}><i style="--line:${color(s.c)}"></i>${esc(s.name)}</span>`).join('')+'</div>';
}
const isValid = p => Number.isFinite(p[0])&&Number.isFinite(p[1]);
export function plot(ctx,{id,title,x=[-4,4],y,series=[],xl='x',yl='y',note='',height=306,equal=false,rects=[],bare=false}) {
  const mobile=window.innerWidth<=610;
  const W=mobile?530:760,H=mobile?Math.round(height*1.06):height,L=mobile?55:62,T=20,R=W-23,B=H-49;
  const v=ctx.views[id]||{u:0,v:0,z:1};
  const ry=y||autoRange(series);
  const view=(r,offset)=>{
    const span=r[1]-r[0], middle=(r[0]+r[1])/2+offset*span;
    return [middle-span/(2*v.z),middle+span/(2*v.z)];
  };
  const [xx,yy]=equal?equalRanges(view(x,v.u),view(ry,v.v),(R-L)/(B-T)):[view(x,v.u),view(ry,v.v)];
  const sx=xv=>L+(xv-xx[0])/(xx[1]-xx[0])*(R-L);
  const sy=yv=>B-(yv-yy[0])/(yy[1]-yy[0])*(B-T);
  const project=([x,y])=>pt([Math.max(-20000,Math.min(20000,sx(x))),Math.max(-20000,Math.min(20000,sy(y)))]);
  const xe=tickValues(...xx,mobile?6:9), ye=tickValues(...yy,5), grid=[];
  ctx.plotMeta[id]={xx,yy,baseX:x,baseY:ry,W,H,L,T,R,B};
  for(const k of xe){
    const px=sx(k);
    grid.push(`<path d="M${px} ${T}V${B}" stroke="${color(k===0?'axis':'grid')}"/><text x="${px}" y="${B+19}" text-anchor="middle">${fmt(k,4)}</text>`);
  }
  for(const k of ye){
    const py=sy(k);
    grid.push(`<path d="M${L} ${py}H${R}" stroke="${color(k===0?'axis':'grid')}"/><text x="${L-8}" y="${py+4}" text-anchor="end">${fmt(k,4)}</text>`);
  }
  let graphics=rects.map(({x,z,y,w,c='green'})=>`<polygon points="${[[x,0],[x,y],[z,w],[z,0]].map(project).join(' ')}" fill="${color(c)}" fill-opacity=".15" stroke="${color(c)}" stroke-opacity=".52"/>`).join('');
  for(const s of series) {
    if(s.vertical!==undefined) {
      const px=sx(s.vertical);
      graphics+=`<path d="M${px} ${T}V${B}" ${stroke(s)} fill="none"/>`;
      continue;
    }
    if(s.stems||s.dots) {
      graphics+=s.pts.filter(isValid).map(p=>{
        const [x,y]=[sx(p[0]),sy(p[1])], baseline=sy(0);
        if(x<L-10||x>R+10||y<T-1000||y>B+1000)return '';
        return (s.stems?`<path d="M${x} ${baseline}V${y}" ${stroke(s)}/>`:'')+
          `<circle cx="${x}" cy="${y}" r="${s.radius||4}" fill="${color(s.c)}" ${s.vector!==undefined?'data-vector="'+s.vector+'"':''}><title>${fmt(p[0])}, ${fmt(p[1])}</title></circle>`;
      }).join('');
      continue;
    }
    let last, d='';
    for(const p of s.pts||[]){
      if(!isValid(p)){last=null;continue;}
      const jump=s.breaks&&last&&(Math.abs(p[1]-last[1])>(yy[1]-yy[0])*1.5);
      const boundary=s.cuts?.some(c=>last&&last[0]<c&&p[0]>=c);
      d+=(last&&!jump&&!boundary?'L':'M')+project(p);
      last=p;
    }
    if(s.fill&&s.pts?.length) {
      const points=s.pts.filter(isValid);
      if(points.length) {
        const [first,lastPoint]=[points[0],points.at(-1)];
        graphics+=`<path d="${d}L${project([lastPoint[0],0])}L${project([first[0],0])}Z" fill="${color(s.c)}" fill-opacity=".16"/>`;
      }
    }
    if(s.polygon&&d)d+='Z';
    graphics+=`<path d="${d}" ${stroke(s)} fill="${s.polygon?color(s.c):'none'}" ${s.polygon?'fill-opacity=".11"':''} stroke-linejoin="round" ${s.arrow?'marker-end="url(#arr-'+id+'-'+s.c+')"':''}/>`;
  }
  const marks=['blue','orange','green','purple','red','axis'].map(c=>`<marker id="arr-${id}-${c}" markerWidth="8" markerHeight="8" refX="6" refY="3.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0 7 3.5 0 7z" fill="${color(c)}"/></marker>`).join('');
  const svg=`<div class="plot" data-pan="${id}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}"><defs><clipPath id="clip-${id}"><rect x="${L}" y="${T}" width="${R-L}" height="${B-T}"/></clipPath>${marks}</defs><g class="svg-text" font-size="${mobile?15:13}">${grid.join('')}<text x="${(L+R)/2}" y="${H-7}" text-anchor="middle">${esc(xl)}</text><text x="${L}" y="14">${esc(yl)}</text></g><g clip-path="url(#clip-${id})">${graphics}</g></svg></div>`;
  if(bare)return svg;
  return `<section class="card chart-card"><div class="chart-head"><h2>${esc(title)}</h2>${plotTools(id)}</div>${legendOf(series)}${svg}${note?`<p class="plot-note">${esc(note)}</p>`:''}</section>`;
}

export const defaultCamera = {az:-.72,el:.58,z:1};
export function scene(ctx,{id,title,extent=3,segments=[],polygons=[],points=[],legend=[],note=''}) {
  const W=window.innerWidth<=610?530:760,H=370,c=ctx.cameras[id]||defaultCamera;
  const cos=Math.cos(c.az),sin=Math.sin(c.az), se=Math.sin(c.el),ce=Math.cos(c.el);
  const unit=120*c.z/extent;
  const project=([x,y,z])=>{
    const forward=-sin*x+cos*y;
    return [W/2+unit*(cos*x+sin*y),H/2-unit*(ce*z-se*forward),ce*forward+se*z];
  };
  const p=thing=>pt(project(thing).slice(0,2));
  const roundColor=seg=>color(seg.c||'axis');
  const axes=[[[0,0,0],[extent,0,0],'x'],[[0,0,0],[0,extent,0],'y'],[[0,0,0],[0,0,extent],'z']];
  const ground=[];
  lin(-extent,extent,11).forEach(x=>{
    ground.push({a:[x,-extent,0],b:[x,extent,0],c:'grid'},{a:[-extent,x,0],b:[extent,x,0],c:'grid'});
  });
  const segMarkup=s=>{
    const [x1,y1]=project(s.a),[x2,y2]=project(s.b);
    return `<path d="M${x1},${y1}L${x2},${y2}" fill="none" stroke="${roundColor(s)}" stroke-width="${s.w||1.4}" ${s.dash?'stroke-dasharray="5 4"':''} ${s.arrow?'marker-end="url(#arrow-'+id+'-'+s.c+')"':''}/>`;
  };
  const faces=polygons.map(s=>({s,d:s.pts.reduce((sum,x)=>sum+project(x)[2],0)/s.pts.length})).sort((a,b)=>a.d-b.d);
  const contents=ground.map(segMarkup).join('')+
    axes.map(([a,b,name])=>{const [x,y]=project(b);return segMarkup({a,b,c:'axis',arrow:true})+`<text class="svg-text" x="${x+5}" y="${y-4}" font-size="15">${name}</text>`;}).join('')+
    faces.map(({s})=>`<polygon points="${s.pts.map(p).join(' ')}" fill="${color(s.c)}" fill-opacity="${s.opacity??.12}" stroke="${color(s.c)}" stroke-opacity="${s.stroke??.22}" stroke-width=".75"/>`).join('')+
    segments.map(segMarkup).join('')+points.map(s=>{const [x,y]=project(s.p);return `<circle cx="${x}" cy="${y}" r="5" fill="${color(s.c)}"/>${s.label?`<text class="svg-text" x="${x+8}" y="${y-7}" font-size="14">${esc(s.label)}</text>`:''}`;}).join('');
  const marks=['blue','orange','green','purple','red','axis'].map(c=>`<marker id="arrow-${id}-${c}" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0 8 4 0 8z" fill="${color(c)}"/></marker>`).join('');
  return `<section class="card chart-card"><div class="chart-head"><h2>${esc(title)}</h2>${plotTools(id,true)}</div>${legendOf(legend)}<div class="plot" data-orbit="${id}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}"><defs>${marks}</defs>${contents}</svg></div><p class="plot-note">${esc(note||'Drag to orbit. Use the chart buttons to zoom or reset the camera.')}</p></section>`;
}
export const arrow = (name,c,v,a=v.map(()=>0))=>line(name,c,[a,v],{arrow:norm(v.map((x,i)=>x-a[i]))>0});
export const segment=(a,b,c='blue',w=1.5,arrow=false,dash=false)=>({a,b,c,w,arrow,dash});
export const wideRange = (values,floor=2) => Math.max(floor,...values.flat(Infinity).map(x=>Math.abs(x)).filter(Number.isFinite))*1.14;
