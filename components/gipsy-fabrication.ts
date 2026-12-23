import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type Pt = [number,number,number];
export type Frame = [y:number, halfWidth:number, halfDepth:number, z?:number, x?:number];
// A strip of the armour between two rails. The last ordinate lets a seam rise or fall.
export type Rail = [y:number, left:number, right:number, near:number, far:number, crown:number, endY?:number];
type Part = T.Object3D;
type Finish = T.Material;
export const tau=2*Math.PI;
const vec=(v:Pt)=>new T.Vector3(...v);
const lerp=T.MathUtils.lerp;

function millFinish(){
  const size=1024, canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const c=canvas.getContext('2d')!;
  let seed=5741;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  c.fillStyle='#ededed';c.fillRect(0,0,size,size);
  // Multi-scale variation: oil, vertical run-off, and very small nicks.
  for(const [w,h,opacity] of [[9,8,.39],[37,42,.29],[145,21,.14],[128,128,.21],[512,512,.19],[1024,1024,.18]]){
    const noise=document.createElement('canvas');noise.width=w;noise.height=h;
    const n=noise.getContext('2d')!,im=n.createImageData(w,h);
    for(let i=0;i<im.data.length;i+=4){const level=255-rand()**2*146;im.data.set([level,level,level,255],i)}
    n.putImageData(im,0,0);c.globalAlpha=opacity;c.drawImage(noise,0,0,size,size);
  }
  c.globalAlpha=1;
  for(let j=0;j<1480;j++){
    const x=rand()*size,y=rand()*size,l=1+rand()**4*52;
    c.lineWidth=.4+rand()*.74;c.strokeStyle=j%3?'#191c24a1':'#ffe4c875';
    c.beginPath();c.moveTo(x,y);c.lineTo(x+l*(rand()-.42),y+l);c.stroke();
    if(j%3===0){c.lineWidth=.8;c.strokeStyle='#c6c5b5a4';c.beginPath();c.moveTo(x,y);c.lineTo(x+l*1.4,y-l*.42);c.stroke()}
    if(j%8===0)for(let k=0;k<22;k++){
      const a=x+rand()*21,b=y+rand()*18-a*.27+x*.27;c.fillStyle='#181413a4';c.fillRect(a,b,rand()*4,rand()*5);
      c.fillStyle='#fcf5e774';c.fillRect(a,b+3,rand()*3,.7);
    }
  }
  // Water runs out of paint chips, leaving irregular vertical oxide trails.
  for(let i=0;i<115;i++){
    const x=rand()*size,y=rand()*size,h=18+rand()**2*340;
    const streak=c.createLinearGradient(x,y,x,y+h);
    streak.addColorStop(0,i%3?'#231d195e':'#8a542375');streak.addColorStop(1,'#4d413100');
    c.fillStyle=streak;c.fillRect(x,y,1+rand()*6,h);
  }
  // Abrasion cuts through paint in clusters near the folded edges. A few
  // enamel flakes survive between bare metal and the dark oxide beneath it.
  for(let i=0;i<132;i++){
    const a=rand()*size,b=rand()**3*52,span=9+rand()**2*67;
    for(let j=0;j<32;j++){
      const along=a+rand()*span,across=b+rand()**3*9;
      const x=i%2?along:across,y=i%2?across:along;
      const w=.5+rand()*4,h=.7+rand()*2;
      const u=i%4<2?x:size-x,v=i%4<2?y:size-y;
      c.fillStyle='#221e19a6';c.fillRect(u,v,w+.93,h+1.4);
      c.fillStyle=j%4?'#ded5bbd1':'#bb774699';c.fillRect(u,v+.8,w,h);
    }
  }
  const surface=document.createElement('canvas');surface.width=surface.height=size;
  const sc=surface.getContext('2d')!,pixels=sc.createImageData(size,size),albedo=c.getImageData(0,0,size,size);
  // Separate height, roughness and exposed metal. Dirt dulls the finish, but
  // does not turn a dark paint streak into a deep groove in the plate.
  for(let i=0;i<pixels.data.length;i+=4){
    const x=i/4%size,y=Math.floor(i/4/size),value=albedo.data[i];
    const lip=Math.exp(-Math.min(x,y,size-1-x,size-1-y)/19);
    const rolled=Math.sin(x*.043+y*.017+1.4*Math.sin(y*.022))*.55+Math.sin(x*.083+y*.046)*.35;
    const grain=rand()-.5,chip=Math.max(0,(148-value)/148);
    const pigment=1+grain*.116+.043*rolled-.235*lip;
    for(let ch=0;ch<3;ch++)albedo.data[i+ch]*=pigment;
    pixels.data[i]=146+grain*17+rolled*6-57*chip;
    pixels.data[i+1]=183+(216-value)*.64+grain*24+rolled*16+lip*15;
    pixels.data[i+2]=222+grain*12+lip*29-52*chip;
    pixels.data[i+3]=255;
  }
  c.putImageData(albedo,0,0);
  sc.putImageData(pixels,0,0);
  const map=new T.CanvasTexture(canvas),rough=new T.CanvasTexture(surface);
  map.colorSpace=T.SRGBColorSpace;
  for(const texture of [map,rough]){texture.anisotropy=8;texture.wrapS=texture.wrapT=T.RepeatWrapping}
  return {map,rough};
}

export function workshop(){
  const {map,rough}=millFinish();
  const paint=(name:string,color:string)=>{
    const wetness={value:0};
    const enamel=new T.MeshPhysicalMaterial({name,color,map,roughnessMap:rough,bumpMap:rough,bumpScale:.004,metalnessMap:rough,metalness:.66,roughness:.65,clearcoat:.16,clearcoatRoughness:.36,side:T.DoubleSide,userData:{wetness}});
    // The batches are already in world coordinates. Project runoff vertically
    // across panel boundaries, even over the raised, nearly horizontal arms.
    enamel.onBeforeCompile=shader=>{
      shader.uniforms.wetness=wetness;
      shader.vertexShader='varying vec3 steelPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        steelPoint=position;`);
      shader.fragmentShader='varying vec3 steelPoint; uniform float wetness;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        if(wetness>0.){
          vec2 runoff=vec2(steelPoint.x+.69*steelPoint.z,steelPoint.y);
          runoff.x+=.0025*sin(steelPoint.y*26.+runoff.x*15.);
          vec3 rivulet=texture2D(roughnessMap,runoff*vec2(2.76,.39)).rgb;
          float stream=clamp((rivulet.g-.734)*3.25,-.41,.76);
          roughnessFactor=clamp(roughnessFactor+stream*.136,.205,.6);
          vec3 slope=mat3(viewMatrix)*vec3(.093,.03,-.066);
          normal=normalize(normal+slope*stream);
        }`);
    };
    return enamel;
  };
  const metal=(name:string,color:string,m=.81,r=.43)=>new T.MeshStandardMaterial({name,color,metalness:m,roughness:r*1.25,roughnessMap:rough,bumpMap:rough,bumpScale:.0016,side:T.DoubleSide});
  const lamp=(name:string,color:number,power:number)=>new T.MeshStandardMaterial({name,color:0x160e04,emissive:color,emissiveIntensity:power,side:T.DoubleSide});
  const blue=paint('Pacific steel','#325574'),mid=paint('Blue graphite','#253f58'),light=paint('Faded ultramarine','#526e84'),deep=paint('Keel','#172a39');
  const red=paint('Safety vermilion','#a1271d'),seal=metal('Seal','#0c1115',.28,.78),iron=metal('Oxide','#313638',.8,.48),steel=metal('Titanium','#848d8d',.86,.32),edge=metal('Exposed bevel','#596368',.81,.39),brass=metal('Oil bronze','#9c713d',.78,.4),ivory=metal('Bone white','#cdbda1',.29,.56);
  const led=lamp('Work lamp',0xe1f8ff,3.2),amber=lamp('Amber',0xff8c19,1.38),signal=lamp('Navigation',0xff3023,1.72),green=lamp('Starboard',0x47fcbf,1.6);
  function group(p:Part,name:string,at:Pt=[0,0,0]){const obj=new T.Group();obj.name=name;obj.position.set(...at);p.add(obj);return obj}
  function put(p:Part,geo:T.BufferGeometry,m:Finish,at:Pt=[0,0,0]){const obj=new T.Mesh(geo,m);obj.position.set(...at);p.add(obj);return obj}
  function box(p:Part,at:Pt,d:Pt,m:Finish,r=1){return put(p,r?new RoundedBoxGeometry(...d,1,Math.min(r,Math.min(...d)*.46)):new T.BoxGeometry(...d),m,at)}
  function drum(p:Part,at:Pt,r:number,h:number,m:Finish,axis='z',segments=32,r2=r){const o=put(p,new T.CylinderGeometry(r,r2,h,segments),m,at);if(axis==='z')o.rotation.x=Math.PI/2;if(axis==='x')o.rotation.z=-Math.PI/2;return o}
  function hoop(p:Part,at:Pt,r:number,t:number,m:Finish,axis='z'){
    const o=put(p,new T.TorusGeometry(r,t,7,r>22?64:32),m,at);if(axis==='x')o.rotation.y=Math.PI/2;if(axis==='y')o.rotation.x=Math.PI/2;return o;
  }
  function beam(p:Part,a:Pt,b:Pt,r:number,m:Finish,r2=r){const d=vec(b).sub(vec(a)),o=drum(p,vec(a).lerp(vec(b),.5).toArray(),r,d.length(),m,'y',12,r2);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o}
  function line(p:Part,points:Pt[],r:number,m:Finish){
    if(points.length===2)return beam(p,points[0],points[1],r,m);
    return put(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(vec)),points.length*4,r,6),m);
  }
  function bolt(p:Part,point:Pt,r=1.18){drum(p,point,r*1.47,.77,seal,'z',10);drum(p,[point[0],point[1],point[2]+.47],r,.71,steel,'z',6)}
  function ram(p:Part,a:Pt,b:Pt,r:number){
    const at=(t:number)=>vec(a).lerp(vec(b),t).toArray();
    beam(p,a,at(.59),r,iron,r*1.05);beam(p,at(.56),b,r*.651,steel);
    for(const t of [.071,.178,.505,.579,.877])beam(p,at(t),at(t+.038),r*(t>.7?.88:1.108),t===.579?brass:seal);
    for(const at of [a,b])drum(p,at,r*1.19,r*1.97,iron,'x',12);
  }
  function pin(p:Part,at:Pt,r:number,w:number){
    const g=group(p,'Bearing',at);g.rotation.y=Math.PI/2;
    drum(g,[0,0,0],r*.934,w,seal,'z',28);
    for(const s of [-1,1]){
      const cap=group(g,'Clevis',[0,0,s*w/2]);cap.rotation.y=s===1?0:Math.PI;
      drum(cap,[0,0,-r*.21],r,r*.21,iron);drum(cap,[0,0,0],r*.874,r*.22,edge);
      hoop(cap,[0,0,r*.091],r*.73,r*.058,seal);drum(cap,[0,0,r*.113],r*.63,r*.14,iron,'z',20);
      drum(cap,[0,0,r*.22],r*.328,r*.12,steel,'z',10);drum(cap,[0,0,r*.291],r*.184,1,seal,'z',6);
      if(r>11)for(let i=0;i<8;i++)bolt(cap,[Math.sin(i*tau/8)*r*.499,Math.cos(i*tau/8)*r*.499,r*.198],r*.041);
    }
  }
  function geometry(points:number[],uv:number[],ix:number[]){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g}
  // Machined plate with through-cuts. The front datum stays at z even when
  // changing gauge; cut walls and chamfers expose the steel under the paint.
  type Outline=[number,number][];
  function blank(p:Part,outline:Outline,z:number,gauge:number,m:Finish,holes:Outline[]=[],bevel=.86){
    const path=(points:Outline)=>points.map(([x,y])=>new T.Vector2(x,y));
    const shape=new T.Shape(path(outline));
    shape.holes=holes.map(ring=>new T.Path(path(ring)));
    const b=Math.min(bevel,gauge*.35);
    const stock=new T.ExtrudeGeometry(shape,{depth:gauge-2*b,bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelSegments:1,steps:1});
    stock.translate(0,0,z-gauge+b);
    const pos=stock.getAttribute('position'),uv=stock.getAttribute('uv');
    for(let i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)/106,1-pos.getY(i)/126);
    const g=group(p,'Sheared plate');
    for(const [index,section] of stock.groups.entries()){
      const piece=new T.BufferGeometry();
      for(const [key,attribute] of Object.entries(stock.attributes)){
        const {itemSize,array}=attribute;
        piece.setAttribute(key,new T.BufferAttribute(array.slice(section.start*itemSize,(section.start+section.count)*itemSize),itemSize));
      }
      put(g,piece,index?iron:m);
    }
    stock.dispose();return g;
  }
  // Brake-formed steel: a broad web, two sloping facets and short returns.
  // Paired support loops keep highlights narrow without faceting the visor.
  function plate(p:Part,rows:Rail[],m:Finish,join=true,bevel=1.1,rolled=false){
    const formed=join&&!rolled;
    const columns=formed?[0,.018,.033,.119,.134,.15,.271,.285,.3,.5,.7,.715,.729,.85,.866,.881,.967,.982,1]:Array.from({length:25},(_,i)=>i/24);
    const points:number[]=[],uv:number[]=[],ix:number[]=[],N=columns.length-1;
    const at=(t:number,u:number):Pt=>{
      const f=T.MathUtils.clamp(t,0,1)*(rows.length-1),j=Math.min(rows.length-2,Math.floor(f));
      const d=Math.min(u,1-u);
      const rise=formed?Math.min(4.45*d,.596+2.09*(d-.134),.912+.412*(d-.285)):4*u*(1-u);
      const interp=(a:Rail)=>[lerp(a[1],a[2],u),lerp(a[0],a[6]??a[0],u),lerp(a[3],a[4],u)+a[5]*rise] as Pt;
      const a=interp(rows[j]),b=interp(rows[j+1]);
      if(!join||formed)return [lerp(a[0],b[0],f-j),lerp(a[1],b[1],f-j),lerp(a[2],b[2],f-j)];
      const prev=interp(rows[Math.max(0,j-1)]),next=interp(rows[Math.min(j+2,rows.length-1)]);
      const q=f-j;
      return a.map((v,i)=>lerp(v,b[i],q)+q*(1-q)*((1-q)*(.42*(b[i]-prev[i])+v-b[i])-q*(.42*(next[i]-v)+v-b[i]))) as Pt;
    };
    const steps=(rows.length-1)*(join?4:1);
    const times=formed?[0,.013,...rows.slice(1,-1).flatMap((_,i)=>[-.052,0,.052].map(d=>(i+1+d)/(rows.length-1))),.987,1]:[0,.016,...Array.from({length:steps-1},(_,i)=>(i+1)/steps),.984,1];
    times.forEach((t,j)=>{for(let i=0;i<=N;i++){
      const u=columns[i],k=j*(N+1)+i;
      const [x,y,z]=at(t,u);
      points.push(x,y,z-((!i||i===N||!j||j===times.length-1)?bevel:0));uv.push(u,1-t);
      if(i&&j)ix.push(k-N-2,k-N-1,k,k-N-2,k,k-1);
    }});
    const web=geometry(points,uv,ix);
    // Burnished break lines: only the outer bend of the lip loses paint.
    // Use the existing support loops so the wear follows the actual tooling.
    if(join&&bevel>.38&&[blue,mid,light,deep,red].some(paint=>m===paint)){
      const worn:number[]=[];
      for(const [j,t] of times.entries())for(const [i,u] of columns.entries()){
        const atEdge=!i||!j||i===N||j===times.length-1;
        const nick=Math.sin(t*103+u*237+rows[0][0])*Math.cos(u*89-t*71);
        const a=atEdge?(.055+.76*Math.max(0,nick)):0;
        worn.push(a,a*.91,a*.77);
      }
      // Light, irregular streaks on the bevel share the panel's steel map.
      const coat=m as T.MeshStandardMaterial;
      coat.vertexColors=true;
      const base=coat.color.toArray();
      for(let i=0;i<worn.length;i++)worn[i]=1+worn[i]*.22/Math.max(.028,base[i%3]);
      web.setAttribute('color',new T.Float32BufferAttribute(worn,3));
    }
    put(p,web,m);
    if(join){
      // Turn all four edges into a solid return. The dark inset follows the
      // same rail as the rolled lip, even on the swept tips of the fairings.
      const rim:number[]=[],coords:number[]=[],faces:number[]=[];
      const loop=[...Array.from({length:N},(_,i)=>i),...times.slice(0,-1).map((_,i)=>i*(N+1)+N),...Array.from({length:N},(_,i)=>times.length*(N+1)-1-i),...times.slice(1).reverse().map((_,i)=>(times.length-i-1)*(N+1)),0];
      for(const [i,k] of loop.entries()){
        const [x,y,z]=points.slice(3*k,3*k+3);
        rim.push(x,y,z,x,y,z-bevel*3.8);coords.push(i/17,0,i/17,1);
        const a=i*2;if(i)faces.push(a-2,a-1,a,a,a-1,a+1);
      }
      put(p,geometry(rim,coords,faces),iron);
      if(rolled){
        for(const u of [0,1])line(p,times.map(t=>at(t,u)),bevel*.45,edge);
        for(const t of [0,1])line(p,[0,.25,.5,.75,1].map(u=>at(t,u)),bevel*.45,edge);
      }
    }
    return at;
  }
  function hull(p:Part,rows:Frame[],m:Finish,power=.69){
    const points:number[]=[],uv:number[]=[],ix:number[]=[],n=32;
    const shape=(v:number)=>Math.sign(v)*Math.abs(v)**power;
    const c=1-.48*power;
    const octagon=[[-c,-1],[-1,-c],[-1,c],[-c,1],[c,1],[1,c],[1,-c],[c,-1]];
    rows.forEach(([y,w,d,z=0,x=0],row)=>{for(let k=0;k<=n;k++){
      const i=row*(n+1)+k;
      if(power<.82){
        const a=octagon[(k>>2)%8],b=octagon[((k>>2)+1)%8],t=[0,.048,.5,.952][k%4];
        points.push(x+w*lerp(a[0],b[0],t),y,z+d*lerp(a[1],b[1],t));
      }else{
        const a=tau*(k/n-.5);
        points.push(x+w*shape(Math.sin(a)),y,z+d*shape(Math.cos(a)));
      }
      uv.push(k/n,1-row/(rows.length-1));
      if(k&&row)ix.push(i-n-2,i-n-1,i,i-n-2,i,i-1);
    }});
    for(const row of [0,rows.length-1]){
      const start=points.length/3;
      for(let k=0;k<n;k++){const i=3*(row*(n+1)+k);points.push(points[i],points[i+1],points[i+2]);uv.push(.5+.5*Math.sin(k*tau/n),.5+.5*Math.cos(k*tau/n))}
      for(let i=1;i<n-1;i++)ix.push(start,start+i+(row?0:1),start+i+(row?1:0));
    }
    put(p,geometry(points,uv,ix),m);
  }
  function text(p:Part,label:string,at:Pt,w:number,h:number){
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=192;
    const c=canvas.getContext('2d')!;c.fillStyle='#f0ebcf';c.font='900 182px Arial';c.textAlign='center';c.fillText(label,256,163,480);
    for(let i=0;i<2100;i++)c.clearRect(i*107%511,i*313%193,i%9,1+i%4);
    const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
    const g=new T.PlaneGeometry(w,h,30,12);g.scale(1,-1,1);
    return put(p,g,new T.MeshStandardMaterial({color:label==='34'?0xaab4bc:0xe0e3e5,map:tex,alphaTest:.43,roughness:.67,side:T.DoubleSide}),at);
  }
  // Transfer the stencil UVs to the actual double-curved hood, inside its own
  // coordinate system. Bilinear interpolation avoids floating text in profile.
  function transfer(p:Part,label:string,at:(v:number,u:number)=>Pt,u0:number,v0:number,du:number,dv:number,sign:number){
    const stencil=text(p,label,[0,0,0],1,1),pos=stencil.geometry.getAttribute('position');
    for(let i=0;i<pos.count;i++){
      const u=u0+sign*pos.getX(i)*du,v=v0+pos.getY(i)*dv;
      const [x,y,z]=at(v,u);pos.setXYZ(i,x,y,z+.65);
    }
    stencil.geometry.computeVertexNormals();
  }
  return {blue,mid,light,deep,red,seal,iron,steel,edge,brass,ivory,led,amber,signal,green,lamp,metal,group,put,box,drum,hoop,beam,line,bolt,ram,pin,plate,blank,hull,text,transfer};
}

/** Bake mirror transforms and the drawing's downward Y axis into per-finish batches. */
export function assemble(root:T.Group){
  root.updateMatrixWorld(true);
  for(const part of root.children){
    const batches=new Map<Finish,T.BufferGeometry[]>();
    part.traverse(child=>{
      if(!(child instanceof T.Mesh))return;
      // Preserve shared plate vertices. Only the mirrored triangle winding
      // changes; the normals and UVs already follow the transformed vertices.
      const g:T.BufferGeometry=child.geometry;
      if(child.material.vertexColors&&!g.hasAttribute('color'))g.setAttribute('color',new T.BufferAttribute(new Float32Array(g.getAttribute('position').count*3).fill(1),3));
      if(!g.index)g.setIndex(Array.from({length:g.getAttribute('position').count},(_,i)=>i));
      g.applyMatrix4(child.matrixWorld);
      if(child.matrixWorld.determinant()<0){
        const ix=g.index!.array;
        for(let i=0;i<ix.length;i+=3)[ix[i+1],ix[i+2]]=[ix[i+2],ix[i+1]];
      }
      if(!batches.has(child.material))batches.set(child.material,[]);
      batches.get(child.material)!.push(g);
    });
    part.clear();part.position.setScalar(0);part.scale.setScalar(1);part.quaternion.identity();
    for(const [material,list] of batches){
      const geometry=mergeGeometries(list);const m=new T.Mesh(geometry,material);m.name=material.name;
      m.castShadow=m.receiveShadow=!material.alphaTest;part.add(m);list.forEach(g=>g.dispose());
    }
  }
  root.position.setScalar(0);root.scale.setScalar(1);root.updateMatrixWorld(true);return root;
}
