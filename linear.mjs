import {add, sub, scale, dot, cross, norm, lin, mv, det, eye, interpolate, eigen, transpose} from './math.mjs';
import {plot, scene, arrow, segment, line, wideRange, fmt, vector} from './plot.mjs';
import {number,select,toggle,grid,equation,anim} from './controls.mjs';

export const matrixKeys = (prefix,n)=>Array.from({length:n*n},(_,i)=>prefix+Math.floor(i/n)+(i%n));
export const matrixState=(prefix,a)=>Object.fromEntries(matrixKeys(prefix,a.length).map((k,i)=>[k,a.flat()[i]]));
export const readMatrix=(s,prefix,n)=>Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>s[prefix+i+j]));
const vKeys=(i,n)=>Array.from({length:n},(_,j)=>'v'+i+j);
const vState=(...vectors)=>Object.fromEntries(vectors.flatMap((v,i)=>v.map((n,j)=>['v'+i+j,n])));
const matrixText=a=>'['+a.map(vector).join(' ') +']';
const tones=['blue','orange','purple'];
const dims=select('dim','Dimensions',['2D','3D']);
const N=s=>s.dim==='3D'?3:2;
const transition=anim('progress','Interpolation progress',0,1,.01,{duration:3.2,format:v=>Math.round(v*100)+'%'});
const origin=[0,0,0];
const rankOf = (vectors,limit) => {
  const basis=[];
  for (const v of vectors) {
    const length=norm(v);
    if(!length) continue;
    let residual=scale(v,1/length);
    for(const w of basis) residual=sub(residual,scale(w,dot(residual,w)));
    const size=norm(residual);
    if(size>1e-9)basis.push(scale(residual,1/size));
  }
  return basis.slice(0,limit);
};
export const vectors = {
  title:'Vectors and linear combinations',
  nav:'Vectors and span',
  description:'Change the vectors and their weights to see what they can build together.',
  help:[
    'A linear combination scales each vector and adds the resulting displacements. In 2D, drag either endpoint to move its vector.',
    'The span is the set of all linear combinations. Its dimension equals the number of independent directions in the set.',
    'Use the dependent preset and vary both coefficients. The result stays on one line. In 3D, enable the third vector to build an entire space.',
    'Vector combinations express electric fields, robot motion and signals in a chosen coordinate system.'
  ],
  defaults:{dim:'2D',third:false,span:true,c0:1,c1:1,c2:.7,progress:1,...vState([2,1,.5],[.5,2,0],[0,0,2])},
  presets:{
    'Standard basis':vState([1,0,0],[0,1,0],[0,0,1]),
    'Orthogonal directions':vState([1,1,0],[-1,1,0],[0,0,1]),
    'Linearly dependent':vState([1,1,0],[2,2,0],[0,0,1]),
    'Plane in 3D':{dim:'3D',...vState([1,0,1],[0,1,1],[0,0,1])},
    'Basis of 3D space':{dim:'3D',third:true,...vState([1,0,0],[0,1,0],[0,0,1])}
  },
  controls:s=>[dims,...(N(s)===3?[toggle('third','Use third vector')]:[]),...Array.from({length:N(s)===3&&s.third?3:2},(_,i)=>[
    grid('Vector '+['u','v','w'][i],vKeys(i,N(s)),N(s),-4,4),
    number('c'+i,'Coefficient '+['a','b','c'][i],-3,3)
  ]).flat(),toggle('span','Show span')],
  animation:()=>transition,
  render(ctx,s){
    const n=N(s), count=n===3&&s.third?3:2;
    const input=Array.from({length:count},(_,i)=>vKeys(i,n).map(k=>s[k]));
    const weights=input.map((_,i)=>s['c'+i]), weighted=input.map((v,i)=>scale(v,weights[i]*s.progress));
    const result=weighted.reduce(add), path=weighted.reduce((a,v)=>[...a,add(a.at(-1),v)],[origin.slice(0,n)]);
    const basis=rankOf(input,n), rank=basis.length, names=['u','v','w'];
    const size=wideRange([input,weighted,result,path],2.5);
    let chart;
    if(n===2) {
      const span=s.span&&rank===2?[line('Span = ℝ²','purple',[[-size*3,-size*3],[size*3,-size*3],[size*3,size*3],[-size*3,size*3]],{polygon:true,w:.1,opacity:.48})]:[];
      if(s.span&&rank===1)span.push(line('Span line','purple',[scale(basis[0],-size*3),scale(basis[0],size*3)],{dash:true}));
      if(s.span&&rank===0)span.push(line('Span = {0}','purple',[[0,0]],{dots:true,radius:6}));
      const outline=line('Parallelogram','axis',[weighted[0],result,weighted[1]],{dash:true,w:1.5});
      chart=plot(ctx,{id:'vectors',title:'Vector construction',x:[-size,size],y:[-size,size],equal:true,height:382,
        note:'Drag u or v. Scrub the timeline to scale the weighted displacements from zero to their selected values.',
        series:[...span,outline,...input.map((v,i)=>arrow(names[i],tones[i],v)),arrow('Weighted sum','green',result),...input.map((v,i)=>line('',tones[i],[v],{dots:true,vector:i,radius:5}))]});
    }else{
      const segments=[...input.map((v,i)=>segment(origin,v,tones[i],2.4,true)),...path.slice(1).map((v,i)=>segment(path[i],v,'axis',1.5,false,true)),segment(origin,result,'green',2.8,true)];
      const polygons=[];
      if(s.span&&rank===1)segments.unshift(segment(scale(basis[0],-size),scale(basis[0],size),'purple',1.5,false,true));
      if(s.span&&rank===2)polygons.push({pts:[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>add(scale(basis[0],a*size*.82),scale(basis[1],b*size*.82))),c:'purple',opacity:.15});
      if(s.span&&rank===3)polygons.push(...cubeFaces(scaleCube(size*.66)).map(pts=>({pts,c:'purple',opacity:.05})));
      const points=s.span&&rank===0?[{p:origin,c:'purple',label:'Span = {0}'}]:[];
      chart=scene(ctx,{id:'vectors3d',title:'Vector construction in 3D',extent:size,segments,polygons,points,legend:[...input.map((_,i)=>({name:names[i],c:tones[i]})),{name:'Weighted sum',c:'green'}]});
    }
    const stats=input.map((v,i)=>['‖'+names[i]+'‖',fmt(norm(v))]);
    return chart+equation(n===3&&s.third?'r = a u + b v + c w':'r = a u + b v',[...stats,['Result',vector(result)],['Span dimension',rank],['Vectors',rank===count?'Independent':'Dependent']]);
  }
};
const p2=[[0,0],[1,0],[1,1],[0,1],[0,0]];
const cube=Array.from({length:8},(_,i)=>[i&1,(i>>1)&1,(i>>2)&1]);
const scaleCube=size=>cube.map(v=>v.map(k=>(2*k-1)*size));
const edges=cube.flatMap((_,i)=>[1,2,4].filter(bit=>!(i&bit)).map(bit=>[i,i|bit]));
const cubeFaces=c=>[[0,1,3,2],[4,5,7,6],[0,1,5,4],[2,3,7,6],[0,2,6,4],[1,3,7,5]].map(face=>face.map(i=>c[i]));
const m2=[[1.1,.65],[-.25,1.1]],m3=[[1,.5,0],[0,1,.35],[.12,0,1.2]];
const initial={dim:'2D',progress:1,grid:true,...matrixState('a',m3),...matrixState('a',m2)};
const mPresets={
  'Identity':{...matrixState('a',eye(3))},
  '90° rotation':{...matrixState('a',[[0,-1,0],[1,0,0],[0,0,1]])},
  'Nonuniform scaling':{...matrixState('a',[[1.7,0,0],[0,.6,0],[0,0,1.3]])},
  'Reflection':{...matrixState('a',[[-1,0,0],[0,1,0],[0,0,1]])},
  'Shear':{...matrixState('a',[[1,1.1,0],[0,1,0],[0,0,1]])},
  'Projection onto x':{...matrixState('a',[[1,0,0],[0,0,0],[0,0,0]])},
  'Singular map':{...matrixState('a',[[1,2,0],[.5,1,0],[0,0,1]])},
  '3D shear and stretch':{dim:'3D',...matrixState('a',m3)}
};
export function matrixGeometry(ctx,a,showGrid=true,label='Transformation') {
  const n=a.length, basis=transpose(a);
  if(n===2) {
    const gs=[];
    if(showGrid)lin(-5,5,11).forEach(i=>{
      gs.push(line('','orange',[mv(a,[i,-15]),mv(a,[i,15])],{opacity:.28,w:1}));
      gs.push(line('','orange',[mv(a,[-15,i]),mv(a,[15,i])],{opacity:.28,w:1}));
    });
    const transformed=p2.map(v=>mv(a,v)),size=wideRange([transformed,basis],2);
    return plot(ctx,{id:'matrix2',title:label,height:377,x:[-size*1.35,size*1.35],y:[-size,size],equal:true,
      series:[...gs,line('Unit square','blue',p2,{polygon:true,dash:true}),line('Transformed square','orange',transformed,{polygon:true}),
        ...eye(2).map((v,i)=>arrow(i===0?'Original basis':'','blue',v)),...basis.map((v,i)=>arrow(i===0?'Transformed basis':'','green',v))],
      note:'The fixed grid is the original coordinate system. The secondary grid moves with the matrix.'});
  }
  const transformed=cube.map(v=>mv(a,v)), extent=wideRange([transformed],1.8);
  const segments=[...edges.map(([i,j])=>segment(cube[i],cube[j],'blue',1.6,false,true)),...edges.map(([i,j])=>segment(transformed[i],transformed[j],'orange',2.1)),
    ...eye(3).map(v=>segment(origin,v,'blue',1.5,true,true)),...basis.map(v=>segment(origin,v,'green',2.5,true))];
  if(showGrid)lin(-2,2,9).forEach(i=>segments.unshift(segment(mv(a,[i,-2,0]),mv(a,[i,2,0]),'orange',.7,false,true),segment(mv(a,[-2,i,0]),mv(a,[2,i,0]),'orange',.7,false,true)));
  return scene(ctx,{id:'matrix3',title:label+' in 3D',extent,segments,polygons:cubeFaces(transformed).map(pts=>({pts,c:'orange',opacity:.08})),legend:[
    {name:'Unit cube and original basis',c:'blue',dash:true},{name:'Transformed cube',c:'orange'},{name:'Transformed basis',c:'green'}
  ]});
}
function matrixTopic(isDet) {
  return {
    title:isDet?'Determinants and geometric scaling':'Matrix transformations',
    nav:isDet?'Determinants':'Matrix transformations',
    description:isDet?'See how a matrix changes area, volume and orientation.':'See an editable matrix deform the grid, basis vectors and unit shapes.',
    defaults:isDet?{...initial,...matrixState('a',[[1.4,.5],[0,.8]])}:initial,
    presets:mPresets,
    controls:s=>[dims,grid('Matrix A',matrixKeys('a',N(s)),N(s),-3,3),toggle('grid','Show transformed grid')],
    animation:()=>transition,
    help:isDet?[
      'The magnitude of the determinant measures how much a linear map scales the area of a unit square or the volume of a unit cube.',
      'For the unit shape, the transformed area or volume is |det A|. The sign of det A records whether the map preserves or reverses orientation.',
      'Try the reflection and projection presets. A reflection preserves size and flips orientation. A projection collapses at least one dimension.',
      'A zero determinant means the coordinate transformation cannot be inverted. This matters when recovering states or solving linear systems.'
    ]:[
      'A matrix moves each basis vector to the corresponding column of the matrix. Every other vector follows by linear combination.',
      'The animation uses A(t) = (1−t)I + tA. This interpolation can change areas and lengths even when the final matrix represents a pure rotation.',
      'Load a shear or a projection. Watch the unit shape and inspect where each column of A sends an axis.',
      'Robotics uses matrices to relate coordinate frames. State-space models use them to map states to new states.'
    ],
    render(ctx,s) {
      const n=N(s), a=readMatrix(s,'a',n), b=interpolate(a,s.progress), d=det(b), final=det(a), rank=rankOf(b,n).length;
      const orientation=rank<n?'Collapsed (rank '+rank+')':d<0?'Reversed':'Preserved';
      return matrixGeometry(ctx,b,s.grid,isDet?'Signed geometric scaling':'Linear map')+equation('A(t) = (1−t)I + tA     ·     A = '+matrixText(a),[
        ['det A',fmt(final)],['Current signed determinant',fmt(d)],[(n===2?'Area':'Volume')+' factor',fmt(Math.abs(d))],['Orientation',orientation]
      ]);
    }
  };
}
export const matrix=matrixTopic(false);
export const determinants=matrixTopic(true);

export const eigenvectors={
  title:'Eigenvalues and eigenvectors',
  nav:'Eigenvectors',
  description:'Rotate a test vector and find the directions that a matrix preserves.',
  defaults:{...matrixState('a',[[1.2,.6],[.4,.8]]),angle:42,power:1},
  presets:{
    'Diagonal scaling':matrixState('a',[[1.4,0],[0,.6]]),'Defective shear':matrixState('a',[[1,1],[0,1]]),
    'Reflection':matrixState('a',[[1,0],[0,-1]]),'Rotation':matrixState('a',[[0,-1],[1,0]]),
    'Stable map':matrixState('a',[[.65,.2],[.1,.5]]),'Unstable map':matrixState('a',[[1.3,.2],[0,.8]]),
    'Zero eigenvalue':matrixState('a',[[1,0],[0,0]]),'Scalar matrix':matrixState('a',[[.7,0],[0,.7]])
  },
  controls:()=>[grid('Matrix A',matrixKeys('a',2),2,-3,3),number('angle','Input direction (°)',0,360,1),number('power','Multiplications',0,8,1)],
  animation:()=>anim('power','Matrix power',0,8,1,{duration:6,format:v=>'A^'+v}),
  help:[
    'Applying A to an eigenvector leaves it on the same line through the origin. A negative eigenvalue reverses the direction. A zero eigenvalue maps it to the origin.',
    'For a nonzero vector v, Av = λv. Complex eigenvalues of real 2×2 matrices have no real eigenvector directions.',
    'Compare the shear, rotation and scalar presets. A defective shear has one eigendirection. A real scalar matrix makes every nonzero direction an eigenvector.',
    'For the discrete-time system x[k+1] = Ax[k], eigenvalues inside the unit circle correspond to decaying modes.'
  ],
  render(ctx,s) {
    const a=readMatrix(s,'a',2), info=eigen(a), r=s.angle*Math.PI/180, v=[Math.cos(r),Math.sin(r)];
    const trail=[v];
    for(let i=0;i<s.power;i++)trail.push(mv(a,trail.at(-1)));
    const p=trail.at(-1), extent=wideRange([trail],1.5);
    const lines=info.vectors.map((w,i)=>line('Eigenline '+(i+1),'purple',[scale(w,-extent*3),scale(w,extent*3)],{dash:true,w:1.4}));
    const values=info.values.map(([r,i])=>i?fmt(r)+(i<0?' − ':' + ')+fmt(Math.abs(i))+'i':fmt(r));
    const diagnostics={scalar:'Every direction is an eigenline',complex:'No real eigenlines',defective:'One real eigenline (defective)',distinct:'Two real eigenlines'};
    return plot(ctx,{id:'eigen',title:'Matrix iterates',x:[-extent,extent],y:[-extent,extent],equal:true,height:360,series:[...lines,
      line('Endpoints of iterates','axis',trail,{dash:true,w:1.1}),arrow('Input v','blue',v),arrow('Current iterate','green',p)]})+
      equation('Av = λv     ·     A = '+matrixText(a),[['Eigenvalues',values.join(', ')],['Eigenspace',diagnostics[info.kind]],['Current output',vector(p)],...info.vectors.map((w,i)=>['Eigenvector '+(i+1),vector(w)])]);
  }
};
