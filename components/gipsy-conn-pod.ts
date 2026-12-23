import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

type P2 = [number, number];
type P3 = [number, number, number];
const tau = Math.PI * 2;

function surfaceTextures() {
  const width = 1024;
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = width;
  const depth = sheet.cloneNode() as HTMLCanvasElement;
  const roughness = sheet.cloneNode() as HTMLCanvasElement;
  const colour = sheet.getContext("2d")!;
  const bump = depth.getContext("2d")!;
  const gloss = roughness.getContext("2d")!;
  let seed = 7237;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const image = colour.createImageData(width, width);
  const relief = bump.createImageData(width, width);
  const grain = gloss.createImageData(width, width);
  for (let y = 0; y < width; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    const deposits = Math.sin(x * .082 + Math.cos(y * .04) * 3) * 4 + Math.cos(x * .019 + y * .014) * Math.sin(y * .018) * 17;
    const mottling = deposits + random() * 21;
    for (let c = 0; c < 3; c++) {
      image.data[i+c] = 193 + mottling;
      relief.data[i+c] = 124 + mottling * .36;
      grain.data[i+c] = 174 + mottling;
    }
    image.data[i+3] = relief.data[i+3] = grain.data[i+3] = 255;
  }
  colour.putImageData(image,0,0); bump.putImageData(relief,0,0); gloss.putImageData(grain,0,0);
  for (let i = 0; i < 440; i++) {
    const x = random() * width, y = random() * width, r = 4 + random() * 29;
    const stain = colour.createRadialGradient(x,y,1,x,y,r);
    stain.addColorStop(0, i % 4 ? "#1b1f2855" : "#baa37a59"); stain.addColorStop(1,"#363a3b00");
    colour.fillStyle = stain; colour.fillRect(x-r,y-r,2*r,2*r);
  }
  for (let i = 0; i < 2870; i++) {
    const x = random() * width, y = random() * width, r = 1 + random() ** 4 * 34;
    colour.strokeStyle = i % 3 ? "#1b222960" : "#ece4ca75";
    bump.strokeStyle = i % 3 ? "#747474" : "#a2a2a2";
    gloss.strokeStyle = i % 3 ? "#adadad" : "#848484";
    for (const layer of [colour,bump,gloss]) {
      layer.lineWidth = i % 11 ? .67 : 1.7;
      layer.beginPath();layer.moveTo(x,y);layer.lineTo(x+r*.64,y+r);layer.stroke();
    }
  }
  const map=new T.CanvasTexture(sheet), bumpMap=new T.CanvasTexture(depth), roughnessMap=new T.CanvasTexture(roughness);
  map.colorSpace=T.SRGBColorSpace;
  for (const texture of [map,bumpMap,roughnessMap]) texture.anisotropy=8;
  return {map,bumpMap,roughnessMap};
}

/** Independent Mark III cabin and its mounting ring. +Y up, +Z forward. */
export function buildGipsyConnPod() {
  const pod=new T.Group();pod.name="Mark III / Conn-Pod and azimuth mount";
  const textures=surfaceTextures();
  function enamel(name:string,color:string) {
    return new T.MeshPhysicalMaterial({name,color,...textures,metalness:.6,roughness:.79,bumpScale:.007,clearcoat:.26,clearcoatRoughness:.34});
  }
  function alloy(name:string,color:string,metalness=.74,roughness=.42) {
    return new T.MeshStandardMaterial({name,color,metalness,roughness});
  }
  const blue=enamel("Worn Mark III cobalt","#40556c");
  const cheekBlue=enamel("Reworked blue steel","#516782");
  const graphite=enamel("Graphite pressure hull","#202931");
  const oxide=enamel("Vermilion stencil","#ac483b");
  const dark=alloy("Strained seal","#13191e",.36,.68);
  const steel=alloy("Machined steel","#707b83",.8,.38);
  const cast=alloy("Bead-blasted casting","#424d57",.68,.49);
  const yellow=alloy("Ochre markings","#bdb16b",.31,.56);
  const brass=alloy("Old bronze","#977647",.74,.49);
  const coolLight=new T.MeshStandardMaterial({color:0xbbebff,emissive:0x9addff,emissiveIntensity:2.8});
  const greenLight=new T.MeshStandardMaterial({color:0x65b294,emissive:0x5bf7ab,emissiveIntensity:1.46});
  const redLight=new T.MeshStandardMaterial({color:0xb14b39,emissive:0xfa5427,emissiveIntensity:1.05});

  function group(name:string,p:P3=[0,0,0],parent:T.Object3D=pod) {
    const g=new T.Group();g.name=name;g.position.set(...p);parent.add(g);return g;
  }
  function mesh(parent:T.Object3D,geometry:T.BufferGeometry,material:T.Material,p:P3=[0,0,0]) {
    const m=new T.Mesh(geometry,material);m.position.set(...p);m.castShadow=m.receiveShadow=true;parent.add(m);return m;
  }
  function box(parent:T.Object3D,p:P3,size:P3,material:T.Material,bevel=.015) {
    return mesh(parent,new RoundedBoxGeometry(...size,2,Math.min(Math.min(...size)*.4,bevel)),material,p);
  }
  function cylinder(parent:T.Object3D,p:P3,r:number,h:number,material:T.Material,axis="z",segments=32,r2=r) {
    const m=mesh(parent,new T.CylinderGeometry(r,r2,h,segments),material,p);
    if(axis==="z")m.rotation.x=Math.PI*.5;
    if(axis==="x")m.rotation.z=Math.PI*.5;
    return m;
  }
  function ring(parent:T.Object3D,p:P3,r:number,t:number,material:T.Material,axis="z",arc=tau) {
    const m=mesh(parent,new T.TorusGeometry(r,t,9,60,arc),material,p);
    if(axis==="y")m.rotation.x=Math.PI*.5;
    if(axis==="x")m.rotation.y=Math.PI*.5;
    return m;
  }
  function pipe(parent:T.Object3D,p:P3[],r:number,material:T.Material) {
    mesh(parent,new T.TubeGeometry(new T.CatmullRomCurve3(p.map(v=>new T.Vector3(...v))),28,r,8),material);
  }
  function ram(parent:T.Object3D,start:P3,end:P3,r:number) {
    const a=new T.Vector3(...start), d=new T.Vector3(...end).sub(a), length=d.length();
    const unit=group("Cabin pitch actuator",start,parent);
    unit.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());
    cylinder(unit,[0,length*.3,0],r,length*.61,cast,"y",20,r*1.1);
    cylinder(unit,[0,length*.78,0],r*.56,length*.45,steel,"y",20);
    for(const [y,rad,material] of [[.14,1.04,dark],[.59,1.08,brass],[.95,.89,cast]] as const)cylinder(unit,[0,length*y,0],r*rad,.034,material,"y",20);
    for(const y of [0,length])cylinder(unit,[0,y,0],r*.95,r*1.46,cast,"x",20);
  }
  // Radius, front face and rear face at the real stern joints of the suit.
  const profile: [y:number,w:number,front:number,rear:number][] = [
    [.679,.22,.225,-.287],[.802,.344,.397,-.373],[1.029,.427,.497,-.459],
    [1.267,.503,.564,-.516],[1.513,.564,.567,-.551],[1.727,.591,.533,-.562],
    [1.971,.553,.477,-.541],[2.159,.471,.354,-.491],[2.308,.352,.243,-.421],
    [2.414,.203,.114,-.318],[2.463,.045,-.03,-.184],
  ];
  const meridian = new T.CatmullRomCurve3(profile.map(([y,w,z])=>new T.Vector3(w,y,z)));
  const aft = new T.CatmullRomCurve3(profile.map(([y,_,__,back])=>new T.Vector3(0,y,back)));
  const stations=Array.from({length:89},(_,i)=>{
    const f=meridian.getPoint(i/88),r=aft.getPoint(i/88);
    return {y:f.y,w:f.x,f:f.z,r:r.z};
  });
  function crossSection(y:number) {
    const i=stations.findIndex(s=>s.y>=y);
    if(i<=0)return i===0?stations[0]:stations.at(-1)!;
    const a=stations[i-1],b=stations[i],t=(y-a.y)/(b.y-a.y);
    return {w:T.MathUtils.lerp(a.w,b.w,t),f:T.MathUtils.lerp(a.f,b.f,t),r:T.MathUtils.lerp(a.r,b.r,t)};
  }
  function hullPoint(angle:number,y:number,offset:number):P3 {
    const {w,f,r}=crossSection(y), center=(f+r)*.5;
    const b=(value:number)=>Math.sign(value)*Math.abs(value)**.818;
    return [(w+offset)*b(Math.sin(angle)),y,center+((f-r)*.5+offset)*b(Math.cos(angle))];
  }
  function wrapPlate(parent:T.Object3D,rows:[y:number,start:number,end:number][],material:T.Material,side:number) {
    const positions:number[]=[], uv:number[]=[], index:number[]=[];
    const n=36;
    for(const [j,[y,a,b]] of rows.entries())for(let i=0;i<=n;i++){
      const u=i/n,k=j*(n+1)+i;
      const bevel=.017*Math.min(1,i/3,(n-i)/3,j/(rows.length-1)*4,(1-j/(rows.length-1))*4);
      positions.push(...hullPoint(side*T.MathUtils.lerp(a,b,u),y,.021+bevel));
      uv.push(u,j/(rows.length-1));
      if(i&&j){
        const face=[k-n-2,k-n-1,k,k-n-2,k,k-1];
        if(side<0)for(let f=0;f<face.length;f+=3)[face[f+1],face[f+2]]=[face[f+2],face[f+1]];
        index.push(...face);
      }
    }
    const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setIndex(index);geo.computeVertexNormals();
    return mesh(parent,geo,material);
  }
  function front(x:number,y:number) {
    const s=crossSection(y), center=(s.f+s.r)*.5;
    return center+(s.f-center)*Math.sqrt(Math.max(.045,1-Math.abs(x/s.w)**2.43));
  }
  const hull=group("Forged pressure hull");
  {
    const positions:number[]=[], uv:number[]=[], index:number[]=[];
    const sides=72;
    const bend=(t:number)=>Math.sign(t)*Math.abs(t)**.818;
    for(const [j,s] of stations.entries())for(let i=0;i<=sides;i++){
      const a=i*tau/sides, m=(s.f+s.r)*.5, k=j*(sides+1)+i;
      positions.push(s.w*bend(Math.sin(a)),s.y,m+(s.f-m)*bend(Math.cos(a)));
      uv.push(i/sides,j/(stations.length-1));
      if(i&&j)index.push(k-sides-2,k-sides-1,k,k-sides-2,k,k-1);
    }
    const geometry=new T.BufferGeometry();geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geometry.setIndex(index);geometry.computeVertexNormals();
    mesh(hull,geometry,graphite);
    cylinder(hull,[0,.681,-.033],.214,.034,dark,"y");
    cylinder(hull,[0,2.46,-.106],.044,.014,graphite,"y");
  }
  for(const side of [-1,1]){
    const plates=group("Swept temple and nape armour");
    wrapPlate(plates,[[.886,1.203,1.59],[1.087,1.092,2.219],[1.347,1.066,2.411],[1.586,1.136,2.322],[1.767,1.281,2.179]],blue,side);
    wrapPlate(plates,[[1.776,1.27,2.162],[1.833,1.098,2.424],[1.988,.936,2.522],[2.166,1.058,2.18],[2.286,1.1,2.036]],cheekBlue,side);
    wrapPlate(plates,[[1.118,2.455,2.711],[1.25,2.301,2.996],[1.442,2.382,3.043],[1.669,2.407,3.05],[1.908,2.595,2.998],[2.146,2.55,3.008],[2.282,2.665,2.942]],blue,side);
    pipe(plates,[[1.21,1.78],[1.461,1.795],[1.806,1.815],[2.29,1.808]].map(([a,y])=>hullPoint(side*a,y,.025)),.011,cast);
    pipe(plates,[[2.48,1.278],[2.491,1.449],[2.508,1.624],[2.517,1.795]].map(([a,y])=>hullPoint(side*a,y,.026)),.009,steel);
    for(const [a,y] of [[1.20,1.776],[1.54,1.779],[1.91,1.792],[2.19,1.768],[2.36,1.527],[2.43,1.348],[2.58,1.916]]){
      const cap=group("Flush side captive fastener",hullPoint(side*a,y,.026),plates);cap.rotation.y=side*a;
      cylinder(cap,[0,0,0],.025,.012,dark,"z",12);
      cylinder(cap,[0,0,.009],.017,.013,steel,"z",8);
    }
    for(let i=0;i<5;i++){
      const a=side*(1.738+i*.008), y=1.745-i*.053;
      const slat=group("Temple heat exchanger",hullPoint(a,y,.044),plates);slat.rotation.y=a;
      box(slat,[0,0,0],[.145,.031,.016],dark,.006);
      box(slat,[0,-.012,.008],[.113,.006,.013],cast,.002);
    }
  }

  // CNC-style shells follow the measured convex cabin rather than sitting on
  // one plane. Subdivision gives clean curvature at close inspection distance.
  function facePlate(name:string,outline:P2[],offset:number,material:T.Material,bulge=0) {
    const part=group(name);
    const edge=outline.map(([x,y])=>new T.Vector2(x,y));
    const bound=new T.Box2().setFromPoints(edge), extent=bound.getSize(new T.Vector2()),mid=bound.getCenter(new T.Vector2());
    const surface=(v:T.Vector2)=>front(v.x,v.y)+offset+bulge*Math.max(0,1-((v.x-mid.x)/extent.x*2)**2-((v.y-mid.y)/extent.y*2)**2);
    const p:number[]=[], n:number[]=[], uv:number[]=[];
    function point(v:T.Vector2) {
      const d=.001;
      const u=new T.Vector2(v.x+d,v.y), w=new T.Vector2(v.x,v.y+d);
      const normal=new T.Vector3((surface(v)-surface(u))/d,(surface(v)-surface(w))/d,1).normalize();
      n.push(normal.x,normal.y,normal.z);p.push(v.x,v.y,surface(v));
      uv.push((v.x-bound.min.x)/extent.x,(v.y-bound.min.y)/extent.y);
    }
    function triangle(a:T.Vector2,b:T.Vector2,c:T.Vector2,level:number) {
      if(!level){point(a);point(b);point(c);return;}
      const ab=a.clone().lerp(b,.5), ac=a.clone().lerp(c,.5), bc=b.clone().lerp(c,.5);
      triangle(a,ab,ac,level-1);triangle(ab,b,bc,level-1);triangle(ac,bc,c,level-1);triangle(ab,bc,ac,level-1);
    }
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(edge,[]))triangle(edge[a],edge[b],edge[c],4);
    const geometry=new T.BufferGeometry();geometry.setAttribute("position",new T.Float32BufferAttribute(p,3));
    geometry.setAttribute("normal",new T.Float32BufferAttribute(n,3));geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    mesh(part,geometry,material);
    return part;
  }
  function seam(parent:T.Object3D,path:P2[],offset:number,r:number,material:T.Material) {
    pipe(parent,path.map(([x,y])=>[x,y,front(x,y)+offset]),r,material);
  }
  function fastener(parent:T.Object3D,x:number,y:number,offset:number,r:number) {
    const bolt=group("Captive screw",[x,y,front(x,y)+offset],parent);
    bolt.rotation.y=Math.sign(x)*Math.min(.66,Math.abs(x)*1.37);
    cylinder(bolt,[0,0,0],r*1.48,.016,dark,"z",20);
    cylinder(bolt,[0,0,.012],r,.021,steel,"z",12);
    box(bolt,[0,0,.024],[r*1.16,r*.30,.006],dark,.001).rotation.z=(y*x*59) % 3;
  }

  const visor:P2[]=[[-.502,1.721],[-.419,1.614],[-.246,1.528],[0,1.362],[.246,1.528],[.419,1.614],[.502,1.721],
    [.487,1.529],[.438,1.394],[.316,1.295],[.203,1.159],[.112,1.142],[0,1.262],[-.112,1.142],[-.203,1.159],[-.316,1.295],[-.438,1.394],[-.487,1.529]];
  const surround:P2[]=visor.map(([x,y])=>[x*1.10,(y-1.45)*1.18+1.45]);
  facePlate("Dark curved visor recess",surround,.036,dark);
  const glass=document.createElement("canvas");glass.width=768;glass.height=448;
  const pane=glass.getContext("2d")!;
  const gradient=pane.createLinearGradient(0,0,14,448);
  gradient.addColorStop(0,"#59441b");gradient.addColorStop(.35,"#d1a747");gradient.addColorStop(.63,"#f8db83");gradient.addColorStop(1,"#ad8330");
  pane.fillStyle=gradient;pane.fillRect(0,0,768,448);
  for(let y=0;y<38;y++)for(let x=0;x<62;x++){
    const cx=x*13+6.5*(y%2),cy=y*12;
    pane.strokeStyle=(x+y)%5===0?"#9a743166":"#50472849";pane.lineWidth=.9;pane.beginPath();
    for(let n=0;n<=6;n++)pane.lineTo(cx+5.5*Math.sin(n*tau/6),cy+5.5*Math.cos(n*tau/6));
    pane.stroke();
  }
  for(let i=0;i<4960;i++){pane.fillStyle=i%2?"#eddb9639":"#171b2336";pane.fillRect((i*83.3)%768,(i*136.2)%448,.7,.7);}
  const goldMap=new T.CanvasTexture(glass);goldMap.colorSpace=T.SRGBColorSpace;goldMap.anisotropy=8;
  const gold=new T.MeshPhysicalMaterial({name:"Gold electrochromic cabin glazing",map:goldMap,emissiveMap:goldMap,emissive:0xffcf73,emissiveIntensity:.51,color:0xffe2a2,metalness:.41,roughness:.35,clearcoat:.81,clearcoatRoughness:.17});
  const window=facePlate("Wraparound gold V-shaped glazing",visor,.079,gold,.036);
  seam(window,[...visor,visor[0]],.071,.009,brass);
  for(const s of [-1,1])seam(window,[[s*.305,1.552],[s*.289,1.437],[s*.249,1.356]],.109,.011,cast);

  const crown=facePlate("Swept forehead casting",[[-.537,1.711],[-.504,1.94],[-.39,2.149],[-.244,2.325],[0,2.382],[.244,2.325],[.39,2.149],[.504,1.94],[.537,1.711],[.418,1.607],[.207,1.517],[0,1.366],[-.207,1.517],[-.418,1.607]],.065,blue,.031);
  facePlate("Recessed nose keel",[[-.132,2.31],[0,2.365],[.132,2.31],[.193,1.935],[.159,1.714],[0,1.419],[-.159,1.714],[-.193,1.935]],.113,graphite,.02);
  facePlate("Painted forehead identification stripe",[[-.028,2.337],[.028,2.337],[.031,1.861],[.025,1.754],[0,1.66],[-.025,1.754],[-.031,1.861]],.137,oxide,.007);
  seam(crown,[[-.507,1.713],[-.35,1.58],[-.172,1.494],[0,1.36],[.172,1.494],[.35,1.58],[.507,1.713]],.096,.014,cast);
  for(const s of [-1,1]){
    const brow=facePlate("Upper brow insert",[[s*.15,2.229],[s*.274,2.167],[s*.337,1.984],[s*.214,1.997]],.097,cheekBlue,.014);
    for(const [x,y] of [[.21,2.18],[.416,1.927],[.454,1.748],[.263,1.617]])fastener(brow,s*x,y,.116,.015);
    const light=group("Recessed brow status diode",[s*.339,1.94,front(s*.339,1.94)+.11],crown);
    light.rotation.y=s*.49;light.rotation.z=s*-.55;
    box(light,[0,0,0],[.091,.043,.025],dark);
    for(let i=0;i<3;i++)box(light,[(i-1)*.023,0,.016],[.01,.014,.008],s<0?greenLight:redLight,.002);
    facePlate("Riveted cheekbone",[[s*.474,1.62],[s*.502,1.508],[s*.455,1.311],[s*.379,1.142],[s*.227,.958],[s*.112,.912],[s*.147,1.131],[s*.277,1.234],[s*.389,1.374]],.087,blue,.019);
    facePlate("Faded cheek stripe",[[s*.435,1.43],[s*.449,1.388],[s*.373,1.222],[s*.247,1.061],[s*.213,1.038],[s*.234,1.093],[s*.345,1.229]],.117,oxide,.005);
    seam(hull,[[s*.472,1.586],[s*.432,1.388],[s*.359,1.26],[s*.196,1.101],[s*.055,1.023]],.105,.011,cast);
    for(const [x,y] of [[.449,1.524],[.386,1.243],[.253,1.071]])fastener(hull,s*x,y,.12,.014);
    facePlate("Rescue access triangle",[[s*.323,1.176],[s*.347,1.154],[s*.299,1.131]],.122,yellow);
  }
  const jaw=facePlate("Reinforced chin respirator",[[-.257,1.083],[-.146,1.154],[0,1.259],[.146,1.154],[.257,1.083],[.235,.859],[.134,.744],[-.134,.744],[-.235,.859]],.069,graphite,.048);
  facePlate("Chin armour tongue",[[-.081,1.144],[0,1.208],[.081,1.144],[.093,.888],[.047,.794],[-.047,.794],[-.093,.888]],.113,blue,.009);
  for(const s of [-1,1])for(let i=0;i<4;i++){
    const y=1.076-i*.048;
    facePlate("Sealed jaw intake",[[s*.121,y+.012],[s*.209,y+.036],[s*.208,y+.015],[s*.122,y-.011]],.116,dark);
  }
  seam(jaw,[[-.239,.884],[-.151,.793],[0,.76],[.151,.793],[.239,.884]],.082,.021,cast);

  const cradle=group("Collar mounting fixture");
  cylinder(cradle,[0,.092,-.063],.662,.172,graphite,"y",64,.596);
  cylinder(cradle,[0,.206,-.063],.598,.09,cast,"y",64);
  ring(cradle,[0,.227,-.063],.568,.032,steel,"y");
  cylinder(cradle,[0,.318,-.063],.487,.231,dark,"y",48);
  for (let i=0;i<5;i++) ring(cradle,[0,.271+i*.046,-.063],.491-i*.008,.024,cast,"y");
  cylinder(cradle,[0,.526,-.048],.362,.31,graphite,"y",48,.467);
  ring(cradle,[0,.605,-.048],.372,.027,brass,"y");
  for(let i=0;i<16;i++){
    const angle=i*tau/16;
    cylinder(cradle,[.597*Math.sin(angle),.176,.597*Math.cos(angle)-.063],.029,.019,steel,"y",8);
    const dog=group("Indexed flange retention lug",[.52*Math.sin(angle),.282,.52*Math.cos(angle)-.063],cradle);
    dog.rotation.y=angle;
    box(dog,[0,0,0],[.105,.11,.107],i%5===0?steel:cast,.013);
  }
  for(const s of [-1,1]){
    const side=group("Helmet bearing and actuator",[s*.555,1.351,-.227]);
    cylinder(side,[0,0,0],.196,.165,dark,"x");
    cylinder(side,[s*.092,0,0],.162,.051,cast,"x");
    ring(side,[s*.126,0,0],.131,.018,steel,"x");
    cylinder(side,[s*.133,0,0],.071,.041,brass,"x",12);
    cylinder(side,[s*.156,0,0],.039,.017,graphite,"x",8);
    for(let i=0;i<6;i++)cylinder(side,[s*.127,.108*Math.sin(i*tau/6),.108*Math.cos(i*tau/6)],.013,.013,brass,"x",8);
    const ear=group("Aft cheek maintenance cover",[s*.391,1.73,-.237]); ear.rotation.y=s*1.19;ear.rotation.z=s*-.27;
    box(ear,[0,0,0],[.294,.382,.127],blue,.054);
    box(ear,[.022,.042,.071],[.191,.244,.027],graphite,.021);
    for(let i=0;i<4;i++)box(ear,[-.023,.111-i*.043,.09],[.077,.012,.013],steel,.003);
    box(ear,[.081,-.071,.089],[.041,.022,.013],redLight,.004);
    pipe(cradle,[[s*.313,.381,-.297],[s*.484,.405,-.43],[s*.587,.627,-.43],[s*.573,.955,-.393],[s*.501,1.034,-.344]],.039,dark);
    pipe(cradle,[[s*.347,.381,-.223],[s*.514,.516,-.293],[s*.547,.815,-.219],[s*.522,1.109,-.163],[s*.475,1.174,-.169]],.021,brass);
    const feed=group("Servo feed junction",[s*.471,1.17,-.169],cradle);feed.rotation.z=s*.37;
    cylinder(feed,[0,0,0],.034,.073,cast,"y",10);
    cylinder(feed,[0,-.035,0],.028,.036,brass,"y",10);
    ram(cradle,[s*.39,.456,.016],[s*.471,1.217,.021],.067);
    ram(cradle,[s*.349,.411,-.312],[s*.509,1.166,-.327],.062);
  }

  const rear=group("Aft heat sink and service hatch",[0,1.436,-.462]);rear.rotation.y=Math.PI;
  box(rear,[0,.006,.002],[.65,.683,.195],blue,.111);
  box(rear,[0,.022,.091],[.509,.557,.032],cast,.044);
  box(rear,[0,.062,.123],[.319,.35,.039],dark,.026);
  for(let i=0;i<8;i++)box(rear,[0,.177-i*.04,.145],[.296,.015,.047],i%2?steel:cast,.003).rotation.x=.34;
  for(const [x,y] of [[-.235,.235],[.235,.235],[-.237,-.218],[.237,-.218]])cylinder(rear,[x,y,.126],.029,.03,steel,"z",8);
  for(const s of [-1,1]){
    pipe(rear,[[s*.226,-.243,.058],[s*.236,-.396,.103],[s*.168,-.524,.124],[s*.163,-.732,.053],[s*.173,-.946,-.092]],.023,brass);
    const header=group("Aft cable terminal",[s*.173,-.937,-.094],rear);
    box(header,[0,0,0],[.108,.121,.093],cast,.017);
    cylinder(header,[0,.051,.028],.038,.043,dark,"y",12);
  }
  box(rear,[0,-.21,.129],[.102,.023,.014],oxide,.003);
  box(rear,[0,-.248,.128],[.043,.012,.014],redLight,.002);
  return pod;
}
