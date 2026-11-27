import {expression,lin,add,scale,dot,cross,mv,mm,det,inverse,eigen,signal,convolution,shapes,sampledSpectrum} from './math.mjs';
import {plot,scene,arrow,segment,line,curve,fmt,vector,wideRange} from './plot.mjs';
import {number,select,toggle,field,group,grid,hint,equation,warning} from './controls.mjs';
import {matrixKeys,matrixState,readMatrix,matrixGeometry} from './linear.mjs';
import {sinusoid,filterControls,filterView,shapeControls,readShape,shapeCuts,sidedCurve,freqChart} from './signals.mjs';

const tones=['blue','orange','green','purple'];
const docs=[
  'Use the presets to start an experiment and then change one parameter at a time.',
  'The sandbox uses the same mathematical conventions as the topic visualizers. Results update immediately as you edit.',
  'Sandbox configurations are saved in this browser.',
  'Use the sandbox to test examples from your circuits, signals and linear algebra coursework.'
];
function sampleExpression(name,c,fn,a,b) {
  const points=lin(a,b,961).map(x=>[x,fn(x)]);
  const magnitudes=points.map(([,y])=>Math.abs(y)).filter(Number.isFinite).sort((a,b)=>a-b);
  const scale=Math.max(1e-12,magnitudes[Math.floor(magnitudes.length*.90)]||1);
  const heights=[points[0]];
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1],[z,w]=points[i], m=fn((x+z)/2);
    const invalid=!Number.isFinite(m);
    const pole=Math.abs(y-w)>scale*5&&y*w<0&&Math.min(Math.abs(y),Math.abs(w))>scale;
    const hiddenPeak=Math.abs(m)>4*Math.max(scale,Math.abs(y),Math.abs(w))&&Math.abs(m)>.01;
    if(invalid||pole||hiddenPeak)heights.push([NaN,NaN]);
    heights.push(points[i]);
  }
  return {series:line(name,c,heights,{breaks:true}),scale,magnitudes};
}
function integralEstimate(fn,a,b) {
  if(a===b)return Number.isFinite(fn(a))?0:NaN;
  const integrate=n=>{
    const h=(b-a)/n, samples=lin(a,b,n+1).map(fn);
    if(samples.some(x=>!Number.isFinite(x)))return NaN;
    return h/3*samples.reduce((s,x,i)=>s+x*(i===0||i===n?1:i%2?4:2),0);
  };
  const coarse=integrate(240), fine=integrate(480), finer=integrate(960);
  return [coarse,fine,finer].every(Number.isFinite)&&Math.max(Math.abs(fine-coarse),Math.abs(finer-fine))<=.0002*Math.max(1,Math.abs(finer))?finer:NaN;
}
export const functionSandbox={
  title:'Function sandbox',nav:'Functions',
  description:'Enter functions, expose parameters and compare their behavior on a shared graph.',
  defaults:{count:2,pcount:2,f0:'a*sin(x)',f1:'b*x/3',f2:'x^2',f3:'sqrt(abs(x))',show0:true,show1:true,show2:true,show3:true,a:1.5,b:1,c:1,xmin:-6,xmax:6,point:1,i0:0,i1:2,measure:false},
  presets:{'Sine and a straight line':{},'Rational function and a pole':{count:1,f0:'1/(x-a)',a:1,pcount:1},'Gaussian with adjustable width':{count:1,f0:'exp(-(x/a)^2)',a:1,pcount:1},'Three polynomial terms':{count:3,f0:'a*x',f1:'b*x^2',f2:'c*x^3',pcount:3}},
  controls:s=>[number('count','Functions',1,4,1),...Array.from({length:s.count},(_,i)=>group('Function '+(i+1),[field('f'+i,'Expression','a*sin(x)'),toggle('show'+i,'Show curve')])),
    number('pcount','Adjustable parameters',0,3,1),...['a','b','c'].slice(0,s.pcount).map(k=>number(k,'Parameter '+k,-8,8,.05)),
    number('xmin','View minimum',-25,25,.1),number('xmax','View maximum',-25,25,.1),number('point','Evaluate at x',-25,25,.05),
    toggle('measure','Show derivative and integral'),...(s.measure?[number('i0','Integration start',-25,25,.05),number('i1','Integration end',-25,25,.05)]:[]),hint('Use * for multiplication. Supported functions include sin, cos, tan, ln, exp, sqrt and abs. Constants include pi and e.')],
  help:docs,
  render(ctx,s) {
    const [a,b]=[s.xmin,s.xmax];
    if(a>=b)return warning('The graph maximum must be greater than its minimum.');
    const params=Object.fromEntries(['a','b','c'].slice(0,s.pcount).map(k=>[k,s[k]]));
    const series=[], stats=[], issues=[], scales=[];
    for(let i=0;i<s.count;i++){
      if(!s['show'+i])continue;
      const label='f'+(i+1);
      try {
        if((s['f'+i].toLowerCase().match(/\b[a-c]\b/g)||[]).some(k=>!Object.hasOwn(params,k)))throw new Error('Enable the adjustable parameters used in this expression.');
        const evaluate=expression(s['f'+i]), fn=x=>evaluate({x,...params});
        const drawn=sampleExpression(label+'(x)',tones[i],fn,a,b);
        if(!drawn.magnitudes.length) issues.push(label+' has no finite sampled values in the selected view.');
        series.push(drawn.series);
        scales.push(drawn.scale);
        const x=s.point,v=fn(x),h=Math.max(1,Math.abs(x))*1e-5, left=(v-fn(x-h))/h,right=(fn(x+h)-v)/h;
        if(Number.isFinite(v))series.push(line('',tones[i],[[x,v]],{dots:true}));
        stats.push([label+'('+fmt(x)+')',fmt(v)]);
        if(s.measure){
          const derivative=Math.abs(left-right)<=.001*Math.max(1,Math.abs(left),Math.abs(right))?(left+right)/2:NaN;
          const integral=integralEstimate(fn,s.i0,s.i1);
          stats.push([label+'′ (numerical)',fmt(derivative)],[label+' integral (numerical)',Number.isFinite(integral)?fmt(integral):'unresolved in this interval']);
        }
      } catch(e) {
        issues.push(label+' · '+e.message);
      }
    }
    const max=Math.max(1,...scales)*1.25;
    return issues.map(warning).join('')+plot(ctx,{id:'func-sandbox',title:'Function comparison',x:[a,b],y:[-max,max],height:370,series:[
      ...series,{vertical:s.point,c:'axis',dash:true}
    ],note:'The view clips extreme values. Numerical estimates use finite sampling and can miss narrow features or singularities.'})+
      equation('Evaluate at x = '+fmt(s.point)+(s.measure?'     ·     Integration bounds ['+fmt(s.i0)+', '+fmt(s.i1)+']':''),stats);
  }
};

const matrixOperations=['Vector addition','Scalar multiplication','Dot product','Cross product','Matrix × vector','Matrix × matrix','Determinant','Inverse','Eigenvalues','Geometric transformation'];
const inputVector=(s,p,n)=>Array.from({length:n},(_,i)=>s[p+i]);
const inputKeys=(p,n)=>Array.from({length:n},(_,i)=>p+i);
const matrixText=a=>'['+a.map(vector).join(' ')+']';
export const matrixSandbox={
  title:'Matrix and vector sandbox',nav:'Matrices & vectors',
  description:'Use your own matrices and vectors to explore algebraic operations and geometric results.',
  defaults:{dim:'2D',op:'Matrix × vector',u0:1,u1:.5,u2:1,v0:.5,v1:2,v2:-.5,k:1.5,...matrixState('a',[[1,.6,0],[0,1,.4],[.2,0,1]]),...matrixState('b',[[1,0,0],[0,2,0],[0,0,1]])},
  presets:{'Apply a shear':{},'Dot product of orthogonal vectors':{op:'Dot product',u0:1,u1:1,v0:-1,v1:1},'Cross product of basis vectors':{dim:'3D',op:'Cross product',u0:1,u1:0,u2:0,v0:0,v1:1,v2:0},'Inverse of a singular matrix':{op:'Inverse',...matrixState('a',[[1,2],[2,4]])}},
  controls:s=>{
    const n=s.dim==='2D'?2:3;
    const useU=['Vector addition','Scalar multiplication','Dot product','Cross product','Matrix × vector'].includes(s.op);
    const useV=['Vector addition','Dot product','Cross product'].includes(s.op);
    const useA=!useU||s.op==='Matrix × vector';
    return [select('dim','Shared input size',['2D','3D']),select('op','Operation',matrixOperations),...(useU?[grid('Vector u',inputKeys('u',n),n,-5,5,.1,false)]:[]),
      ...(useV?[grid('Vector v',inputKeys('v',n),n,-5,5,.1,false)]:[]),...(s.op==='Scalar multiplication'?[number('k','Scalar k',-5,5)]:[]),
      ...(useA?[grid('Matrix A',matrixKeys('a',n),n,-5,5,.1,false)]:[]),...(s.op==='Matrix × matrix'?[grid('Matrix B',matrixKeys('b',n),n,-5,5,.1,false)]:[]),
      hint('Dimension is shared across inputs. Cross products require 3D. The eigenvalue solver supports real 2×2 matrices.')];
  },
  help:docs,
  render(ctx,s) {
    const n=s.dim==='2D'?2:3, a=readMatrix(s,'a',n), b=readMatrix(s,'b',n), u=inputVector(s,'u',n), v=inputVector(s,'v',n);
    const entries=[], draw=[], vectors=[['Input u','blue',u]], result=(label,value,formula)=>{entries.push([label,value]);return formula;};
    let formula;
    switch(s.op){
      case 'Vector addition':{const z=add(u,v);vectors.push(['Input v','orange',v],['Sum','green',z]);formula=result('Result',vector(z),'u + v');break;}
      case 'Scalar multiplication':{const z=scale(u,s.k);vectors.push(['Scaled vector','green',z]);formula=result('Result',vector(z),'k u');break;}
      case 'Dot product':vectors.push(['Input v','orange',v]);formula=result('Result',fmt(dot(u,v)),'u · v');break;
      case 'Cross product':{
        if(n!==3)return warning('The cross product in this sandbox requires two 3D vectors. Select 3D.');
        const z=cross(u,v);vectors.push(['Input v','orange',v],['Cross product','green',z]);formula=result('Result',vector(z),'u × v');break;
      }
      case 'Matrix × vector':{const z=mv(a,u);vectors.push(['Transformed vector','green',z]);formula=result('Result',vector(z),'Au');break;}
      case 'Matrix × matrix':{const z=mm(a,b);draw.push(matrixGeometry(ctx,z,true,'Combined matrix map'));formula=result('Result',matrixText(z),'A B');break;}
      case 'Determinant':draw.push(matrixGeometry(ctx,a,true,'Geometry of A'));formula=result('Result',fmt(det(a)),'det A');break;
      case 'Inverse':{
        const z=inverse(a);if(!z)return warning('This matrix is singular or too close to singular for a reliable inverse.');
        draw.push(matrixGeometry(ctx,z,true,'Inverse map'));formula=result('Result',matrixText(z),'A⁻¹');break;
      }
      case 'Eigenvalues':{
        if(n!==2)return warning('Eigenvalues are supported for real 2×2 matrices. Select 2D.');
        const e=eigen(a), values=e.values.map(([r,i])=>i?fmt(r)+(i<0?' − ':' + ')+fmt(Math.abs(i))+'i':fmt(r));
        draw.push(matrixGeometry(ctx,a,true,'Map associated with A'));
        formula=result('Eigenvalues',values.join(', '),'Av = λv');
        const extra={complex:'No real eigendirections',scalar:'Every nonzero direction',defective:'One eigendirection',distinct:'Two eigendirections'};
        entries.push(['Real eigenspace',extra[e.kind]],...e.vectors.map((p,i)=>['Eigenvector '+(i+1),vector(p)]));
        break;
      }
      default:draw.push(matrixGeometry(ctx,a,true,'Geometry of A'));formula=result('Matrix A',matrixText(a),'v ↦ Av');
    }
    if(!draw.length){
      const e=wideRange(vectors.map(([, ,v])=>v),1.7);
      draw.push(n===2?plot(ctx,{id:'sandbox-vectors',title:'Vector geometry',x:[-e,e],y:[-e,e],equal:true,height:366,series:vectors.map(args=>arrow(...args))}):
        scene(ctx,{id:'sandbox-3d',title:'Vector geometry in 3D',extent:e,segments:vectors.map(([,c,v])=>segment([0,0,0],v,c,2.7,true)),legend:vectors.map(([name,c])=>({name,c}))}));
    }
    return draw.join('')+equation(formula,entries);
  }
};

const signalTypes=['Sinusoid',...shapes];
const component=(i,type,a,w,o,f,p)=>({['c'+i+'type']:type,['c'+i+'a']:a,['c'+i+'w']:w,['c'+i+'o']:o,['c'+i+'f']:f,['c'+i+'p']:p});
const componentDefaults={...component(0,'Sinusoid',1,.5,0,2,0),...component(1,'Gaussian',1,.4,-.75,4,0),...component(2,'Rectangular',.5,.65,1,7,0),...component(3,'Triangular',1,.5,1,8,0),...component(4,'Exponential',1,.35,-1,10,0)};
export const signalSandbox={
  title:'Signal construction sandbox',nav:'Signal construction',
  description:'Assemble a signal from basic components and inspect its spectrum, filtering or impulse response.',
  defaults:{count:2,...componentDefaults,mode:'Spectrum',window:6,filter:'Low-pass',lo:4,hi:10,htype:'Exponential',ha:2,hw:.5,ho:0},
  presets:{'Sine plus a Gaussian':{},'Two tones into a low-pass filter':{mode:'Filtering',...component(1,'Sinusoid',.6,.4,0,9,0)},'Pulse into an RC response':{count:1,mode:'Convolution',...component(0,'Rectangular',1,1.5,0,2,0)}},
  controls:s=>[select('mode','Signal analysis',['Spectrum','Filtering','Convolution']),number('window','Observation window (s)',2,8,.25),number('count','Components',1,5,1),
    ...Array.from({length:s.count},(_,i)=>{const p='c'+i, tone=s[p+'type']==='Sinusoid';
      return group('Component '+(i+1),[select(p+'type','Shape',signalTypes),...(tone?[number(p+'a','Amplitude',-3,3),number(p+'f','Frequency (Hz)',.25,28,.25),number(p+'p','Phase (°)',-180,180,1)]:shapeControls(p,s).slice(1))]);}),
    ...(s.mode==='Filtering'?filterControls(s):[]),...(s.mode==='Convolution'?[group('Impulse response',shapeControls('h',s)),hint('Convolution uses the selected finite observation window for the constructed input.')]:[])],
  help:docs,
  render(ctx,s) {
    const a=-s.window/2,b=-a, parts=Array.from({length:s.count},(_,i)=>{
      const p='c'+i, shape=readShape(s,p), tone=shape.type==='Sinusoid';
      return {shape,fn:tone?t=>sinusoid(shape.a,s[p+'f'],s[p+'p'],t):t=>signal(shape,t),cuts:tone?[]:shapeCuts(shape)};
    });
    const fn=t=>parts.reduce((v,r)=>v+r.fn(t),0), cuts=parts.flatMap(r=>r.cuts), spec=sampledSpectrum(fn,s.window,512);
    if(s.mode==='Filtering')return filterView(ctx,s,fn,s.window,'sandbox-filter');
    const input=plot(ctx,{id:'sandbox-signal',title:'Combined signal',x:[a,b],xl:'Time t (s)',yl:'Amplitude',height:321,
      series:[...parts.map((part,i)=>sidedCurve('Component '+(i+1),tones[i%tones.length],part.fn,a,b,part.cuts,720,{dash:true,w:1.25,opacity:.58})),sidedCurve('Sum','green',fn,a,b,cuts,1001)]});
    const span=Math.min(32,1/(2*spec.dt));
    if(s.mode==='Spectrum')return input+freqChart(ctx,'sandbox-spectrum','Finite-window spectrum',spec.bins,{x:[-span,span],yl:'|X(f)| (amplitude × s)'})+
      equation('X(fₖ) ≈ Δt ∑ x(tₙ)e^(−i2πfₖtₙ)',[['Samples',512],['Sample rate',fmt(1/spec.dt)+' Hz'],['Bin spacing',fmt(1/s.window)+' Hz']]);
    const h=readShape(s,'h'), kernel=t=>signal(h,t);
    const compact=parts.every(v=>['Rectangular','Triangular'].includes(v.shape.type)&&v.shape.o-v.shape.w>=a&&v.shape.o+v.shape.w<=b);
    const out=t=>{
      if(compact)return parts.reduce((v,r)=>v+convolution(r.shape,h,t),0);
      const ks=[a,...[...cuts,...shapeCuts(h).map(x=>t-x)].filter(x=>x>a&&x<b).sort((u,v)=>u-v),b];
      let sum=0;
      for(let i=1;i<ks.length;i++){
        const step=(ks[i]-ks[i-1])/128;
        for(let j=0;j<128;j++){const k=ks[i-1]+(j+.5)*step;sum+=step*fn(k)*kernel(t-k);}
      }
      return sum;
    };
    return input+plot(ctx,{id:'sandbox-convolution',title:'Impulse response and convolution',x:[a,b],xl:'Time t (s)',yl:'Amplitude',height:272,
      series:[sidedCurve('Impulse response','orange',kernel,a,b,shapeCuts(h),400,{dash:true}),curve('Output','green',out,a,b,301)]})+
      equation('y(t) ≈ ∫ₐᵇ x(τ)h(t−τ) dτ',[['Integration window',fmt(a)+' to '+fmt(b)+' s'],['Method',compact?'Component-wise convolution':'Finite-window midpoint quadrature']]);
  }
};
