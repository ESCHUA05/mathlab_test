import {functions,taylor,poly,surfaces,riemann,lin,norm} from './math.mjs';
import {plot,scene,curve,line,arrow,segment,fmt,vector} from './plot.mjs';
import {select,number,toggle,equation,warning,anim} from './controls.mjs';
import {split} from './signals.mjs';

const baseFunctions=['Square','Cubic','Sine','Cosine','Exponential','Logarithm'];
const formulaOptions=names=>names.map(name=>[name,functions[name].label]);
const graphWindow=s=>[-s.range,s.range];
const tangentSegment=(v,slope,x,len)=>[v-len*slope,v+len*slope].map((y,i)=>[x+(i===0?-len:len),y]);
export const derivatives={
  title:'Derivatives and tangent lines',nav:'Derivatives',
  description:'Watch a secant line approach the tangent that describes a local rate of change.',
  defaults:{kind:'Square',x0:.75,h:.8,range:3},
  presets:{'Parabola at x = 1':{x0:1},'Maximum of cosine':{kind:'Cosine',x0:0},'Logarithm in its domain':{kind:'Logarithm',x0:.5},'Exponential growth':{kind:'Exponential',x0:.3}},
  controls:()=>[select('kind','Function',formulaOptions(baseFunctions)),number('x0','Evaluation x₀',-5,5,.01),number('h','Secant step h',.01,2,.01),number('range','Graph view ± x',1,6,.1)],
  animation:()=>anim('h','Finite difference step',.01,2,.01,{duration:4,reverse:true,format:v=>'h = '+fmt(v)}),
  help:[
    'The secant joins two points on the function. As their horizontal separation approaches zero, its slope approaches the instantaneous slope of the tangent.',
    'The derivative is the limit of [f(x₀+h) − f(x₀)]/h as h approaches zero, when that limit exists.',
    'Watch the slope readout while reducing h. For x² at x = 1 the exact slope is 2. A flat tangent can still occur on a curved graph.',
    'A derivative at a circuit’s operating point describes the local response to small changes in voltage or current.'
  ],
  render(ctx,s){
    const {f,d,label}=functions[s.kind], [a,b]=graphWindow(s), x=s.x0, u=x+s.h, p=f(x), q=f(u), slope=d(x), sec=(q-p)/s.h;
    const valid=[p,q,slope].every(Number.isFinite);
    const series=[curve('f(x)','blue',f,a,b,571,{breaks:true})];
    if(valid)series.push(line('Secant','orange',tangentSegment(p,sec,x,s.range*.45),{dash:true}),line('Tangent','green',tangentSegment(p,slope,x,s.range*.45)),line('Evaluation points','blue',[[x,p],[u,q]],{dots:true}));
    return (valid?'':warning('Choose an evaluation point and secant endpoint within the function domain. For ln(x), both must be positive.'))+
      plot(ctx,{id:'derivative-f',title:'Function and local slopes',x:[a,b],height:340,series})+
      plot(ctx,{id:'derivative-d',title:'Derivative curve',x:[a,b],yl:'f′(x)',height:242,series:[curve('Derivative','green',z=>Number.isFinite(f(z))?d(z):NaN,a,b,571,{breaks:true}),...(valid?[line('Current slope','orange',[[x,slope]],{dots:true})]:[])]})+
      equation('f(x) = '+label+'     ·     f′(x₀) = limₕ→₀ [f(x₀+h) − f(x₀)]/h',valid?[['Secant slope',fmt(sec)],['Exact tangent slope',fmt(slope)],['Difference',fmt(sec-slope)]]:[]);
  }
};

const taylorNames=['Exponential','Sine','Cosine','Logarithm (shifted)','Reciprocal','Arctangent','Diode'];
function taylorBasis(s) {return s.kind==='Diode'?{min:-.03,max:.38,step:.005,half:.09,ext:.38}:{min:-4,max:4,step:.05,half:s.range,ext:6};}
function convergence(type,a,r) {
  if(!Number.isFinite(r))return 'All real x';
  const l=fmt(a-r),u=fmt(a+r);
  if(type==='Logarithm (shifted)')return '('+l+', '+u+']';
  if(type==='Arctangent')return '['+l+', '+u+']';
  return '('+l+', '+u+')';
}
const formatPolynomial=coeff=>coeff.map((c,i)=>{
  if(!c)return '';
  const negative=c<0, term=fmt(Math.abs(c))+(i?'(x−a)'+(i>1?'^'+i:''):'');
  return {term,negative};
}).filter(Boolean).map(({term,negative},i)=>i?(negative?' − ':' + ')+term:(negative?'−':'')+term).join('')||'0';
export const taylorTopic={
  title:'Taylor expansion',nav:'Taylor expansion',
  description:'Build a polynomial around an expansion point and measure where the approximation holds.',
  defaults:{kind:'Exponential',center:0,degree:4,compare:false,degree2:2,terms:false,range:3},
  presets:{'Exponential near zero':{},'Sine with odd terms':{kind:'Sine',degree:7},'Logarithm and endpoint convergence':{kind:'Logarithm (shifted)',center:0,degree:10,range:2},'Reciprocal and a pole':{kind:'Reciprocal',degree:7,range:2},'Diode small-signal linearization':{kind:'Diode',center:.27,degree:1,range:.09,compare:true,degree2:3}},
  controls:s=>{
    const basis=taylorBasis(s);
    return [select('kind','Function',formulaOptions(taylorNames)),number('center',s.kind==='Diode'?'Operating voltage (V)':'Expansion center a',basis.min,basis.max,basis.step),
      number('degree','Polynomial degree',0,18,1),number('range',s.kind==='Diode'?'View half-range (V)':'View half-range',s.kind==='Diode'?.015:.5,basis.ext,s.kind==='Diode'?.005:.1),
      toggle('compare','Compare a second degree'),...(s.compare?[number('degree2','Comparison degree',0,18,1)]:[]),toggle('terms','Show individual terms')];
  },
  animation:()=>anim('degree','Taylor polynomial degree',0,18,1,{duration:8,format:v=>'Degree '+v}),
  help:[
    'A Taylor polynomial matches the function and successive derivatives at the expansion center. Its accuracy can change sharply as you move away from that point.',
    'The coefficient of (x−a)ᵏ is f⁽ᵏ⁾(a)/k!. The convergence radius is the distance to the nearest complex singularity for these examples, and real endpoints must be checked separately.',
    'Compare two degrees on either side of the indicated convergence boundaries. For ln(1+x), the right endpoint converges conditionally. For the reciprocal, both endpoints diverge.',
    'The diode preset uses the Shockley equation with Iₛ = 1 µA, ideality factor 1 and Vₜ = 25.85 mV. Its first-degree Taylor term is the local small-signal conductance.'
  ],
  render(ctx,s){
    const spec=functions[s.kind], a=s.center, l=a-s.range, r=a+s.range;
    const xl=s.kind==='Diode'?'Voltage (V)':'x', yl=s.kind==='Diode'?'Current (A)':'f(x)';
    const domain=spec.pole===undefined?[]:[spec.pole];
    const fplot=curve('Original function','blue',spec.f,l,r,800,{cuts:domain,breaks:true});
    const valid=Number.isFinite(spec.f(a));
    if(!valid)return warning('The expansion center must lie in the function domain. Avoid the pole at x = 1 or the boundary x = −1 for ln(1+x).')+
      plot(ctx,{id:'taylor',title:'Function and expansion center',x:[l,r],xl,yl,series:[fplot,{vertical:a,c:'red',dash:true}]});
    const c=taylor(s.kind,a,s.degree), p=x=>poly(c,x-a), radius=spec.r?.(a)??Infinity;
    const boundary=[a-radius,a+radius].filter(x=>x>l&&x<r).map(x=>({vertical:x,c:'purple',dash:true}));
    const taylorComparison=s.compare?taylor(s.kind,a,s.degree2):[];
    const compare=s.compare?[curve('Degree '+s.degree2,'orange',x=>poly(taylorComparison,x-a),l,r,421,{dash:true})]:[];
    function termName(i){return i===0?'Constant term':'Degree '+i+' term';}
    const terms=s.terms?c.flatMap((v,i)=>v?[curve(termName(i),i%2?'purple':'orange',x=>v*(x-a)**i,l,r,243,{opacity:.62,w:1,dash:true})]:[]):[];
    const ys=fplot.pts.map(([,v])=>v).filter(Number.isFinite).sort((a,b)=>a-b);
    const baseline=spec.f(a), lo=Math.min(0,baseline,ys[Math.floor(ys.length*.04)]??0), hi=Math.max(0,baseline,ys[Math.floor(ys.length*.96)]??0);
    const margin=hi===lo?1:(hi-lo)*.22;
    const error=x=>{
      const v=spec.f(x)-p(x);
      return Number.isFinite(v)?v:NaN;
    };
    return plot(ctx,{id:'taylor',title:'Local polynomial approximation',x:[l,r],y:[lo-margin,hi+margin],xl,yl,height:333,
      series:[fplot,...boundary,...terms,curve('Degree '+s.degree,'green',p,l,r,651),...compare,line('Expansion center','blue',[[a,baseline]],{dots:true,radius:5})],
      note:(boundary.length?'Purple guides mark the convergence radius within this view. ':'')+'Curves outside the displayed vertical scale are clipped.'})+
      plot(ctx,{id:'taylor-error',title:'Approximation error',x:[l,r],xl,yl:'f(x) − Pₙ(x)',height:224,series:[curve('Error','red',error,l,r,581,{cuts:domain,breaks:true})]})+
      equation('Pₙ(x) = '+formatPolynomial(c),[['Center a',fmt(a)],['Radius',Number.isFinite(radius)?fmt(radius):'∞'],['Real convergence interval',convergence(s.kind,a,radius)],...(s.kind==='Diode'&&c.length>1?[['Small-signal conductance',fmt(c[1])+' S']]:[])]);
  }
};

function contours(f,coords,levels){
  const result=[];
  for(const level of levels){
    const paths=[];
    for(let j=1;j<coords.length;j++)for(let i=1;i<coords.length;i++){
      const x=coords[i-1],y=coords[j-1],xr=coords[i],yr=coords[j];
      const corners=[[x,y],[xr,y],[xr,yr],[x,yr]], vals=corners.map(p=>f(...p)-level);
      const intersections=corners.flatMap((p,i)=>{
        const j=(i+1)%4, v=vals[i],w=vals[j],q=corners[j];
        if((v>=0)===(w>=0))return [];
        const t=v/(v-w);
        return [[p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])]];
      });
      if(intersections.length===2)paths.push(...intersections,[NaN,NaN]);
      if(intersections.length===4){
        const center=f((x+xr)/2,(y+yr)/2)-level, pair=(center>=0)===(vals[0]>=0)?[[0,1],[2,3]]:[[0,3],[1,2]];
        pair.forEach(([a,b])=>paths.push(intersections[a],intersections[b],[NaN,NaN]));
      }
    }
    result.push(line('z = '+fmt(level,2),'purple',paths,{w:1.5,opacity:.45}));
  }
  return result;
}
export const gradient={
  title:'Partial derivatives and gradients',nav:'Partial derivatives & gradients',
  description:'Move a point along a surface and connect its tangent plane to its contour map.',
  defaults:{kind:'Paraboloid',x:.65,y:-.45,plane:true},
  presets:{'Upward paraboloid':{},'Saddle point':{kind:'Saddle',x:0,y:0},'Wave surface':{kind:'Wave'},'Gaussian potential':{kind:'Gaussian'},'Inclined plane':{kind:'Plane'}},
  controls:()=>[select('kind','Surface',Object.keys(surfaces)),number('x','Input x₀',-1.8,1.8,.02),number('y','Input y₀',-1.8,1.8,.02),toggle('plane','Show tangent plane')],
  help:[
    'The two partial derivatives measure the slopes along the coordinate directions. Together they determine the local tangent plane.',
    'The gradient ∇f = (fₓ,fᵧ) lives in the input plane and points toward steepest ascent when nonzero. The surface tangent vectors (1,0,fₓ) and (0,1,fᵧ) are distinct 3D objects.',
    'Compare the contour map with the surface. The gradient is perpendicular to a smooth level curve at regular points. At the center of the saddle it is zero.',
    'An electrostatic field in the plane is the negative gradient of the electric potential.'
  ],
  render(ctx,s) {
    const {f,g,label}=surfaces[s.kind],{x,y}=s,v=f(x,y), [dx,dy]=g(x,y), n=norm([dx,dy]), h=.46;
    const extent=2, coords=lin(-extent,extent,21), isQuadratic=s.kind==='Paraboloid'||s.kind==='Saddle';
    const zScale=isQuadratic?.28:1, pos=(x,y,z=f(x,y))=>[x,y,z*zScale];
    const polygons=[];
    for(let j=1;j<coords.length;j++)for(let i=1;i<coords.length;i++){
      const x=coords[i-1],y=coords[j-1],xr=coords[i],yr=coords[j];
      polygons.push({pts:[pos(x,y),pos(xr,y),pos(xr,yr),pos(x,yr)],c:'blue',opacity:.15,stroke:.22});
    }
    if(s.plane)polygons.push({pts:[[-h,-h],[h,-h],[h,h],[-h,h]].map(([u,w])=>pos(x+u,y+w,v+dx*u+dy*w)),c:'orange',opacity:.29,stroke:.72});
    const end=n?[x+dx*.62/n,y+dy*.62/n]:[x,y];
    const segments=[segment(pos(x,y,v),pos(x+h,y,v+h*dx),'orange',2.5,true),segment(pos(x,y,v),pos(x,y+h,v+h*dy),'purple',2.5,true)];
    if(n)segments.push(segment([x,y,0],[...end,0],'green',2.2,true));
    const values=coords.flatMap(x=>coords.map(y=>f(x,y)));
    const levels=lin(Math.min(...values),Math.max(...values),8).slice(1,-1);
    return scene(ctx,{id:'surface',title:'Surface and tangent plane',extent:2.3,polygons,segments,points:[{p:pos(x,y),c:'green',label:'P'}],legend:[{name:'Surface','c':'blue'},{name:'x tangent','c':'orange'},{name:'y tangent','c':'purple'},{name:'Gradient in xy plane','c':'green'}],
      note:isQuadratic?'Drag to orbit the surface. The z axis has a compressed display scale.':'Drag to orbit the surface or use the camera buttons.'})+
      plot(ctx,{id:'contours',title:'Contours and input-plane gradient',x:[-2.1,2.1],y:[-2.1,2.1],height:323,equal:true,series:[
        ...contours(f,coords,levels),...(n?[arrow('Gradient direction','green',end,[x,y])]:[]),line('Evaluation point','blue',[[x,y]],{dots:true})]})+
      equation('z = '+label+'     ·     ∇f = (∂f/∂x, ∂f/∂y)',[['Point',vector([x,y,v])],['∂f/∂x',fmt(dx)],['∂f/∂y',fmt(dy)],['Gradient',vector([dx,dy])]]);
  }
};

export const integral={
  title:'Integration and Riemann sums',nav:'Integration & Riemann sums',
  description:'Compare approximate signed sums with the value of a definite integral.',
  defaults:{kind:'Square',lo:0,hi:1,n:8,method:'Midpoint'},
  presets:{'Integral of x² on [0, 1]':{},'Signed cancellation of x³':{kind:'Cubic',lo:-1,hi:1,n:6},'Sine over one period':{kind:'Sine',lo:-3.142,hi:3.142,n:10},'Trapezoidal exponential sum':{kind:'Exponential',lo:-1,hi:1,method:'Trapezoid'}},
  controls:()=>[select('kind','Function',formulaOptions(baseFunctions)),number('lo','Lower bound a',-4,4,.001),number('hi','Upper bound b',-4,4,.001),number('n','Subdivisions',1,100,1),select('method','Approximation',['Left','Right','Midpoint','Trapezoid'])],
  animation:()=>anim('n','Number of subdivisions',1,100,1,{duration:9,format:v=>'n = '+v}),
  help:[
    'A definite integral adds signed contributions. Parts below the axis contribute negatively when integrating from left to right.',
    'A Riemann sum multiplies each sampled height by a signed interval width. The trapezoidal rule uses the average of the two endpoint heights.',
    'Increase subdivisions for x² on [0,1] to approach 1/3. With an odd function on a symmetric interval, signed contributions cancel even though the enclosed area is positive.',
    'Integrating current gives charge, while integrating power over time gives energy.'
  ],
  render(ctx,s){
    const {f,F,label,min}=functions[s.kind], a=s.lo,b=s.hi;
    const [l,r]=[Math.min(a,b),Math.max(a,b)], margin=Math.max(.35,(r-l)*.24), range=[l-margin,r+margin];
    const valid=min===undefined||l>min;
    const pieces=valid&&a!==b?riemann(f,a,b,s.n,s.method):[];
    const sum=pieces.reduce((sum,v)=>sum+v.area,0), exact=valid?F(b)-F(a):NaN;
    const zeroes={Cubic:[0],Sine:[-Math.PI,0,Math.PI],Cosine:[-Math.PI/2,Math.PI/2],Logarithm:[1]};
    const cuts=a===b?[]:[l,...(zeroes[s.kind]||[]).filter(x=>x>l&&x<r),r];
    const fill=valid?cuts.slice(1).map((q,i)=>{const p=cuts[i];return curve('',f((p+q)/2)*(b-a)<0?'red':'green',f,p,q,124,{fill:true,w:1,opacity:.68});}):[];
    return (valid?'':warning('Both integration bounds must be positive for ln(x).'))+
      plot(ctx,{id:'riemann',title:'Signed area and approximating shapes',x:range,height:358,y:undefined,series:[curve('Function','blue',f,...range,501,{breaks:true}),...fill,{vertical:a,c:'axis',dash:true},{vertical:b,c:'axis',dash:true}],
        rects:pieces.map(p=>({...p,c:p.area<0?'red':'green'})),note:b<a?'The bounds run from right to left. The signed widths are negative.':'Negative and positive contributions are shaded separately.'})+
      equation('∫ₐᵇ '+label+' dx ≈ '+(s.method==='Trapezoid'?'∑ Δx [f(xₖ)+f(xₖ₊₁)]/2':'∑ f(xₖ*) Δx'),valid?[['Approximation',fmt(sum,7)],['Exact integral',fmt(exact,7)],['Absolute error',fmt(Math.abs(sum-exact),7)],['Signed Δx',fmt((b-a)/s.n)]]:[]);
  }
};
