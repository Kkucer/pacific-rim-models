import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type XYZ = [number,number,number];
type Parent = T.Object3D;
type Mat = T.Material;
const pi = Math.PI, tau = 2*pi;
export function randomSource(seed: number) {
  return () => ((seed = Math.imul(seed,1664525)+1013904223 >>> 0)/4294967296);
}

// Enamel chips, oil streaks and hairline scratches share a repeatable paint mask.
function enamel() {
  const rnd=randomSource(742), c=document.createElement('canvas'); c.width=c.height=1024;
  const ctx=c.getContext('2d')!, img=ctx.createImageData(1024,1024);
  for(let y=0,i=0;y<1024;y++) for(let x=0;x<1024;x++) {
    const edge=Math.min(x,1023-x,y,1023-y);
    const n=205+rnd()*38+Math.sin(x*.065+Math.sin(y*.02))*6+Math.sin(y*.035+x*.06)*9-52*Math.exp(-edge/22);
    img.data[i++]=n;img.data[i++]=n;img.data[i++]=n;img.data[i++]=255;
  }
  ctx.putImageData(img,0,0);
  for(let i=0;i<4800;i++) {
    const x=rnd()*1024,y=rnd()*1024;
    ctx.fillStyle=`rgba(20,16,16,${rnd()*.5})`;
    ctx.fillRect(x,y,rnd()*3,i<420?rnd()*28:rnd()*3);
    if(i<850){ctx.strokeStyle=`rgba(255,255,255,${rnd()*.95})`;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+rnd()*55,y-rnd()*32);ctx.stroke()}
  }
  for(let i=0;i<120;i++){
    const x=rnd()*1024,y=rnd()*1024;
    for(let j=0;j<21;j++){
      const u=x+rnd()*23,v=y+rnd()*38;ctx.fillStyle='rgba(38,31,27,.56)';ctx.fillRect(u,v,rnd()*4,rnd()*6);
      ctx.fillStyle='rgba(241,237,209,.65)';ctx.fillRect(u,v+3,2,1);
    }
  }
  const map=new T.CanvasTexture(c); map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
  return map;
}

export type Stance='警戒'|'迎战';
export const torsoLift=.176;
export const combatDrop=.33;
export const headLift=.22;
export function buildJaeger(stance:Stance='警戒'){
  const combat=stance==='迎战';
  const mech=new T.Group();mech.name='Crimson Typhoon | Mark IV';
  const map=enamel();
  const metal=(name:string,color:string,m=.78,r=.35)=>new T.MeshStandardMaterial({name,color,metalness:m,roughness:r});
  const paint=(name:string,color:string)=>new T.MeshPhysicalMaterial({name,color,map,roughnessMap:map,bumpMap:map,bumpScale:.005,metalness:.58,roughness:.63,clearcoat:.16,clearcoatRoughness:.365});
  const red=paint('Vermilion carapace','#8d2821'),ruby=paint('Oxide red','#601b19');
  const iron=metal('Gunmetal','#414447',.77,.42), steel=metal('Worn steel','#697371',.81,.38), brass=metal('Old gold','#b18b50',.64,.46),black=metal('Carbon','#14191e',.48,.56),ivory=metal('Stencil','#dcc7a1',.26,.63);
  const hot=new T.MeshStandardMaterial({name:'Optic',color:0xffb934,emissive:0xff8600,emissiveIntensity:.74});
  const glass=new T.MeshPhysicalMaterial({name:'Smoked optical glass',color:0x230e09,metalness:.32,roughness:.22,clearcoat:.85});
  const gilding=metal('Worn brass inlay','#bf8e48',.67,.52);
  const led=new T.MeshStandardMaterial({name:'Navigation',emissive:0x7bdeff,emissiveIntensity:2});
  const beacon=new T.MeshStandardMaterial({name:'Port beacon',emissive:0xff210b,emissiveIntensity:3.8});
  const green=new T.MeshStandardMaterial({name:'Starboard beacon',emissive:0x5ef493,emissiveIntensity:2.2});
  function mount<A extends Parent>(p:Parent,o:A,v:XYZ){o.position.set(...v);p.add(o);return o}
  function group(p:Parent,name:string,v:XYZ=[0,0,0]){const g=mount(p,new T.Group(),v);g.name=name;return g}
  function mesh(p:Parent,geo:T.BufferGeometry,m:Mat,v:XYZ){return mount(p,new T.Mesh(geo,m),v)}
  function box(p:Parent,v:XYZ,d:XYZ,m:Mat,r=.025){return mesh(p,r?new RoundedBoxGeometry(...d,1,r):new T.BoxGeometry(...d),m,v)}
  function orb(p:Parent,v:XYZ,d:XYZ,m:Mat){const o=mesh(p,new T.SphereGeometry(1,28,16),m,v);o.scale.set(...d);return o}
  function disc(p:Parent,v:XYZ,r:number,h:number,m:Mat,axis='z',n=32,r2=r){
    const o=mesh(p,new T.CylinderGeometry(r,r2,h,n),m,v);
    if(axis==='z')o.rotation.x=pi/2;if(axis==='x')o.rotation.z=-pi/2;return o;
  }
  function ring(p:Parent,v:XYZ,r:number,t:number,m:Mat,axis='z'){
    const o=mesh(p,new T.TorusGeometry(r,t,7,48),m,v);if(axis==='x')o.rotation.y=pi/2;if(axis==='y')o.rotation.x=pi/2;return o;
  }
  function barrel(p:Parent,v:XYZ,r:number,len:number,m:Mat,axis:'x'|'y'|'z'='y'){
    const o=mesh(p,new T.CylinderGeometry(r*.92,r,len,20),m,v);
    if(axis==='z')o.rotation.x=pi/2;if(axis==='x')o.rotation.z=-pi/2;
    o.castShadow=o.receiveShadow=true;return o;
  }
  function beam(p:Parent,a:XYZ,b:XYZ,r:number,m:Mat,r2=r){
    const start=new T.Vector3(...a),delta=new T.Vector3(...b).sub(start);
    const o=disc(p,start.addScaledVector(delta,.5).toArray(),r,delta.length(),m,'y',12,r2);
    o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return o;
  }
  function actuator(p:Parent,a:XYZ,b:XYZ,r:number,m=steel,rod=brass,pinAxis?:T.Vector3,barrelLength?:number,stages:1|2=1){
    // All dimensions are measured along the common line between the two pins.
    const frame=group(p,'Hydraulic cylinder',a);
    const axis=new T.Vector3(...b).sub(new T.Vector3(...a)),l=axis.length();
    axis.normalize();
    if(pinAxis){
      const x=new T.Vector3().crossVectors(axis,pinAxis).normalize();
      frame.setRotationFromMatrix(new T.Matrix4().makeBasis(x,axis,new T.Vector3().crossVectors(x,axis)));
    }else frame.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis);
    const body=barrelLength??.546*l;
    if(body>=l)throw new Error('Hydraulic cylinder has no remaining extension');
    disc(frame,[0,body/2,0],r*.86,body,m,'y',20,r);
    if(stages===2){
      // Split the travel between two nested, fixed-length tubes. Leave the
      // lower eye exposed even when the knee is at maximum flexion.
      const eye=r*1.07,travel=(l-eye-body)/2,sleeve=body-eye;
      if(travel<=0||travel>=sleeve)throw new Error('Knee actuator outside its stroke');
      disc(frame,[0,body+travel-sleeve/2,0],r*.767,sleeve,steel,'y',24);
      disc(frame,[0,body+travel,0],r*.852,.018,black,'y',24);
      disc(frame,[0,l-body/2,0],r*.54,body,rod,'y',24);
    }else{
      const rodStart=body-.10*l;
      disc(frame,[0,(rodStart+l)/2,0],r*.575,l-rodStart,rod,'y',20);
    }
    for(const h of [.18*body,.355*body,.90*body,body]){
      disc(frame,[0,h,0],r*1.014,.027*l,h===body?brass:iron,'y',16);
    }
    if(stages===1)for(const t of [.65,.82])disc(frame,[0,body+(l-body)*t,0],r*.73,.027*l,iron,'y',16);
    for(const h of [0,l]){
      disc(frame,[0,h,0],r*1.07,r*1.34,iron,'z',16);
      for(const side of [-1,1]){
        disc(frame,[0,h,side*r*.726],r*.739,r*.18,pewter,'z',16);
        disc(frame,[0,h,side*r*.86],r*.48,r*.144,black,'z',6);
      }
    }
  }
  function cable(p:Parent,pts:XYZ[],r:number,m:Mat=black){mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v))),18,r,8),m,[0,0,0])}
  function bolts(p:Parent,x:number,y:number,z:number,r:number,n=8,size=.023){
    for(let i=0;i<n;i++)disc(p,[x+Math.cos(i*tau/n)*r,y+Math.sin(i*tau/n)*r,z],size,.022,steel,'z',6);
  }
  // Loft chamfered sections. Each row gives height, two radii, forward and lateral sweep.
  type Row=[number,number,number,number?,number?];
  function shell(p:Parent,v:XYZ,m:Mat,rows:Row[],power=.66){
    const pos:number[]=[],uv:number[]=[],ix:number[]=[],n=32;
    const curve=(x:number)=>Math.sign(x)*Math.pow(Math.abs(x),power);
    rows.forEach(([y,w,d,z=0,x=0],j)=>{
      for(let k=0;k<=n;k++){
        const a=tau*(k/n-.5);pos.push(x+w*curve(Math.sin(a)),y,z+d*curve(Math.cos(a)));uv.push(k/n,(y-rows[0][0])/(rows.at(-1)![0]-rows[0][0]));
        const i=j*(n+1)+k;if(j&&k)ix.push(i-n-2,i-n-1,i,i-n-2,i,i-1);
      }
    });
    // Split the end caps from the rolled walls so their normals don't pinch the rear seam.
    for(const j of [0,rows.length-1]){
      const start=pos.length/3;
      for(let k=0;k<n;k++){
        const a=3*(j*(n+1)+k);pos.push(pos[a],pos[a+1],pos[a+2]);
        uv.push(.5+.5*Math.sin(tau*k/n),.5+.5*Math.cos(tau*k/n));
      }
      for(let k=1;k<n-1;k++)ix.push(start,start+k+(j?0:1),start+k+(j?1:0));
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
    const normals=g.getAttribute('normal');
    for(let i=0;i<rows.length*(n+1);i+=n+1){
      const avg=new T.Vector3().fromBufferAttribute(normals,i).add(new T.Vector3().fromBufferAttribute(normals,i+n)).normalize();
      for(const k of [i,i+n])normals.setXYZ(k,avg.x,avg.y,avg.z);
    }
    return mesh(p,g,m,v);
  }
  function plate(p:Parent,v:XYZ,pts:number[][],th:number,m:Mat,b=.018){
    const path=new T.Shape(pts.map(([x,y])=>new T.Vector2(x,y)));path.closePath();
    const g=new T.ExtrudeGeometry(path,{depth:th,bevelThickness:b,bevelSize:b,bevelSegments:2});g.translate(0,0,-th/2);return mesh(p,g,m,v);
  }
  type UV=[number,number];
  type Surface=(u:number,v:number)=>T.Vector3;
  // Every armour panel has its own painted face, bevelled edge and inner steel face.
  // Optional through-holes receive their own bevel, exposing the underlying mechanical components.
  function fabricatedPlate(parent:Parent,name:string,outline:UV[],surface:Surface,outwards:XYZ,thickness:number,paint:Mat,edgePaint:Mat=iron,holes:UV[][]=[]){
    const panel=group(parent,name),direction=new T.Vector3(...outwards).normalize();
    const polygon=outline.map(([u,v])=>new T.Vector2(u,v));
    const centre=polygon.reduce((a,b)=>a.add(b),new T.Vector2()).multiplyScalar(1/polygon.length);
    const inset=polygon.map(pt=>pt.clone().lerp(centre,.032));
    const openings=holes.map(hole=>hole.map(([u,v])=>new T.Vector2(u,v)));
    const bevelledOpenings=openings.map(hole=>{
      const c=hole.reduce((sum,pt)=>sum.add(pt),new T.Vector2()).multiplyScalar(1/hole.length);
      return hole.map(pt=>pt.clone().lerp(c,-.12));
    });
    const bounds=new T.Box2().setFromPoints(polygon),size=bounds.getSize(new T.Vector2());
    const normalAt=(pt:T.Vector2)=>{
      const u=surface(pt.x+.001,pt.y).sub(surface(pt.x-.001,pt.y));
      const v=surface(pt.x,pt.y+.001).sub(surface(pt.x,pt.y-.001));
      const n=u.cross(v).normalize();return n.dot(direction)<0?n.negate():n;
    };
    const pointAt=(pt:T.Vector2,depth:number)=>surface(pt.x,pt.y).addScaledVector(normalAt(pt),-depth);
    function geometry(positions:number[],normals:number[],uvs:number[],material:Mat,label:string){
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
      if(normals.length)geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));else geo.computeVertexNormals();
      material.side=T.DoubleSide;const obj=mesh(panel,geo,material,[0,0,0]);obj.name=label;
    }
    function face(points:T.Vector2[],depth:number,material:Mat,inner:boolean,voids:T.Vector2[][]=[]){
      const positions:number[]=[],normals:number[]=[],uvs:number[]=[];
      function triangle(a:T.Vector2,b:T.Vector2,c:T.Vector2){
        const pa=pointAt(a,depth),pb=pointAt(b,depth),pc=pointAt(c,depth);
        const facing=pb.clone().sub(pa).cross(pc.clone().sub(pa)).dot(direction)>0;
        const pts=facing===inner?[a,c,b]:[a,b,c];
        for(const pt of pts){
          positions.push(...pointAt(pt,depth).toArray());normals.push(...normalAt(pt).multiplyScalar(inner?-1:1).toArray());
          uvs.push((pt.x-bounds.min.x)/size.x,(pt.y-bounds.min.y)/size.y);
        }
      }
      // Triangulate the chamfered outline, including concave cuts, and subdivide for shallow bends.
      for(const ids of T.ShapeUtils.triangulateShape(points,voids)){
        const all=[...points,...voids.flat()];
        const [a,b,c]=ids.map(i=>all[i]),n=5;
        const at=(i:number,j:number)=>a.clone().addScaledVector(b.clone().sub(a),i/n).addScaledVector(c.clone().sub(a),j/n);
        for(let i=0;i<n;i++)for(let j=0;j<n-i;j++){
          triangle(at(i,j),at(i+1,j),at(i,j+1));
          if(i+j<n-1)triangle(at(i+1,j),at(i+1,j+1),at(i,j+1));
        }
      }
      geometry(positions,normals,uvs,material,inner?'Inner steel':'Painted plate');
    }
    function rim(a:T.Vector2[],b:T.Vector2[],da:number,db:number,material:Mat,label:string){
      const positions:number[]=[],uvs:number[]=[];
      for(let i=0;i<a.length;i++){
        const next=(i+1)%a.length;
        for(let k=0;k<5;k++){
          const t=k/5,w=(k+1)/5;
          const q=[pointAt(a[i].clone().lerp(a[next],t),da),pointAt(a[i].clone().lerp(a[next],w),da),pointAt(b[i].clone().lerp(b[next],t),db),pointAt(b[i].clone().lerp(b[next],w),db)];
          for(const n of [0,1,2,1,3,2]){positions.push(...q[n].toArray());uvs.push(n%2,n>=2?1:0)}
        }
      }
      geometry(positions,[],uvs,material,label);
    }
    face(inset,0,paint,false,bevelledOpenings);
    rim(inset,polygon,0,thickness*.22,edgePaint,'Bevel');
    rim(polygon,polygon,thickness*.22,thickness,edgePaint,'Plate thickness');
    for(let i=0;i<openings.length;i++){
      rim(bevelledOpenings[i],openings[i],0,thickness*.22,edgePaint,'Machined opening bevel');
      rim(openings[i],openings[i],thickness*.22,thickness,iron,'Opening thickness');
    }
    face(polygon,thickness,iron,true,openings);
    return {surface:pointAt,normal:normalAt};
  }
  function marking(p:Parent,v:XYZ,w:number,h:number,text:string){
    const c=document.createElement('canvas');c.width=512;c.height=256;const a=c.getContext('2d')!;a.fillStyle='#ffdfa3';
    if(text==='★'){
      a.beginPath();for(let k=0;k<10;k++){const r=k%2?49:121;a.lineTo(256+Math.sin(k*pi/5)*r*2,129-Math.cos(k*pi/5)*r)}a.fill();
    }else{a.textAlign='center';a.font='900 200px Arial, PingFang SC';a.fillText(text,256,200,500)}
    const rng=randomSource(18);for(let i=0;i<2000;i++)a.clearRect(rng()*512,rng()*256,rng()*7,rng()*4);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
    return mesh(p,new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({name:text,map:tex,alphaTest:.42,roughness:.54}),v);
  }
  // Project the paint onto the actual port chest sheet. The label shares the
  // body's transform and is packed with the GLB, independent of the camera.
  function chestStencil(panel:T.Mesh,port:boolean){
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=384;
    const ctx=canvas.getContext('2d')!;
    ctx.fillStyle='#e7d6ae';ctx.font='600 212px "PingFang TC", "Microsoft JhengHei", sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';
    if(port){
      [...'暴風赤紅'].forEach((glyph,i)=>ctx.fillText(glyph,128+256*i,131,238));
      ctx.font='italic 900 71px Arial';ctx.textAlign='right';ctx.fillText('CRIMSON TYPHOON',993,309,668);
    }else{
      // Small, weathered unit marks on the opposite panel.
      for(let j=0;j<4;j++)for(let i=0;i<4;i++){
        if(i===3&&j===3)continue;
        ctx.save();ctx.translate(235+i*145,48+j*96);ctx.scale(3.4,2.5);
        ctx.fill(new Path2D('M-12 -14 L-4 -7 L0 -10 L4 -7 L12 -14 L9 -3 L6 1 L10 12 L4 9 L0 14 L-4 9 L-10 12 L-6 1 L-9 -3 Z'));
        ctx.clearRect(-6,-3,4,4);ctx.clearRect(2,-3,4,4);ctx.restore();
      }
    }
    const rnd=randomSource(998);
    for(let i=0;i<2170;i++)ctx.clearRect(rnd()*1024,rnd()*384,1+rnd()*5,1+rnd()*4);
    const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
    const geo=new T.PlaneGeometry(1,1,48,12),points=geo.getAttribute('position');
    const ray=new T.Raycaster();ray.ray.direction.set(0,0,-1);
    for(let i=0;i<points.count;i++){
      const u=points.getX(i),v=points.getY(i);
      const x=port?.728+.472*u:.655+.31*u,y=4.762+.202*v+.033*u;
      ray.ray.origin.set(x,y,2);
      const hit=ray.intersectObject(panel,false)[0];
      if(!hit)throw new Error('Left chest stencil extends past armour');
      points.setXYZ(i,x,y,hit.point.z+.005);
    }
    geo.computeVertexNormals();
    mesh(panel,geo,new T.MeshStandardMaterial({name:port?'左胸 · 暴風赤紅 / CRIMSON TYPHOON':'右胸 · 战绩标记',map:tex,alphaTest:.44,metalness:.11,roughness:.78,emissive:0x4e4230,emissiveIntensity:.35}),[0,0,0]);
  }
  // Low relief, small perforations on the clavicle insert only. Mipmaps make the
  // texture resolve to an unbroken painted panel at full-length viewing distance.
  const foil=document.createElement('canvas');foil.width=foil.height=512;
  const fc=foil.getContext('2d')!;fc.fillStyle='#85231e';fc.fillRect(0,0,512,512);
  for(let j=0;j<28;j++)for(let i=0;i<31;i++){
    const x=13+16*i+8*(j%2),y=11+j*18;
    for(const [c,h] of [['#a54e3d',1.14],['#4e1a18',0]] as const){
      fc.beginPath();fc.arc(x,y+h,3.54,0,tau);fc.fillStyle=c;fc.fill();
    }
  }
  const micro=new T.CanvasTexture(foil);micro.colorSpace=T.SRGBColorSpace;micro.anisotropy=4;
  const insetPaint=new T.MeshStandardMaterial({name:'Clavicle · microperforated steel',map:micro,bumpMap:micro,bumpScale:.0016,roughness:.58,metalness:.57});
  function coolingInsert(panel:T.Mesh){
    const geo=new T.PlaneGeometry(1,1,22,18),pos=geo.getAttribute('position');
    const ray=new T.Raycaster();ray.ray.direction.set(0,0,-1);
    const outline:XYZ[]=[];
    for(let i=0;i<pos.count;i++){
      const u=pos.getX(i),v=pos.getY(i),x=.802+u*(.247-v*.075)+v*.053,y=5.011+v*.207+u*.08;
      ray.ray.origin.set(x,y,2);const surface=ray.intersectObject(panel,false)[0];
      if(!surface)throw new Error('Clavicle insert off plate');
      const z=surface.point.z+.005;pos.setXYZ(i,x,y,z);
    }
    for(const k of [0,11,22,229,436,425,414,207,0])outline.push([pos.getX(k),pos.getY(k),pos.getZ(k)]);
    for(let i=1;i<outline.length;i++)beam(panel,outline[i-1],outline[i],.005,iron);
    geo.computeVertexNormals();mesh(panel,geo,insetPaint,[0,0,0]);
  }
  function crest(p:Parent,v:XYZ,r:number){
    const g=group(p,'Tiger seal',v);g.scale.setScalar(r);
    const c=document.createElement('canvas');c.width=c.height=768;
    const ctx=c.getContext('2d')!;ctx.translate(384,384);ctx.scale(3.52,3.52);
    ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle=ctx.fillStyle='#d8b47b';
    for(const side of [-1,1]){
      ctx.save();ctx.scale(side,1);
      ctx.lineWidth=4;
      ctx.stroke(new Path2D('M0 -82 C41 -85 65 -57 76 -30 C103 28 79 66 27 63 L19 74 H0 M0 -74 Q34 -76 51 -48 M47 54 Q98 45 67 -19 Q53 -51 84 -56 Q105 -53 97 -33 Q88 -6 96 10'));
      ctx.fill(new Path2D('M2 -69 L21 -57 L9 -47 L32 -43 L10 -33 L8 -11 L26 -24 L46 -27 L30 -37 L50 -42 L44 -60 L61 -46 L53 -23 L64 -10 L44 0 L31 -4 L44 -14 L32 -13 L10 5 L18 16 L37 14 L61 4 L49 19 L29 26 L13 24 L5 31 L4 14 L0 9 Z M2 50 L17 39 L27 40 L50 29 L65 16 L59 34 L34 48 L15 50 L8 58 L0 58 Z'));
      ctx.stroke(new Path2D('M2 22 Q7 45 24 33 L66 21 M2 66 H22 L29 59 H42 M3 80 H18 M3 87 H11'));ctx.restore();
    }
    const age=randomSource(389);for(let i=0;i<3500;i++)ctx.clearRect(age()*214-107,age()*214-107,age()*1.75,age()*2.4);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
    const geo=new T.PlaneGeometry(2,2,32,20);const pos=geo.getAttribute('position');
    for(let i=0;i<pos.count;i++)pos.setZ(i,-.196*pos.getX(i)**2-.113*pos.getY(i)**2);
    geo.computeVertexNormals();mesh(g,geo,new T.MeshStandardMaterial({name:'Tiger print',map:tex,metalness:.3,roughness:.44,alphaTest:.48}),[0,0,0]);return g;
  }
  function hinge(p:Parent,v:XYZ,r:number,side:number){
    const g=group(p,'Pivot',v);g.rotation.y=side*pi/2;
    disc(g,[0,0,0],r*.89,r*1.76,black);disc(g,[0,0,r*.92],r*.864,r*.14,iron);
    for(const z of [-.77,-.55,.5,.75])disc(g,[0,0,z*r],r*.94,r*.082,iron,'z',24);
    ring(g,[0,0,r*.985],r*.743,.046*r,steel);
    disc(g,[0,0,r*1.005],r*.613,r*.09,black,'z',24);
    disc(g,[0,0,r*1.065],r*.465,r*.12,steel,'z',16);
    ring(g,[0,0,r*1.118],r*.377,r*.029,brass);
    disc(g,[0,0,r*1.128],r*.273,r*.047,iron,'z',8);bolts(g,0,0,r*1.005,r*.66,10,.049*r);
    for(let i=0;i<6;i++){
      const a=i*pi/3;disc(g,[Math.sin(a)*r*.318,Math.cos(a)*r*.318,r*1.13],r*.041,.013,black,'z',6);
    }
  }
  function poweredPivot(p:Parent,v:XYZ,axis:T.Vector3,r:number){
    const motor=group(p,'Coaxial motor and output shaft',v);
    motor.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),axis.clone().normalize());
    disc(motor,[0,0,0],r*.81,r*1.82,iron,'x',28);
    disc(motor,[0,0,0],r*.42,r*2.25,steel,'x',24);
    for(const k of [-1,1]){
      disc(motor,[k*r*.74,0,0],r*.98,r*.20,black,'x',28);
      disc(motor,[k*r*.86,0,0],r*.89,r*.16,iron,'x',24);
      ring(motor,[k*r*.96,0,0],r*.75,r*.055,pewter,'x');
      disc(motor,[k*r*.99,0,0],r*.62,r*.12,black,'x',24);
      disc(motor,[k*r*1.05,0,0],r*.43,r*.15,brass,'x',20);
      ring(motor,[k*r*1.13,0,0],r*.33,r*.037,steel,'x');
      const face=group(motor,'Bearing cover fasteners',[k*r*.96,0,0]);face.rotation.y=k*pi/2;
      bolts(face,0,0,0,r*.76,8,r*.046);
    }
    return motor;
  }
  const lateralAxis=new T.Vector3(1,0,0);
  function bendAxis(a:T.Vector3,b:T.Vector3){
    const axis=new T.Vector3().crossVectors(a,b);
    return axis.lengthSq()>1e-6?axis.normalize():new T.Vector3().crossVectors(a,new T.Vector3(0,0,1)).normalize();
  }
  // Form shell panels along curved cross-sections. Angles are measured from the front.
  type Rib=[number,number,number,number,number,number,number]; // height, x,z, radii, start,end
  function skin(p:Parent,m:Mat,rows:Rib[],trim:Mat=iron){
    const n=28,pts:number[]=[],uv:number[]=[],ix:number[]=[],edge:XYZ[][]=[[],[]];
    rows.forEach(([y,x,z,w,d,a,b],j)=>{
      for(let k=0;k<=n;k++){
        const u=k/n,t=a+(b-a)*u,i=j*(n+1)+k;
        const v:XYZ=[x+w*Math.sin(t),y,z+d*Math.cos(t)];pts.push(...v);uv.push(u,j/(rows.length-1));
        if(k===0||k===n)edge[k===0?0:1].push(v);
        if(j&&k)ix.push(i-n-2,i-n-1,i,i-n-2,i,i-1);
      }
    });
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
    m.side=T.DoubleSide;const panel=mesh(p,g,m,[0,0,0]);
    for(const e of edge){cable(p,e,.018,trim);for(const [x,y,z] of e.slice(1,-1))disc(p,[x,y,z+.008],.019,.027,steel,'z',6)}
    return panel;
  }
  const body=group(mech,'01 · Thorax');
  shell(body,[0,0,0],black,[[3.02,.43,.34],[3.34,.47,.4],[3.91,.73,.5],[4.32,1.04,.62],[4.96,1.14,.65],[5.18,.87,.49,-.12]],.91);
  // A short telescopic core on a ring bearing. The sternum and pelvic cradle
  // overlap the top and bottom of this block; outriggers carry the lateral armour.
  const waist=group(body,'Abdominal carriage',[0,3.564,0]);
  for(let i=0;i<5;i++)disc(waist,[0,-.4+i*.14,0],.473+i*.03,.103,i%2?iron:black,'y',24);
  for(const h of [-.336,-.249,.229])ring(waist,[0,h,0],.493+h*.167,.033,steel,'y');
  shell(waist,[0,0,.389],black,[[-.318,.238,.162],[-.214,.311,.193],[.133,.328,.242],[.343,.424,.268,.046]],.44);
  const pewter=metal('Cast alloy','#716e64',.7,.58);
  for(const m of [pewter,iron,steel,brass]){
    m.map=map;m.roughnessMap=map;m.bumpMap=map;m.bumpScale=.004;
  }
  plate(waist,[0,-.014,.635],[[-.249,.191],[.249,.191],[.202,-.137],[.107,-.207],[-.107,-.207],[-.202,-.137]],.081,iron,.015);
  plate(waist,[0,-.011,.682],[[-.202,.164],[.202,.164],[.177,-.136],[.083,-.185],[-.083,-.185],[-.177,-.136]],.014,pewter,.005);
  box(waist,[0,.021,.696],[.092,.334,.019],black,.005);
  box(waist,[0,.012,.712],[.045,.26,.023],steel,.004);
  for(let i=0;i<4;i++)box(waist,[0,-.096+i*.068,.729],[.056,.016,.01],iron,0);
  plate(waist,[0,.286,.737],[[-.389,.114],[.389,.114],[.218,-.081],[-.218,-.081]],.131,iron,.023).rotation.x=.39;
  plate(waist,[0,.291,.829],[[-.171,.111],[.171,.111],[.217,-.068],[-.217,-.068]],.066,pewter,.011).rotation.x=.28;
  for(let i=-3;i<=3;i++)box(waist,[i*.038,.287,.869],[.017,.077,.014],iron,.004).rotation.x=.28;
  for(let i=0;i<3;i++)box(waist,[0,-.236-i*.041,.581-i*.033],[.261+i*.039,.018,.04],pewter,.004);
  for(const s of [-1,1]){
    const flank=group(waist,'Flank suspension');flank.scale.x=s;
    box(flank,[.121,.018,.694],[.083,.254,.026],black,.009).rotation.z=-.061;
    box(flank,[.123,.039,.713],[.032,.201,.021],steel,.004);
    for(const y of [-.102,.15]){
      disc(flank,[.19,y,.696],.023,.024,black,'z',8);
      disc(flank,[.19,y,.711],.013,.01,steel,'z',6);
    }
    for(let i=0;i<5;i++)box(flank,[.125,-.079+i*.041,.723],[.061,.017,.018],i===0?brass:iron,.003);
    plate(flank,[0,-.028,.617],[[.209,-.147],[.267,-.135],[.311,.201],[.257,.163]],.047,ruby,.012);
    for(let i=0;i<4;i++)box(flank,[.261+i*.008,-.098+i*.057,.652],[.042,.026,.023],steel,.002).rotation.z=.168;
    beam(flank,[.298,-.298,.397],[.392,.336,.536],.072,black);
    beam(flank,[.317,-.22,.492],[.378,.248,.575],.052,steel);
    beam(flank,[.35,.022,.536],[.398,.326,.589],.071,ruby);
    for(let i=0;i<4;i++)disc(flank,[.355+.006*i,.052+i*.039,.541+i*.007],.075,.016,iron,'y',12);
    for(const y of [-.208,.191]){
      disc(flank,[.352,y,.544],.092,.154,iron);disc(flank,[.352,y,.628],.054,.017,pewter,'z',10);
      disc(flank,[.352,y,.641],.034,.018,black,'z',6);bolts(flank,.352,y,.622,.071,6,.008);
    }
    for(let i=0;i<3;i++){
      const rib=group(flank,'Sliding side rib',[.469+.031*i,-.199+.17*i,.088]);rib.rotation.z=-.29+i*.23;
      shell(rib,[0,0,0],i===1?iron:ruby,[[-.089,.195,.32],[.01,.292,.421],[.117,.255,.366]],.56);
      skin(rib,i===1?ruby:red,[[-.077,0,0,.276,.405,-.302,1.741],[.031,0,0,.325,.47,-.401,2.056],[.096,0,0,.293,.431,-.285,2.213]],iron);
      box(rib,[.1,.013,.449],[.133,.029,.046],black,.005).rotation.y=.402;
    }
    cable(flank,[[.313,-.305,.288],[.504,-.269,.439],[.682,-.155,.339],[.785,.034,.075],[.762,.211,-.185]],.029,black);
  }
  shell(body,[0,0,0],ruby,[[3.79,.55,.43,.08],[3.93,.73,.72,.14],[4.42,1.16,.86,.16],[4.68,1.18,.78,.13],[4.91,.91,.61,.02]],.87);
  for(const s of [-1,1]){
    const g=group(body,'Swept clavicle');g.scale.x=s;
    const chest=skin(g,red,[[3.83,.24,.14,.47,.74,.1,.44],[3.94,.135,.14,.667,.818,-.19,1.06],[4.19,.075,.16,1.02,.91,-.074,1.18],[4.44,.058,.135,1.144,.97,-.051,1.33],[4.57,.11,.11,1.108,.981,.192,1.46],[4.86,.139,.01,1.081,.93,.292,1.55],[5.12,.16,-.134,.99,.81,.32,1.72],[5.31,.197,-.29,.861,.629,.312,1.88],[5.405,.284,-.421,.56,.38,.36,1.97]],iron);
    chestStencil(chest,s===1);coolingInsert(chest);
    cable(g,[[.295,3.868,.87],[.722,4.062,.842],[1.04,4.255,.649],[1.199,4.472,.358]],.014,brass);
    cable(g,[[.367,4.58,1.072],[.46,4.91,.873],[.488,5.17,.569],[.527,5.336,.222]],.025,black);
    cable(g,[[.127,4.35,1.113],[.245,4.51,1.082],[.397,4.578,1.051],[.593,4.591,.998],[.944,4.594,.741]],.013,ruby);
    cable(g,[[.155,4.39,1.12],[.248,4.552,1.083],[.38,4.59,1.036],[.57,4.601,.963],[.931,4.632,.72]],.006,pewter);
    for(let i=0;i<4;i++){
      beam(g,[.399+i*.057,3.085,.249-i*.132],[.673+i*.068,3.988,.412-i*.154],.049,i%2?black:steel);
      cable(g,[[.533,3.228,-.247+i*.123],[.741,3.48,-.352+i*.15],[.743,3.73,-.341+i*.181],[.958,4.073,-.238+i*.154]],.041,i===1?brass:iron);
    }
    for(let i=0;i<3;i++)box(g,[.887+i*.113,4.034+i*.142,.06],[.251,.19,.667],i===1?iron:ruby,.039).rotation.z=.653;
    // Recessed service strips, latch plates and collar ribs.
    for(let i=0;i<3;i++){
      const slit=box(g,[.69,4.248+i*.077,.906+i*.017],[.279,.029,.033],black,.005);
      slit.rotation.set(-.211,.662,.122);
    }
    cable(g,[[.876,4.225,.741],[.967,4.479,.712],[1.076,4.697,.514],[1.054,4.918,.369],[.932,5.15,.279]],.009,black);
    for(let i=0;i<6;i++)box(g,[.242+i*.079,3.994+i*.051,.944-i*.014],[.026,.061,.021],iron,.004).rotation.set(0,.32,-.32);
    for(let i=0;i<3;i++)disc(g,[.509+i*.088,4.478,1.009-i*.047],.012,.036,pewter,'z',6);
  }
  const badge=[[-.123,.189],[.123,.189],[.223,.06],[.164,-.153],[.096,-.207],[-.096,-.207],[-.164,-.153],[-.223,.06]];
  plate(body,[0,4.242,1.062],badge,.056,black,.023).rotation.x=.17;
  plate(body,[0,4.246,1.104],badge,.034,red,.009).rotation.x=.17;
  crest(body,[0,4.221,1.148],.134).rotation.x=.17;
  const head=group(mech,'02 · Recessed Conn-Pod',[0,5.173+headLift,.804]);
  const pod=group(head,'Armoured optic');pod.rotation.x=.10;pod.scale.set(.88,.93,1.127);
  // The cockpit pitches about its two cheek pins. Keep their transverse axis fixed when the pod tilts.
  const pitchCentre=new T.Vector3(0,-.04,.081).multiply(pod.scale);
  pod.position.copy(pitchCentre).sub(pitchCentre.clone().applyQuaternion(pod.quaternion));
  pod.updateMatrix();
  // The collar's open lift frame has a fixed base, two articulated side links and hydraulic rams.
  // Their upper ends carry an independent pitch yoke, so the middle of the neck is open for hoses.
  const baseY=4.79-head.position.y;
  function neckPin(p:Parent,v:XYZ,r:number,side:number){
    disc(p,v,r,.14,iron,'x',18);
    disc(p,[v[0]+side*.076,v[1],v[2]],r*.72,.032,steel,'x',16);
    ring(p,[v[0]+side*.095,v[1],v[2]],r*.49,.010,brass,'x');
    disc(p,[v[0]+side*.101,v[1],v[2]],r*.34,.016,black,'x',8);
    if(r>.085){
      const retainer=group(p,'Pitch bearing retaining screws',[v[0]+side*.096,v[1],v[2]]);retainer.rotation.y=side*pi/2;
      bolts(retainer,0,0,0,r*.59,6,r*.094);
    }
  }
  function neckLink(name:string,a:XYZ,b:XYZ,side:number,width:number){
    const frame=group(head,name,a);
    const y=new T.Vector3(...b).sub(new T.Vector3(...a)),length=y.length();y.normalize();
    const z=new T.Vector3().crossVectors(lateralAxis,y).normalize();
    const x=new T.Vector3().crossVectors(y,z).normalize();
    frame.setRotationFromMatrix(new T.Matrix4().makeBasis(x,y,z));
    // Two offset clevis ears enclose the same upper and lower pin.
    for(const k of [-1,1]){
      const ear=group(frame,'Lift linkage clevis',[k*.046,length/2,0]);ear.rotation.y=pi/2;
      plate(ear,[0,0,0],[[-width*.43,-length*.50],[-width*.57,-length*.37],[-width*.43,length*.30],[-width*.38,length*.49],[width*.38,length*.49],[width*.52,length*.31],[width*.47,-length*.38],[width*.33,-length*.50]],.055,iron,.011);
    }
    box(frame,[0,length*.51,0],[.092,length*.63,width*.57],black,.012);
    box(frame,[side*.086,length*.50,0],[.031,length*.45,width*.37],pewter,.006);
    for(const t of [.25,.75]){
      const bracket=group(frame,'Clevis guide shoe',[side*.073,length*t,0]);
      box(bracket,[0,0,0],[.048,.074,width*.82],iron,.006);
      box(bracket,[side*.027,0,0],[.016,.038,width*.50],steel,.004);
      for(const z of [-.029,.029])disc(bracket,[side*.036,0,z],.011,.018,brass,'x',6);
    }
    for(const v of [a,b])neckPin(head,v,width*.51,side);
  }
  // A cross-brace lies behind the opening, below the cockpit, and joins the two fixed saddles.
  beam(head,[-.36,baseY+.035,-.34],[.36,baseY+.035,-.34],.056,iron);
  const upperY=-.17;
  box(head,[0,upperY-.035,-.37],[.63,.108,.14],iron,.018);
  for(const side of [-1,1]){
    const baseFront:XYZ=[side*.35,baseY,.018],baseRear:XYZ=[side*.35,baseY+.08,-.35];
    const liftFront:XYZ=[side*.35,upperY,.026],liftRear:XYZ=[side*.35,upperY+.06,-.34];
    // The mounting foot is bolted into the chest well. It remains at the original height.
    const foot=group(head,'Fixed collar mounting foot',[side*.345,baseY-.035,-.157]);
    box(foot,[0,0,0],[.182,.133,.49],black,.024);
    box(foot,[0,.069,0],[.149,.045,.398],iron,.010);
    for(const z of [-.17,.16])disc(foot,[0,.101,z],.034,.033,pewter,'y',6);
    beam(head,[side*.26,baseY,-.28],baseRear,.047,iron);
    // The rigid rear lift link and the driven forward lift link share the upper carrier.
    neckLink('Rear stabilising link',baseRear,liftRear,side,.125);
    neckLink('Forward lift link',baseFront,liftFront,side,.103);
    const rail=group(head,'Moving pitch yoke rail',[side*.35,upperY+.008,-.151]);
    box(rail,[0,0,0],[.145,.116,.49],iron,.019);
    box(rail,[0,.062,0],[.096,.041,.385],pewter,.009);
    for(const z of [-.15,.14])disc(rail,[0,.093,z],.026,.025,steel,'y',8);
    // A visible lift ram works just inboard of each forward link, hinged to the same fixed foot.
    const ramBase:XYZ=[side*.262,baseY+.018,.125],ramTop:XYZ=[side*.285,upperY+.025,.014];
    beam(head,baseFront,ramBase,.047,iron);beam(head,liftFront,ramTop,.047,iron);
    actuator(head,ramBase,ramTop,.055,iron,gilding,lateralAxis,.225);
    neckPin(head,ramBase,.056,-side);
    const ramAxis=new T.Vector3(...ramTop).sub(new T.Vector3(...ramBase)).normalize();
    const inlet=new T.Vector3(...ramBase).addScaledVector(ramAxis,.086);
    const outlet=new T.Vector3(...ramBase).addScaledVector(ramAxis,.174);
    for(const port of [inlet,outlet]){
      const socket=port.clone().add(new T.Vector3(side*.051,0,0));
      disc(head,socket.toArray(),.025,.045,iron,'x',8);
      disc(head,socket.clone().add(new T.Vector3(side*.029,0,0)).toArray(),.018,.029,brass,'x',8);
    }
    const manifold=group(head,'Hydraulic distribution block',[side*.34,baseY+.10,-.045]);
    box(manifold,[0,0,0],[.098,.11,.135],iron,.012);
    for(const z of [-.039,.039])disc(manifold,[side*.055,0,z],.020,.037,brass,'x',8);
    for(const [i,port] of [inlet,outlet].entries()){
      const fitting=port.clone().add(new T.Vector3(side*.092,0,0));
      cable(head,[[side*.405,baseY+.10,-.045+(i?-.039:.039)],[side*.42,port.y-.04,.035],fitting.toArray()],.016,black);
    }
    // Two vertical legs of the open yoke rise to the actual coaxial cheek pin on the pod.
    const actualPin=new T.Vector3(side*.249,-.04,.081).applyMatrix4(pod.matrix);
    const bearing:XYZ=[side*.347,actualPin.y,actualPin.z];
    beam(head,liftFront,bearing,.071,iron,.072);
    beam(head,liftRear,[side*.35,actualPin.y-.055,actualPin.z-.14],.048,steel);
    beam(head,actualPin.toArray(),bearing,.066,steel);
    neckPin(head,bearing,.106,side);
    // A short tilt ram acts across that pitch axis: the foot stays on the yoke and the rod follows the pod.
    const pitchBase:XYZ=[side*.312,upperY-.052,-.13];
    const pitchRod=new T.Vector3(side*.273,-.18,.297).applyMatrix4(pod.matrix).toArray();
    beam(head,[side*.35,upperY,-.13],pitchBase,.045,iron);
    actuator(head,pitchBase,pitchRod,.039,iron,steel,lateralAxis,.18);
    // Bundled power and hydraulic lines run behind the lift link and have a slack loop at the yoke.
    cable(head,[[side*.26,baseY,-.41],[side*.25,baseY+.13,-.46],[side*.27,upperY-.10,-.47],[side*.29,upperY+.06,-.38],[side*.24,-.04,-.24]],.039,black);
    cable(head,[[side*.18,baseY+.02,-.21],[side*.23,baseY+.15,-.12],[side*.23,upperY-.12,-.14],[side*.22,upperY+.06,-.22],[side*.28,-.01,-.14]],.019,brass);
    for(const h of [baseY+.12,upperY-.11]){
      const clip=group(head,'Harness strain relief',[side*.26,h,-.42]);
      box(clip,[0,0,0],[.096,.043,.084],iron,.008);
      for(const k of [-1,1])disc(clip,[k*.033,0,.048],.012,.018,steel,'z',6);
    }
    const stop=group(head,'Lower travel stop',[side*.403,baseY+.15,.015]);
    box(stop,[0,0,0],[.093,.085,.120],black,.009);
    box(stop,[0,.046,0],[.069,.019,.095],brass,.004);
    box(rail,[side*.064,-.039,.12],[.038,.065,.094],iron,.007);
  }
  // The compact control unit hangs from the moving upper yoke; it does not bridge the stroke.
  const control=group(head,'Suspended cockpit control cassette',[0,upperY-.072,-.245]);
  box(control,[0,-.045,0],[.292,.182,.203],black,.023);
  box(control,[0,-.041,.108],[.235,.139,.036],iron,.009);
  for(let i=-2;i<=2;i++)box(control,[i*.041,-.041,.132],[.021,.103,.024],pewter,.004);
  for(const s of [-1,1]){
    disc(control,[s*.097,-.107,.139],.018,.025,iron,'z',8);
    disc(control,[s*.097,-.107,.153],.010,.015,brass,'z',6);
    box(control,[s*.111,.035,.129],[.043,.027,.025],black,.004);
  }
  for(const side of [-1,1]){
    beam(head,[side*.30,upperY-.01,-.25],[side*.12,upperY-.045,-.25],.045,iron);
    cable(control,[[side*.09,-.108,.062],[side*.14,-.16,.025],[side*.20,-.10,-.07],[side*.17,.04,-.11]],.026,black);
  }
  const neck=group(head,'Neck service cassette',[0,-.148,-.624]);neck.rotation.y=pi;
  plate(neck,[0,0,.062],[[-.178,.112],[.178,.112],[.216,-.033],[.136,-.218],[-.136,-.218],[-.216,-.033]],.086,ruby,.013);
  for(let i=0;i<6;i++){
    box(neck,[0,.054-i*.037,.129],[.239-i*.009,.028,.045],black,.004);
    box(neck,[0,.063-i*.037,.152],[.201-i*.009,.009,.01],steel,.002);
  }
  for(const s of [-1,1]){
    const rail=group(neck,'Pitch strut');rail.scale.x=s;
    beam(rail,[.197,-.17,.097],[.226,.095,.03],.031,steel);
    beam(rail,[.205,-.082,.081],[.226,.097,.03],.042,iron);
    cable(rail,[[.126,-.248,-.097],[.279,-.13,.003],[.319,.053,-.085],[.293,.11,-.31],[.247,.028,-.48]],.026,black);
    hinge(rail,[.278,-.062,-.199],.097,1);
    for(let i=0;i<4;i++)box(rail,[.299,-.131+.042*i,-.386],[.023,.022,.122],pewter,.004);
  }
  shell(pod,[0,0,0],iron,[[-.226,.146,.31],[-.16,.249,.417],[.105,.283,.448],[.206,.234,.398],[.239,.124,.271]],.62);
  shell(pod,[0,0,0],ruby,[[.073,.301,.403,-.082],[.174,.322,.443,-.091],[.28,.25,.39,-.103],[.346,.15,.276,-.155]],.65);
  shell(pod,[0,0,0],red,[[.158,.317,.438,-.073],[.231,.294,.443,-.073],[.34,.219,.34,-.11],[.369,.132,.21,-.14]],.62);
  box(pod,[0,.215,.353],[.185,.161,.097],iron,.022);
  box(pod,[0,.211,.412],[.122,.073,.035],black,.008);
  box(pod,[0,.213,.432],[.093,.044,.012],led,.004);
  for(const s of [-1,1]){
    const cheek=group(pod,'Hydraulic pitch');cheek.scale.x=s;
    hinge(cheek,[.249,-.04,.081],.122,1);
    beam(cheek,[.195,-.128,.351],[.267,-.063,.184],.037,steel);
    beam(cheek,[.147,-.127,.426],[.253,-.175,-.116],.032,pewter);
    beam(cheek,[.159,-.133,.365],[.243,-.174,.091],.043,iron);
    disc(cheek,[.157,-.126,.371],.057,.093,black,'x',10);
    disc(cheek,[.211,-.126,.371],.036,.021,steel,'x',6);
    for(let i=0;i<5;i++)box(cheek,[.295,.166,-.26+i*.082],[.033,.059,.037],black,.004);
    cable(cheek,[[.22,-.193,.11],[.36,-.217,-.05],[.367,-.038,-.34],[.254,.016,-.407],[.156,-.084,-.39]],.03);
    beam(cheek,[.235,.136,.409],[.264,.096,.254],.032,iron);
    beam(cheek,[.113,.112,.465],[.235,.136,.409],.022,steel);
    disc(cheek,[.235,.136,.409],.036,.054,pewter,'x',10);
    box(cheek,[.118,.095,.476],[.058,.028,.024],hot,.004);
    cable(cheek,[[.053,.313,-.346],[.131,.31,-.053],[.154,.298,.181],[.165,.218,.348],[.166,.148,.434]],.0065,iron);
    for(let i=0;i<4;i++)box(cheek,[.302,.217,-.261+.083*i],[.019,.023,.049],black,.004).rotation.z=-.323;
    beam(cheek,[.227,.012,.368],[.327,.011,.068],.031,steel);
    beam(cheek,[.228,.012,.367],[.257,.011,.289],.038,brass);
    cable(cheek,[[.273,-.18,.071],[.363,-.14,.1],[.358,-.08,-.218],[.208,-.088,-.279]],.017,brass);
  }
  const eye=group(pod,'Cyclops',[0,-.021,.381]);
  disc(eye,[0,0,0],.185,.184,black,'z',12,.211);ring(eye,[0,0,.095],.154,.021,steel);
  disc(eye,[0,0,.103],.141,.052,iron,'z',10);bolts(eye,0,0,.132,.122,10,.011);
  ring(eye,[0,0,.135],.099,.011,iron);orb(eye,[0,0,.139],[.091,.091,.035],glass);
  disc(eye,[0,0,.174],.086,.008,new T.MeshStandardMaterial({name:'Amber aperture',color:0x502600,emissive:0xffa90c,emissiveIntensity:1.95}));
  ring(eye,[0,0,.182],.057,.005,hot);
  disc(eye,[0,0,.183],.024,.008,new T.MeshStandardMaterial({name:'Lens centre',emissive:0xffdc6b,emissiveIntensity:3.64}));
  plate(eye,[0,.119,.14],[[-.136,.073],[-.077,.103],[.077,.103],[.136,.073],[.071,-.043],[-.072,-.043]],.108,iron,.011).rotation.x=.19;
  for(const s of [-1,1]){
    disc(pod,[s*.234,.108,.309],.062,.082,iron,'x',12);
    disc(pod,[s*.28,.108,.309],.046,.028,hot,'x',10);
    beam(pod,[s*.127,.267,.325],[s*.178,.202,.401],.012,steel);
    const jaw=group(eye,'Optic cheek plate');jaw.scale.x=s;
    plate(jaw,[0,0,.146],[[.125,.106],[.19,.049],[.163,-.082],[.095,-.118],[.072,-.037],[.081,.022]],.082,iron,.007);
    beam(jaw,[.093,-.121,.179],[.194,-.095,.031],.014,steel);
    cable(jaw,[[.123,-.12,.16],[.102,-.181,.096],[.058,-.217,-.037],[0,-.221,-.077]],.017,black);
  }
  for(let i=0;i<8;i++){
    const seg=group(eye,'Iris shutter');seg.rotation.z=i*pi/4;
    box(seg,[0,.082,.159],[.054,.026,.018],iron,.004).rotation.z=.33;
  }
  const back=group(mech,'03 · Dorsal propulsion');
  const jetCore=new T.MeshStandardMaterial({name:'Thruster throat',color:0x623205,emissive:0xffa918,emissiveIntensity:3.1});
  const soot=metal('Heat-blackened lining','#080b0e',.12,.92);
  const heatSteel=metal('Heat-tinted titanium','#5e6068',.79,.43);
  const nozzleLip=metal('Burnished nozzle lip','#a5a19a',.83,.35);
  function nozzle(parent:Parent,r:number,petals:number){
    const bell=group(parent,'Variable exhaust bell');bell.scale.setScalar(r);
    const lathe=(mat:Mat,profile:number[][])=>{
      const section=profile.map(([radius,z])=>new T.Vector2(radius,z));
      mesh(bell,new T.LatheGeometry(section,48),mat,[0,0,0]).rotation.x=pi/2;
    };
    lathe(iron,[[1.09,-1.12],[1.12,-.89],[1.05,-.78],[.97,-.71],[.96,-.26],[.91,-.15],[.825,-.15],[.72,-.68],[.75,-1.12],[1.09,-1.12]]);
    lathe(soot,[[.906,.306],[.787,.098],[.713,-.24],[.646,-.68],[.644,-.84]]);
    lathe(nozzleLip,[[.995,.226],[.994,.286],[.943,.346],[.873,.346],[.846,.295],[.863,.227],[.995,.226]]);
    disc(bell,[0,0,-.74],.754,.08,soot,'z',40);
    for(const [z,rad,t,mat] of [[-.904,1.096,.053,ruby],[-.731,1.017,.033,pewter],[-.596,.991,.041,heatSteel],[-.31,.967,.04,black],[.172,.964,.039,steel],[-.17,.729,.018,brass]] as const)ring(bell,[0,0,z],rad,t,mat);
    for(let i=0;i<petals;i++){
      const segment=group(bell,'Exhaust petal');segment.rotation.z=i*tau/petals;
      const arc=Math.tan(pi/petals)*.96;
      const petal=plate(segment,[0,.93,0],[[-arc,-.291],[-arc*.77,.245],[-arc*.56,.314],[arc*.67,.314],[arc,.107],[arc,-.291]],.068,i%3?heatSteel:iron,.009);
      petal.rotation.x=1.537;
      box(segment,[0,.991,-.112],[.059,.053,.254],pewter,.009);
      disc(segment,[0,.914,.353],.026,.023,black,'z',6);
      const blade=plate(segment,[0,0,-.432],[[-.148,.159],[-.109,.326],[.018,.656],[.137,.708],[.113,.416],[.041,.187]],.027,i%2?iron:heatSteel,.006);
      blade.rotation.y=.706;
      if(i%2===0)beam(segment,[0,1.065,-.895],[0,.991,-.348],.042,steel,.064);
    }
    disc(bell,[0,0,-.412],.198,.343,black,'z',20,.269);
    ring(bell,[0,0,-.224],.179,.023,pewter);disc(bell,[0,0,-.231],.129,.04,iron,'z',10);
    for(let i=0;i<3;i++){
      const t=i*tau/3+.32;disc(bell,[Math.cos(t)*.991,Math.sin(t)*.991,.218],.041,.052,beacon,'z',8);
    }
  }
  // 02. Give the neck well a lower lip and visible clamps instead of an open slot.
  for(const side of [-1,1]){
    const rim=group(body,'Collar saddle');rim.scale.x=side;
    cable(rim,[[.129,4.474,1.009],[.291,4.538,.985],[.429,4.734,.849],[.475,5.018,.611],[.511,5.233,.297],[.598,5.29,-.051]],.052,iron);
    for(let i=0;i<5;i++){
      const clamp=box(rim,[.357+i*.023,4.724+i*.094,.856-i*.088],[.109,.044,.048],i===1?brass:pewter,.007);
      clamp.rotation.set(-.743,.18,.26);
    }
    disc(rim,[.387,4.692,.95],.042,.05,black,'z',12);
    disc(rim,[.387,4.692,.979],.025,.022,steel,'z',6);
  }
  box(body,[0,4.629,.986],[.391,.288,.169],black,.032);
  for(let i=-3;i<=3;i++)box(body,[i*.032,4.652,1.078],[.013,.112,.025],steel,.003);
  disc(body,[0,4.533,1.088],.053,.425,pewter,'x',24);
  for(const side of [-1,1]){
    disc(body,[.169*side,4.533,1.088],.058,.064,brass,'x',24);
    box(body,[side*.163,4.663,1.072],[.034,.157,.028],gilding,.005);
    disc(body,[side*.125,4.69,1.089],.013,.02,hot,'z',8);
  }
  disc(body,[-1.49,4.69,.379],.233,.044,iron,'z',16);
  bolts(body,-1.49,4.69,.414,.187,8,.015);
  // The engine blocks bolt to an exposed cross frame instead of a solid rear plate.
  shell(back,[0,0,-.371],black,[[3.89,.435,.207],[4.167,.689,.261],[4.614,.886,.336],[5.023,.846,.363],[5.26,.657,.281]],.68);
  for(const h of [4.197,4.893]){
    beam(back,[-1.045,h,-.626],[1.045,h,-.626],.118,iron);
    for(const s of [-1,1])hinge(back,[s*.952,h,-.626],.135,s);
  }
  for(const s of [-1,1]){
    const g=group(back,'Outboard exhaust',[s*.536,4.569,-.732]);g.rotation.y=pi-s*.229;g.rotation.x=-.096;
    disc(g,[0,0,.025],.336,.466,black,'z',36,.398);
    for(let i=0;i<4;i++)disc(g,[0,0,-.062+i*.098],.389-i*.01,.041,i===2?pewter:iron,'z',32);
    nozzle(group(g,'Outer bell',[0,0,.488]),.234,18);
    disc(g,[0,0,.46],.127,.033,jetCore,'z',32);
    ring(g,[0,0,.498],.142,.009,hot);
    disc(g,[0,0,.29],.317,.098,ruby,'z',32,.37);
    ring(g,[0,0,.361],.268,.047,red);
    const rail=group(back,'Engine cradle');rail.scale.x=s;
    skin(rail,red,[[4.342,.399,-.515,.622,.462,1.24,2.064],[4.61,.423,-.499,.703,.587,1.261,2.42],[4.891,.471,-.572,.649,.546,1.207,3.692],[5.097,.434,-.581,.593,.508,1.091,3.837],[5.29,.405,-.519,.458,.414,.957,4.067],[5.388,.372,-.458,.362,.359,.961,4.132]],iron);
    skin(rail,ruby,[[3.959,.316,-.57,.397,.322,1.51,3.747],[4.077,.379,-.579,.567,.418,1.338,3.785],[4.264,.407,-.575,.661,.494,1.269,3.947],[4.4,.441,-.574,.609,.501,1.336,3.623]],iron);
    for(const k of [-1,1]){
      const x=.589+.202*k;
      beam(rail,[x,4.167,-.701],[x+.087,4.267,-1.118],.059,steel,.083);
      beam(rail,[x,4.988,-.667],[x+.06,4.846,-.946],.05,iron,.067);
      disc(rail,[x+.087,4.256,-1.103],.071,.1,black,'z',12);
      disc(rail,[x+.087,4.256,-1.161],.04,.033,brass,'z',8);
    }
    actuator(rail,[.399,3.29,-.469],[.79,4.134,-.875],.079,iron,steel,lateralAxis);
    actuator(rail,[.507,3.451,-.336],[1.014,4.369,-.699],.06,pewter,steel,lateralAxis);
    cable(rail,[[.297,3.384,-.465],[.417,3.594,-.868],[.718,3.936,-.959],[.932,4.166,-.848],[1.066,4.536,-.723],[.935,4.859,-.568]],.064,black);
    cable(rail,[[.384,3.653,-.522],[.483,3.89,-.941],[.695,4.103,-1.042],[.887,4.188,-1.029],[1.026,4.36,-.948]],.026,brass);
    for(let i=0;i<3;i++){
      const tube=group(rail,'Fuel return',[.972+i*.059,4.392,-.627]);tube.rotation.z=-.127;
      disc(tube,[0,0,0],.039,.443,iron,'y',10);disc(tube,[0,.071,0],.052,.116,pewter,'y',10);
    }
    const saddle=group(rail,'Lower nacelle mount',[.646,4.135,-.773]);saddle.rotation.set(.15,-.217,0);
    plate(saddle,[0,0,0],[[-.341,.075],[.364,.168],[.276,-.093],[.049,-.224],[-.228,-.147]],.132,ruby,.026);
    disc(saddle,[.178,-.033,-.086],.047,.044,black);disc(saddle,[.178,-.033,-.113],.021,.014,beacon);
    const stack=group(back,'Uptake',[s*.399,5.453,-.565]);stack.rotation.x=-.124;
    disc(stack,[0,0,0],.241,.684,red,'y',32,.285);disc(stack,[0,.351,0],.25,.102,iron,'y');disc(stack,[0,.406,0],.209,.024,black,'y');
    for(let i=0;i<3;i++)ring(stack,[0,.101+i*.144,0],.255,.016,i===1?brass:steel,'y');
    for(let i=-3;i<=3;i++)box(stack,[0,.428,i*.047],[.38-Math.abs(i)*.039,.024,.018],iron,0);
    for(let i=0;i<4;i++){
      const a=pi*.25+i*pi/2;disc(stack,[.225*Math.cos(a),.412,.225*Math.sin(a)],.016,.027,beacon,'y',8);
      beam(stack,[.306*Math.sin(a),-.269,.306*Math.cos(a)],[.26*Math.sin(a),.124,.26*Math.cos(a)],.024,iron,.039);
    }
    const vane=group(back,'Dorsal stabiliser',[s*.884,5.245,-.55]);vane.rotation.set(-.43,0,-s*.52);vane.scale.y=1.056;
    shell(vane,[0,0,0],ruby,[[-.149,.149,.35],[.166,.143,.29],[.717,.065,.122],[.773,.057,.089]],.45);
    beam(vane,[0,.162,.28],[0,.708,.123],.014,steel,.024);
    box(vane,[0,.731,.107],[.086,.04,.041],s<0?green:beacon,.008);
    for(let i=0;i<3;i++)box(vane,[0,.578+i*.043,.155-i*.012],[.109,.012,.019],brass,.002).rotation.z=.173;
    for(let i=0;i<2;i++)cable(back,[[s*(.21+i*.075),3.19,-.34],[s*(.29+i*.1),3.817,-.671],[s*(.349+i*.082),4.41,-.748]],.042,i?iron:black);
  }
  const spine=group(back,'Dorsal bypass manifold',[0,4.657,-.872]);spine.rotation.y=pi;
  plate(spine,[0,-.031,.091],[[-.29,-.019],[-.206,-.346],[0,-.484],[.206,-.346],[.29,-.019],[.214,.323],[0,.522],[-.214,.323]],.371,ruby,.025);
  plate(spine,[0,.209,.314],[[-.254,.048],[0,.321],[.254,.048],[.19,-.082],[-.19,-.082]],.044,red,.012);
  disc(spine,[0,0,.262],.277,.112,red,'z',32,.317);
  nozzle(group(spine,'Central bell',[0,0,.443]),.216,14);
  const bypass=group(spine,'Recessed upper bypass',[0,.569,.058]);bypass.rotation.x=-1.416;
  disc(bypass,[0,0,-.135],.14,.187,iron,'z',24);
  nozzle(bypass,.131,12);
  disc(spine,[0,0,.421],.119,.027,jetCore,'z',32);ring(spine,[0,0,.45],.133,.008,hot);
  for(const s of [-1,1]){
    cable(spine,[[s*.179,.503,.131],[s*.287,.317,.234],[s*.343,.039,.271],[s*.271,-.267,.225],[s*.134,-.485,.076]],.034,pewter);
    disc(spine,[s*.165,-.39,.024],.089,.198,black,'z',12);
    disc(spine,[s*.165,-.39,.129],.049,.055,steel,'z',10);
    beam(spine,[s*.165,-.39,.032],[s*.14,-1.16,-.327],.058,iron);
  }
  for(let i=0;i<5;i++){
    const y=3.39+i*.139,z=-.539-i*.068;
    disc(back,[0,y,z],.135,.321,black,'x',12);
    for(const k of [-1,1])disc(back,[k*.169,y,z],.101,.046,i%2?steel:pewter,'x',10);
    box(back,[0,y,z-.119],[.13,.068,.056],i===3?ruby:iron,.008);
  }
  const lumbar=group(back,'Lumbar coupler',[0,3.402,-.686]);lumbar.rotation.y=pi;
  plate(lumbar,[0,0,0],[[-.254,.112],[.229,.112],[.176,-.148],[0,-.224],[-.184,-.148]],.123,ruby,.017);
  crest(lumbar,[0,-.013,.092],.138);
  const hips=group(mech,'04 · Pelvis');
  // 03. Keel tapers back into the pelvis, with overlapping rails on both sides.
  shell(hips,[0,0,.511],iron,[[2.374,.074,.135],[2.581,.149,.162],[2.954,.159,.124],[3.213,.114,.099],[3.306,.071,.091]],.51);
  shell(hips,[0,0,0],black,[[2.56,.302,.31],[2.754,.46,.441],[3.057,.518,.428],[3.233,.373,.381]]);
  shell(hips,[0,0,.375],ruby,[[2.346,.139,.155],[2.531,.254,.237],[2.927,.289,.244],[3.071,.212,.196],[3.29,.115,.136]],.58);
  plate(hips,[0,2.805,.631],[[-.086,.481],[.086,.481],[.133,.104],[.104,-.26],[0,-.423],[-.104,-.26],[-.133,.104]],.055,red,.013).rotation.x=-.073;
  marking(hips,[0,2.677,.689],.132,.08,'△');
  for(const s of [-1,1]){
    const socket=group(hips,'Independent hip carriage');socket.scale.x=s;
    beam(socket,[.099,2.473,.631],[.151,2.911,.603],.034,ruby,.021);
    beam(socket,[.151,2.911,.603],[.089,3.272,.598],.03,ruby);
    box(socket,[.214,3.121,.386],[.101,.282,.18],black,.014).rotation.z=.363;
    for(let i=0;i<3;i++)box(socket,[.188+i*.046,3.155,-.376],[.026,.102,.053],steel,.005);
    beam(socket,[.184,2.888,s*.072],[.56,2.888,s*.072],.268,iron,.317);
    for(let i=0;i<4;i++)disc(socket,[.299+i*.071,2.888,s*.072],.384-i*.015,.054,i===1?pewter:iron,'x',24);
    const collar=group(socket,'Pelvic bearing',[.56,2.888,s*.072]);
    for(let i=-2;i<=2;i++)disc(collar,[i*.067,0,0],.334-.018*Math.abs(i),.043,i===1?pewter:iron,'x',28);
    for(let i=0;i<12;i++){
      const a=i*pi/6;
      box(collar,[0,.325*Math.sin(a),.325*Math.cos(a)],[.239,.057,.027],i%3?black:steel,.004).rotation.x=-a;
    }
    skin(socket,ruby,[[2.821,.51,.053,.26,.36,-.58,1.06],[3.022,.503,.031,.332,.407,-.639,1.429],[3.169,.425,.016,.32,.379,-.568,1.622],[3.251,.381,0,.256,.301,-.36,1.43]]);
    for(let i=0;i<4;i++)box(socket,[.518+i*.032,3.037+i*.013,.444-i*.008],[.014,.081,.016],pewter,.003).rotation.z=-.307;
    plate(socket,[0,2.834,.53],[[.129,.196],[.316,.132],[.325,-.077],[.182,-.235],[.137,-.186]],.115,red,.019).rotation.y=.123;
    for(let i=0;i<3;i++)box(socket,[.226,2.772+i*.069,.611],[.141,.032,.034],iron,.004).rotation.z=.293;
    cable(socket,[[.176,3.199,-.255],[.38,3.134,-.388],[.425,2.881,-.405],[.239,2.568,-.321]],.047,black);
    const brace=group(socket,'Pelvic trailing arm',[0,0,-.433]);brace.rotation.y=pi;
    plate(brace,[0,0,0],[[-.056,2.66],[-.109,2.93],[-.369,3.071],[-.463,2.97],[-.34,2.846],[-.164,2.609]],.072,ruby,.012);
    disc(brace,[-.225,2.886,.067],.078,.079,black,'z',12);
    disc(brace,[-.225,2.886,.116],.044,.023,steel,'z',6);
    beam(brace,[-.106,2.668,.109],[-.325,2.944,.109],.019,pewter);
  }
  const thighRed=red.clone(),thighOxide=ruby.clone();
  thighRed.name='Thigh · red folded sheet steel';thighOxide.name='Thigh · dark red folded sheet steel';
  for(const m of [thighRed,thighOxide]){m.roughness=.72;m.clearcoat=.075;m.bumpScale=.0027;}
  function thighAssembly(thigh:Parent,hipPin:XYZ,kneePin:XYZ,side:number){
    thigh.updateMatrix();
    const inverse=thigh.matrix.clone().invert();
    const hip=new T.Vector3(...hipPin).applyMatrix4(inverse),knee=new T.Vector3(...kneePin).applyMatrix4(inverse);
    // A steel box beam carries the load from the hip axle to the knee axle. Parallel
    // channels and crossmembers take torsional load and give the armour actual mounting points.
    function member(name:string,a:T.Vector3,b:T.Vector3,width:number,depth:number,m:Mat){
      const delta=b.clone().sub(a),length=delta.length();
      const frame=group(thigh,name,a.toArray());frame.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
      box(frame,[0,length*.5,0],[width,length,depth],m,.016);
    }
    member('Femoral boxed load spine',hip.clone(),knee.clone(),.245,.245,black);
    for(const k of [-1,1]){
      const a=hip.clone().add(new T.Vector3(k*.216,-.13,-.024)),b=knee.clone().add(new T.Vector3(k*.222,.13,-.016));
      member('Reinforced longitudinal channel',a,b,.142,.218,iron);
      member('Machined channel flange',a.clone().add(new T.Vector3(k*.070,k<0?-.25:-.055,.065)),b.clone().add(new T.Vector3(k*.070,0,.065)),.042,.076,steel);
      beam(thigh,hip.clone().add(new T.Vector3(k*.12,0,0)).toArray(),a.toArray(),.096,iron);
      beam(thigh,knee.clone().add(new T.Vector3(k*.13,0,0)).toArray(),b.toArray(),.095,iron);
    }
    for(const y of [.39,-.37]){
      box(thigh,[0,y,-.019],[.622,.128,.31],iron,.022);
      box(thigh,[0,y,.138],[.49,.083,.065],pewter,.009);
      for(const k of [-1,1])disc(thigh,[k*.237,y,.178],.037,.023,steel,'z',8);
    }
    // The broad outer-front sheet has a shallow bend, clipped corners and a cut-away for the inner inspection bay.
    const front:Surface=(x,y)=>new T.Vector3(x,y,.492-.105*Math.pow((y-.05)/.68,2)-.092*Math.max(0,x-.13)-.05*Math.max(0,-x-.20)+.145*T.MathUtils.smoothstep(y,.11,.29));
    const slots:UV[][]=[];
    for(const x of [.132,.224,.316])slots.push([[x-.024,.115],[x+.018,.115],[x+.036,.224],[x+.022,.250],[x-.018,.250],[x-.032,.222]]);
    const main=fabricatedPlate(thigh,'Broad vented outer-front thigh plate',[
      [-.33,.26],[-.14,.285],[.255,.286],[.359,.405],[.43,.335],[.455,.10],[.400,-.224],[.235,-.432],[.035,-.49],[-.070,-.35],[.085,-.11],[.087,.055],[-.15,.237]
    ],front,[0,0,1],.075,thighRed,iron,slots);
    // Vent holes lead to a real recessed heat sink, with angled metallic fins under the perforated sheet.
    const sink=group(thigh,'Recessed thigh cooling block',[.234,.187,.410]);
    box(sink,[0,0,0],[.295,.181,.102],black,.017);
    for(let i=0;i<5;i++){
      const y=-.060+i*.030;box(sink,[0,y,.057],[.271,.013,.046],heatSteel,.003).rotation.z=-.10;
    }
    // A separate lower return plate forms the mechanical transition to the exposed knee bearing.
    const lower:Surface=(x,y)=>front(x,y).add(new T.Vector3(0,0,-.025));
    const lowerPlate=fabricatedPlate(thigh,'Lower angular thigh transition plate',[
      [-.21,-.48],[-.070,-.37],[.045,-.51],[.231,-.455],[.313,-.43],[.292,-.546],[.157,-.630],[-.048,-.625],[-.182,-.56]
    ],lower,[0,0,1],.075,thighOxide,iron);
    // The rim is an independent polygon with a true opening through it, exposing the drive frame behind.
    const rimOutline:UV[]=[[-.37,.255],[-.16,.315],[.078,.058],[.080,-.250],[-.111,-.510],[-.347,-.423],[-.424,-.172]];
    const accessOpening:UV[]=[[-.306,.188],[-.170,.238],[.006,.025],[.007,-.229],[-.123,-.418],[-.283,-.354],[-.348,-.158]];
    const rim=fabricatedPlate(thigh,'Bolted open inspection frame',rimOutline,front,[0,0,1],.073,thighOxide,gilding,[accessOpening]);
    const inside:Surface=(x,y)=>new T.Vector3(x,y,.280-.022*Math.abs(y));
    fabricatedPlate(thigh,'Inspection bay recessed steel backing',[[-.32,.18],[-.17,.21],[.006,.015],[-.01,-.23],[-.13,-.414],[-.28,-.34],[-.35,-.15]],inside,[0,0,1],.050,black,iron);
    // Through the opening the two guide pins, screws and cable carrier are visible.
    const drive=group(thigh,'Exposed femoral drive cassette',[-.17,-.083,.336]);
    drive.rotation.z=-.23;
    for(const k of [-1,1]){
      box(drive,[k*.078,0,0],[.041,.397,.061],steel,.005);
      box(drive,[k*.078,.177,-.011],[.066,.076,.091],iron,.008);
      box(drive,[k*.078,-.172,-.011],[.066,.072,.091],iron,.008);
      disc(drive,[k*.078,.177,.045],.021,.016,steel,'z',6);
      disc(drive,[k*.078,-.172,.045],.021,.016,steel,'z',6);
    }
    disc(drive,[0,-.006,.024],.043,.38,steel,'y',18);
    for(let i=0;i<8;i++)ring(drive,[0,-.15+i*.036,.024],.045,.010,heatSteel,'y');
    box(drive,[0,.155,.035],[.168,.071,.09],iron,.012);
    box(drive,[0,-.166,.030],[.154,.076,.09],iron,.012);
    cable(drive,[[-.10,.172,.025],[-.126,.075,.053],[-.096,-.064,.059],[-.123,-.165,.023]],.019,gilding);
    // Outboard and inboard skins are folded sections fastened to the channels, interrupted at the hips and knee.
    const outer:Surface=(z,y)=>new T.Vector3(.426-.065*Math.pow((y+.03)/.64,2)-.065*Math.pow(z/.53,2),y,z);
    const outerPlate=fabricatedPlate(thigh,'Wide outboard thigh side sheet',[
      [-.36,.38],[-.15,.465],[.20,.445],[.424,.300],[.460,.084],[.407,-.218],[.226,-.449],[-.078,-.54],[-.340,-.41],[-.435,-.154],[-.423,.223]
    ],outer,[1,0,0],.083,thighRed,thighOxide);
    const inner:Surface=(z,y)=>new T.Vector3(-.359+.058*Math.pow((y-.10)/.65,2)+.027*Math.abs(z),y,z);
    fabricatedPlate(thigh,'Inboard upper hip clearance shield',[
      [-.32,.185],[-.10,.228],[.218,.216],[.339,.10],[.272,-.075],[-.083,-.045],[-.322,-.155],[-.383,.015]
    ],inner,[-1,0,0],.068,thighOxide,iron);
    // The aft side is deliberately split around the existing knee return drive. No solid leg casing closes it.
    const rear:Surface=(x,y)=>new T.Vector3(x,y,-.344+.038*Math.abs(y)-.042*Math.abs(x));
    for(const k of [-1,1]){
      const outline:UV[]=[[k*.19,k<0?.22:.35],[k*.341,k<0?.265:.42],[k*.425,k<0?.21:.29],[k*.405,-.28],[k*.295,-.48],[k*.186,-.406],[k*.208,-.18],[k*.222,.16]];
      fabricatedPlate(thigh,'Rear folded return flange',outline,rear,[0,0,-1],.067,thighOxide,iron);
      beam(thigh,[k*.248,k<0?.19:.30,-.12],[k*.345,k<0?.22:.33,-.326],.051,steel);
      beam(thigh,[k*.245,-.34,-.11],[k*.33,-.39,-.32],.056,iron);
    }
    // The mounting ribs meet the real skins and the steel channels beneath them.
    for(const y of [.40,-.32]){
      beam(thigh,[.234,y,.12],[.357,y,.348],.057,iron);
      beam(thigh,[.233,y,-.04],[.401,y,-.16],.063,steel);
    }
    type Panel=ReturnType<typeof fabricatedPlate>;
    function fasten(panel:Panel,uv:UV,r=.022){
      const pt=new T.Vector2(...uv),point=panel.surface(pt,-.012),axis=panel.normal(pt);
      const g=group(thigh,'Thigh plate captive screw',point.toArray());g.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),axis);
      disc(g,[0,0,0],r,.019,iron,'z',12);disc(g,[0,0,.013],r*.56,.014,pewter,'z',6);
    }
    for(const v of [[-.19,.248],[.368,.318],[.36,-.17],[.160,-.39]] as UV[])fasten(main,v);
    for(const v of [[-.332,.204],[-.188,.285],[.051,.041],[-.117,-.46],[-.322,-.388]] as UV[])fasten(rim,v,.020);
    for(const v of [[-.03,-.493],[.218,-.525]] as UV[])fasten(lowerPlate,v,.017);
    for(const v of [[-.24,.35],[.28,.34],[.31,-.19],[-.23,-.36]] as UV[])fasten(outerPlate,v);
    // Stepped service cover and additional recessed slots on the side, kept small enough to read as metalwork.
    const sideAccess:Surface=(z,y)=>outer(z,y).add(new T.Vector3(.018,0,0));
    const hatch=fabricatedPlate(thigh,'Removable side transmission panel',[
      [-.245,.20],[-.033,.27],[.161,.147],[.162,-.144],[-.038,-.248],[-.234,-.164]
    ],sideAccess,[1,0,0],.036,thighOxide,iron);
    for(const v of [[-.17,.13],[.09,.101],[-.14,-.14],[.09,-.12]] as UV[])fasten(hatch,v,.017);
    for(let i=0;i<3;i++){
      const pos=outer(.25,.13-i*.065).toArray(),slot=group(thigh,'Recessed side vent',[pos[0]+.009,pos[1],pos[2]]);slot.rotation.y=pi/2;
      box(slot,[0,0,0],[.146,.036,.024],black,.006);box(slot,[0,-.008,.016],[.119,.012,.012],steel,.003);
    }
    const serialPos=front(.24,-.13).add(new T.Vector3(0,0,.012));
    const serial=marking(thigh,serialPos.toArray(),.14,.083,side===1?'34':'04');serial.scale.x=side;
  }
  for(const s of [-1,1]){
    const leg=group(mech,s<0?'05 · Starboard leg':'06 · Port leg',[0,0,s*.179]);leg.scale.x=s;
    const hipPin:XYZ=[.56,2.888,-s*.107],kneePin:XYZ=[.869,1.551,.303],anklePin:XYZ=[1.026,.369,-.198];
    hinge(leg,hipPin,.276,1);
    const thigh=group(leg,'Quadriceps',[.717,2.315,.127]);thigh.scale.set(.703,1,.754);thigh.rotation.z=.214;thigh.rotation.x=-.226;
    const joint=group(leg,'Femoral cap',hipPin);
    orb(joint,[0,0,0],[.299,.303,.303],iron);
    for(const offset of [-.12,.095,.151])ring(joint,[offset,0,0],.289-Math.abs(offset)*.162,.014,pewter,'x');
    thighAssembly(thigh,hipPin,kneePin,s);
    const ham=group(thigh,'Knee return mechanism');ham.rotation.y=pi;
    for(const y of [-.542,.39]){
      disc(ham,[0,y,.276],.113,.519,iron,'x',20);
      for(const k of [-1,1]){
        disc(ham,[k*.203,y,.275],.143,.063,pewter,'x',16);
        disc(ham,[k*.253,y,.275],.097,.047,black,'x',12);
        beam(ham,[k*.156,y,.271],[k*.178,y*.932,.079],.084,iron);
      }
    }
    // Both saddles are on the femur: this is a fixed pressure reservoir, not
    // a third piston with two immobile eyes.
    const tank=group(ham,'Knee accumulator',[0,-.071,.319]);
    disc(tank,[0,0,0],.134,.752,iron,'y');
    for(const end of [-1,1]){
      orb(tank,[0,end*.374,0],[.133,.092,.133],heatSteel);
      disc(tank,[0,end*.302,0],.148,.068,black,'y');
      ring(tank,[0,end*.302,0],.147,.009,steel,'y');
    }
    for(let j=0;j<5;j++)ring(tank,[0,.21-j*.047,0],.134,.009,heatSteel,'y');
    const manifold=group(tank,'Distribution block',[0,-.123,.108]);
    box(manifold,[0,0,0],[.224,.156,.103],black,.013);
    box(manifold,[0,0,.054],[.142,.098,.026],iron,.006);
    for(const k of [-1,1])disc(manifold,[0,k*.026,.07],.017,.013,pewter,'z',6);
    for(const k of [-1,1]){
      const link=group(ham,'Return guide');link.scale.x=k;
      beam(link,[.196,.39,.31],[.181,-.542,.282],.044,steel);
      disc(link,[.193,.145,.347],.068,.074,black);ring(link,[.193,.145,.387],.053,.009,pewter);
      disc(link,[.193,.145,.391],.029,.025,steel,'z',6);
      cable(link,[[.191,.39,.247],[.249,.174,.313],[.212,.017,.324],[.195,-.37,.294],[.181,-.542,.312]],.022,black);
    }
    for(let i=-1;i<=1;i++)disc(leg,[kneePin[0]+i*.087,kneePin[1],kneePin[2]],.309,.042,black,'x',20);
    poweredPivot(leg,kneePin,lateralAxis,.283);
    const shin=group(leg,'Reverse hock',[.953,.869,.08]);shin.rotation.set(.388,0,.147);
    shin.scale.set(.845,1,.878);
    disc(shin,[0,0,0],.241,1.578,iron,'y');
    shell(shin,[0,0,-.141],ruby,[[-.513,.211,.268],[-.228,.324,.368],[.16,.402,.431,-.079],[.437,.357,.427],[.52,.319,.318]]);
    for(const a of [-1,1]){
      beam(shin,[a*.136,-.605,-.142],[a*.193,.48,-.291],.053,steel);
      cable(shin,[[a*.164,-.689,.184],[a*.267,-.171,.22],[a*.313,.312,.212],[a*.175,.694,.022]],.038,black);
    }
    // Rear drive cassette replaces the exposed crosswise bars with a closed
    // articulated carrier, two telescopic cylinders and floating bearing yokes.
    shell(shin,[0,0,-.279],black,[[-.683,.163,.198],[-.523,.254,.276],[-.241,.299,.325],[.128,.295,.326],[.475,.244,.294],[.628,.172,.217]],.78);
    const rack=group(shin,'Exposed Achilles transfer',[0,0,0]);
    const cover=group(rack,'Rear hock access cap',[0,.29,-.612]);cover.rotation.y=pi;
    plate(cover,[0,0,0],[[-.272,.229],[-.177,.323],[.172,.323],[.266,.192],[.257,-.155],[.159,-.261],[-.157,-.261],[-.264,-.148]],.146,red,.024);
    disc(cover,[0,.021,.088],.196,.068,black,'z',12);
    nozzle(group(cover,'Calf thrust port',[0,.021,.308]),.167,12);
    for(const side of [-1,1]){
      const flange=group(cover,'Actuator fairing');flange.scale.x=side;
      plate(flange,[0,0,.016],[[.225,.213],[.352,.099],[.376,-.292],[.295,-.614],[.237,-.693],[.204,-.321]],.114,ruby,.011);
      beam(flange,[.25,-.55,.081],[.292,-.222,.081],.011,pewter);
    }
    for(const side of [-1,1]){
      const x=side*.209;
      // Shoulder and heel bearing carriers tie the piston rods into the knee and ankle.
      for(const [y,z,radius] of [[-.605,-.414,.128],[.51,-.39,.143]] as const){
        const hub=group(rack,'Swing bearing',[x,y,z]);hub.rotation.z=side*.19;
        barrel(hub,[0,0,0],radius,.31,iron,'x');
        disc(hub,[side*.173,0,0],radius*.81,.062,black,'x',24);
        ring(hub,[side*.207,0,0],radius*.69,.017,steel,'x');
        disc(hub,[side*.21,0,0],radius*.51,.033,brass,'x',16);
        disc(hub,[side*.231,0,0],radius*.3,.024,black,'x',12);
        ring(hub,[side*.247,0,0],radius*.2,.013,pewter,'x');
        const lock=group(hub,'Retaining bolts',[side*.209,0,0]);lock.rotation.y=side*pi/2;bolts(lock,0,0,0,radius*.68,8,.009);
        for(let i=0;i<4;i++)barrel(hub,[side*.183,Math.sin(i*pi/2)*radius*.6,Math.cos(i*pi/2)*radius*.6],radius*.105,.05,steel,'x');
      }
      const heel:XYZ=[side*.15,.458,-.551],knee:XYZ=[side*.113,-.512,-.624];
      actuator(rack,knee,heel,.077,iron,steel,lateralAxis);
      // Folded side links carry bending load around the piston, not through it.
      const link=group(rack,'Bell crank');link.scale.x=side;
      plate(link,[.303,0,-.551],[[-.078,-.535],[.017,-.575],[.07,-.384],[.112,-.151],[.079,.174],[.014,.424],[-.089,.47],[-.063,.279],[-.056,-.18]],.072,red,.011);
      beam(link,[.21,-.609,-.416],[.11,-.512,-.624],.078,iron);
      beam(link,[.21,.51,-.392],[.15,.458,-.551],.074,iron);
      beam(rack,[x,-.512,-.446],[x+side*.1,-.303,-.548],.077,steel);
      beam(rack,[x+side*.1,-.303,-.548],[x+side*.049,.387,-.489],.061,iron);
      beam(rack,[x+side*.102,.362,-.468],[x,.458,-.416],.066,steel);
      cable(rack,[[x+side*.047,-.662,-.454],[x+side*.121,-.5,-.623],[x+side*.132,-.18,-.648],[x+side*.079,.233,-.618],[x+side*.046,.486,-.431]],.022,black);
      cable(rack,[[x+side*.118,-.44,-.616],[x+side*.154,-.14,-.702],[x+side*.137,.195,-.666],[x+side*.066,.382,-.523]],.012,brass);
      for(const y of [-.381,-.042,.297]){
        const retainer=group(rack,'Rod retainer',[x+side*.124,y,-.649]);retainer.rotation.x=.16;
        box(retainer,[0,0,0],[.059,.151,.041],black,.007);
        box(retainer,[0,0,.026],[.035,.082,.014],steel,.004);
        disc(retainer,[0,.071,.033],.026,.02,brass,'z',8);
      }
    }
    for(const y of [-.546,.465]){
      disc(rack,[0,y,-.561],.074,.466,pewter,'x',16);
      disc(rack,[0,y,-.63],.113,.077,iron,'z',12);
      ring(rack,[0,y,-.67],.091,.012,brass);
    }
    cable(rack,[[.12,.407,-.602],[.059,.239,-.687],[-.06,-.175,-.717],[-.111,-.42,-.658]],.018,black);
    shell(shin,[0,0,.103],red,[[-.713,.172,.142],[-.505,.263,.231],[-.095,.315,.293],[.347,.361,.329],[.476,.308,.271]],.63);
    for(const a of [-1,1])beam(shin,[a*.212,-.353,.307],[a*.247,.34,.381],.013,steel);
    poweredPivot(leg,anklePin,lateralAxis,.229);
    const greave=group(shin,'Shin panel',[0,0,.397]);greave.rotation.x=.151;
    plate(greave,[0,.011,0],[[-.203,.281],[-.152,-.251],[0,-.427],[.156,-.241],[.188,.282],[.121,.398],[-.091,.398]],.038,red,.012);
    for(const a of [-1,1]){
      beam(greave,[a*.147,.317,.042],[a*.105,-.207,.042],.018,steel);
      for(let i=0;i<3;i++)disc(greave,[a*.112,.132+i*.065,.041],.018,.022,iron,'z',6);
      // Run the return web between the two swing bearings, outside the calf skin.
      const web=group(shin,'Calf bearing web',[a*.346,0,0]);web.rotation.y=pi/2;
      plate(web,[0,0,0],[[.321,.541],[.205,.365],[.181,.154],[.241,-.24],[.34,-.62],[.444,-.622],[.41,-.306],[.45,.169],[.466,.504]],.067,iron,.011);
      plate(web,[0,0,a*.045],[[.323,.391],[.245,.301],[.223,.14],[.278,-.21],[.367,-.46],[.354,-.168],[.403,.248]],.024,ruby,.007);
      for(const [z,y] of [[.309,.287],[.32,.147],[.331,-.156]]){
        disc(web,[z,y,a*.063],.026,.014,black,'z',12);
        disc(web,[z,y,a*.073],.015,.012,pewter,'z',6);
      }
    }
    for(let i=0;i<3;i++)box(greave,[0,-.168-i*.042,.04],[.159-i*.02,.016,.031],black,.004);
    const boot=group(leg,'Ankle',[1.05,-.418,-.027]);boot.rotation.y=s<0?.54:.185;
    boot.scale.set(.896,1,.983);
    // The ankle is a bridge between an articulated heel spur and a forefoot.
    // The negative space beneath it stays open all the way through the foot.
    const heel=group(boot,'Heel spur',[0,0,-.382]);
    shell(heel,[0,0,0],black,[[-.418,.274,.218],[-.367,.315,.254],[-.283,.304,.243],[-.231,.263,.216,.031]],.49);
    shell(heel,[0,0,0],iron,[[-.31,.287,.224],[-.203,.302,.263,.016],[-.046,.247,.191,.077],[.108,.167,.117,.136]],.61);
    shell(heel,[0,0,0],ruby,[[-.234,.292,.174,-.063],[-.163,.318,.188,-.071],[.047,.253,.154,.041],[.121,.192,.11,.086]],.54);
    for(let k=-2;k<=2;k++)box(heel,[k*.112,-.38,-.021],[.072,.076,.435],iron,.009);
    const sole=group(boot,'Metatarsal rocker',[0,0,.593]);
    shell(sole,[0,0,0],black,[[-.418,.309,.293,-.02],[-.377,.366,.353],[-.292,.39,.384,.036],[-.229,.349,.346,.019]],.53);
    shell(sole,[0,0,0],iron,[[-.298,.38,.387,.021],[-.238,.386,.391,.019],[-.169,.356,.341,-.017],[-.081,.271,.206,-.113]],.58);
    for(let i=-2;i<=2;i++)box(sole,[i*.131,-.381,-.017],[.106,.074,.611-.044*Math.abs(i)],iron,.011);
    // A single swept prow with an upturned cutting edge, rather than paired toe blocks.
    shell(sole,[0,0,0],ruby,[[-.241,.367,.304,.063],[-.174,.378,.36,.055],[-.113,.346,.301,.019],[.043,.294,.183,-.147],[.097,.218,.107,-.202]],.56);
    shell(sole,[0,0,0],red,[[-.173,.33,.113,.294],[-.122,.361,.137,.23],[.021,.284,.145,.012],[.156,.213,.09,-.166],[.178,.18,.073,-.19]],.52);
    const instep=group(sole,'Split dorsal shield',[0,.032,.134]);instep.rotation.x=-.972;
    plate(instep,[0,0,.018],[[-.193,.263],[.193,.263],[.235,.127],[.134,-.119],[0,-.19],[-.134,-.119],[-.235,.127]],.033,iron,.011);
    plate(instep,[0,0,.048],[[-.182,.245],[.182,.245],[.215,.128],[.114,-.097],[0,-.159],[-.114,-.097],[-.215,.128]],.018,ruby,.01);
    box(instep,[0,.082,.067],[.131,.163,.031],black,.014);
    box(instep,[0,.102,.086],[.093,.112,.021],pewter,.008);
    for(const k of [-1,1]){
      disc(instep,[k*.14,.169,.067],.021,.015,steel,'z',6);
      beam(instep,[k*.219,.102,.034],[k*.135,-.108,.032],.009,gilding);
    }
    plate(sole,[0,-.237,.427],[[-.313,.031],[-.234,.06],[.237,.06],[.319,.031],[.255,-.044],[-.262,-.044]],.044,iron,.009).rotation.x=-.13;
    for(let k=-2;k<=2;k++)box(sole,[k*.101,-.231,.458],[.053,.041,.016],black,.004);
    const ankle=group(boot,'Ankle trunnion',[0,.078,-.038]);
    disc(ankle,[0,0,0],.219,.587,iron,'x',24);
    boot.updateMatrix();
    const bootSocket=new T.Vector3(...anklePin).applyMatrix4(boot.matrix.clone().invert()).toArray();
    beam(boot,[0,.078,-.038],bootSocket,.179,black,.188);
    orb(boot,bootSocket,[.169,.169,.169],steel);
    beam(boot,[0,.019,.005],[0,-.126,.51],.18,iron,.144);
    for(const side of [-1,1]){
      const edge=group(boot,'Walking linkage');edge.scale.x=side;
      const spar=group(edge,'Side rail',[.244,0,0]);spar.rotation.y=pi/2;
      // Local horizontal axis points rearward in this plane.
      plate(spar,[0,0,0],[[-.66,-.2],[-.632,-.069],[-.451,.003],[-.131,.212],[.134,.229],[.445,-.106],[.431,-.236],[.273,-.222],[.047,-.062],[-.139,-.069],[-.436,-.237]],.089,iron,.013);
      plate(spar,[0,0,.059],[[-.61,-.161],[-.496,-.038],[-.144,.147],[-.021,.085],[-.154,-.028],[-.472,-.186]],.031,ruby,.009);
      for(const [y,z,r] of [[.079,-.034,.184],[-.132,.532,.083],[-.145,-.342,.094]]){
        disc(edge,[.309,y,z],r,.06,black,'x',20);
        ring(edge,[.343,y,z],r*.79,.012,pewter,'x');disc(edge,[.35,y,z],r*.55,.026,steel,'x',10);
        disc(edge,[.368,y,z],r*.286,.015,iron,'x',6);
      }
      actuator(edge,[.196,.629,-.218],[.224,.075,.414],.052,iron,nozzleLip,lateralAxis);
      actuator(edge,[.153,-.057,-.423],[.173,.627,-.302],.054,black,steel,lateralAxis);
      cable(edge,[[.156,.681,-.201],[.257,.468,-.304],[.255,.209,-.303],[.175,-.025,-.427]],.024,black);
      beam(edge,[.244,.142,.42],[.31,-.12,.906],.011,gilding);
      box(edge,[.157,-.126,-.628],[.073,.036,.029],beacon,.005);
      for(let i=0;i<4;i++)box(edge,[.364,-.329,.45+.121*i],[.056,.075,.071],black,.008).rotation.x=.234;
    }
    shell(boot,[0,0,0],red,[[.087,.176,.111,.21],[.173,.261,.152,.149],[.346,.279,.187,.002],[.554,.237,.153,-.101],[.665,.17,.095,-.116]],.59);
    plate(boot,[0,.34,.18],[[-.129,.204],[.129,.204],[.185,-.026],[.119,-.159],[0,-.264],[-.119,-.159],[-.185,-.026]],.049,ruby,.012).rotation.x=-.67;
    for(const k of [-1,1])beam(boot,[k*.128,.207,.326],[k*.16,.452,.107],.012,gilding);
    box(boot,[0,.267,.298],[.124,.063,.024],black,.008).rotation.x=-.67;
    box(boot,[0,.269,.315],[.078,.021,.012],pewter,.003).rotation.x=-.67;
    const knee=group(leg,'Floating knee guard',[.87,1.538,.553]);knee.rotation.x=-.139;knee.scale.set(.895,1,.92);
    shell(knee,[0,0,0],ruby,[[-.346,.132,.132],[-.108,.234,.192],[.191,.214,.203],[.442,.124,.139]],.63);
    skin(knee,red,[[-.307,0,0,.158,.16,-.9,.83],[-.066,0,0,.249,.213,-1,1],[.26,0,0,.214,.211,-1.153,1.17],[.496,0,0,.112,.138,-.869,.84]]);
    for(let i=0;i<3;i++)box(knee,[0,-.151+i*.074,.212],[.12,.022,.019],black,.003);
    for(const y of [.062,.251]){
      disc(knee,[0,y,.21],.065,.036,iron,'z',10);disc(knee,[0,y,.23],.04,.021,steel,'z',6);
    }
    for(const a of [-1,1])cable(knee,[[a*.234,.042,.128],[a*.179,.275,.166],[a*.096,.464,.158],[0,.48,.158]],.022,gilding);

    // The hip may roll and pitch, but the knee always rotates about its own transverse axle.
    // Use the same rigid leg dimensions in both poses and solve knee flex to keep the boots grounded.
    const legScale=1+torsoLift/3.724;
    const hip=new T.Matrix4(),calf=new T.Matrix4();
    const anklePoint=new T.Vector3(...anklePin);
    if(combat){
      const around=(pivot:XYZ,rotation:T.Matrix4)=>{
        const at=new T.Matrix4().makeTranslation(...pivot);
        return at.clone().multiply(rotation).multiply(at.invert());
      };
      hip.copy(around(hipPin,new T.Matrix4().makeRotationFromEuler(new T.Euler(s<0?-.22:-.13,0,s<0?.20:.23))));
      const kneeAt=(angle:number)=>hip.clone().multiply(around(kneePin,new T.Matrix4().makeRotationX(angle)));
      const rise=combatDrop/legScale;
      let low=0,high=.8;
      for(let i=0;i<28;i++){
        const mid=(low+high)/2;
        if(anklePoint.clone().applyMatrix4(kneeAt(mid)).y-anklePoint.y<rise)low=mid;
        else high=mid;
      }
      calf.copy(kneeAt((low+high)/2));
      const shift=anklePoint.clone().applyMatrix4(calf).sub(anklePoint);
      for(const o of leg.children){
        if(o===boot)o.position.add(shift);
        else if(o===shin||o.position.y<1.15)o.applyMatrix4(calf);
        else o.applyMatrix4(hip);
      }
    }
    leg.scale.y=legScale;
    leg.position.y=2.888*(1-legScale);
    boot.updateMatrix();
    const moved=(m:T.Matrix4,v:XYZ)=>new T.Vector3(...v).applyMatrix4(m).toArray();
    const kneeAxis=lateralAxis.clone().transformDirection(hip);
    // The fixed race and the rotating follower use the same knee centre.
    // Local X is aft and local Y is up on both sides of the joint.
    for(const side of [-1,1]){
      const race=group(leg,'Knee sector rail',kneePin),shoe=group(leg,'Shin output carrier',kneePin);
      for(const part of [race,shoe]){
        part.rotation.y=pi/2;part.scale.z=side;
        part.applyMatrix4(part===race?hip:calf);
      }
      function sector(p:Parent,inner:number,outer:number,from:number,to:number,z:number,d:number,m:Mat){
        const pts:UV[]=[],steps=Math.ceil((to-from)*16);
        for(const radius of [inner,outer])for(let j=0;j<=steps;j++){
          const a=from+(to-from)*(radius===inner?j:steps-j)/steps;
          pts.push([radius*Math.cos(a),radius*Math.sin(a)]);
        }
        plate(p,[0,0,z],pts,d,m,.003);
      }
      sector(race,.149,.248,-1.77,-.28,.285,.039,iron);
      sector(race,.169,.222,-1.67,-.38,.308,.008,black);
      sector(race,.18,.211,-1.61,-.44,.315,.008,steel);
      for(const a of [-1.69,-.36])disc(race,[.196*Math.cos(a),.196*Math.sin(a),.321],.018,.024,pewter,'z',6);
      // This tongue follows the shin through the slot; its stop faces stay
      // inside the ends of the arc at both flexion limits.
      sector(shoe,.182,.209,-1.32,-1.065,.334,.017,brass);
      sector(shoe,.153,.237,-1.37,-1.015,.355,.025,ruby);
      const crank=group(shoe,'Follower arm');crank.rotation.z=-1.1925;
      plate(crank,[0,0,.359],[[.059,-.036],[.184,-.03],[.207,-.018],[.207,.018],[.184,.03],[.059,.036]],.026,iron,.004);
      disc(crank,[.191,0,.377],.024,.016,steel,'z',12);
      disc(crank,[.191,0,.388],.012,.011,black,'z',6);
      disc(shoe,[0,0,.34],.102,.036,iron,'z',32);
      ring(shoe,[0,0,.361],.087,.007,pewter);
      disc(shoe,[0,0,.365],.059,.025,black,'z',12);
      disc(shoe,[0,0,.382],.042,.016,steel,'z',6);
      disc(shoe,[0,0,.393],.022,.009,iron,'z',6);
      for(let j=0;j<5;j++){
        const a=.23+j*tau/10;
        disc(race,[.21*Math.cos(a),.21*Math.sin(a),.282],.018,.026,black,'z',6);
      }
    }
    // Both cheeks of each clevis are rigid with the parent link. In the side
    // plane the pin is the origin, -u points into the leg, and +v follows the seat.
    function clevis(matrix:T.Matrix4,pin:XYZ,location:'thigh'|'calf'|'ankle'){
      const seat=group(leg,`${location} cylinder fork`,pin);
      seat.rotation.y=pi/2;
      seat.rotation.z=location==='thigh'?-.55:location==='calf'?.49:-.85;
      seat.scale.y=location==='calf'?-1:1;
      seat.applyMatrix4(matrix);
      const depth=location==='calf'?.265:.173;
      const cheek=[[.038,.049],[.061,.016],[.058,-.025],[.024,-.057],[-.037,-.061],[-depth,-.033],[-depth,.108],[-.113,.101]];
      box(seat,[-depth+.034,.038,0],[.075,.138,.171],iron,.014);
      disc(seat,[0,0,0],.034,.199,steel);
      for(const side of [-1,1]){
        plate(seat,[0,0,side*.071],cheek,.03,iron,.006);
        plate(seat,[-.001,0,side*.093],[[-.068,.057],[-.088,.004],[-depth+.014,-.017],[-depth+.014,.087],[-.127,.079]],.012,ruby,.004);
        disc(seat,[-depth+.043,.039,side*.103],.022,.012,black,'z',12);
        disc(seat,[-depth+.043,.039,side*.113],.013,.011,steel,'z',6);
        disc(seat,[0,0,side*.095],.048,.016,black,'z',24);
        ring(seat,[0,0,side*.104],.039,.005,pewter);
        disc(seat,[0,0,side*.108],.025,.015,brass,'z',12);
        disc(seat,[0,0,side*.118],.014,.009,iron,'z',6);
      }
      return seat.position.toArray();
    }
    // Offset the paired seats with the rake of the thigh and the calf crown.
    // Equal X coordinates keep each cylinder in its own plane of knee flexion.
    const feeds=group(leg,'Knee hydraulic feeds');
    manifold.updateWorldMatrix(true,false);
    const toLeg=leg.matrixWorld.clone().invert().multiply(manifold.matrixWorld);
    for(const k of [-1,1]){
      const x=kneePin[0]-.054+k*.249;
      const a=clevis(hip,[x,2.207+k*.052,-.199],'thigh');
      const b=clevis(calf,[x,1.59+k*.034,-.365],'calf');
      actuator(leg,a,b,.054,iron,nozzleLip,kneeAxis,.27,2);
      // Pick up the swivelling inlet on the barrel itself. The flexible loop
      // ends at a crimp on each side, clear of the polished sliding tube.
      const inlet=new T.Vector3(...a);
      const axis=new T.Vector3(...b).sub(inlet).normalize();
      inlet.addScaledVector(axis,.155);
      const aft=new T.Vector3().crossVectors(kneeAxis,axis).normalize();
      const port=(r:number)=>inlet.clone().addScaledVector(aft,r).toArray();
      const outlet=(r:number)=>moved(toLeg,[-k*.078,0,r]);
      beam(feeds,outlet(.032),outlet(.134),.032,brass);
      beam(feeds,outlet(.086),outlet(.114),.038,steel);
      beam(feeds,port(.042),port(.093),.025,steel);
      beam(feeds,port(.067),port(.082),.03,brass);
      const bend=inlet.clone().addScaledVector(aft,.151).addScaledVector(kneeAxis,-k*.084);
      cable(feeds,[outlet(.118),outlet(.192),bend.toArray(),port(.128),port(.087)],.017,black);
    }
    // The ankle cylinders span the calf and the independently level foot, with spherical rod ends.
    for(const k of [-1,1]){
      const a=clevis(calf,[anklePin[0]+k*.205,.73,-.43],'ankle');
      const b=moved(boot.matrix,[k*.225,.30,-.28]);
      actuator(leg,a,b,.049,iron,steel,lateralAxis.clone().transformDirection(calf),.24);
      orb(leg,a,[.05,.05,.05],steel);orb(leg,b,[.05,.05,.05],steel);
    }
  }

  function bone(p:Parent,a:XYZ,b:XYZ,name:string){
    const axis=new T.Vector3(...b).sub(new T.Vector3(...a)),len=axis.length();axis.normalize();
    const right=new T.Vector3().crossVectors(axis,new T.Vector3(0,0,1)).normalize();
    const g=group(p,name,a);g.setRotationFromMatrix(new T.Matrix4().makeBasis(right,axis,new T.Vector3().crossVectors(right,axis)));g.scale.y=len;return g;
  }
  // Both light arms bolt to a single lateral turntable. Its axis is X and the
  // two eccentric pins are positioned in the plane of the rotor (Y,Z).
  const rotor=group(mech,'10 · Starboard twin-arm rotor',[-1.275,4.677,0]);
  rotor.rotation.y=-pi/2;
  rotor.scale.set(.817,.817,.902);
  disc(rotor,[0,0,-.258],.456,.479,iron,'z',32,.412);
  disc(rotor,[0,0,-.117],.708,.17,black,'z',48,.537);
  disc(rotor,[0,0,.004],.815,.17,iron,'z',64,.767);
  disc(rotor,[0,0,.106],.761,.094,black,'z',64);
  ring(rotor,[0,0,.141],.724,.031,iron);ring(rotor,[0,0,.166],.596,.017,pewter);
  disc(rotor,[0,0,.157],.582,.044,black,'z',48);
  for(let i=0;i<36;i++){
    const t=tau*i/36,tread=group(rotor,'Slew bearing tooth');tread.rotation.z=t;
    box(tread,[0,.795,.034],[.084,.057,.173],i%5?iron:pewter,.008);
    if(i%2===0)disc(tread,[0,.659,.164],.025,.027,steel,'z',6);
  }
  for(let i=0;i<8;i++){
    const rib=group(rotor,'Rotor web');rib.rotation.z=i*pi/4;
    plate(rib,[0,0,.196],[[-.074,.187],[.074,.187],[.045,.54],[0,.58],[-.045,.54]],.039,iron,.007);
  }
  disc(rotor,[0,0,.24],.279,.199,iron,'z',24);ring(rotor,[0,0,.34],.226,.021,brass);
  bolts(rotor,0,0,.346,.189,12,.014);disc(rotor,[0,0,.339],.141,.047,black,'z',12);
  disc(rotor,[0,0,.368],.092,.03,steel,'z',8);
  const aftPin:XYZ=[-1.715,4.73,-.537],forePin:XYZ=[-1.637,4.652,.537];
  for(const [x,y,z] of [aftPin,forePin]){
    const socket=group(rotor,'Eccentric trunnion',[z/.817,(y-4.677)/.817,.211]);
    disc(socket,[0,0,0],.265,.172,black,'z',24,.28);
    disc(socket,[0,0,.105],.224,.091,steel,'z',24);
    const pinDepth=(rotor.position.x-x)/rotor.scale.z-.211;
    disc(socket,[0,0,(pinDepth+.105)/2],.155,pinDepth-.105+.15,iron,'z',20);
    disc(socket,[0,0,pinDepth],.147,.083,steel,'z',20);
    ring(socket,[0,0,.162],.181,.012,brass);bolts(socket,0,0,.163,.203,10,.013);
    for(const side of [-1,1]){
      box(socket,[side*.207,0,.083],[.119,.295,.078],iron,.018);
      for(const h of [-.091,.091])disc(socket,[side*.207,h,.137],.029,.037,pewter,'z',6);
    }
    cable(rotor,[[z*.23,.026,.258],[z*.485,.232,.266],[z*.791,.319,.231],[z,.196,.261]],.029,black);
  }
  const clutch=metal('Starboard · inward clutch face','#483d31',.68,.48);
  // Neutral brushed tool steel with longitudinal machining marks.
  const steelCanvas=document.createElement('canvas');steelCanvas.width=steelCanvas.height=512;
  const steelCtx=steelCanvas.getContext('2d')!,steelRandom=randomSource(814);
  const brush=steelCtx.createImageData(512,512);
  const grain=Array.from({length:512},()=>steelRandom()*32-16);
  for(let y=0,i=0;y<512;y++)for(let x=0;x<512;x++){
    const colour=205+grain[x]+steelRandom()*17-8+Math.sin(y*.045+x*.025)*6;
    brush.data[i++]=colour;brush.data[i++]=colour;brush.data[i++]=colour;brush.data[i++]=255;
  }
  steelCtx.putImageData(brush,0,0);
  for(let i=0;i<950;i++){
    const x=steelRandom()*512,y=steelRandom()*512;
    steelCtx.fillStyle=i%5?'rgba(38,38,35,.19)':'rgba(255,255,251,.45)';
    steelCtx.fillRect(x,y,.4+steelRandom()*1.2,4+steelRandom()*38);
  }
  const steelGrain=new T.CanvasTexture(steelCanvas);steelGrain.colorSpace=T.SRGBColorSpace;steelGrain.anisotropy=8;
  function clawMetal(name:string,colour:string,roughness=.55){
    const m=metal(name,colour,.83,roughness);m.map=steelGrain;m.bumpMap=steelGrain;m.bumpScale=.0011;return m;
  }
  const shearEdge=clawMetal('Starboard · six sickles','#8a908c');
  const chuckEdge=clawMetal('Port · three hooks','#747b77');
  const cuttingSteel=clawMetal('Replaceable tempered cutting insert','#b1b7b2',.43);
  const linkSteel=clawMetal('Machined claw carrier plates','#6b706b',.57);
  const jointSteel=clawMetal('Hardened claw pins','#898d87',.46);
  // Two closed pieces: the forged back of the tooth and a replaceable wedge at its cutting edge.
  // Row format: distance along tooth, spine depth, cutting edge, half thickness, insert width.
  type ToothRow=[number,number,number,number,number];
  const radialTooth:ToothRow[]=[[-.037,-.042,.047,.050,.014],[.033,-.046,.077,.048,.020],[.095,-.024,.112,.043,.026],[.151,.029,.155,.037,.029],[.193,.096,.207,.025,.027],[.224,.174,.246,.014,.018],[.247,.244,.252,.003,.004]];
  const heavyTooth:ToothRow[]=[[-.025,-.073,.071,.073,.018],[.067,-.081,.080,.075,.027],[.159,-.049,.117,.066,.035],[.239,.017,.172,.054,.040],[.320,.095,.238,.039,.037],[.383,.190,.307,.023,.023],[.433,.326,.336,.004,.005]];
  function forgedTooth(p:Parent,rows:ToothRow[],material:Mat){
    function solid(name:string,sections:XYZ[][],m:Mat){
      const pos:number[]=[],uv:number[]=[],ix:number[]=[],size=sections[0].length;
      // Each longitudinal face has its own vertices: hard chamfer boundaries, smoothly curved lengthwise.
      for(let k=0;k<size;k++){
        const start=pos.length/3,next=(k+1)%size;
        for(let j=0;j<sections.length;j++){
          pos.push(...sections[j][k],...sections[j][next]);uv.push(k/size,j/(sections.length-1),(k+1)/size,j/(sections.length-1));
          if(j){const a=start+2*(j-1),b=a+1,c=a+2,d=a+3;ix.push(a,b,c,b,d,c);}
        }
      }
      for(const end of [0,sections.length-1]){
        const start=pos.length/3;
        for(let k=0;k<size;k++){pos.push(...sections[end][k]);uv.push((sections[end][k][0]+.1)/.2,(sections[end][k][2]+.1)/.48);}
        for(let k=1;k<size-1;k++)ix.push(start,start+k+(end?0:1),start+k+(end?1:0));
      }
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeVertexNormals();m.side=T.DoubleSide;
      const part=mesh(p,geo,m,[0,0,0]);part.name=name;
    }
    const body:XYZ[][]=[],inserts:XYZ[][]=[];
    const outline=new T.CatmullRomCurve3(rows.map(([y,back,edge])=>new T.Vector3(y,back,edge)),false,'catmullrom',.34);
    const gauge=new T.CatmullRomCurve3(rows.map(([y,,,h,width])=>new T.Vector3(y,h,width)),false,'catmullrom',.34);
    const samples=(rows.length-1)*4;
    for(let i=0;i<=samples;i++){
      const profile=outline.getPoint(i/samples),section=gauge.getPoint(i/samples);
      const y=profile.x,back=profile.y,edge=profile.z,h=Math.max(.0025,section.y),width=T.MathUtils.clamp(section.z,.003,(edge-back)*.58);
      const join=edge-width,bevel=Math.min(.009,(join-back)*.18);
      body.push([[-h*.71,y,back],[-h,y,back+bevel],[-h,y,join-bevel],[-h*.74,y,join],[h*.74,y,join],[h,y,join-bevel],[h,y,back+bevel],[h*.71,y,back]]);
      inserts.push([[-h*.74,y,join],[-h*.56,y,join+width*.34],[-h*.17,y,edge-width*.17],[-h*.045,y,edge],[h*.045,y,edge],[h*.17,y,edge-width*.17],[h*.56,y,join+width*.34],[h*.74,y,join]]);
    }
    solid('Forged steel blade back',body,material);solid('Replaceable cutting edge wedge',inserts,cuttingSteel);
    // Bolted cheek plates clamp the tooth into the knuckle.
    const root=rows[1],large=rows===heavyTooth,plateHalf=root[3];
    const topY=large?.125:.072;
    for(const side of [-1,1]){
      const cheek=group(p,'Bolted steel blade root cheek',[side*(plateHalf+.003),0,0]);cheek.rotation.y=side*pi/2;
      plate(cheek,[0,0,0],[[-.040,-.035],[.039,-.035],[.053,.021],[.031,topY],[-.027,topY],[-.053,.020]],.018,linkSteel,.004);
      for(const y of [0,topY*.68]){
        disc(cheek,[0,y,.017],large?.018:.013,.014,iron,'z',12);
        disc(cheek,[0,y,.024],large?.010:.0075,.009,jointSteel,'z',6);
      }
      for(const row of rows.slice(2,4)){
        const [y,,edge,h,width]=row;const z=edge-width-.009;
        disc(p,[side*(h+.002),y,z],large?.016:.0105,.010,iron,'x',12);
        disc(p,[side*(h+.008),y,z],large?.0085:.0055,.008,jointSteel,'x',6);
      }
    }
  }
  function clawPivot(p:Parent,v:XYZ,axis:'x'|'y'|'z',r:number,width:number){
    const pivot=group(p,'Claw bearing and through pin',v);
    if(axis==='y')pivot.rotation.z=pi/2;else if(axis==='z')pivot.rotation.y=-pi/2;
    disc(pivot,[0,0,0],r*.92,width,heatSteel,'x',20);
    disc(pivot,[0,0,0],r*.42,width+.034,jointSteel,'x',16);
    for(const side of [-1,1]){
      const x=side*width/2;
      disc(pivot,[x,0,0],r*.82,.023,linkSteel,'x',20);
      ring(pivot,[x+side*.014,0,0],r*.64,r*.055,jointSteel,'x');
      disc(pivot,[x+side*.019,0,0],r*.38,.024,iron,'x',12);
      disc(pivot,[x+side*.032,0,0],r*.25,.016,jointSteel,'x',6);
      const face=group(pivot,'Bearing cover bolts',[x+side*.016,0,0]);face.rotation.y=side*pi/2;
      bolts(face,0,0,0,r*.72,5,r*.080);
    }
  }
  function rotorHand(p:Parent,elbow:XYZ,wrist:XYZ,front:boolean){
    // +Y follows the wrist; the friction face swivels forward in combat.
    const distal=new T.Vector3(...wrist).sub(new T.Vector3(...elbow)).normalize();
    if(!combat)distal.lerp(new T.Vector3(0,-1,0),.59).normalize();
    // The forward wrist bends back slightly as its forearm reaches out, then pitches the disk toward the target.
    if(combat&&front)distal.lerp(new T.Vector3(-1,.05,.12),.51).normalize();
    const normal=combat?new T.Vector3(.18,front?-.23:0,1):new T.Vector3(1,0,front?-.317:-.245);
    const across=new T.Vector3().crossVectors(distal,normal).normalize();
    normal.crossVectors(across,distal).normalize();
    const hand=group(p,combat?'Deployed rotary wrist':'Inboard radial wrist',wrist);
    hand.setRotationFromMatrix(new T.Matrix4().makeBasis(across,distal,normal));
    hand.scale.setScalar(front?.91:.923);
    orb(hand,[0,.021,0],[.165,.164,.164],black);
    const foreAxis=new T.Vector3(...wrist).sub(new T.Vector3(...elbow)).normalize();
    poweredPivot(p,wrist,bendAxis(foreAxis,distal),.126);
    disc(hand,[0,.092,0],.164,.16,steel,'y',16,.145);
    for(const y of [.051,.112])ring(hand,[0,y,0],.157,.016,iron,'y');
    const disk=group(hand,'Enclosed radial drive',[0,combat?.43:.327,.005]);
    disc(disk,[0,0,0],.238,.213,iron,'z',32);
    disc(disk,[0,0,.103],.224,.056,black,'z',32);
    ring(disk,[0,0,.139],.181,.014,pewter);
    disc(disk,[0,0,.142],.142,.034,iron,'z',24);
    for(let i=0;i<12;i++){const a=i*tau/12;const tooth=box(disk,[.208*Math.cos(a),.208*Math.sin(a),.147],[.033,.024,.018],linkSteel,.003);tooth.rotation.z=a;}
    mesh(disk,new T.CircleGeometry(.098,24),clutch,[0,0,.161]);
    disc(disk,[0,0,.16],.051,.018,black,'z',8);bolts(disk,0,0,.131,.202,10,.012);
    if(combat){
      ring(disk,[0,0,.166],.152,.017,gilding);
      ring(disk,[0,0,.17],.102,.009,brass);
      disc(disk,[0,0,.174],.085,.025,brass,'z',32);
      ring(disk,[0,0,.19],.063,.009,gilding);
      disc(disk,[0,0,.19],.047,.008,gilding,'z',24);
    }
    // A continuous dorsal glove folds around the clutch, leaving its inner face clear.
    const dorsal=group(hand,'Dorsal gauntlet');dorsal.rotation.y=pi;
    shell(dorsal,[0,0,.073],ruby,[[-.027,.139,.098],[.071,.166,.119],[.177,.21,.124,.008],[.28,.258,.127,.014],[.41,.239,.118,.023],[.483,.186,.073,.021]],.72);
    skin(dorsal,red,[[-.008,0,.086,.151,.111,-1.27,.97],[.076,-.012,.086,.179,.129,-1.39,1.034],[.171,-.016,.094,.209,.131,-1.32,1.12],[.25,-.004,.101,.273,.135,-1.51,1.24],[.334,.004,.103,.277,.143,-1.31,1.325],[.431,.024,.096,.243,.133,-.872,1.19],[.51,.046,.067,.146,.128,-.541,.694]],iron);
    plate(dorsal,[0,.178,.23],[[-.062,-.199],[.062,-.199],[.093,.129],[0,.19],[-.093,.129]],.014,red,.007).rotation.x=.113;
    for(const h of [.097,.24])box(dorsal,[0,h,.257+(h-.178)*.113],[.031,.103,.009],black,.004);
    for(const x of [-.141,.141]){
      disc(dorsal,[x,.299,.217],.024,.021,steel,'z',8);
      disc(dorsal,[x,.299,.232],.012,.009,black,'z',6);
    }
    cable(dorsal,[[-.137,.054,.17],[-.169,.183,.175],[-.221,.263,.184],[-.185,.354,.203],[-.087,.442,.216]],.009,pewter);
    for(const k of [-1,1]){
      beam(hand,[k*.123,.029,.04],[k*.181,.244,.05],.039,steel,.028);
      cable(hand,[[k*.129,-.007,-.061],[k*.185,.098,-.022],[k*.216,.207,.03],[k*.207,.304,.056]],.019,black);
    }
    // The six root gears drive steel forks supporting independent roll gearboxes.
    for(const k of [-1,1])for(let pair=0;pair<3;pair++){
      const angle=k*(combat?(pair+.5)*pi/3:[.357,1.14,2.049][pair]);
      const root:XYZ=[.234*Math.sin(angle),.234*Math.cos(angle),combat?.082:.026];
      const anchor=group(disk,'Radial drive mounting fork',root);anchor.rotation.z=-angle;
      for(const side of [-1,1]){
        box(anchor,[0,-.033,side*.067],[.102,.103,.029],iron,.007);
        disc(anchor,[0,-.060,side*.086],.021,.015,steel,'z',8);
      }
      const finger=group(disk,'Shear linkage',root);
      finger.rotation.set(combat?0:.106,combat?0:-k*.14,-angle*(combat?1:.526),'ZXY');
      finger.scale.set(.86,combat?1:1-.068*pair,.93);
      clawPivot(finger,[0,0,0],'z',.073,.135);
      for(const side of [-1,1]){
        const link=group(finger,'Radial steel link plate',[side*.048,.102,0]);link.rotation.y=side*pi/2;
        plate(link,[0,0,0],[[-.042,-.078],[.038,-.082],[.049,-.043],[.039,.061],[.024,.091],[-.026,.091],[-.045,.042]],.023,linkSteel,.006);
        for(const y of [-.043,.056])disc(link,[0,y,.019],.014,.018,iron,'z',8);
      }
      disc(finger,[0,.106,0],.036,.168,heatSteel,'y',16);
      for(const y of [.063,.101,.143])ring(finger,[0,y,0],.037,.007,jointSteel,'y');
      disc(finger,[0,.178,0],.061,.069,iron,'y',20);
      ring(finger,[0,.205,0],.054,.009,jointSteel,'y');
      plate(finger,[0,.091,-.043],[[-.035,-.030],[.034,-.031],[.036,.034],[-.035,.038]],.018,combat?ruby:iron,.004).rotation.y=pi;
      cable(finger,[[-.045,.014,-.026],[-.061,.064,-.035],[-.052,.139,-.033],[-.036,.180,-.016]],.010,black);
      const roll=group(finger,'Blade roll gearbox',[0,.213,0]);roll.rotation.y=combat?pi/2:0;
      clawPivot(roll,[0,0,0],'x',.068,.122);
      const hook=group(roll,combat?'Tangential sickle':'Inward sickle');
      hook.rotation.x=combat?0:.244;
      forgedTooth(hook,radialTooth,shearEdge);
    }
  }
  function portClaw(p:Parent,elbow:XYZ,wrist:XYZ){
    // Local +Z follows the forearm. Three jaws close about that same axis.
    const hub=group(p,'Three-jaw chuck',wrist);
    const axis=new T.Vector3(...wrist).sub(new T.Vector3(...elbow)).normalize();
    hub.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),axis);
    hub.rotateZ(combat?.163:-.158);
    disc(hub,[0,0,-.073],.187,.14,steel,'z',24);
    ring(hub,[0,0,-.12],.172,.016,iron);
    disc(hub,[0,0,.024],.259,.17,iron,'z',12,.228);
    ring(hub,[0,0,.097],.228,.019,steel);disc(hub,[0,0,.123],.194,.047,black,'z',12);
    ring(hub,[0,0,.151],.129,.015,brass);disc(hub,[0,0,.16],.096,.048,pewter,'z',8);
    disc(hub,[0,0,.187],.054,.011,black,'z',8);
    bolts(hub,0,0,.13,.209,9,.018);
    disc(hub,[0,0,.185],.043,.022,jointSteel,'z',6);
    // Three keyed carriers bolt to the chuck; each has a fixed clevis and a driven two-stage claw.
    for(let i=0;i<3;i++){
      const pivot=group(hub,'Chuck jaw '+(i+1));pivot.rotation.z=[-pi/2,.874,pi-.874][i];
      box(pivot,[0,.218,.032],[.185,.126,.181],iron,.012);
      for(const side of [-1,1]){
        const mount=group(pivot,'Fixed jaw mounting cheek',[side*.093,.222,.076]);mount.rotation.y=side*pi/2;
        plate(mount,[0,0,0],[[-.071,-.057],[.063,-.050],[.086,.006],[.050,.053],[-.055,.051],[-.078,.021]],.042,linkSteel,.008);
        for(const y of [-.028,.028])disc(mount,[-.036,y,.029],.014,.023,jointSteel,'z',6);
      }
      clawPivot(pivot,[0,.223,.12],'x',.091,.205);
      const jaw=group(pivot,'Articulated steel grapnel link',[0,.223,.12]);jaw.rotation.x=combat?-.482:i===0?-.278:-.217;
      jaw.scale.set(i===0?1.11:.937,1,i===0?1.04:.982);
      for(const side of [-1,1]){
        const link=group(jaw,'Machined jaw side plate',[side*.076,.035,.122]);link.rotation.y=side*pi/2;
        plate(link,[0,0,0],[[-.124,-.055],[-.089,-.078],[.088,-.052],[.129,.015],[.107,.064],[-.080,.053],[-.123,.020]],.041,linkSteel,.008);
        for(const z of [-.063,.040])disc(link,[z,.005,.028],.020,.018,iron,'z',12);
      }
      beam(jaw,[0,0,.018],[0,.070,.246],.059,heatSteel,.062);
      for(const k of [-1,1])beam(jaw,[k*.067,0,.026],[k*.064,.065,.221],.018,jointSteel);
      const access=group(jaw,'Removable jaw drive cover',[0,.101,.115]);access.rotation.x=-.265;
      plate(access,[0,0,0],[[-.059,-.086],[.059,-.086],[.071,.050],[.035,.087],[-.035,.087],[-.071,.050]],.025,ruby,.005).rotation.x=pi/2;
      jaw.updateMatrix();
      for(const side of [-1,1]){
        const base:XYZ=[side*.067,.286,.005],rod=new T.Vector3(side*.074,.051,.152).applyMatrix4(jaw.matrix).toArray();
        beam(pivot,[side*.094,.272,.025],base,.030,iron);
        actuator(pivot,base,rod,.029,iron,jointSteel,lateralAxis,.105);
      }
      clawPivot(jaw,[0,.07,.246],'x',.080,.194);
      const tooth=group(jaw,'Removable forged inward hook',[0,.07,.246]);tooth.rotation.x=pi/2;
      forgedTooth(tooth,heavyTooth,chuckEdge);
    }
  }
  function twinShoulder(upper:Parent,r:number){
    // Wrap each trunnion independently. The hood sits above the piston stroke,
    // leaving the pivot, the clevis and the underside accessible in side view.
    const shoulder=group(upper,'Articulated half-shell');shoulder.scale.set(r,1,r);
    // Radial dimensions use shoulder radius; Y is a fraction of bone length.
    const hood=group(shoulder,'Sloping arm shield',[.425,.046,0]);hood.rotation.y=pi/2;
    const rows:Rib[]=[[-.232,0,-.104,.535,.632,-1.104,1.104],[-.174,0,-.018,.841,.837,-1.32,1.32],[-.028,0,.044,.961,.947,-1.452,1.452],[.169,0,.043,.925,.94,-1.46,1.46],[.351,0,.024,.772,.794,-1.314,1.314],[.442,0,.012,.659,.698,-1.223,1.223]];
    skin(hood,iron,rows.map(([y,x,z,w,d,a,b])=>[y+.016,x,z-.059,w-.031,d-.025,a,b]),steel);
    skin(hood,red,rows,brass);
    for(const k of [-1,1]){
      const wing=group(hood,'Wing panel');wing.scale.x=k;
      skin(wing,ruby,[[-.124,0,.018,.934,.913,.512,1.261],[.052,0,.05,.984,.972,.497,1.328],[.146,0,.053,.957,.967,.504,1.336]],iron);
      skin(wing,red,[[.158,0,.049,.951,.964,.5,1.324],[.272,0,.035,.881,.876,.58,1.256],[.383,0,.025,.767,.785,.652,1.162]],iron);
      for(let i=0;i<3;i++){
        const y=.018+i*.038;
        beam(wing,[.532,y,.879],[.86,y,.501],.021,black);
      }
      skin(wing,ivory,rows.slice(0,4).map(([y,x,z,w,d])=>[y,x,z+.015,w,d,.046,.183]),ivory);
      beam(wing,[.625,.411,.312],[.152,.413,.756],.014,brass);
      disc(wing,[.34,.276,.866],.041,.062,steel,'z',8);
    }
    const strip=group(hood,'Latch cassette',[0,.233,.951]);strip.rotation.x=-.721;
    box(strip,[0,0,0],[.569,.256,.084],ruby,.023);
    for(const y of [-.074,.064]){
      box(strip,[0,y,.054],[.318,.075,.033],black,.012);
      box(strip,[0,y,.081],[.219,.038,.021],pewter,.004);
    }
    cable(shoulder,[[-.219,.027,-.532],[.037,.176,-.814],[.269,.289,-.788],[.335,.404,-.556]],.052,black);
  }
  function armDrive(upper:Parent,fore:Parent,r:number,heavy:boolean){
    const drive=group(upper,'Bicep piston manifold');drive.scale.set(r,1,r);
    for(const h of [.283,.756]){
      disc(drive,[0,h,0],.723,.034,black,'y',20);
      ring(drive,[0,h,0],.727,.022,pewter,'y');
      box(drive,[0,h,.609],[.727,.091,.23],iron,.026);
      for(const k of [-1,1])disc(drive,[k*.263,h,.735],.054,.041,steel,'z',6);
    }
    box(drive,[0,.51,.482],[.276,.406,.162],black,.022);
    for(let i=0;i<6;i++)box(drive,[0,.375+i*.048,.576],[.193,.019,.057],heatSteel,.006);
    for(const k of [-1,1]){
      const channel=group(drive,'Pressure line');channel.scale.x=k;
      beam(channel,[.24,.31,.579],[.223,.668,.584],.038,brass);
      cable(channel,[[.267,.267,.388],[.548,.358,.248],[.563,.594,.072],[.503,.718,-.168],[.332,.816,-.255]],.041,black);
      for(const y of [.37,.617])box(channel,[.246,y,.591],[.141,.021,.093],iron,.006);

    }
    const bay=group(fore,'Wrist reduction gearbox');bay.scale.set(r,1,r);bay.rotation.y=pi;
    plate(bay,[0,.49,.674],[[-.402,-.223],[-.288,-.326],[.284,-.326],[.431,-.235],[.312,.235],[.179,.312],[-.261,.28]],.149,iron,.015).rotation.x=-.197;
    for(const k of [-1,1]){
      const rail=group(bay,'Cylinder channel');rail.scale.x=k;
      beam(rail,[.189,.246,.866],[.151,.738,.744],.065,nozzleLip);
      beam(rail,[.19,.254,.866],[.176,.463,.82],.103,heatSteel);
      for(const y of [.273,.451,.711])disc(rail,[.184,y,.927-y*.248],.113,.026,y===.451?brass:iron,'y',12);
      cable(rail,[[.422,.241,.561],[.372,.352,.778],[.348,.573,.731],[.266,.78,.535]],.042,black);
    }
    for(const h of [.214,.756]){
      const cap=group(bay,'Tie bar',[0,h,.962-h*.261]);
      box(cap,[0,0,0],[.694,.086,.177],ruby,.014);
      box(cap,[0,0,.103],[.266,.029,.042],pewter,.007);
      for(const k of [-1,1])disc(cap,[k*.254,0,.097],.046,.032,steel,'z',6);
    }
    const collar=group(fore,'Wrist locking dogs');collar.scale.set(r,1,r);
    for(let i=0;i<12;i++){
      const dog=group(collar,'Lock');dog.rotation.y=i*pi/6;
      box(dog,[0,.894,.583],[.145,.066,.059],i%3?iron:pewter,.009);
      disc(dog,[0,.896,.625],.035,.041,black,'z',6);
    }
    if(!heavy){
      const cover=group(fore,'Segmented forearm shield');cover.scale.set(r,1,r);
      const border=[[-.424,-.14],[-.242,-.213],[.313,-.173],[.41,-.113],[.307,.132],[.041,.19],[-.29,.133]];
      plate(cover,[0,.633,.762],border,.053,ruby,.011).rotation.x=-.361;
      plate(cover,[0,.633,.798],border.map(([x,y])=>[x*.89,y*.885]),.029,red,.007).rotation.x=-.361;
      for(const k of [-1,1])disc(cover,[k*.202,.592,.857],.041,.026,pewter,'z',6);
      box(cover,[0,.691,.819],[.214,.032,.023],black,.003);
      box(cover,[0,.691,.839],[.11,.011,.014],ivory,.003);
    }
  }
  function heavyShoulder(p:Parent,pivot:XYZ){
    const shoulder=group(p,'Port heavy shoulder · separate armour plates',pivot);
    shoulder.scale.set(.60,.60,.60);shoulder.rotation.set(combat?.24:.17,0,-.19);
    const armourRed=red.clone(),armourRuby=ruby.clone();
    armourRed.name='Shoulder · red sheet steel';armourRuby.name='Shoulder · oxide sheet steel';
    for(const m of [armourRed,armourRuby]){m.roughness=.79;m.metalness=.46;m.clearcoat=.045;m.specularIntensity=.58;m.bumpScale=.0025;}
    const armourPanel=(name:string,outline:UV[],surface:Surface,outwards:XYZ,thickness:number,paint:Mat,edgePaint:Mat=iron)=>fabricatedPlate(shoulder,name,outline,surface,outwards,thickness,paint,edgePaint);
    // The roof is a shallow folded metal canopy: long straight runs, clipped corners and a
    // modest bend toward the forward edge. The front, rear and outboard pieces are separate.
    const roof:Surface=(x,z)=>{
      const rear=Math.max(0,-z-.30),outboard=Math.max(0,x-.76);
      // The sheet rolls down into the rear and outer edges rather than climbing into a raised back cap.
      return new T.Vector3(x,1.02-.12*(x-.25)-.32*(z+.25)-.20*Math.max(0,z-.16)-.32*rear-.90*rear*rear-.30*outboard*outboard,z);
    };
    const frontTop=armourPanel('Continuous shallow folded upper plate',[
      [-.70,-.30],[-.69,-.68],[-.43,-.98],[.59,-1.04],[1.03,-.77],[1.12,-.42],[1.04,-.25],[1.13,.19],[.96,.61],[.64,.83],[.27,.79],[-.24,.86],[-.67,.59]
    ],roof,[0,1,0],.105,armourRed,armourRuby);
    armourPanel('Outboard folded roof plate',[
      [1.10,-.74],[1.43,-.65],[1.65,-.28],[1.68,.28],[1.47,.68],[1.10,.82],[.68,.86],[.99,.63],[1.16,.20],[1.07,-.25],[1.16,-.42]
    ],roof,[0,1,0],.105,armourRed,armourRuby);
    const splice:Surface=(x,z)=>roof(x,z).add(new T.Vector3(0,-.13,0));
    armourPanel('Roof outboard splice',[
      [.96,-.60],[1.23,-.54],[1.18,-.25],[1.27,.20],[1.09,.62],[.79,.89],[.57,.81],[.88,.52],[1.02,.17],[.94,-.23]
    ],splice,[0,1,0],.065,iron,black);
    // The fascia is folded down from the actual forward boundary of the roof, leaving only a narrow join.
    function interpolate(points:UV[],u:number){
      for(let i=1;i<points.length;i++)if(u<=points[i][0]){
        const a=points[i-1],b=points[i];return T.MathUtils.lerp(a[1],b[1],T.MathUtils.clamp((u-a[0])/(b[0]-a[0]),0,1));
      }
      return points[points.length-1][1];
    }
    const frontOutline:UV[]=[[-.67,.59],[-.24,.86],[.27,.79],[.64,.83],[.68,.86],[1.10,.82],[1.47,.68]];
    const noseZ=(x:number)=>interpolate(frontOutline,x);
    const noseTop=(x:number)=>roof(x,noseZ(x)).y-.058;
    const noseBottom=(x:number)=>noseTop(x)-(.30+.045*Math.cos(x));
    const nose:Surface=(x,y)=>new T.Vector3(x,y,noseZ(x)+.018+.35*Math.max(0,noseTop(x)-y));
    const nosePlate=armourPanel('Sloping forward edge plate',[
      ...[-.65,-.24,.27,.64,1.10,1.43].map(x=>[x,noseTop(x)] as UV),
      ...[1.43,1.10,.64,.27,-.24,-.65].map(x=>[x,noseBottom(x)] as UV)
    ],nose,[0,0,1],.098,armourRed,armourRuby);
    // The forward shield nests behind the fascia and sweeps down over the shoulder motor.
    const front:Surface=(x,y)=>new T.Vector3(x,y,nose(x,noseBottom(x)).z-.026+.085*Math.max(0,noseBottom(x)-y));
    const frontPlate=armourPanel('Deep forward joint shield',[
      ...[-.63,-.24,.27,.64,1.10,1.30].map(x=>[x,noseBottom(x)-.012] as UV),
      [1.22,-.26],[.93,-.48],[.67,-.49],[.53,-.66],[.22,-.78],[-.43,-.79],[-.66,-.52]
    ],front,[0,0,1],.10,armourRuby,iron);
    // A punched, dark metal insert is a separately fastened panel rather than paint on the roof.
    const perforations=document.createElement('canvas');perforations.width=512;perforations.height=384;
    const ctx=perforations.getContext('2d')!;ctx.fillStyle='#8a2b25';ctx.fillRect(0,0,512,384);
    for(let j=-1;j<24;j++)for(let i=-1;i<29;i++){
      const x=13+i*18+9*(j%2),y=8+j*17;
      const hex=(r:number,dy:number)=>{ctx.beginPath();for(let k=0;k<6;k++){
        const a=pi/6+k*pi/3,px=x+r*Math.cos(a),py=y+dy+r*Math.sin(a);if(k)ctx.lineTo(px,py);else ctx.moveTo(px,py);
      }ctx.closePath();ctx.fill()};
      ctx.fillStyle='#ad6354';hex(6.9,1.1);ctx.fillStyle='#321e1d';hex(5.3,0);
      ctx.fillStyle='#1d1717';hex(4.1,-.35);
    }
    const grilleMap=new T.CanvasTexture(perforations);grilleMap.colorSpace=T.SRGBColorSpace;grilleMap.anisotropy=8;
    const grille=new T.MeshStandardMaterial({name:'Shoulder · punched steel',map:grilleMap,bumpMap:grilleMap,bumpScale:.003,metalness:.68,roughness:.6});
    const ventSurface:Surface=(x,y)=>front(x,y).add(new T.Vector3(0,0,.025));
    const vent=armourPanel('Recessed hex-perforated shoulder grille',[
      ...[-.50,-.13,.30,.66,1.02].map(x=>[x,noseBottom(x)-.095] as UV),[1.06,-.23],[.88,-.36],[.60,-.38],[.43,-.54],[.16,-.66],[-.37,-.66],[-.52,-.46]
    ],ventSurface,[0,0,1],.045,grille,iron);
    // The outboard and rear surfaces below the overhanging sheet remain open to the moving upper arm.
    // The lower side and back skins have been omitted; the exposed underside is stiffened by ribs.
    const supportBar=(a:XYZ,b:XYZ,width:number,depth:number)=>{
      const delta=new T.Vector3(...b).sub(new T.Vector3(...a)),length=delta.length();
      const brace=group(shoulder,'Exposed shoulder underside rib',a);
      brace.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
      box(brace,[0,length*.5,0],[width,length,depth],iron,.008);
    };
    for(const [z,edge] of [[-.80,.85],[-.64,1.33],[-.45,1.53],[-.24,1.62],[.03,1.63]]){
      const points=[-.42,.10,.61,Math.min(1.06,edge-.18),edge-.06];
      for(let i=1;i<points.length;i++){
        const a=roof(points[i-1],z),b=roof(points[i],z);a.y-=.125;b.y-=.125;
        supportBar(a.toArray(),b.toArray(),.088,.070);
      }
      const tip=roof(edge-.06,z);tip.y-=.108;
      disc(shoulder,tip.toArray(),.030,.031,steel,'y',8);
    }
    // Hardware is aligned to each sheet's own face normal and sits on the edge of that panel.
    type Panel=ReturnType<typeof armourPanel>;
    function fastener(panel:Panel,uv:UV,r=.027){
      const v=new T.Vector2(...uv),loc=panel.surface(v,-.012),n=panel.normal(v);
      const screw=group(shoulder,'Captive panel fastener',loc.toArray());screw.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),n);
      disc(screw,[0,0,0],r,.025,iron,'z',12);disc(screw,[0,0,.017],r*.58,.02,pewter,'z',6);
    }
    function clasp(panel:Panel,uv:UV){
      const v=new T.Vector2(...uv),loc=panel.surface(v,-.035),n=panel.normal(v);
      const latch=group(shoulder,'Over-centre armour latch',loc.toArray());latch.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),n);
      box(latch,[0,0,0],[.092,.20,.053],brass,.012);box(latch,[0,-.052,.032],[.060,.071,.024],iron,.005);
      disc(latch,[0,.065,.036],.023,.017,steel,'z',8);
    }
    for(const x of [-.49,.57,1.17])fastener(nosePlate,[x,noseBottom(x)+.075]);
    for(const x of [-.55,1.10])fastener(frontPlate,[x,noseBottom(x)-.047]);
    for(const v of [[-.49,-.65],[.42,-.66]] as UV[])fastener(frontPlate,v);
    for(const v of [[-.47,.09],[.90,-.08],[-.43,-.55],[.35,-.53]] as UV[])fastener(vent,v,.020);
    clasp(nosePlate,[1.19,noseBottom(1.19)+.12]);clasp(nosePlate,[-.36,noseBottom(-.36)+.12]);
    // The existing insignia is printed over the broad shallow front roof plate, conforming to its bend.
    const seal=crest(shoulder,[0,0,0],1),print=seal.children[0] as T.Mesh,verts=print.geometry.getAttribute('position');
    for(let i=0;i<verts.count;i++){
      const u=verts.getX(i),v=verts.getY(i),point=frontTop.surface(new T.Vector2(.21+u*.405,.28-v*.40),-.012);
      verts.setXYZ(i,...point.toArray());
    }
    print.geometry.computeVertexNormals();
    // Load-bearing ribs, spaced backing strips and bolted tab supports tie the sheets to the shoulder axle.
    for(const k of [-1,1]){
      const underRoof=(x:number,z:number):XYZ=>[x,roof(x,z).y-.235,z];
      const mount=underRoof(.27,k*.58),outerMount=underRoof(1.16,k*.63),innerMount=underRoof(-.49,k*.65);
      beam(shoulder,[.03,.06,k*.20],mount,.085,iron,.105);
      beam(shoulder,mount,outerMount,.072,steel);
      beam(shoulder,mount,innerMount,.057,iron);
      box(shoulder,underRoof(.30,k*.60),[.24,.13,.28],iron,.023);
      orb(shoulder,outerMount,[.09,.09,.09],steel);

    }
    beam(shoulder,[-.47,roof(-.47,-.62).y-.24,-.62],[-.47,roof(-.47,.62).y-.24,.62],.068,iron);
    beam(shoulder,[1.14,roof(1.14,-.58).y-.25,-.58],[1.14,roof(1.14,.59).y-.25,.59],.077,iron);
  }
  function arm(name:string,s:number,a:XYZ,restElbow:XYZ,restWrist:XYZ,combatElbow:XYZ,combatWrist:XYZ,r:number,heavy=false){
    const g=group(mech,name);
    const root=new T.Vector3(...a),restB=new T.Vector3(...restElbow),restC=new T.Vector3(...restWrist);
    const desiredElbow=new T.Vector3(...(combat?combatElbow:restElbow));
    const desiredWrist=new T.Vector3(...(combat?combatWrist:restWrist));
    const upperAxis=desiredElbow.clone().sub(root).normalize();
    const foreAxis=desiredWrist.clone().sub(desiredElbow).normalize();
    const elbowPoint=root.clone().addScaledVector(upperAxis,restB.distanceTo(root));
    const wristPoint=elbowPoint.clone().addScaledVector(foreAxis,restC.distanceTo(restB));
    const b=elbowPoint.toArray(),c=wristPoint.toArray();
    const elbowAxis=bendAxis(upperAxis,foreAxis);
    const shoulderAxis=bendAxis(lateralAxis,upperAxis);
    if(heavy){
      // The exposed port shoulder has a compact inboard slew bearing and a separate transverse pitch joint.
      // A shared output shaft transmits torque between their centres without overlapping the two casings.
      const mounted:XYZ=[a[0]-.43,a[1],a[2]];
      beam(g,[.86,4.78,0],mounted,r*.40,iron);
      disc(g,mounted,r*.65,.16,iron,'x',28);
      disc(g,[mounted[0]+.076,mounted[1],mounted[2]],r*.61,.045,black,'x',28);
      ring(g,[mounted[0]+.104,mounted[1],mounted[2]],r*.49,.022,steel,'x');
      disc(g,[mounted[0]+.108,mounted[1],mounted[2]],r*.36,.062,steel,'x',24);
      beam(g,[mounted[0]+.11,mounted[1],mounted[2]],a,r*.265,steel);
      orb(g,a,[r*.39,r*.39,r*.39],iron);
      poweredPivot(g,a,shoulderAxis,r*.66);
    }else{
      hinge(g,a,r*.715,s);
      orb(g,a,[r*.5,r*.5,r*.5],steel);
      poweredPivot(g,a,shoulderAxis,r*.79);
    }
    const upper=bone(g,a,b,'Exposed biceps drive');
    disc(upper,[0,.502,0],r*.337,.921,black,'y',12,r*.412);
    for(const y of [.235,.798]){
      disc(upper,[0,y,0],r*.719,.137,iron,'y',16);
      ring(upper,[0,y,0],r*.706,.015,pewter,'y');
    }
    for(const k of [-1,1]){
      actuator(upper,[k*r*.393,.253,r*.41],[k*r*.345,.804,r*.387],r*.166,iron,nozzleLip,lateralAxis);
      beam(upper,[k*r*.46,.24,-r*.344],[k*r*.461,.787,-r*.39],r*.102,steel);
      cable(upper,[[k*r*.43,.234,-r*.383],[k*r*.577,.403,-r*.633],[k*r*.452,.631,-r*.694],[k*r*.306,.839,-r*.406]],.033,black);
    }
    const outside=group(upper,'Outboard sheet guard');outside.scale.set(-s*r,1,r);
    // Single curved outboard plate; open on the chest side and behind the pistons.
    const rails:Rib[]=[[.225,0,0,.694,.713,.664,2.057],[.319,0,0,.924,.876,.483,2.461],[.488,0,0,.944,.847,.562,2.594],[.69,0,0,.822,.788,.735,2.413],[.794,0,0,.741,.639,1.028,1.943]];
    skin(outside,red,rails,iron);
    skin(outside,iron,rails.map(([y,x,z,w,d,start,end])=>[y,x,z,w-.056,d-.046,start,end]),black);
    for(const y of [.323,.668]){
      beam(outside,[.544,y,0],[.875,y,0],.066,iron);
      disc(outside,[y<.4?.92:.835,y,0],.069,.072,steel,'x',8);
    }
    for(let i=0;i<3;i++)box(outside,[.923-i*.013,.474+i*.039,.108],[.045,.015,.361],black,.004).rotation.x=-.11;
    if(!heavy)twinShoulder(upper,r);
    else heavyShoulder(g,a);
    // The upper fork and the forearm knuckle share the shaft normal to their bending plane.
    const motorRadius=r*.72;
    poweredPivot(g,b,elbowAxis,motorRadius);
    const forkAnchor=elbowPoint.clone().addScaledVector(upperAxis,-r*.72);
    for(const k of [-1,1]){
      const ear=elbowPoint.clone().addScaledVector(elbowAxis,k*motorRadius*.80);
      const base=forkAnchor.clone().addScaledVector(elbowAxis,k*motorRadius*.80);
      beam(g,base.toArray(),ear.toArray(),r*.175,iron,r*.21);
      orb(g,ear.toArray(),[r*.16,r*.16,r*.16],iron);
    }
    beam(g,b,elbowPoint.clone().addScaledVector(foreAxis,r*.53).toArray(),r*.38,black,r*.46);
    const fore=bone(g,b,c,'Gauntlet');
    if(heavy){fore.scale.x=.935;fore.scale.z=.946}
    disc(fore,[0,.53,0],r*.573,1,iron,'y');
    shell(fore,[0,0,0],heavy?red:iron,[[.074,r*.518,r*.524],[.18,r*.699,r*.721],[.337,r*.747,r*.737],[.811,r*.563,r*.593],[.865,r*.581,r*.61]]);
    for(let i=0;i<3;i++)disc(fore,[0,.836+i*.062,0],r*(.626-i*.041),.041,i===1?pewter:iron,'y',20);
    const guard=group(fore,'Vanes');guard.scale.set(r,1,r);
    if(!heavy){
      skin(guard,red,[[.102,0,0,.486,.689,-.814,.711],[.21,0,0,.711,.844,-1.078,.951],[.409,0,0,.799,.882,-1.202,1.075],[.693,0,0,.667,.774,-.947,.719],[.828,0,0,.542,.652,-.595,.369]],iron);
      for(let i=0;i<3;i++)box(guard,[.09,.371+i*.055,.857-i*.012],[.537-i*.06,.022,.054],i===0?ivory:iron,.005).rotation.z=.061;
      for(let k=-1;k<=1;k++)beam(guard,[.303*k,.161,-.703],[.247*k,.831,-.579],.088,k===0?iron:steel);
    }
    for(const k of [-1,1])beam(guard,[k*.69,.215,.485],[k*.49,.813,.462],.06,steel);
    if(heavy){
      skin(guard,red,[[.143,0,0,1.046,1.057,-.974,.918],[.305,0,0,1.025,1.125,-1.019,1.257],[.59,0,0,.872,1,-1.125,1.147],[.84,0,0,.631,.72,-.874,.978]],brass);
      for(let i=0;i<2;i++)disc(guard,[.15,.397+i*.224,1.119-i*.091],.15,.048,iron,'z',10);
    }
    const cover=group(guard,'Hydraulic access panels');cover.rotation.y=-.78;
    // Offset backing, raised rim and functional ribs on the outside of each bracer.
    for(const dir of [-1,1]){
      const rail=group(guard,'Armoured piston');rail.rotation.y=dir*(heavy?1.28:1.19);
      const z=heavy?1.035:.837;
      beam(rail,[0,.193,z],[0,.808,z-.203],.107,iron,.139);
      beam(rail,[0,.267,z+.028],[0,.637,z-.087],.078,steel,.091);
      for(let i=0;i<4;i++)disc(rail,[0,.217+i*.052,z-.015*i],.141,.018,black,'y',12);
      plate(rail,[0,.268,z+.031],[[-.237,-.112],[.011,-.19],[.21,-.067],[.19,.129],[.034,.226],[-.221,.098]],.149,ruby,.017).rotation.x=-.29;
      disc(rail,[0,.245,z+.14],.137,.061,black,'z',12);disc(rail,[0,.245,z+.178],.082,.056,steel,'z',6);
    }
    if(heavy){
      plate(guard,[0,.471,1.07],[[-.436,-.291],[-.165,-.373],[.375,-.273],[.427,.141],[.157,.318],[-.331,.249]],.092,ruby,.022).rotation.x=-.276;
      for(let i=0;i<2;i++){
        disc(guard,[0,.367+i*.212,1.167-i*.061],.152,.092,iron,'z',12);
        ring(guard,[0,.367+i*.212,1.216-i*.061],.116,.021,steel);
        disc(guard,[0,.367+i*.212,1.228-i*.061],.068,.042,black,'z',6);
      }
    }else{
      beam(cover,[0,.236,.936],[0,.736,.699],.024,brass);
    }
    armDrive(upper,fore,r,heavy);
    if(heavy)portClaw(g,b,c);else rotorHand(g,b,c,a[2]>0);
  }
  arm('07 · Port heavy arm',1,[1.453,4.823,.008],[1.874,3.521,-.241],[1.948,2.318,.356],[2.53,3.94,.02],[1.94,3.49,1.02],.489,true);
  arm('08 · Starboard aft arm',-1,aftPin,[-2.209,3.608,-.817],[-2.52,2.648,-.236],[-2.39,3.71,-.73],[-2.93,4.81,-.57],.363);
  arm('09 · Starboard forward arm',-1,forePin,[-1.978,3.329,.652],[-1.849,2.144,.995],[-2.12,3.44,.96],[-2.78,3.62,1.98],.337);
  // Batch rigid parts per assembly and material, preserving the groups for GLB editing.
  mech.updateMatrixWorld(true);
  for(const assembly of mech.children){
    const batches=new Map<Mat,T.BufferGeometry[]>(),inverse=assembly.matrixWorld.clone().invert();
    assembly.traverse(o=>{
      if(!(o instanceof T.Mesh))return;
      const geom:T.BufferGeometry=o.geometry.index?o.geometry.toNonIndexed():o.geometry;
      const transform=inverse.clone().multiply(o.matrixWorld);geom.applyMatrix4(transform);
      if(transform.determinant()<0)for(const a of Object.values(geom.attributes)){
        for(let i=0;i<a.count;i+=3)for(let k=0;k<a.itemSize;k++){
          const l=i*a.itemSize+k,h=l+a.itemSize;[a.array[l],a.array[h]]=[a.array[h],a.array[l]];
        }
      }
      if(!batches.has(o.material))batches.set(o.material,[]);batches.get(o.material)!.push(geom);
    });
    assembly.clear();for(const [m,list] of batches){const part=mesh(assembly,mergeGeometries(list),m,[0,0,0]);part.name=m.name;part.castShadow=part.receiveShadow=true;list.forEach(g=>g.dispose())}
  }
  mech.position.y=.836+torsoLift-(combat?combatDrop:0);
  mech.name='暴风赤红 · Mark IV';
  return mech;
}
