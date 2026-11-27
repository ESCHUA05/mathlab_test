export const TAU = 2 * Math.PI;
export const lin = (a, b, count) => Array.from({length: count}, (_, i) => a + (b-a)*i/(count-1));
export const dot = (a,b) => a.reduce((sum, x, i) => sum+x*b[i],0);
export const mv = (a,v) => a.map(row => dot(row,v));
export const add = (a,b) => a.map((v,i) => v+b[i]);
export const sub = (a,b) => a.map((v,i) => v-b[i]);
export const scale = (a,k) => a.map(v => v*k);
export const norm = a => Math.hypot(...a);
export const cross = ([x,y,z],[u,v,w]) => [y*w-z*v,z*u-x*w,x*v-y*u];
export const eye = n => Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>Number(i===j)));
export const transpose = a => a[0].map((_,i)=>a.map(row=>row[i]));
export const mm = (a,b) => a.map(row=>transpose(b).map(col=>dot(row,col)));
const minor = (a,i,j) => a.filter((_,k)=>k!==i).map(row=>row.filter((_,k)=>k!==j));
export function det(a) {
  if(a.length===1) return a[0][0];
  return a[0].reduce((s,v,i)=>s+(-1)**i*v*det(minor(a,0,i)),0);
}
export function inverse(a) {
  const d=det(a);
  if(Math.abs(d)<=1e-12*Math.max(1,...a.flat().map(Math.abs))**a.length) return null;
  return transpose(a.map((row,i)=>row.map((_,j)=>(-1)**(i+j)*det(minor(a,i,j))/d)));
}
export function interpolate(a,t) {
  return a.map((row,i)=>row.map((v,j)=>t*v+(1-t)*Number(i===j)));
}
export function eigen([[a,b],[c,d]]) {
  const mid=(a+d)/2, disc=((a-d)/2)**2+b*c;
  const tol=32*Number.EPSILON*Math.max(Number.MIN_VALUE,((a-d)/2)**2,Math.abs(b*c));
  if(disc < -tol) return {kind:'complex', values:[[mid,Math.sqrt(-disc)],[mid,-Math.sqrt(-disc)]], vectors:[]};
  if(Math.abs(disc)<=tol && a===d && b===0 && c===0) return {kind:'scalar',values:[[mid,0],[mid,0]],vectors:[]};
  const root=Math.sqrt(Math.max(0,disc));
  const first=mid+(mid<0 ? -root : root), second=root===0 ? first : first===0 ? mid-root : (a*d-b*c)/first;
  const values=root===0?[mid]:[first,second].sort((i,j)=>j-i);
  const vectors=values.map(l=>{
    const rows=[[a-l,b],[c,d-l]].sort((r,s)=>norm(s)-norm(r));
    const [x,y]=rows[0], length=Math.hypot(x,y);
    return length ? [-y/length,x/length] : [1,0];
  });
  return {kind:values.length===1?'defective':'distinct',values:(values.length===1?[mid,mid]:values).map(v=>[v,0]),vectors};
}
export const waveNames = {'Square':'Square wave','Triangle':'Triangle wave','Sawtooth':'Rising sawtooth','Sine':'Sine wave'};
const cycles = u => u-Math.floor(u);
export function periodic(type,u) {
  const p=cycles(u);
  if(type==='Square') return p<.5?1:-1;
  if(type==='Triangle') return 4*Math.min(p,1-p)-1;
  if(type==='Sawtooth') return 2*p-1;
  return Math.sin(TAU*u);
}
export function harmonics(type,count,amp) {
  return Array.from({length:type==='Sine'?1:count},(_,i)=>{
    const n=type==='Square'||type==='Triangle'?2*i+1:i+1;
    if(type==='Triangle') return {n,a:-8*amp/(Math.PI*n)**2,b:0};
    const b=type==='Square'?4*amp/(Math.PI*n):type==='Sawtooth'?-2*amp/(Math.PI*n):amp;
    return {n,a:0,b};
  });
}
export const harmonicValue = ({n,a,b},cycles) => a*Math.cos(TAU*n*cycles)+b*Math.sin(TAU*n*cycles);

export function fft(real,imag=Array(real.length).fill(0),invert=false) {
  const n=real.length;
  if(!n || (n&(n-1))) throw new Error('FFT length must be a power of two.');
  const re=Array.from(real), im=Array.from(imag);
  for(let i=1,j=0;i<n;i++) {
    let bit=n>>1;
    for(; j&bit; bit>>=1) j^=bit;
    j^=bit;
    if(i<j) { [re[i],re[j]]=[re[j],re[i]]; [im[i],im[j]]=[im[j],im[i]]; }
  }
  for(let m=2;m<=n;m*=2) {
    for(let j=0;j<m/2;j++) {
      const angle=(invert?1:-1)*TAU*j/m, c=Math.cos(angle), s=Math.sin(angle);
      for(let k=j;k<n;k+=m) {
        const p=k+m/2, u=c*re[p]-s*im[p], v=s*re[p]+c*im[p];
        re[p]=re[k]-u; im[p]=im[k]-v; re[k]+=u; im[k]+=v;
      }
    }
  }
  return invert?{re:re.map(v=>v/n),im:im.map(v=>v/n)}:{re,im};
}
export function sampledSpectrum(fn,duration,n=512) {
  const dt=duration/n, time=Array.from({length:n},(_,i)=>(i-n/2)*dt);
  const samples=time.map(fn), raw=fft(samples);
  const bins=time.map((_,i)=>{
    const k=i-n/2, j=(k+n)%n, sign=k%2?-dt:dt;
    const re=sign*raw.re[j], im=sign*raw.im[j];
    return {f:k/duration,re,im,mag:Math.hypot(re,im),phase:Math.atan2(im,re)};
  });
  return {time,samples,bins,dt,raw};
}
export function response(type,f,low,high) {
  const a=Math.abs(f);
  if(type==='RC low-pass') {
    const ratio=f/low;
    return [1/(1+ratio*ratio),-ratio/(1+ratio*ratio)];
  }
  let gain=0;
  if(type==='Low-pass') gain=Number(a<=low);
  if(type==='High-pass') gain=Number(a>=low);
  if(type==='Band-pass') gain=Number(a>=low&&a<=high);
  if(type==='Band-stop') gain=Number(a<low||a>high);
  return [gain,0];
}
export function applyFilter(spec,type,low,high) {
  const re=[], im=[];
  const bins=spec.bins.map(({f,re:x,im:y},i)=>{
    const [a,b]=response(type,f,low,high), n=spec.bins.length, k=i-n/2, j=(k+n)%n, sign=k%2?-spec.dt:spec.dt;
    const xr=x*a-y*b, xi=x*b+y*a;
    re[j]=xr/sign; im[j]=j===n/2?0:xi/sign;
    return {f,mag:j===n/2?Math.abs(xr):Math.hypot(xr,xi)};
  });
  return {bins,output:fft(re,im,true).re};
}
export function discrete(x,h) {
  const output=Array(x.length+h.length-1).fill(0);
  x.forEach((v,k)=>h.forEach((w,j)=>{output[k+j]+=v*w;}));
  return output;
}
export function frequencyConvolution(x,h) {
  const n=2**Math.ceil(Math.log2(x.length+h.length-1));
  const pad=a=>[...a,...Array(n-a.length).fill(0)];
  const a=fft(pad(x)), b=fft(pad(h));
  const re=a.re.map((v,i)=>v*b.re[i]-a.im[i]*b.im[i]);
  const im=a.re.map((v,i)=>v*b.im[i]+a.im[i]*b.re[i]);
  return {n,a,b,re,im,out:fft(re,im,true).re.slice(0,x.length+h.length-1)};
}
export const shapes=['Rectangular','Triangular','Gaussian','Exponential','Step'];
export function signal({type,a,w,o},t) {
  const x=(t-o)/w;
  if(type==='Rectangular') return Math.abs(x)<=.5?a:0;
  if(type==='Triangular') return a*Math.max(0,1-Math.abs(x));
  if(type==='Gaussian') return a*Math.exp(-x*x/2);
  if(type==='Exponential') return x>=0?a*Math.exp(-x):0;
  return x>=0?a:0;
}
function support(s) {
  if(s.type==='Rectangular') return [s.o-s.w/2,s.o+s.w/2];
  if(s.type==='Triangular') return [s.o-s.w,s.o+s.w];
  if(s.type==='Gaussian') return [s.o-8*s.w,s.o+8*s.w];
  if(s.type==='Exponential') return [s.o,s.o+28*s.w];
  return [s.o,Infinity];
}
function breaks(s) {
  const [lo,hi]=support(s);
  return s.type==='Triangular'?[lo,s.o,hi]:[lo,hi].filter(Number.isFinite);
}
export function convBounds(a,b,t) {
  const [al,ah]=support(a),[bl,bh]=support(b);
  return [Math.max(al,t-bh),Math.min(ah,t-bl)];
}
export function convolution(a,b,t) {
  const u=t-a.o-b.o, amp=a.a*b.a;
  if(a.type==='Rectangular'&&b.type==='Rectangular') {
    return amp*Math.max(0,Math.min(a.w/2,u+b.w/2)-Math.max(-a.w/2,u-b.w/2));
  }
  if(a.type==='Gaussian'&&b.type==='Gaussian') {
    const variance=a.w*a.w+b.w*b.w;
    return amp*Math.sqrt(TAU)*a.w*b.w/Math.sqrt(variance)*Math.exp(-u*u/(2*variance));
  }
  if(a.type==='Step'&&b.type==='Step') return amp*Math.max(0,u);
  const stepExp=(a.type==='Step'&&b.type==='Exponential')||(b.type==='Step'&&a.type==='Exponential');
  if(stepExp) {
    const w=a.type==='Exponential'?a.w:b.w;
    return u>0?-amp*w*Math.expm1(-u/w):0;
  }
  const rectExp=(a.type==='Rectangular'&&b.type==='Exponential')||(b.type==='Rectangular'&&a.type==='Exponential');
  if(rectExp) {
    const r=a.type==='Rectangular'?a:b, e=a.type==='Exponential'?a:b;
    const hi=Math.min(r.w/2,u), lo=-r.w/2;
    return hi>lo?-amp*e.w*Math.exp(-(u-hi)/e.w)*Math.expm1((lo-hi)/e.w):0;
  }
  const [lo,hi]=convBounds(a,b,t);
  if(hi<=lo) return 0;
  const knots=[lo,...[...breaks(a),...breaks(b).map(x=>t-x)].filter(x=>x>lo&&x<hi).sort((x,y)=>x-y),hi];
  let total=0;
  for(let j=1;j<knots.length;j++) {
    const delta=(knots[j]-knots[j-1])/48;
    for(let i=0;i<48;i++) {
      const x=knots[j-1]+(i+.5)*delta;
      total+=delta*signal(a,x)*signal(b,t-x);
    }
  }
  return total;
}
export function convolutionExact(a,b) {
  const pair=[a.type,b.type].sort().join('/');
  return ['Rectangular/Rectangular','Gaussian/Gaussian','Step/Step','Exponential/Step','Exponential/Rectangular'].includes(pair);
}

export const functions = {
  'Square':{label:'x²',f:x=>x*x,d:x=>2*x,F:x=>x**3/3},
  'Cubic':{label:'x³',f:x=>x**3,d:x=>3*x*x,F:x=>x**4/4},
  'Sine':{label:'sin(x)',f:Math.sin,d:Math.cos,F:x=>-Math.cos(x)},
  'Cosine':{label:'cos(x)',f:Math.cos,d:x=>-Math.sin(x),F:Math.sin},
  'Exponential':{label:'exp(x)',f:Math.exp,d:Math.exp,F:Math.exp},
  'Logarithm':{label:'ln(x)',f:Math.log,d:x=>1/x,F:x=>x*Math.log(x)-x,min:0},
  'Logarithm (shifted)':{label:'ln(1+x)',f:Math.log1p,min:-1,r:a=>1+a},
  'Reciprocal':{label:'1/(1−x)',f:x=>x===1?NaN:1/(1-x),r:a=>Math.abs(1-a),pole:1},
  'Arctangent':{label:'arctan(x)',f:Math.atan,r:a=>Math.hypot(1,a)},
  'Diode':{label:'I(v) = Iₛ(expm1(v/Vₜ))',f:x=>1e-6*Math.expm1(x/.02585)}
};
export function taylor(type,a,n) {
  const coeff=[functions[type].f(a)];
  for(let k=1;k<=n;k++) {
    if(type==='Exponential'||type==='Diode') {
      const d=type==='Diode', prev=k===1&&d?1e-6*Math.exp(a/.02585):coeff[k-1];
      coeff.push(prev/k/(d?.02585:1));
    }
    else if(type==='Sine'||type==='Cosine') {
      coeff.push(k===1?(type==='Sine'?Math.cos(a):-Math.sin(a)):-coeff[k-2]/(k*(k-1)));
    }
    else if(type==='Logarithm (shifted)') coeff.push((-1)**(k-1)/(k*(1+a)**k));
    else if(type==='Reciprocal') coeff.push(1/(1-a)**(k+1));
    else if(type==='Arctangent') {
      const prev=k===1?1:0, q1=k>1?(k-1)*coeff[k-1]:0, q2=k>2?(k-2)*coeff[k-2]:0;
      coeff.push((prev-2*a*q1-q2)/(k*(1+a*a)));
    }
  }
  return coeff;
}
export const poly = (coeff,h) => coeff.reduceRight((p,c)=>p*h+c,0);
export const surfaces = {
  'Paraboloid':{label:'x² + y²',f:(x,y)=>x*x+y*y,g:(x,y)=>[2*x,2*y]},
  'Saddle':{label:'x² − y²',f:(x,y)=>x*x-y*y,g:(x,y)=>[2*x,-2*y]},
  'Wave':{label:'sin(x) cos(y)',f:(x,y)=>Math.sin(x)*Math.cos(y),g:(x,y)=>[Math.cos(x)*Math.cos(y),-Math.sin(x)*Math.sin(y)]},
  'Gaussian':{label:'e^(−x²−y²)',f:(x,y)=>Math.exp(-x*x-y*y),g:(x,y)=>scale([x,y],-2*Math.exp(-x*x-y*y))},
  'Plane':{label:'0.5x + y',f:(x,y)=>.5*x+y,g:()=>[.5,1]}
};
export function riemann(f,a,b,n,method) {
  const dx=(b-a)/n;
  return Array.from({length:n},(_,i)=>{
    const x=a+i*dx, z=x+dx;
    const y=f(method==='Right'?z:method==='Midpoint'?(x+z)/2:x);
    const w=method==='Trapezoid'?f(z):y;
    return {x,z,y,w,area:dx*(y+w)/2};
  });
}

const safeFunctions={sin:Math.sin,cos:Math.cos,tan:Math.tan,exp:Math.exp,ln:Math.log,log:Math.log,abs:Math.abs,sqrt:Math.sqrt,atan:Math.atan};
export function expression(source) {
  if(source.length>160) throw new Error('Use at most 160 characters.');
  const input=source.toLowerCase().replaceAll('π','pi').replaceAll('−','-').trim();
  const tokens=input.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|[a-z]+|\S/g)||[];
  let i=0;
  const constant={pi:Math.PI,e:Math.E};
  const precedence={'+':1,'-':1,'*':2,'/':2,'^':4};
  function parse(minimum=0) {
    const token=tokens[i++];
    let left;
    if(token==='+'||token==='-') {const arg=parse(3);left=vars=>(token==='-'?-1:1)*arg(vars);}
    else if(token==='(') {left=parse();if(tokens[i++]!==')') throw new Error('Expected a closing parenthesis.');}
    else if(token&&/^[\d.]/.test(token)&&Number.isFinite(Number(token))) left=()=>Number(token);
    else if(Object.hasOwn(constant,token)) left=()=>constant[token];
    else if(['x','a','b','c'].includes(token)) left=vars=>vars[token];
    else if(Object.hasOwn(safeFunctions,token)) {
      if(tokens[i++]!=='(') throw new Error('Use parentheses after a function name.');
      const arg=parse();
      if(tokens[i++]!==')') throw new Error('Expected a closing parenthesis.');
      left=vars=>safeFunctions[token](arg(vars));
    } else throw new Error(token?'Unexpected symbol “'+token+'”.':'Enter a mathematical expression.');
    while(Object.hasOwn(precedence,tokens[i])&&precedence[tokens[i]]>=minimum) {
      const op=tokens[i++], prev=left, right=parse(precedence[op]+Number(op!=='^'));
      left=vars=>{
        const a=prev(vars),b=right(vars);
        if(!Number.isFinite(a)||!Number.isFinite(b))return NaN;
        if(op==='+')return a+b;
        if(op==='-')return a-b;
        if(op==='*')return a*b;
        if(op==='/')return b===0?NaN:a/b;
        return a**b;
      };
    }
    return left;
  }
  const fn=parse();
  if(i!==tokens.length) throw new Error('Use explicit multiplication, such as 2*x.');
  return vars=>{const y=fn(vars);return Number.isFinite(y)?y:NaN;};
}
