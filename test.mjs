import assert from 'node:assert/strict';
import {eye,det,mv,mm,inverse,eigen,fft,harmonics,periodic,harmonicValue,sampledSpectrum,applyFilter,response,discrete,frequencyConvolution,convolution,functions,taylor,poly,surfaces,riemann,lin,expression,scale} from './math.mjs';
import {vectors,matrix,eigenvectors,determinants} from './linear.mjs';
import {superposition,fourierSeries,transform,filtering,continuousConvolution,discreteConvolution,parseSequence} from './signals.mjs';
import {derivatives,taylorTopic,gradient,integral} from './analysis.mjs';
import {functionSandbox,matrixSandbox,signalSandbox} from './sandbox.mjs';

const close=(a,b,tol=1e-10)=>assert.ok(Math.abs(a-b)<=tol,'Expected '+a+' to be within '+tol+' of '+b);
const arrayClose=(a,b,tol)=>{assert.equal(a.length,b.length);a.forEach((v,i)=>close(v,b[i],tol));};
let things=0;
function test(name,fn){fn();things++;console.log('PASS '+name);}
test('Identity and quarter-turn basis transforms',()=>{
  assert.deepEqual(mv(eye(3),[2,-1,4]),[2,-1,4]);
  const r=[[0,-1],[1,0]];
  assert.deepEqual(mv(r,[1,0]),[0,1]);assert.deepEqual(mv(r,[0,1]),[-1,0]);
});
test('Singular collapse, reflection determinant and inverse',()=>{
  const a=[[1,2],[2,4]], reflection=[[-1,0],[0,1]], z=[[2,1,0],[0,1,0],[1,0,3]];
  assert.equal(det(a),0);assert.deepEqual(mv(a,[-2,1]),[0,0]);assert.equal(det(reflection),-1);assert.equal(inverse(a),null);
  arrayClose(mm(z,inverse(z)).flat(),eye(3).flat());
});
test('Eigenpairs, complex rotation, scalar and defective matrices',()=>{
  const a=[[1.2,.6],[.4,.8]], report=eigen(a);
  report.vectors.forEach((v,i)=>arrayClose(mv(a,v),scale(v,report.values[i][0])));
  assert.equal(eigen([[0,-1],[1,0]]).kind,'complex');
  arrayClose(eigen([[0,-1],[1,0]]).values[0],[0,1]);
  assert.equal(eigen([[1,1],[0,1]]).kind,'defective');
  assert.equal(eigen([[2,0],[0,2]]).kind,'scalar');
  arrayClose(eigen([[1,0],[0,0]]).values.flat(),[1,0,0,0]);
});
test('Fourier coefficients agree with independently sampled definitions',()=>{
  const count=65536;
  for(const type of ['Square','Triangle','Sawtooth','Sine']){
    const terms=harmonics(type,6,1);
    if(type==='Square'||type==='Triangle')assert.deepEqual(terms.map(h=>h.n),[1,3,5,7,9,11]);
    for(const {a,b,n} of terms){
      let cosine=0,sine=0;
      for(let i=0;i<count;i++){
        const u=(i+.5)/count, v=periodic(type,u), t=2*Math.PI*n*u;
        cosine+=v*Math.cos(t);sine+=v*Math.sin(t);
      }
      close(a,cosine*2/count,1e-7);close(b,sine*2/count,1e-7);
    }
  }
  const overshoot=harmonics('Square',50,1).reduce((s,h)=>s+harmonicValue(h,.005),0);
  assert.ok(overshoot>1.17&&overshoot<1.19);
});
test('FFT normalization, inverse reconstruction and frequency bins',()=>{
  const s=sampledSpectrum(t=>Math.sin(2*Math.PI*3*t)+.5*Math.cos(2*Math.PI*7*t),4);
  const bins=new Map(s.bins.map(b=>[b.f,b]));
  close(bins.get(3).im,-2);close(bins.get(-3).im,2);
  close(bins.get(7).re,1);close(bins.get(-7).re,1);
  close(bins.get(5).mag,0);
  const r=fft(s.raw.re,s.raw.im,true);arrayClose(r.re,s.samples);arrayClose(r.im,Array(512).fill(0));
});
test('Ideal low-pass suppresses 11 Hz and first-order RC has the correct cutoff',()=>{
  const fn=t=>Math.sin(2*Math.PI*2*t)+.4*Math.sin(2*Math.PI*11*t), s=sampledSpectrum(fn,4);
  const r=applyFilter(s,'Low-pass',5,10);
  arrayClose(r.output,s.time.map(t=>Math.sin(2*Math.PI*2*t)));
  const [a,b]=response('RC low-pass',5,5,12);
  close(Math.hypot(a,b),1/Math.sqrt(2));close(Math.atan2(b,a),-Math.PI/4);
});
test('Equal and unequal rectangular pulses have triangle and trapezoid outputs',()=>{
  const rect=w=>({type:'Rectangular',a:1,w,o:0});
  for(const t of [-3,-1.5,-1,0,.5,1,2,3]){
    close(convolution(rect(2),rect(2),t),Math.max(0,2-Math.abs(t)));
    close(convolution(rect(2),rect(1),t),Math.max(0,Math.min(1,1.5-Math.abs(t))));
  }
});
test('Causal, Gaussian and signed continuous convolution cases',()=>{
  const u={type:'Step',a:1,w:1,o:0}, h={type:'Exponential',a:2,w:.5,o:0};
  close(convolution(u,h,1),1-Math.exp(-2));close(convolution(u,h,-1),0);
  const g={type:'Gaussian',a:-1,w:1,o:0};
  close(convolution(g,{...g,a:1},0),-Math.sqrt(Math.PI));
  const tri={type:'Triangular',a:1,w:1,o:0};
  close(convolution(tri,tri,0),2/3,8e-5);
});
test('Discrete convolution, shifted impulse and zero-padded theorem agreement',()=>{
  assert.deepEqual(discrete([1,2,1],[1,1]),[1,3,3,1]);
  const x=[1,-2,3,1], origin=-1, impulseOrigin=2;
  assert.deepEqual(discrete(x,[1]).map((v,i)=>[i+origin+impulseOrigin,v]),[[1,1],[2,-2],[3,3],[4,1]]);
  const h=[.2,.1,-.7,.5,1.25,.33];
  const result=frequencyConvolution(x,h);
  assert.ok(result.n>=x.length+h.length-1);arrayClose(result.out,discrete(x,h),1e-10);
  assert.deepEqual(parseSequence('1,-2, 3, .5'),[1,-2,3,.5]);
  assert.equal(parseSequence('1,,2'),null);
});
test('Derivatives, Taylor coefficients, gradient and definite integration',()=>{
  close(functions.Square.d(2.3),4.6);
  arrayClose(taylor('Exponential',0,5),[1,1,.5,1/6,1/24,1/120]);
  arrayClose(taylor('Sine',0,7),[0,1,0,-1/6,0,1/120,0,-1/5040]);
  arrayClose(taylor('Arctangent',0,7),[0,1,0,-1/3,0,1/5,0,-1/7]);
  close(poly(taylor('Arctangent',.9,15),.15),Math.atan(1.05));
  close(taylor('Diode',.27,1)[1],1e-6*Math.exp(.27/.02585)/.02585);
  assert.deepEqual(surfaces.Paraboloid.g(2,3),[4,6]);
  const f=functions.Square;
  close(f.F(1)-f.F(0),1/3);close(riemann(f.f,0,1,100,'Midpoint').reduce((a,b)=>a+b.area,0),1/3,1e-5);
  close(riemann(f.f,1,0,100,'Trapezoid').reduce((a,b)=>a+b.area,0),-1/3,2e-5);
});
test('Function grammar validates expressions and singular values',()=>{
  const fn=expression('-x^2+2^3^2+sqrt(abs(x))+a*sin(pi/2)');
  close(fn({x:4,a:2}),500);
  close(expression('2^-2')({}),.25);
  assert.ok(Number.isNaN(expression('1/(x-1)')({x:1})));
  assert.ok(Number.isNaN(expression('ln(x)')({x:-1})));
  assert.throws(()=>expression('2x'),/multiplication/);
  assert.throws(()=>expression('sin x'),/parentheses/);
});

const topicList=[vectors,matrix,eigenvectors,determinants,superposition,fourierSeries,transform,filtering,continuousConvolution,discreteConvolution,derivatives,taylorTopic,gradient,integral,functionSandbox,matrixSandbox,signalSandbox];
const edgeCases=[
  [vectors,{dim:'3D',third:true,v00:0,v01:0,v02:0}],
  [matrix,{dim:'3D',progress:0}],[determinants,{dim:'3D'}],[fourierSeries,{terms:50,phase:true,components:true,epicycles:true}],
  [transform,{kind:'Gaussian',samples:'Sampled FFT'}],[filtering,{filter:'Band-pass',lo:8,hi:2}],
  [continuousConvolution,{ftype:'Triangular',gtype:'Gaussian',ga:-1}],[discreteConvolution,{theorem:true}],
  [discreteConvolution,{x:'1,,2'}],[derivatives,{kind:'Logarithm',x0:-1}],
  [taylorTopic,{kind:'Reciprocal',center:1}],[taylorTopic,{kind:'Arctangent',center:-.7,compare:true,terms:true}],
  [gradient,{kind:'Gaussian'}],[integral,{hi:-1,lo:1,method:'Trapezoid'}],
  [functionSandbox,{count:4,f0:'1/(x-1.037)',measure:true}],[functionSandbox,{f0:'sqrt(',f1:'<wow>'}],
  [matrixSandbox,{dim:'3D',op:'Inverse'}],[signalSandbox,{mode:'Convolution'}]
];
let rendered=0;
test('Every topic, preset and selected edge state renders on desktop and mobile',()=>{
  for(const width of [1440,390]){
    globalThis.window={innerWidth:width};
    const combinations=topicList.flatMap(t=>[[t,{}],...Object.values(t.presets||{}).map(p=>[t,p])]).concat(edgeCases);
    for(const [topic, overrides] of combinations) {
      const state={...topic.defaults,...overrides};
      const context={views:{},cameras:{},plotMeta:{}};
      const html=topic.render(context,state);
      assert.ok(html.includes('<svg')||html.includes('class="warning"'),topic.title);
      assert.doesNotMatch(html,/(?:[ML]NaN|="NaN"|="Infinity")/,topic.title);
      assert.ok(topic.controls(state).length>0);
      rendered++;
    }
  }
});
console.log(things+' checks passed, including '+rendered+' render configurations.');
