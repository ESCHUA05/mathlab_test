import {TAU,lin,periodic,waveNames,harmonics,harmonicValue,sampledSpectrum,applyFilter,response,shapes,signal,convolution,convolutionExact,convBounds,discrete,frequencyConvolution} from './math.mjs';
import {plot,line,curve,arrow,fmt} from './plot.mjs';
import {number,select,toggle,field,group,hint,equation,warning,anim} from './controls.mjs';

const palette=['blue','orange','purple','red','axis'];
const sinusoid=(a,f,p,t)=>a*Math.sin(TAU*f*t+p*Math.PI/180);
const timeRange=d=>[-d/2,d/2];
const spectra=(xs,key='mag')=>xs.map(bin=>[bin.f,bin[key]]);
const split=(...plots)=>'<div class="split">'+plots.join('')+'</div>';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const sidedCurve=(name,c,f,a,b,cuts=[],count=420,opt={})=>{
  const delta=(b-a)*1e-8, inside=cuts.filter(x=>x>a&&x<b);
  const x=[...lin(a,b,count),...inside.flatMap(x=>[x-delta,x,x+delta])].sort((x,y)=>x-y);
  return line(name,c,x.map(t=>[t,f(t)]),{cuts:inside,...opt});
};
const freqChart=(ctx,id,title,bins,options={})=>plot(ctx,{id,title,x:options.x??[bins[0].f,bins.at(-1).f],xl:'Frequency f (Hz)',yl:options.yl??'Magnitude',height:options.height??252,series:[line(options.name??'Magnitude',options.c??'purple',spectra(bins,options.key),{stems:options.stems}),...(options.extra??[])],note:options.note});

const makeSines=(...values)=>Object.fromEntries(values.flatMap(([a,f,p],i)=>[['a'+i,a],['f'+i,f],['p'+i,p],['show'+i,true]]));
const sineDefaults={...makeSines([1,2,0],[.65,3.5,20],[.55,5,0],[.4,8,0],[.3,12,0]),count:2,window:2,cursor:0};
export const superposition={
  title:'Sinusoidal superposition',nav:'Superposition',
  description:'Build a signal by adding amplitudes point by point in time.',
  defaults:sineDefaults,
  presets:{
    'Constructive interference':{...makeSines([1,2,0],[1,2,0])},
    'Destructive interference':{...makeSines([1,2,0],[.65,2,180])},
    'Complete phase cancellation':{...makeSines([1,2,0],[1,2,180])},
    'Beats at 1 Hz':{window:3,...makeSines([1,5,0],[1,6,0])},
    'Three harmonics':{count:3,...makeSines([1,1,0],[.4,2,0],[.25,3,0])}
  },
  controls:s=>[number('count','Components',1,5,1),number('window','Time window (s)',.5,5,.1),...Array.from({length:s.count},(_,i)=>group('Sinusoid '+(i+1),[
    number('a'+i,'Amplitude',-3,3),number('f'+i,'Frequency (Hz)',.2,20,.1),number('p'+i,'Phase (°)',-180,180,1),toggle('show'+i,'Show component curve')
  ]))],
  animation:s=>anim('cursor','Time cursor',0,s.window,.01,{duration:5,format:v=>fmt(v)+' s'}),
  help:[
    'At every time, the sum takes the signed heights of its component waves and adds them.',
    'With f in Hz and phase φ expressed in radians in the formula, a sinusoid is A sin(2πft + φ). The controls use degrees.',
    'Choose complete phase cancellation. Both input curves have amplitude 1 and the sum vanishes. Two nearby frequencies instead give a slowly varying envelope.',
    'Adding AC waveforms is fundamental to communications, audio, interference analysis and circuit superposition.'
  ],
  render(ctx,s){
    const parts=Array.from({length:s.count},(_,i)=>t=>sinusoid(s['a'+i],s['f'+i],s['p'+i],t));
    const sum=t=>parts.reduce((v,f)=>v+f(t),0);
    const series=parts.flatMap((f,i)=>s['show'+i]?[curve('Component '+(i+1),palette[i],f,0,s.window,701,{dash:true,w:1.4})]:[]);
    series.push(curve('Sum','green',sum,0,s.window,701),{vertical:s.cursor,c:'axis',dash:true},line('','green',[[s.cursor,sum(s.cursor)]],{dots:true}));
    return plot(ctx,{id:'sines',title:'Time-domain superposition',x:[0,s.window],xl:'Time t (s)',yl:'Amplitude',height:360,series})+
      equation('y(t) = ∑ Aₖ sin(2π fₖ t + φₖ)',[['Time',fmt(s.cursor)+' s'],['Sum at cursor',fmt(sum(s.cursor))],...parts.map((f,i)=>['Component '+(i+1),fmt(f(s.cursor))])]);
  }
};

function waveformCuts(type,f,shift,a,b) {
  if(type!=='Square'&&type!=='Sawtooth')return [];
  const step=1/(type==='Square'?2*f:f);
  return Array.from({length:Math.ceil((b-a)/step)+3},(_,i)=>shift+(Math.floor((a-shift)/step)+i)*step);
}
export const fourierSeries={
  title:'Fourier series',nav:'Fourier series',
  description:'Build a periodic waveform one harmonic at a time.',
  defaults:{wave:'Square',f:1,a:1,terms:5,shift:0,components:false,phase:false,epicycles:false,motion:'Add harmonics',cursor:.2},
  presets:{'Square wave and Gibbs overshoot':{terms:12},'Triangle wave':{wave:'Triangle',terms:7},'Rising sawtooth':{wave:'Sawtooth',terms:12},'Pure sinusoid':{wave:'Sine',terms:1}},
  controls:s=>[select('wave','Periodic waveform',Object.entries(waveNames)),number('f','Fundamental f₀ (Hz)',.25,8,.05),number('a','Amplitude',.1,3),number('shift','Time shift (s)',-2,2,.01),
    ...(s.wave!=='Sine'?[number('terms','Nonzero terms',1,50,1)]:[]),toggle('components','Show harmonic components'),toggle('phase','Show spectral phase'),
    toggle('epicycles','Show rotating vectors'),...(s.epicycles?[number('cursor','Time cursor (s)',-1/s.f,1/s.f,.001),...(s.wave!=='Sine'?[select('motion','Playback variable',['Add harmonics','Rotate vectors'])]:[])]:[])],
  animation:s=>s.epicycles&&(s.motion==='Rotate vectors'||s.wave==='Sine')?
    anim('cursor','Rotating vector time',-1/s.f,1/s.f,.01/s.f,{duration:8,format:v=>fmt(v)+' s'}):
    s.wave==='Sine'?null:anim('terms','Number of nonzero terms',1,50,1,{duration:12,format:v=>v+' terms'}),
  help:[
    'A periodic signal can be assembled from sinusoids at whole-number multiples of its fundamental frequency.',
    'The real Fourier series uses cosine coefficients aₙ and sine coefficients bₙ. The spectrum here shows √(aₙ²+bₙ²), the peak amplitude of each real harmonic.',
    'In the square and triangle presets, the first N terms extend to harmonic order 2N−1. At jumps the series converges to the midpoint. Gibbs overshoot persists as terms are added, while its neighborhood narrows.',
    'Fourier series show which harmonics contribute to distortion in power supplies, switching circuits and waveform generators.'
  ],
  render(ctx,s) {
    const hs=harmonics(s.wave,s.terms,s.a), order=hs.at(-1).n;
    const [a,b]=[-1/s.f,1/s.f], u=t=>s.f*(t-s.shift), f=t=>s.a*periodic(s.wave,u(t));
    const approx=t=>hs.reduce((sum,h)=>sum+harmonicValue(h,u(t)),0);
    const count=Math.max(601,order*20+1);
    const cuts=waveformCuts(s.wave,s.f,s.shift,a,b);
    const original=sidedCurve('Original waveform','blue',f,a,b,cuts,480,{dash:true});
    const pieces=s.components?hs.slice(0,8).map((h,i)=>curve('n = '+h.n,i%2?'purple':'orange',t=>harmonicValue(h,u(t)),a,b,601,{w:1,opacity:.54})):[];
    const cursor=s.epicycles?[{vertical:s.cursor,c:'axis',dash:true},line('Vector projection','orange',[[s.cursor,approx(s.cursor)]],{dots:true})]:[];
    const time=plot(ctx,{id:'series-time',title:'Waveform reconstruction',x:[a,b],y:[-s.a*1.48,s.a*1.48],xl:'Time t (s)',yl:'Amplitude',height:332,series:[original,...pieces,curve('Fourier approximation','green',approx,a,b,count),...cursor],
      note:s.components&&hs.length>8?'The first eight components are drawn individually. The green curve uses every included term.':''});
    const spec=plot(ctx,{id:'series-spec',title:'Harmonic spectrum',x:[0,Math.max(5,order+2)*s.f],xl:'Frequency (Hz)',yl:'Peak amplitude',height:238,
      series:[line('Included harmonics','purple',hs.map(h=>[h.n*s.f,Math.hypot(h.a,h.b)]),{stems:true,radius:3})]});
    const error=plot(ctx,{id:'series-error',title:'Approximation error',x:[a,b],xl:'Time t (s)',yl:'Original − approximation',height:238,
      series:[sidedCurve('Pointwise error','red',t=>f(t)-approx(t),a,b,cuts,count)]});
    const phase=s.phase?plot(ctx,{id:'series-phase',title:'Harmonic phase',x:[0,Math.max(5,order+2)*s.f],y:[-190,190],xl:'Frequency (Hz)',yl:'Phase (°)',height:225,
      series:[line('Cosine-reference phase','purple',hs.map(h=>[h.n*s.f,Math.atan2(Math.sin(Math.atan2(-h.b,h.a)-TAU*h.n*s.f*s.shift),Math.cos(Math.atan2(-h.b,h.a)-TAU*h.n*s.f*s.shift))*180/Math.PI]),{stems:true,radius:3})]}):'';
    const energy=s.a*s.a*({Square:1,Triangle:1/3,Sawtooth:1/3,Sine:1/2}[s.wave]);
    const mse=Math.max(0,energy-hs.reduce((sum,h)=>sum+(h.a*h.a+h.b*h.b)/2,0));
    let epicycles='';
    if(s.epicycles) {
      let point=[0,0];
      const paths=hs.flatMap((h,i)=>{
        const center=point, theta=TAU*h.n*u(s.cursor), r=Math.hypot(h.a,h.b);
        point=[center[0]+harmonicValue(h,u(s.cursor)),center[1]+h.a*Math.sin(theta)-h.b*Math.cos(theta)];
        const ring=line(i?'':'Phasor orbits','purple',lin(0,TAU,28).map(t=>[center[0]+r*Math.cos(t),center[1]+r*Math.sin(t)]),{w:1,opacity:.33,dash:true});
        return [ring,arrow(i?'':'Rotating terms','orange',point,center)];
      });
      const radius=Math.max(1,hs.reduce((s,h)=>s+Math.hypot(h.a,h.b),0))*1.07;
      epicycles=plot(ctx,{id:'epicycles',title:'Harmonic phasors',x:[-radius,radius],y:[-radius,radius],xl:'Real projection',yl:'Imaginary component',height:360,equal:true,
        series:[...paths,line('Projection onto real axis','green',[point,[point[0],0]],{dash:true}),line('Vector sum','green',[point],{dots:true})],
        note:'The real component of the summed rotating vectors equals the Fourier approximation at the time cursor.'});
    }
    return time+epicycles+split(spec,error)+phase+equation('xₙ(t) = ∑ [aₖ cos(2πkf₀(t−t₀)) + bₖ sin(2πkf₀(t−t₀))]',[
      ['Nonzero terms',hs.length],['Highest harmonic order',order],['RMS error over one period',fmt(Math.sqrt(mse))]
    ]);
  }
};

const transformTypes=['Sine','Two sinusoids','Rectangular','Gaussian','Exponential'];
function transformSignal(s) {
  if(s.kind==='Sine'||s.kind==='Two sinusoids')return t=>sinusoid(s.a,s.f,s.phase,t)+(s.kind==='Two sinusoids'?sinusoid(.55*s.a,s.f2,0,t):0);
  return t=>signal({type:s.kind,a:s.a,w:s.w,o:s.o},t);
}
function analytical(s,f){
  const p=TAU*f*s.o;
  let mag;
  if(s.kind==='Rectangular'){const u=Math.PI*f*s.w;mag=s.a*s.w*(u===0?1:Math.sin(u)/u);}
  else if(s.kind==='Gaussian')mag=s.a*s.w*Math.sqrt(TAU)*Math.exp(-.5*(TAU*f*s.w)**2);
  else {const u=TAU*f*s.w;return [s.a*s.w*(Math.cos(p)-u*Math.sin(p))/(1+u*u),-s.a*s.w*(Math.sin(p)+u*Math.cos(p))/(1+u*u)];}
  return [mag*Math.cos(p),-mag*Math.sin(p)];
}
export const transform={
  title:'Fourier transform',nav:'Fourier transform',
  description:'See how changing time-domain signals moves and reshapes their spectra.',
  defaults:{kind:'Two sinusoids',a:1,f:3,f2:7,phase:0,w:.8,o:0,duration:4,span:12,phasePlot:true,samples:'Analytical when available'},
  presets:{'Single spectral pair':{kind:'Sine'},'Two spectral pairs':{},'Rectangular pulse → sinc':{kind:'Rectangular'},'Gaussian → Gaussian':{kind:'Gaussian',w:.35},'Causal exponential':{kind:'Exponential',w:.45}},
  controls:s=>[select('kind','Input signal',transformTypes),number('a','Amplitude',.1,3),...(s.kind.includes('sinusoid')||s.kind==='Sine'?[number('f','Frequency 1 (Hz)',.25,30,.25),...(s.kind==='Two sinusoids'?[number('f2','Frequency 2 (Hz)',.25,30,.25)]:[]),number('phase','Phase (°)',-180,180,1)]:[number('w','Width or time constant (s)',.1,3,.05),number('o','Time offset (s)',-3,3,.05)]),number('duration','Time window (s)',1,12,.25),number('span','Frequency view ± Hz',2,32,.5),
    select('samples','Transform method',['Analytical when available','Sampled FFT']),toggle('phasePlot','Show phase')],
  help:[
    'The transform measures how much a signal matches each frequency and gives both its magnitude and phase.',
    'MathLab uses X(f) = ∫ x(t)e^(−i2πft) dt. Sampled transforms use Δt times a centered two-sided FFT and use frequencies in Hz.',
    'Narrow the rectangular pulse. Its spectral main lobe widens. A finite observation window spreads the spectral energy of an off-bin sinusoid.',
    'Spectra reveal carrier frequencies, interference and occupied bandwidth in wireless systems and instrumentation.'
  ],
  render(ctx,s){
    const [a,b]=timeRange(s.duration), fn=transformSignal(s);
    const isTone=s.kind==='Sine'||s.kind==='Two sinusoids';
    const exact=!isTone&&s.samples==='Analytical when available';
    const spec=exact?null:sampledSpectrum(fn,s.duration,512);
    const bins=exact?lin(-s.span,s.span,721).map(f=>{const [re,im]=analytical(s,f);return {f,mag:Math.hypot(re,im),phase:Math.atan2(im,re)};}):spec.bins;
    const top=Math.max(...bins.map(b=>b.mag));
    const plots=freqChart(ctx,'ft-mag','Magnitude spectrum',bins,{x:[-s.span,s.span],stems:false,yl:'|X(f)| (amplitude × s)'});
    const phase=bins.map(({f,mag,phase})=>({f,val:mag>top*1e-6?phase*180/Math.PI:NaN}));
    const cuts=s.kind==='Rectangular'?[s.o-s.w/2,s.o+s.w/2]:s.kind==='Exponential'?[s.o]:[];
    const aliased=!exact&&isTone&&Math.max(s.f,s.kind==='Two sinusoids'?s.f2:0)>=1/(2*spec.dt);
    return (aliased?warning('At least one sinusoid reaches the Nyquist limit and its sampled spectrum can alias.'):'')+
      plot(ctx,{id:'ft-time',title:'Input in time',x:[a,b],xl:'Time t (s)',yl:'Amplitude',height:298,series:[sidedCurve('x(t)','blue',fn,a,b,cuts,1001)],note:exact?'The time plot shows a window of the signal. The analytical transform uses its full domain.':'The FFT uses 512 samples in this observation window.'})+plots+
      (s.phasePlot?freqChart(ctx,'ft-phase','Phase spectrum',phase,{x:[-s.span,s.span],key:'val',name:'Phase',yl:'Phase (°)',note:'Phase is hidden where magnitude is less than one millionth of its peak.'}):'')+
      equation('X(f) = ∫₋∞^∞ x(t) e^(−i2πft) dt',exact?[['Method','Analytical Fourier transform']]:[['Method','Finite-window sampled FFT'],['Sample rate',fmt(1/spec.dt)+' Hz'],['Bin spacing',fmt(1/s.duration)+' Hz'],['Nyquist',fmt(1/(2*spec.dt))+' Hz']]);
  }
};

export const filterTypes=['Low-pass','High-pass','Band-pass','Band-stop','RC low-pass'];
const filterControls=s=>[select('filter','Filter response',filterTypes),number('lo',s.filter.startsWith('Band')?'Lower cutoff (Hz)':'Cutoff (Hz)',.25,24,.25),...(s.filter.startsWith('Band')?[number('hi','Upper cutoff (Hz)',.5,30,.25)]:[])];
export function filterView(ctx,s,fn,window=4,id='filter') {
  if(s.filter.startsWith('Band')&&s.hi<=s.lo)return warning('Set the upper cutoff above the lower cutoff.');
  const input=sampledSpectrum(fn,window,512), output=applyFilter(input,s.filter,s.lo,s.hi), [a,b]=timeRange(window);
  const maxF=Math.min(32,1/(2*input.dt)), fLimits=[-maxF,maxF];
  const H=lin(...fLimits,501).map(f=>{const [re,im]=response(s.filter,f,s.lo,s.hi);return {f,mag:Math.hypot(re,im),phase:Math.atan2(im,re)*180/Math.PI};});
  const settings=s.filter==='RC low-pass'?[['Time constant RC',fmt(1/(TAU*s.lo))+' s'],['Magnitude at cutoff','1/√2'],['Phase at +cutoff','−45°']]:[['Model','Ideal frequency mask']];
  return plot(ctx,{id:id+'-time',title:'Input and filtered output',x:[a,b],xl:'Time t (s)',yl:'Amplitude',height:299,series:[line('Input','blue',input.time.map((t,i)=>[t,input.samples[i]]),{dash:true}),line('Filtered output','green',input.time.map((t,i)=>[t,output.output[i]]))]})+
    split(freqChart(ctx,id+'-spectra','Input and output spectra',input.bins,{x:fLimits,name:'Input',extra:[line('Output','green',spectra(output.bins))]}),
      freqChart(ctx,id+'-response','Filter magnitude response',H,{x:fLimits,name:'Gain |H(f)|',yl:'Gain'}))+
    (s.filter==='RC low-pass'?freqChart(ctx,id+'-phase','RC phase response',H,{x:fLimits,key:'phase',name:'Phase',yl:'Phase (°)'}):'')+
    equation(s.filter==='RC low-pass'?'H(f) = 1/(1 + i2πfRC)     ·     Y(f) = H(f)X(f)':'Y(f) = H(f)X(f)',[...settings,['Reconstruction','Inverse FFT of the sampled window']]);
}
export const filtering={
  title:'Frequency filtering',nav:'Frequency filtering',
  description:'Remove or attenuate selected frequency components and reconstruct the output.',
  defaults:{...makeSines([1,2,0],[.4,11,0],[.3,17,0]),count:2,filter:'Low-pass',lo:5,hi:14},
  presets:{'Remove high-frequency noise':{},'RC low-pass and phase lag':{filter:'RC low-pass',lo:3},'Band-pass around 11 Hz':{filter:'Band-pass',lo:9,hi:13,count:3},'Reject a narrow interference band':{filter:'Band-stop',lo:9,hi:13,count:3}},
  controls:s=>[...filterControls(s),number('count','Input sinusoids',1,3,1),...Array.from({length:s.count},(_,i)=>group('Sinusoid '+(i+1),[number('a'+i,'Amplitude',-3,3),number('f'+i,'Frequency (Hz)',.25,24,.25),number('p'+i,'Phase (°)',-180,180,1)]))],
  help:[
    'A filter gives each frequency a gain and a phase shift.',
    'The output spectrum is the complex product Y(f) = H(f)X(f). An inverse FFT then reconstructs the sampled output.',
    'Compare the ideal low-pass filter with the RC example. The RC gain rolls off gradually and its phase varies with frequency.',
    'A capacitor and resistor implement a first-order low-pass filter used in anti-aliasing and noise reduction.'
  ],
  render(ctx,s){return filterView(ctx,s,t=>Array.from({length:s.count},(_,i)=>sinusoid(s['a'+i],s['f'+i],s['p'+i],t)).reduce((a,b)=>a+b,0));}
};

const shapeCuts=s=>s.type==='Rectangular'?[s.o-s.w/2,s.o+s.w/2]:s.type==='Step'||s.type==='Exponential'?[s.o]:[];
export const shapeControls=(p,s)=>[
  select(p+'type','Shape',shapes),number(p+'a','Amplitude',-3,3),...(s[p+'type']==='Step'?[]:[number(p+'w',s[p+'type']==='Exponential'?'Time constant (s)':s[p+'type']==='Gaussian'?'Standard deviation (s)':s[p+'type']==='Triangular'?'Half width (s)':'Pulse width (s)',.1,4,.05)]),number(p+'o','Time offset (s)',-3,3,.05)
];
export const readShape=(s,p)=>({type:s[p+'type'],a:s[p+'a'],w:s[p+'w'],o:s[p+'o']});
const rectDefaults={ftype:'Rectangular',fa:1,fw:2,fo:0,gtype:'Rectangular',ga:1,gw:2,go:0,t:.6,window:6,stage:'Multiply and integrate'};
export const continuousConvolution={
  title:'Continuous-time convolution',nav:'Continuous convolution',
  description:'Flip, shift, multiply and integrate to find the response at each time.',
  defaults:rectDefaults,
  presets:{'Equal rectangles → triangle':{},'Unequal rectangles → trapezoid':{gw:1},'Step response of an exponential':{ftype:'Step',gtype:'Exponential',gw:1,t:1},
    'Rectangular input through RC circuit':{fw:2,gtype:'Exponential',gw:.5,ga:2,t:1},'Gaussian pulses':{ftype:'Gaussian',fw:.65,gtype:'Gaussian',gw:.45}},
  controls:s=>[select('stage','Construction stage',['Original signals','Reflect g','Reflect and shift g','Multiply and integrate']),group('Input f',shapeControls('f',s)),group('Kernel g',shapeControls('g',s)),number('t','Output time t (s)',-s.window,s.window,.02),number('window','Time view ± seconds',2,12,.5),
    ...(s.gtype==='Exponential'? [hint('For a unit-gain RC kernel, set g amplitude to the reciprocal of its time constant.')]:[])],
  animation:s=>anim('t','Convolution shift',-s.window,s.window,.02,{duration:8,format:v=>fmt(v)+' s'}),
  help:[
    'The output at t is the signed area under the product of f(τ) and the flipped, shifted kernel g(t−τ).',
    'The defining integral runs over all real τ. The first panel shows a finite slice around the origin. Numerical cases truncate Gaussian tails at ±8σ and causal exponential tails at 28 time constants.',
    'With equal rectangular pulses the overlap length grows and then shrinks linearly. When the widths differ, there is a plateau where the smaller pulse fits completely inside the larger one.',
    'An LTI circuit’s output is its input convolved with its impulse response. The RC preset uses h(t) = 2e^(−2t)u(t), a unit-gain impulse response with RC = 0.5 s.'
  ],
  render(ctx,s) {
    const f=readShape(s,'f'),g=readShape(s,'g'),w=s.window,t=s.t;
    const sf=x=>signal(f,x), sg=x=>signal(g,x), shifted=x=>sg(t-x), product=x=>sf(x)*shifted(x);
    const fc=shapeCuts(f), gc=shapeCuts(g), shiftedCuts=gc.map(x=>t-x), cuts=[...fc,...shiftedCuts];
    const stages={
      'Original signals':['Original g(τ)',sg,gc],
      'Reflect g':['Reflected g(−τ)',x=>sg(-x),gc.map(x=>-x)],
      'Reflect and shift g':['Shifted g(t−τ)',shifted,shiftedCuts],
      'Multiply and integrate':['Shifted g(t−τ)',shifted,shiftedCuts]
    };
    const [tag,fn,c]=stages[s.stage], y=convolution(f,g,t), exact=convolutionExact(f,g);
    const bounds=convBounds(f,g,t), shown=[Math.max(bounds[0],-w),Math.min(bounds[1],w)];
    const knots=[-w,...cuts.filter(x=>x>-w&&x<w).sort((a,b)=>a-b),w];
    const areas=knots.slice(1).flatMap((end,i)=>{
      const start=knots[i], eps=(end-start)*1e-8;
      if(end===start||product((start+end)/2)===0)return [];
      return [curve('',product((start+end)/2)<0?'red':'green',product,start+eps,end-eps,96,{fill:true,w:1.7})];
    });
    const integration=s.stage==='Multiply and integrate'?plot(ctx,{id:'conv-product',title:'Product and signed area',x:[-w,w],xl:'Integration variable τ (s)',yl:'Product',height:236,series:[
      sidedCurve('f(τ)g(t−τ)','purple',product,-w,w,cuts,500),...areas],note:bounds[1]>bounds[0]&&(shown[0]>bounds[0]||shown[1]<bounds[1])?'Some integration area lies outside the displayed τ window.':''}):'';
    return plot(ctx,{id:'conv-shift',title:'Signals and moving overlap',x:[-w,w],xl:'Integration variable τ (s)',yl:'Amplitude',height:291,series:[
      sidedCurve('Input f(τ)','blue',sf,-w,w,fc),
      ...(s.stage==='Original signals'?[]:[sidedCurve('Original g(τ)','purple',sg,-w,w,gc,420,{dash:true,w:1.4,opacity:.58})]),
      sidedCurve(tag,'orange',fn,-w,w,c)]})+integration+
      plot(ctx,{id:'conv-out',title:'Convolution output',x:[-w,w],xl:'Output time t (s)',yl:'y(t)',height:246,
        series:[curve('y(t)','green',k=>convolution(f,g,k),-w,w,301),{vertical:t,c:'axis',dash:true},line('Current y(t)','orange',[[t,y]],{dots:true,radius:5})]})+
      equation('y(t) = (f ∗ g)(t) = ∫₋∞^∞ f(τ)g(t−τ) dτ',[['Current time',fmt(t)+' s'],['Signed integral',fmt(y)],['Method',exact?'Analytical':'Numerical midpoint quadrature']]);
  }
};

export function parseSequence(text) {
  const raw=text.trim();
  if(!raw)return null;
  const parts=raw.split(/(?:\s*,\s*|\s+)/), values=parts.map(Number);
  if(parts.length>12||parts.some(p=>!p||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i.test(p))||values.some(v=>!Number.isFinite(v)||Math.abs(v)>1e4))return null;
  return values;
}
const seqSeries=(name,c,values,o)=>line(name,c,values.map((v,i)=>[o+i,v]),{stems:true,radius:4});
export const discreteConvolution={
  title:'Discrete-time convolution',nav:'Discrete convolution',
  description:'Step through the exact sample multiplications behind each output value.',
  defaults:{x:'1, 2, 1',h:'1, 1',ox:0,oh:0,index:1,theorem:false},
  presets:{'Rectangular sequences':{},'Three-point moving average':{x:'0, 1, 3, 5, 3, 1, 0',h:'.333333333333, .333333333333, .333333333333',index:3},'FIR difference filter':{x:'1, 1, 2, 2, 4, 4',h:'1, -1',index:3},'Shifted unit impulse':{x:'1, -2, 3, 1',h:'1',ox:-1,oh:2,index:2}},
  controls:()=>[field('x','Input samples x[k]'),number('ox','First input index',-10,10,1),field('h','Impulse response h[k]'),number('oh','First response index',-10,10,1),toggle('theorem','Show convolution theorem'),hint('Enter up to 12 comma-separated real values per sequence.')],
  animation:s=>{
    const x=parseSequence(s.x),h=parseSequence(s.h);
    return x&&h?anim('index','Output index',s.ox+s.oh,s.ox+s.oh+x.length+h.length-2,1,{duration:5,format:v=>'n = '+v}):null;
  },
  help:[
    'Reverse the impulse response and slide it along the input samples. Each output value is the sum of the overlapping products.',
    'The supports start at the specified first indices. Samples outside their supports are zero. Output support begins at the sum of the two first indices.',
    'Try the shifted unit impulse and follow the index labels. In the theorem view, zero-padding supplies enough FFT bins to reconstruct linear convolution.',
    'Digital filters use this sliding sum to smooth, differentiate or extract components of sampled signals.'
  ],
  render(ctx,s) {
    const x=parseSequence(s.x),h=parseSequence(s.h);
    if(!x||!h)return warning('Each sequence needs 1–12 finite numbers between −10,000 and 10,000.');
    const start=s.ox+s.oh, y=discrete(x,h), end=start+y.length-1, n=clamp(s.index,start,end);
    const kr=[Math.min(s.ox,s.oh,n-s.oh-h.length+1)-1,Math.max(s.ox+x.length-1,s.oh+h.length-1,n-s.oh)+1];
    const rows=x.map((v,i)=>{const k=s.ox+i, j=n-k, inside=j>=s.oh&&j<s.oh+h.length;const value=inside?h[j-s.oh]:0;return {k,v,j,value,p:v*value};});
    const table='<table class="math-table"><thead><tr><th scope="col">k</th><th scope="col">x[k]</th><th scope="col">h[n−k]</th><th scope="col">Product</th></tr></thead><tbody>'+rows.map(r=>`<tr><td>${r.k}</td><td>${fmt(r.v)}</td><td>h[${r.j}] = ${fmt(r.value)}</td><td>${fmt(r.v)} × ${fmt(r.value)} = ${fmt(r.p)}</td></tr>`).join('')+'</tbody></table>';
    let papers='';
    if(s.theorem) {
      const r=frequencyConvolution(x,h), error=Math.max(...r.out.map((v,i)=>Math.abs(v-y[i])));
      const bin=Array.from({length:r.n},(_,i)=>i-Math.floor(r.n/2));
      const fpoints=(re,im)=>bin.map(k=>[k,Math.hypot(re[(k+r.n)%r.n],im[(k+r.n)%r.n])]);
      papers=split(plot(ctx,{id:'theorem-input',title:'Zero-padded input spectra',x:[bin[0]-.5,bin.at(-1)+.5],xl:'Centered DFT bin k',yl:'Magnitude',height:233,series:[line('|X[k]|','blue',fpoints(r.a.re,r.a.im),{stems:true}),line('|H[k]|','orange',fpoints(r.b.re,r.b.im),{dots:true})]}),
        plot(ctx,{id:'theorem-product',title:'Frequency-domain product',x:[bin[0]-.5,bin.at(-1)+.5],xl:'Centered DFT bin k',yl:'Magnitude',height:233,series:[line('|X[k]H[k]|','purple',fpoints(r.re,r.im),{stems:true})]}))+
        plot(ctx,{id:'theorem-inverse',title:'Direct and FFT-based convolution',x:[start-1,end+1],xl:'Output index n',yl:'Sample value',height:226,series:[seqSeries('Direct convolution','green',y,start),line('IFFT of product','purple',r.out.map((v,i)=>[start+i,v]),{dots:true,radius:2})]})+
        equation('DFT{x ∗ h} = X[k]H[k]     ·     N ≥ Lₓ + Lₕ − 1',[['Padded FFT length',r.n],['Maximum reconstruction difference',fmt(error)],['Index origin',start]]);
    }
    return plot(ctx,{id:'disc-input',title:'Samples and shifted response',x:kr,xl:'Sample index k',yl:'Sample value',height:280,series:[
      seqSeries('Input x[k]','blue',x,s.ox),line('Original h[k]','purple',h.map((v,i)=>[s.oh+i,v]),{stems:true,dash:true,radius:2}),seqSeries('Shifted h[n−k]','orange',[...h].reverse(),n-s.oh-h.length+1)]})+
      split(plot(ctx,{id:'disc-products',title:'Sample products',x:kr,xl:'Sample index k',yl:'Product',height:232,series:[seqSeries('x[k]h[n−k]','purple',rows.map(r=>r.p),s.ox)]}),
        plot(ctx,{id:'disc-out',title:'Output sequence',x:[start-1,end+1],xl:'Output index n',yl:'y[n]',height:232,series:[seqSeries('Output y[n]','green',y,start),line('Current index','orange',[[n,y[n-start]]],{dots:true,radius:6})]}))+
      equation('y[n] = ∑ₖ x[k]h[n−k]',[['Index n',n],['Sum of products',fmt(y[n-start])]],table)+papers;
  }
};

export {sinusoid,filterControls,shapeCuts,sidedCurve,freqChart,split};
