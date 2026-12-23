import * as T from 'three';
import {assemble, workshop, tau, type Pt} from './gipsy-fabrication';
import {plasmaFoundry} from './gipsy-plasma';

// Datum: the supplied orthographic design, centre at X=432, sole at Y=978.
// All stations below are measured in its drawing space. Z points at the viewer.
export const markIII = {scale: .007, floor:978, core:211, visor:91};
export type DangerPose = '警戒'|'出战';

export function buildGipsyDanger(pose:DangerPose='警戒'){
  return assemble(buildDangerRig(pose));
}

export function buildDangerRig(pose:DangerPose){
  const clasped=pose==='警戒';
  const root=new T.Group();root.name='危险流浪者 / Mark III';
  const targets:Record<string,T.Vector3>={};
  root.position.y=markIII.floor*markIII.scale;
  root.scale.set(markIII.scale,-markIII.scale,markIII.scale);
  const tools=workshop();
  const {blue,mid,light,deep,red,seal,iron,steel,edge,brass,ivory,led,amber,signal,green,lamp,metal,group,put,box,drum,hoop,beam,line,bolt,ram,pin,plate,blank,hull,transfer}=tools;
  const mountCannon=clasped?null:plasmaFoundry(tools);
  const emitters:T.Vector3[]=[];
  const gold=new T.MeshPhysicalMaterial({name:'Vacuum-deposited gold',color:0xffd139,metalness:1,roughness:.143,clearcoat:.22,clearcoatRoughness:.081,side:T.DoubleSide});
  // The dielectric overcoat carries the coloured glints, while the thin
  // metal layer preferentially reflects long wavelengths, even under blue light.
  gold.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float luminance=dot(outgoingLight,vec3(.299,.587,.114));
      outgoingLight=mix(outgoingLight,vec3(1.56,1.04,.154)*luminance,.55)*1.36/(1.+.102*luminance);
      #include <opaque_fragment>`);
  };
  const throat=metal('Turbine ceramic','#211718',.55,.57);
  const copper=metal('Tempered copper','#753321',.79,.6);
  const refractory=metal('Heated refractory lining','#311716',.69,.68);
  refractory.emissive.setHex(0xb52d09);refractory.emissiveIntensity=.37;
  const pistonGold=metal('Honed cylinder sleeve','#60451e',.89,.46);
  const bronze=metal('Cast manganese bronze','#705739',.79,.49);
  const hot=lamp('Reactor ignition',0xff7314,5.6);
  const ember=lamp('Heat transfer vanes',0xff4809,2.26);
  const kiln=lamp('Combustion chamber',0xed3105,.83);
  const innerLight=lamp('Core plasma',0xffac35,12);
  // Lathe UVs survive batching: u circles the bore; v runs from the hot
  // centre up the wall, so the glow stays recessed even at grazing angles.
  innerLight.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 boreUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      boreUV=uv;`);
    shader.fragmentShader='varying vec2 boreUV;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      float radius=boreUV.y;
      float azimuth=boreUV.x*6.2831853;
      float streaks=sin(azimuth*16.+radius*6.)*.21+sin(azimuth*47.-radius*11.)*.08;
      totalEmissiveRadiance*=mix(vec3(1.28,1.19,2.4),vec3(.135,.017,.001),smoothstep(.06,.64,radius));
      totalEmissiveRadiance*=1.+streaks*smoothstep(.2,.63,radius);`);
  };
  const rig=group(root,'01 / pelvic bridge and segmented waist');
  const torso=group(root,'02 / thoracic frame',[0,395,0]);
  const drop=clasped?16:46;
  rig.position.y=drop;torso.position.y+=drop;
  if(clasped)torso.rotation.set(-.062,.055,-.016);
  else torso.rotation.set(.026,-.058,.018);
  const upper=group(torso,'Shoulder datum',[0,-395,0]);
  function pair(parent:T.Object3D,name:string,make:(g:T.Group,s:number)=>void){
    for(const s of [-1,1]){const g=group(parent,name+(s===1?' L':' R'));g.scale.x=s;make(g,s)}
  }
  function fasteners(p:T.Object3D,z:number,points:[number,number][],r=1.16){
    for(const [x,y] of points)bolt(p,[x,y,z],r);
  }
  function slots(x:number,y:number,w:number,n:number,pitch=5):[number,number][][]{
    return Array.from({length:n},(_,i)=>{
      const a=y+i*pitch;
      return [[x,a],[x+w,a],[x+w-1.5,a+2.8],[x-1.5,a+2.8]];
    });
  }
  function ribbed(p:T.Object3D,v:Pt,r:number,w:number){
    pin(p,v,r,w);
    for(let k=-2;k<=2;k++)drum(p,[v[0]+k*w*.14,v[1],v[2]],r*(k%2?.97:1.014),w*.068,k%2?iron:edge,'x',36);
  }
  function pistonHead(p:T.Object3D,point:Pt,r:number){
    const g=group(p,'Captured seal',point);
    drum(g,[0,0,0],r,3,iron,'z',16);hoop(g,[0,0,1.4],r*.74,r*.092,steel);
    drum(g,[0,0,2],r*.48,2,seal,'z',8);drum(g,[0,0,3],r*.248,1.12,brass,'z',6);
  }
  function seams(p:T.Object3D,at:(t:number,u:number)=>Pt,us:number[],ts:number[]){
    const top=(t:number,u:number):Pt=>{const [x,y,z]=at(t,u);return [x,y,z+.16]};
    for(const u of us){
      line(p,Array.from({length:16},(_,i)=>top(i/15,u)),.47,seal);
      for(const t of [.16,.49,.84])bolt(p,top(t,u+.033),.7);
    }
    for(const t of ts)line(p,Array.from({length:10},(_,i)=>top(t,i/9)),.58,iron);
  }
  // A fitting's face follows both slopes of the pressed skin at its centre.
  function fitting(p:T.Object3D,name:string,at:(t:number,u:number)=>Pt,t:number,u:number){
    const dx=new T.Vector3(...at(t,u+.004)).sub(new T.Vector3(...at(t,u-.004))).normalize();
    const dy=new T.Vector3(...at(t+.004,u)).sub(new T.Vector3(...at(t-.004,u)));
    const normal=new T.Vector3().crossVectors(dx,dy).normalize();
    const mount=group(p,name,at(t,u));
    mount.setRotationFromMatrix(new T.Matrix4().makeBasis(dx,dy.crossVectors(normal,dx),normal));
    return mount;
  }
  function strut(p:T.Object3D,a:Pt,b:Pt,name:string){
    const start=new T.Vector3(...a),d=new T.Vector3(...b).sub(start);
    const y=d.clone().normalize();
    const x=Math.abs(y.z)>.97?new T.Vector3(1,0,0).projectOnPlane(y).normalize():new T.Vector3(y.y,-y.x,0).normalize();
    const g=group(p,name,a);g.setRotationFromMatrix(new T.Matrix4().makeBasis(x,y,new T.Vector3().crossVectors(x,y)));
    return {g,length:d.length()};
  }

  // Narrow waist. The sternum locks into the V of the hip bridge.
  rig.scale.z=1.28;
  hull(rig,[[249,52,35],[286,54,36],[333,43,34],[377,38,31],[415,57,37],[454,29,29]],seal);
  ribbed(rig,[0,423,0],23,152);
  for(let j=0;j<4;j++){
    const y=289+j*26;
    drum(rig,[0,y,-6],53-j*3.2,17,iron,'y',24,54-j*3.2);
    box(rig,[0,y,48],[21,22,24],deep,1.2);
    blank(rig,[[-7,y-9],[7,y-9],[7,y+3],[4,y+7],[-4,y+7],[-7,y+3]],63,5,iron);
    blank(rig,[[-6,y-8],[6,y-8],[5,y+3],[0,y+5],[-5,y+3]],64,2,j===1?red:mid,[],.34);
  }
  pair(rig,'Interlocking rib',(g)=>{
    for(let i=0;i<4;i++){
      const h=280+24*i,w=75-i*5.6;
      const pad=plate(g,[[h+9,12,w-6,58,26,7,h-4],[h+15,11,w+1,61,25,8,h],[h+27,9,w-1,62,24,7,h+11],[h+34,14,w*.65,57,42,4,h+18]],i%2?mid:blue);
      line(g,[pad(.94,.02),pad(.94,.34),pad(.94,.7),pad(.94,.98)],1.22,iron);
      const strap=plate(g,[[h+11,19,w-7,65,35,3,h+1],[h+16,17,w-4,66,33,4,h+5],[h+23,19,w-7,66,34,3,h+10]],deep,true,1.05);
      line(g,[strap(.32,.11),strap(.32,.48),strap(.32,.89)],.85,edge);
      beam(g,[w-1,h+9,1],[w-5,h+7,29],5.8,iron);
      for(const u of [.13,.81])bolt(g,strap(.63,u),.95);
      bolt(g,pad(.446,.65),1.23);bolt(g,pad(.435,.22),.96);
      drum(g,[w-1,h+9,-3],9,18,iron,'x',16);drum(g,[w+9,h+9,-3],5,3,steel,'x',8);
      const flange=group(g,'Floating spinal link',[w-2,h+9,9]);flange.rotation.y=1.14;
      pistonHead(flange,[0,0,0],6.5);
      line(g,[[12,h+12,60],[26,h+10,59],[w-13,h+2,39]],.9,edge);
    }
    const flankPlate=plate(g,[[244,10,46,76,58,5,239],[265,13,51,74,58,6,249],[288,12,49,73,60,6,272],[317,12,44,73,59,5,301],[351,9,35,70,57,5,330],[377,7,21,64,58,3,368]],mid,true,1.3);
    seams(g,flankPlate,[.91],[.43,.65]);
    // Each floating abdominal scute laps the one below it. Taper both
    // the outboard dogleg and the section depth as they enter the V.
    for(let i=0;i<3;i++){
      const y=265+i*31,x=13-i,reach=38-i*3;
      const flap=plate(g,[[y+4,x+3,reach-3,76-i,73-i,1,y-4],[y+10,x,reach+2,77-i,71-i,2,y+1],[y+27,x,reach,76-i,70-i,2,y+17],[y+34,x+3,reach-8,74-i,73-i,1,y+28]],blue,true,.93);
      line(g,[flap(.31,.93),flap(.58,.92),flap(.72,.9),flap(.95,.81)],.71,iron);
      bolt(g,flap(.37,.14),.72);
      const tab=fitting(g,'Inspection tab',flap,.48,.721);
      blank(tab,[[-3.1,-5],[3,-4],[3,5],[-3,4]],1.2,2.7,iron,[],.31);
      box(tab,[0,0,1.4],[4.7,6.6,1.4],pistonGold,.4);
      box(tab,[0,0,2.1],[3.2,4.7,1],amber,.24);
    }
    for(let j=0;j<3;j++){
      const y=254+30*j,w=77-j*6;
      const scale=plate(g,[[y,45-j*4,w-9,60,23,7,y+4],[y+9,47-j*4,w+4,60,20,10,y+10],[y+29,42-j*4,w+1,58,25,9,y+34]],j===1?mid:blue,true,1.25,true);
      line(g,[scale(1,0),scale(1,.33),scale(1,.73),scale(1,1)],1.36,seal);
    }
    ram(g,[43,366,-16],[76,262,-28],7);
    ram(g,[54,369,22],[76,269,21],5.3);
    line(g,[[68,252,21],[84,271,17],[76,313,11],[58,345,17],[48,388,12]],2.5,seal);
    // A closed box section rolls around the hip, returning to the rear yoke.
    const hip=plate(g,[[369,11,25,66,65,2,388],[348,33,45,63,62,2,369],[330,58,66,54,53,2,354],[319,82,83,32,32,2,344],[317,88,89,4,4,1,342],[321,86,87,-20,-20,1,345],[334,69,72,-37,-37,2,357],[345,49,54,-44,-44,2,369]],blue,true,1.25,true);
    seams(g,hip,[.65],[.23,.49,.75]);
    const rim=(u:number):Pt[]=>Array.from({length:33},(_,i)=>hip(i/32,u));
    const inside=(u:number):Pt[]=>rim(u).map(([x,y,z])=>[x*.89,y,z*.91]);
    for(const u of [0,1])fold(g,rim(u),inside(u),u?deep:mid);
    fold(g,inside(0),inside(1),iron);
    const arch=plate(g,[[332,78,87,19,4,2],[348,74,92,26,2,4],[364,81,102,27,1,4],[390,92,112,25,0,5],[414,95,113,24,0,5],[433,95,108,21,1,3]],blue,true,1.4,true);
    seams(g,arch,[.78],[.54]);
    const innerArch=Array.from({length:25},(_,i)=>arch(i/24,0));
    fold(g,innerArch,innerArch.map(([x,y,z])=>[x-3,y,z-18]),deep);
    plate(g,[[342,55,81,46,20,3,335],[353,39,84,56,23,3,347],[368,24,70,58,39,2,354],[384,21,42,56,48,3,377]],deep,true,1.23,true);
    beam(g,[17,447,8],[71,408,9],11,iron,14);
    box(g,[63,379,-13],[16,39,48],deep,5).rotation.z=.167;
    const guard=group(g,'Rear pelvic yoke');guard.rotation.y=Math.PI;
    plate(guard,[[361,-72,-49,14,29,4],[383,-78,-17,12,49,8],[416,-53,-8,22,55,7],[458,-23,-4,31,49,5]],mid);
    ram(guard,[-49,368,32],[-27,405,53],5);
    for(const y of [296,330]){
      const belt=plate(guard,[[y,-61,-26,28,53,5,y+9],[y+5,-67,-26,28,55,6,y+14],[y+28,-67,-26,29,55,6,y+36],[y+31,-63,-26,28,52,5,y+39]],blue,true,1.22,true);
      seams(guard,belt,[.81],[]);
    }
    const cheek=plate(guard,[[354,-76,-63,18,32,1,359],[363,-82,-45,18,52,5,374],[380,-72,-27,32,60,5,402],[406,-59,-23,47,63,5,431],[435,-44,-19,54,60,4,456],[454,-33,-18,43,48,1,462]],blue,true,1.57,true);
    seams(guard,cheek,[.23],[.48]);
    for(const u of [.32,.81])bolt(guard,cheek(.32,u),1.07);
    const bridge=group(g,'Iliac wing',[63,420,0]);bridge.rotation.z=.058;
    hull(bridge,[[-43,8,16,-7,25],[-28,11,32,-9,29],[1,15,39,-8,29],[25,13,27,-3,25],[38,7,17,0,24]],mid);
    pin(bridge,[32,6,0],13,22);
    beam(bridge,[11,-18,13],[19,14,23],3,steel);
    for(let j=0;j<4;j++)box(bridge,[34,j*4-19,23],[8,2,4],iron,.6);
  });
  const backBelt=group(rig,'Sacral yoke',[0,0,-3]);backBelt.rotation.y=Math.PI;
  blank(backBelt,[[-12,343],[12,343],[19,397],[0,415],[-19,397]],54,15,deep);
  ram(backBelt,[0,344,57],[0,391,57],6);
  for(const k of [-1,1])line(backBelt,[[k*16,344,52],[k*13,371,62],[k*5,391,58]],2.3,bronze);
  const sacrum=plate(backBelt,[[391,-26,26,55,55,3],[401,-29,29,61,61,4],[423,-35,35,62,62,5],[449,-29,29,58,58,4],[462,-22,22,44,44,4],[469,-17,17,20,20,3],[473,-15,15,-19,-19,1]],mid,true,1.43);
  seams(backBelt,sacrum,[],[.17,.34]);
  for(let i=-4;i<=4;i++)box(backBelt,sacrum(.44,.5+i*.052),[1.6,5,1.4],iron,.22).rotation.z=.39;
  for(const k of [-1,1])beam(backBelt,sacrum(.37,.5+.02*k),sacrum(.37,.5+.19*k),.98,brass);
  const bridge=plate(rig,[[368,-14,14,65,65,3],[378,-27,27,65,65,6],[407,-23,23,66,66,6],[437,-21,21,62,62,7],[456,-18,18,52,52,6],[468,-15,15,36,36,5],[474,-15,15,22,22,4]],blue,true,1.22,true);
  seams(rig,bridge,[.115,.885],[.57,.714]);
  for(const u of [.09,.91])for(const t of [.23,.37,.5])bolt(rig,bridge(t,u),.86);
  // A closed sump between the hip sockets. The cheeks return all the way
  // from the rolled front keel to the bearing, under the V-shaped belt.
  const sump=group(rig,'Pelvic pressure hull');
  hull(sump,[[372,27,24,25],[390,29,23,32],[405,21,21,34],[420,18,21,33],
    [444,16,25,24],[460,16,28,13],[473,14,21,4]],iron,.78);
  pair(rig,'Pelvic cassette',g=>{
    const side=plate(g,[[375,19,65,59,32,4,351],[388,22,66,62,30,6,370],
      [410,21,52,62,36,6,388],[432,19,36,59,39,6,414],
      [452,17,30,51,36,5,438],[467,14,21,35,26,4,456],[473,13,15,21,12,2,472]],deep,true,1.2,true);
    const lip=Array.from({length:31},(_,i)=>side(i/30,1));
    fold(g,lip,lip.map(([x,y,z])=>[x-11,y,z-10]),iron);
    line(g,lip,1.16,seal);
    const spine=Array.from({length:31},(_,i):Pt=>{const [x,y,z]=bridge(i/30,1);return [x,y,z-1]});
    fold(g,spine,spine.map(([x,y,z])=>[x-3,y,z-11]),mid);
    line(g,spine,1.08,edge);
    const upper=plate(g,[[384,24,60,60,42,4,355],[393,25,68,62,33,5,365],
      [401,26,62,62,36,5,377],[405,27,52,61,43,4,386]],mid,true,.95,true);
    seams(g,upper,[.78],[.76]);
    const lower=plate(g,[[426,23,41,60,48,4,406],[436,22,36,59,45,4,418],
      [450,19,32,53,38,4,436],[463,16,25,41,31,3,454],[469,15,19,32,25,2,464]],blue,true,1.02,true);
    seams(g,lower,[.7],[.48]);
    const hinge=fitting(g,'Hip trim bearing',upper,.49,.61);
    pistonHead(hinge,[0,0,-1.4],5.1);
    // The vanes are seated in a recessed diagonal channel. Both ends
    // terminate inside rails, clear of the translating thigh crosshead.
    const duct=plate(g,[[402,24,55,60,41,4,382],[412,23,52,60,43,5,392],[430,22,42,58,43,4,408]],seal,true,.69);
    for(const u of [.083,.936])line(g,[duct(0,u),duct(.5,u),duct(1,u)],1.64,iron);
    for(const t of [.24,.47,.7]){
      const row=(v:number)=>Array.from({length:13},(_,j)=>duct(v,.09+.07*j));
      const rim=row(t).map(([x,y,z]):Pt=>[x,y,z+2.35]);
      fold(g,row(t-.135),rim,mid);fold(g,rim,row(t+.052),iron);
      line(g,rim,.69,t===.47?bronze:edge);
    }
    ram(g,[49,386,32],[68,357,28],4.3);
    const union=fitting(g,'Return line coupling',lower,.29,.59);
    drum(union,[0,0,.36],3.94,2.8,iron,'z',10);
    drum(union,[0,0,2],2.85,2.15,brass,'z',6);
    union.updateMatrix();
    const inlet:Pt=new T.Vector3(0,0,2.84).applyMatrix4(union.matrix).toArray();
    line(g,[[64,357,30],[58,376,35],[55,384,38],[45,402,42],[39,414,46],inlet],1.65,bronze);
    beam(g,[39,414,46],inlet,2.17,iron);
    // A short, ribbed pressure boot joins the fixed belt to the hip socket.
    // Its lower rim ends above the moving cylinder head in either stance.
    const boot=group(g,'Hip pressure boot',[61,382,23]);boot.rotation.z=.39;
    drum(boot,[0,0,0],9,30,seal,'y',16,11);
    for(let j=0;j<6;j++){
      const y=j*4.4-11;
      drum(boot,[0,y,0],12-j*.37,2.6,j===0||j===5?bronze:iron,'y',16);
      hoop(boot,[0,y+1,0],11.7-j*.37,.54,edge,'y');
    }
    beam(g,[55,391,22],[49,402,20],6.2,steel);
    for(const t of [.3,.76])bolt(g,lower(t,.21),.88);
  });
  const sternum=plate(rig,[[252,-12,12,74,74,2],[289,-11,11,73,73,2],[320,-8,8,71,71,1],[364,-8,8,67,67,2]],mid);
  for(const [a,b,m] of [[.17,.26,red],[.26,.3,ivory],[.3,.39,red]] as const)fold(rig,[sternum(a,.19),sternum(a,.5),sternum(a,.81)],[sternum(b,.19),sternum(b,.5),sternum(b,.81)],m).position.z=.46;
  for(const k of [-1,1]){
    const stay=group(rig,'Abdominal latch');stay.scale.x=k;
    const latch=plate(stay,[[304,0,5,74,74,1],[314,0,9,76,72,1],[345,0,8,73,70,1],[361,0,5,69,68,1]],blue,true,.75);
    line(stay,[latch(.12,.72),latch(.44,.76),latch(.86,.61)],.68,edge);
    bolt(stay,latch(.38,.36),.84);
  }

  // A rolled shell runs from the sternum to each axilla. The outer edge
  // sweeps back around the shoulder and rises above the three return ports.
  const chest=group(upper,'Keel and pressure hull');chest.scale.z=1.34;chest.scale.x=1.049;
  const beacons:T.Group[]=[];
  // Start the inner bulkhead below the receiver floor. The two upper
  // longerons carry the collar without crossing the circular drop path.
  hull(chest,[[150,102,46,-3],[171,124,51,0],[202,123,54],[226,97,48],[249,77,41],[264,53,35]],deep,.84);
  pair(chest,'Chest wing',(g)=>{
    hull(g,[[109,9,23,0,59],[129,25,32,0,73],[154,30,42,0,76]],deep);
    const saddle=group(g,'Clavicle mounting shoe',[59,109,0]);saddle.rotation.x=Math.PI/2;
    blank(saddle,[[-8,-16],[-5,-23],[6,-23],[10,-16],[10,14],[6,23],[-6,23],[-9,15]],1.2,5,mid,[],.6);
    blank(saddle,[[-6,-14],[-3,-18],[4,-18],[7,-13],[7,11],[4,15],[-4,15],[-6,11]],2.3,2.4,iron,[],.4);
    for(const y of [-10,8])pistonHead(saddle,[0,y,2.3],4.8);
    for(const x of [82,89,96]){
      drum(g,[x,133,0],15.4,5,x===89?brass:iron,'x',20);
      hoop(g,[x,133,0],15.3,.74,edge,'x');
    }
    // The clavicle and pectoral meet along a single swept chine. Keep the
    // cut-out concentric with the reactor rather than stacking a pad on top.
    const breast=plate(g,[[151,18,135,83,33,12,171],[159,26,139,84,31,14,174],[174,38,143,85,28,16,178],[192,46,145,85,24,18,183],[211,48,145,83,21,18,191],[227,47,141,81,19,17,199],[234,45,135,79,17,16,203]],blue,true,1.23,true);
    seams(g,breast,[.19,.856],[.5,.889]);
    // Paired slotted heat shields run down the curved ends of the chest.
    for(const u of [.235,.79]){
      for(let i=0;i<9;i++){
        const t=.286+i*.055;
        const stud=fitting(g,'Flush heat shield',breast,t,u);
        box(stud,[0,0,.1],[5.8,1.83,.72],deep,.31);
        box(stud,[0,-.42,.48],[5.4,.48,.48],edge,.16);
      }
    }
    const lip=plate(g,[[234,45,135,79,17,16,203],[237,46,134,76,16,16,206],[241,48,123,69,15,14,211],[244,53,113,57,14,10,214]],mid,true,1.3,true);
    line(g,Array.from({length:23},(_,i)=>lip(.15,i/22)),.94,iron);
    const rib=plate(g,[[222,40,62,74,68,2,226],[234,48,78,74,61,4,235],[252,55,91,66,46,5,245],[274,76,98,43,34,4,262],[282,79,90,34,32,2,274]],mid,true,1.6);
    seams(g,rib,[.72],[.48,.78]);
    line(g,[rib(0,.06),rib(.38,.06),rib(.65,.06),rib(1,.06)],2,seal);
    const side=group(g,'Subclavian cooling manifold',[84,0,-2]);side.rotation.y=1.23;
    hull(side,[[174,30,17,13],[201,52,25,13],[235,47,19,9],[266,28,14,-3]],iron);
    for(let j=0;j<5;j++){
      const a=-30+13*j;
      ram(side,[a,212,28],[a*.7,260,19],4.6);
      line(side,[[a,218,31],[a,232,30],[a*.8,249,25],[a*.61,270,5]],1.65,j%2?brass:seal);
    }
    const cap=plate(g,[[99,47,51,22,15,1,108],[111,47,90,42,24,5,121],[123,43,103,59,30,7,135],[132,40,112,68,34,7,144]],blue,true,1.18,true);
    seams(g,cap,[.31],[.83]);
    const cheek=plate(g,[[132,40,112,68,34,7,144],[138,34,123,76,36,9,152],[146,23,132,82,35,11,163],[150,18,135,84,33,12,169]],blue,true,1.2,true);
    seams(g,cheek,[.33,.769],[.875]);
    const contour=Array.from({length:33},(_,i)=>i/32);
    fold(g,contour.map(u=>cheek(1,u)),contour.map(u=>breast(.04,u)),seal);
    line(g,contour.map(u=>cheek(.966,u)),.62,edge);
    // Recessed bank of three inclined locks on each collarbone.
    for(let i=0;i<3;i++){
      const lock=fitting(g,'Clavicle lock',cap,.68,.49+.156*i);lock.rotateZ(.24);
      blank(lock,[[-3,-6],[3,-6],[3,5],[1,7],[-3,5]],1,4,mid,[],.42);
      box(lock,[0,0,1.2],[4.3,9,1.4],seal,.62);
      for(const y of [-2.6,0,2.6])box(lock,[0,y,2.16],[3.5,1.08,1],edge,.2);
    }
    transfer(g,'WARNING',(t,u)=>{
      const v=.4+.2*t;
      const x=74+u*22;
      const point=cheek(v,(x-cheek(v,0)[0])/(cheek(v,1)[0]-cheek(v,0)[0]));
      return point;
    },.5,.506,1,.45,g.scale.x);
    for(const u of [.26,.48,.67,.9])bolt(g,cheek(.8,u),.7);
    if(g.scale.x<0){
      const insignia=fitting(g,'Rescue insignia',cheek,.51,.245);
      drum(insignia,[0,0,1],6.2,1,deep);
      drum(insignia,[0,0,1.7],5.42,.6,red);
      for(let i=0;i<3;i++){
        const ray=group(insignia,'Trefoil');ray.rotation.z=tau*i/3;
        plate(ray,[[.5,-.35,.35,2.1,2.1,0],[3.9,-1.51,1.51,2.1,2.1,0]],brass,false,0);
      }
    }
    for(let i=0;i<5;i++){
      const t=.491+i*.045;
      line(g,[cheek(t,.811),cheek(t,.88)],.54,i%2?iron:brass);
    }
    const mount=group(g,'Shoulder gimbal',[137,175,3]);
    for(let i=0;i<6;i++){
      const link=group(mount,'Shoulder lock dog');link.rotation.z=i*tau/6+.2;
      box(link,[0,19,13],[5.2,6.8,4.8],iron,.45);
      bolt(link,[0,19,15.5],.89);
    }
    for(const y of [244,257,270]){
      const pipe=group(g,'Thorax return',[86-(y-232)*.42,y,25]);pipe.rotation.z=-.21;
      ram(pipe,[-17,0,5],[24,0,-10],4.6);
      beam(pipe,[-15,5,5],[21,5,-9],1.7,brass);
    }
    drum(mount,[0,0,0],22,25,seal);hoop(mount,[0,0,12],17.4,2.1,edge);
    drum(mount,[0,0,13],12,5,iron,'z',12);drum(mount,[0,0,16],7,2,steel,'z',8);
    pistonHead(mount,[0,0,17.5],7.6);
    for(let k=0;k<10;k++)bolt(mount,[19*Math.cos(k*tau/10),19*Math.sin(k*tau/10),13],.77);
    for(let i=0;i<3;i++){
      const port=group(g,'Pectoral coupling',[119-i*8,218+i*17,26+i*1.6]);port.rotation.set(.12,.46,0);
      for(const k of [-1,1]){
        line(port,[[k*7,-6,7],[k*10,-3,4],[k*10,4,-10],[k*6,11,-19]],1.35,iron);
        beam(port,[k*7,-4,11],[k*7,4,11],1.05,steel);
      }
      drum(port,[0,0,-6],9,35,deep,'z',16);
      drum(port,[0,0,11],8.4,5,iron);hoop(port,[0,0,13.4],7.65,.82,edge);
      drum(port,[0,0,13.7],6.7,1,seal);hoop(port,[0,0,14.2],4.67,.38,iron);
      drum(port,[0,0,14.4],2.1,.8,iron,'z',8);
    }
    const flank=plate(g,[[204,97,132,43,13,3,195],[225,93,116,39,22,4,211],[259,86,99,34,22,2,248]],mid);
    seams(g,flank,[.56],[.49]);
    ram(g,[70,255,20],[37,265,46],9);
    line(g,[[93,249,16],[90,268,1],[67,285,-11]],4.2,seal);
    for(const [skin,t,u,tilt] of [[breast,.184,.852,0],[rib,.521,.45,.96],[cheek,.478,.103,-.29]] as const){
      const lamp=fitting(g,'Inset running lights',skin,t,u);lamp.rotateZ(tilt);
      if(skin===breast)beacons.push(lamp);
      box(lamp,[0,0,0],[10,4,3],deep,.63);
      for(const x of [-2.8,0,2.8])box(lamp,[x,0,1.62],[1.8,1.74,.61],led,.25);
    }
    for(let i=0;i<6;i++){
      const u=.26+i*.081;
      bolt(g,breast(.84,u),.86);
    }
  });

  const reactor=group(upper,'01A / axial reactor',[0,markIII.core,105]);
  reactor.rotation.x=-.105;
  reactor.scale.set(1.055,1.055,1);
  targets.反应堆=reactor.localToWorld(new T.Vector3(0,0,18));
  function lathe(points:[number,number][],m:T.Material){
    const surface=new T.LatheGeometry(points.map(([r,z])=>new T.Vector2(r,z)),96);
    put(reactor,surface,m).rotation.x=Math.PI/2;
  }
  lathe([[47,-56],[58,-35],[56,-12],[52,0],[49,13],[46,18],[43,19],[39,10],[36,-6],[31,-14],[27,-18]],deep);
  lathe([[58,-21],[57,2],[54,10],[49,16],[46,18]],mid);
  for(let i=-24;i<=24;i++){
    const tooth=group(reactor,'Cast crown rib');tooth.rotation.z=Math.PI+i*.067;
    beam(tooth,[0,48,16],[0,57,4],i%5?.58:.96,i%5?edge:steel);
  }
  for(let i=0;i<5;i++)hoop(reactor,[0,0,-26+i*5.5],57-i*.98,1.7,i===3?brass:iron);
  for(let i=0;i<24;i++){
    const lug=group(reactor,'Containment key');lug.rotation.z=i*tau/24;
    plate(lug,[[48,-5.8,5.8,14,14,.52],[52,-6.3,6.3,5,5,.5],[55,-6.7,6.7,-11,-11,.4]],i%3?mid:iron,false,.45);
    bolt(lug,[0,49,13],1.27);
  }
  // Recess the vanes behind the retaining ring. Each has a hot leading
  // edge and a dark, deep return, visible from opposite sides on orbit.
  lathe([[44,17],[43,20],[40,20],[39,18]],edge);
  lathe([[39,18],[38,14],[37,7],[33,-4],[11,-6]],throat);
  lathe([[37.9,15],[36,10],[33,7],[31,4],[15,1]],refractory);
  drum(reactor,[0,0,-4],33,1.6,kiln,'z',64);
  for(const [radius,z,w,finish] of [[48,15,1,edge],[44,19,.8,seal],[40.5,20,.94,brass],[36.8,13,.46,ember],[35,8,1.1,copper],[27.5,6,.58,ember],[17,5,.85,hot]] as const)hoop(reactor,[0,0,z],radius,w,finish);
  for(let i=0;i<24;i++){
    const blade=group(reactor,'Swept turbine vane');blade.rotation.z=i*tau/24;
    plate(blade,[[12,-2,1,5,1,.6],[18,-1,3,6,2,.7],[26,1,7,9,4,.8],[33,5,11,11,6,.8]],refractory,false,.18);
    const lip:Pt[]=[[-1.6,14,5.5],[-1,18,6.5],[1,26,9.5],[4,31,11]];
    line(blade,lip,.88,copper);
    line(blade,lip.map(([x,y,z])=>[x-.49,y,z+.48]),.47,i%2?kiln:ember);
    line(blade,[[.5,15,3.7],[1.9,20,4.9],[5.2,27,7.18],[8,31,8.4]],.53,throat);
    if(i%2===0){
      beam(blade,[-1.84,15,6.5],[-.98,21,8.1],.62,hot,.29);
      beam(blade,[-.98,21,8.1],[.54,26,10.13],.26,ember,.61);
    }
    plate(blade,[[30,3,9,10,7,.3],[33,5,12,12,9,.4],[36,6,14,14,12,.2]],copper,false,.12);
    box(blade,[0,37,15],[6.4,2.3,2.7],i%3?throat:copper,.35);
    box(blade,[0,36.8,16.41],[4.3,.68,.42],i%3?iron:ember,.13);
    for(const k of [-1,1])beam(blade,[k*2,34,11],[k*2,36,15],.49,bronze);
    box(blade,[0,46,17],[1.7,3.2,1.4],i%4?iron:brass,.31);
    if(i%2===0)bolt(blade,[0,42,20.2],.72);
  }
  // Stepped cage in front of a dished emitter. The gaps between injectors
  // expose the annular flame bed several stations behind the rim.
  lathe([[15,2],[15.2,8.5],[14.5,12.3],[13.3,13.3],[12.2,12],[11.6,7.5],[8,6]],throat);
  lathe([[12.5,7.8],[10,8.4],[7.4,7.6]],ember);
  lathe([[0,4],[2.8,4.3],[4.2,5.1],[5.2,6.4],[6.3,8.7],[7.1,10],[7.8,10.6]],innerLight);
  for(const [r,z,w,m] of [[14.5,12.4,.46,iron],[13.2,13.2,.41,bronze],[12.3,12.1,.32,kiln],[7.65,10.4,.48,copper],[6.94,10,.29,hot]] as const)hoop(reactor,[0,0,z],r,w,m);
  for(let i=0;i<16;i++){
    const cell=group(reactor,'Ignition port');cell.rotation.z=i*tau/16;
    plate(cell,[[7.45,-1.4,-.1,10.8,9.9,.25],[9,-1.3,1,11.7,10.2,.32],[12,.1,2.4,12.8,11,.42],[13.3,.5,2.1,13,12.6,.21]],i%2?copper:bronze,false,.1);
    beam(cell,[-1.68,7.69,10.4],[-.29,11.65,11.5],.43,i%2?ember:hot,.65);
    if(i%2===0){
      box(cell,[0,14.1,12.5],[2.92,3.05,1.69],iron,.26);
      bolt(cell,[0,14.2,13.4],.48);
    }
  }

  // The pressure vessel ends behind the temples. The silhouette comes from
  // the separate forehead, cheek returns and respirator, not the inner hull.
  const pod=group(upper,'Conn-Pod / tapered plug',[0,80,40]);
  const skull=group(pod,'Helmet',[0,1,-2]);skull.rotation.x=clasped?-.066:.018;
  skull.scale.set(1.057,.95,1.073);
  targets.头盔=skull.localToWorld(new T.Vector3(0,2,14));
  targets.驾驶舱=pod.localToWorld(new T.Vector3(0,19,8));
  hull(skull,[[-33,12,13,-6],[-31,18,20,-7],[-25,23,25,-8],[-12,29,31,-6],[7,30,30,-2],[23,26,28,0],[34,20,22,1],[39,14,17,4]],deep,.92);
  pin(skull,[0,1,-4],10.3,65);
  const glazing=document.createElement('canvas');glazing.width=1024;glazing.height=384;
  const pane=glazing.getContext('2d')!;
  // Only the seal darkens the coating. The sky and windows come from the
  // environment, not a painted highlight or a self-illuminated honeycomb.
  const grad=pane.createLinearGradient(0,0,0,384);
  grad.addColorStop(0,'#6f5526');grad.addColorStop(.15,'#fff9e9');grad.addColorStop(.88,'#fff9ed');grad.addColorStop(1,'#b89658');
  pane.fillStyle=grad;pane.fillRect(0,0,1024,384);
  pane.fillStyle='#854e053e';
  for(let y=0;y<384;y+=6)for(let x=0;x<1024;x+=6)pane.fillRect(x+(y%12)*.5,y,2,2);
  // Very fine variation in coating thickness breaks up the reflected light.
  const coat=pane.getImageData(0,0,1024,384);
  let seed=34;
  for(let k=0;k<coat.data.length;k+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const dust=(seed/4294967296)**5*34;
    for(let c=0;c<3;c++)coat.data[k+c]-=dust;
  }
  pane.putImageData(coat,0,0);
  gold.map=new T.CanvasTexture(glazing);gold.map.colorSpace=T.SRGBColorSpace;gold.map.anisotropy=8;
  // The canopy is a continuous wraparound band. Cross-stations give the
  // brow, sill and gilded visor a common profile all the way to the temples.
  const rim=[[0,4.9,17.2,45],[2.4,4.9,17.6,44.94],[6,.9,19,44.52],[12,-1.9,22.1,42.96],[16,-3.65,23.8,41.24],[18,-4.6,18.3,40.08],[22,-6.7,13.3,36.8],[26,-9.4,5.5,31.74],[28.6,-12.1,-4,26],[30,-14,-9,18]];
  const sections=[...rim.slice(1).reverse().map(([x,...rest])=>[-x,...rest]),...rim];
  const canopy:number[]=[],uv:number[]=[],indices:number[]=[];
  const aperture=new T.CatmullRomCurve3(sections.map(([x,y,,z])=>new T.Vector3(x,y,z)));
  const lower=new T.CatmullRomCurve3(sections.map(([x,,b,z])=>new T.Vector3(.96*x,b,z-1.4)));
  for(let i=0;i<=144;i++){
    const a=aperture.getPoint(i/144),b=lower.getPoint(i/144);
    for(let j=0;j<=20;j++){
      const t=j/20,k=i*21+j;
      const p=a.clone().lerp(b,t);
      // Gentle convexity across the full width without a pinched reflection
      // at the V cut: use the height in helmet space rather than UV height.
      p.z+=.82-.0048*(p.y-7)**2+.0019*p.x*(p.y-7)*Math.sin(p.x*.204)+.105*Math.sin(.32*p.x+.091*p.y);
      canopy.push(...p.toArray());uv.push(.5+p.x/60,1-t);
      if(i&&j)indices.push(k-22,k-1,k,k-22,k,k-21);
    }
  }
  const glass=new T.BufferGeometry();glass.setAttribute('position',new T.Float32BufferAttribute(canopy,3));
  glass.setAttribute('uv',new T.Float32BufferAttribute(uv,2));glass.setIndex(indices);glass.computeVertexNormals();put(skull,glass,gold);
  // Folded sections share the exact glass boundary. Split the normals at
  // each bend so the lower shadow line survives at full-body scale.
  function fold(p:T.Object3D,a:Pt[],b:Pt[],finish:T.Material){
    const xyz:number[]=[],coords:number[]=[],ix:number[]=[];
    let length=0;
    for(let i=0;i<a.length;i++){
      if(i)length+=new T.Vector3(...a[i]).distanceTo(new T.Vector3(...a[i-1]));
      xyz.push(...a[i],...b[i]);coords.push(length/64,0,length/64,new T.Vector3(...a[i]).distanceTo(new T.Vector3(...b[i]))/64);
      const k=2*i;if(i)ix.push(k-2,k,k+1,k-2,k+1,k-1);
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(coords,2));geo.setIndex(ix);geo.computeVertexNormals();return put(p,geo,finish);
  }
  const brow=(dy:number,dz:number)=>sections.map(([x,y,,z]):Pt=>[x*(1+dz*.012),y+dy,z+dz]);
  fold(skull,brow(-8,-1),brow(-6,3.8),blue);
  fold(skull,brow(-6,3.8),brow(-5.4,4.4),edge);
  fold(skull,brow(-5.4,4.4),brow(-2,5.2),blue);
  fold(skull,brow(-5.36,4.46),brow(-4.82,4.62),steel);
  fold(skull,brow(-2,5.2),brow(-1,4.9),deep);
  fold(skull,brow(-1,4.9),brow(.2,4.1),iron);
  fold(skull,brow(.2,4.1),brow(.6,-1),seal);
  line(skull,brow(.35,.8),.92,seal);
  const sill=sections.map(([x,,b,z]):Pt=>[x*.96,b,z-1.4]);
  const rimLip=sill.map(([x,y,z]):Pt=>[x*1.03,y+1.48,z+1.35]);
  fold(skull,sill,rimLip,seal);
  fold(skull,rimLip,rimLip.map(([x,y,z])=>[x*1.048,y+3.6,z-.86]),mid);
  line(skull,sill,1.38,seal);
  line(skull,rimLip,.46,edge);
  pair(skull,'Visor surround',(g,s)=>{
    // Longitudinal stations run from the nape to the visor. The stepped
    // centre hatch and the ram-air scoop are apertures in this same skin.
    const roof:Pt[][]=[
      [[0,-28,-31],[3,-28,-31],[7,-28,-31],[11,-28,-31],[15,-27,-30],[18,-26,-29],[20,-25,-28],[22,-24,-27],[24,-23,-26],[25,-21,-25]],
      [[0,-37,-18],[3,-37,-18],[7,-36.7,-18],[11,-36,-18],[15,-35,-18],[18,-34,-18],[21,-32,-18],[23,-31,-18],[25,-28,-18],[27,-25,-18]],
      [[0,-40,-1],[3,-40,-1],[7,-39.5,-1],[11,-38,-1],[15,-36,-1],[18,-34,-1],[22,-33,-1],[25,-31,-1],[27,-29,-1],[29,-25,-1]],
      [[0,-39,11],[3,-39,11],[7,-38,11],[11,-36,11],[14,-34,11],[17,-33,11],[21,-32,10],[25,-31,9],[27.5,-29,8],[30,-24,7]],
      [[0,-36,20],[3,-36,20],[7,-36,20],[11,-35,19],[14,-32,18],[17.5,-27,26],[21,-28,24],[25,-29,19],[27.5,-29,15],[30.5,-24,13]],
      [[0,-32.5,29],[3,-32.5,29],[7,-32.5,28.5],[10,-32.5,28],[12.8,-33,24],[17.5,-24,32],[22,-25,28],[26,-25.5,24],[29,-25,19],[31,-23,16]],
      [[0,-18,44],[3,-18,44],[7,-18.5,43],[12,-19,41],[15,-20,39],[19,-19,36],[22,-19.5,34],[26,-20.5,30],[29,-22,24],[31,-22,19]],
      brow(-6,3.8).slice(rim.length-1)
    ];
    const skin=new T.BufferGeometry(),indices:number[]=[],tex:number[]=[];
    roof.forEach((row,j)=>row.forEach(([x,y,z],i)=>{
      tex.push((x+.12*z)/62,(z+y*.84)/96);
      if(!j||!i)return;
      if((j===4||j===5)&&i>=2&&i<=4)return;
      if((j===5||j===6)&&i>=6&&i<=8)return;
      const k=j*row.length+i;
      indices.push(k-11,k-10,k,k-11,k,k-1);
    }));
    skin.setAttribute('position',new T.Float32BufferAttribute(roof.flat(2),3));
    skin.setAttribute('uv',new T.Float32BufferAttribute(tex,2));skin.setIndex(indices);skin.computeVertexNormals();put(g,skin,mid);
    const border=roof.map(row=>row[9]);
    const eave=border.map(([x,,z]):Pt=>[Math.min(32,x+3),-13,z]);
    fold(g,border,eave,mid);
    fold(g,eave,eave.map(([x,y,z])=>[x-5,y+1.4,z]),iron);
    line(g,eave,.46,edge);
    fold(g,roof[0],roof[0].map(([x,y,z])=>[x,y+12,z-4]),deep);
    // The two slots have different depths. Carry the steel all the way
    // around their inner walls to keep them closed at grazing angles.
    function recess(j:number,i:number,depth:Pt){
      const rows=roof.slice(j,j+3).map(row=>row.slice(i,i+4));
      const inside=rows.map(row=>row.map(([x,y,z]):Pt=>[x+depth[0],y+depth[1],z+depth[2]]));
      const loop=(r:Pt[][])=>[...r[0],r[1][3],...r[2].slice().reverse(),r[1][0],r[0][0]];
      const rim=loop(rows),floor=loop(inside);
      fold(g,rim,floor,iron);
      fold(g,inside[0],inside[1],i===1?blue:seal);fold(g,inside[1],inside[2],i===1?blue:seal);
      return rows;
    }
    const hatch=recess(3,1,[0,1.58,-1.35]);
    const hatchRim=[hatch[0][3],hatch[1][3],...hatch[2].slice().reverse()];
    fold(g,hatchRim,hatchRim.map(([x,y,z],i)=>[x+(i<2?.64:0),y+(i>=2?.62:0),z+.39]),edge);
    const tab:Pt[]=[[4,-40.8,12],[7,-40.1,12],[11,-38.3,12],[14.8,-35.6,12]];
    const seat:Pt[]=[[4,-39.8,0],[7,-39.5,0],[12,-38,0],[15.3,-36,0]];
    const ledge:Pt[]=[[4,-39.6,14],[7,-38.7,14],[11,-36.7,14],[14.8,-34.2,14]];
    fold(g,seat,tab,blue);fold(g,tab,ledge,edge);
    fold(g,ledge,hatch[0],iron);
    for(const k of [0,3])fold(g,[seat[k],tab[k],ledge[k]],[seat[k],hatch[0][k],hatch[0][k]],iron);
    const vent=recess(4,5,[-2,3.7,-4.4]);
    fold(g,roof[3].slice(5,9),vent[0].map(([x,y,z])=>[x,y-.84,z+.82]),blue);
    fold(g,vent[0].map(([x,y,z])=>[x,y-.84,z+.82]),vent[0],edge);
    for(let j=0;j<7;j++){
      const t=(j+.5)/7;
      const louvre=vent[0].map((a,i):Pt=>new T.Vector3(...a).lerp(new T.Vector3(...vent[2][i]),t).add(new T.Vector3(-1.6,2.9,-3.22)).toArray());
      fold(g,louvre,louvre.map(([x,y,z])=>[x+.25,y+.4,z+.51]),seal);
    }
    const spine=roof.slice(1).map(row=>row[0]);
    const flank=(w:number,h:number)=>spine.map(([,y,z],i):Pt=>[w,y-h*Math.cos(i*.267),z+h*Math.sin(i*.267)]);
    fold(g,flank(3.35,-.4),flank(2.8,.86),edge);
    fold(g,flank(2.8,.86).slice(2),flank(0,1.04).slice(2),red);
    fold(g,flank(2.8,.86).slice(0,3),flank(0,1.04).slice(0,3),edge);
    plate(g,[[-14,30,32,18,1,1,-17],[1,28,33,26,2,1,-4],[13,23,32,34,8,2,10],[22,18,31,40,13,1,20],[27,16,28,40,15,1,24],[36,14,22,34,15,1,32]],blue,true,.76);
    plate(g,[[22,18,30,40,14,1,19],[27,16,28,40,15,1,24],[36,14,22,34,15,1,32],[40,11,17,29,17,1,37]],mid,true,.55);
    line(g,[[30,-14,20],[29,3,25],[23,15,35],[16.5,24,40],[16,32,38],[12,39,33]],.72,iron);
    line(g,[[30,-13,17],[30,-15,1],[29,-13,-15],[25,-11,-28]],1.76,iron);
    const ear=group(g,'Telemetry array',[31,-4,-5]);ear.rotation.y=Math.PI/2;
    blank(ear,[[-19,0],[-11,-4],[-7,-2],[-5,7],[-10,14],[-15,13],[-19,9]],2.1,4,mid,[],.41);
    for(let i=0;i<3;i++)box(ear,[-13,2.7+i*2.4,2.2],[7,1.2,.8],iron,.18);
    for(const [x,y,z] of [[22,13.2,36.6],[17,21,41]]){
      const clip=group(g,'Visor retainer',[x,y,z]);clip.rotation.set(.22,.58,.58);
      box(clip,[0,0,0],[2.2,3.7,1.3],iron,.35);bolt(clip,[0,0,.65],.49);
    }
    for(let i=0;i<4;i++)box(ear,[9,-6+i*3,1],[14,1.6,2],iron,.42);
    for(let i=0;i<3;i++)box(ear,[-11+i*3,-12,1],[1.9,1,1],s>0?signal:green,.26);
    for(let i=0;i<3;i++)box(g,[27+i*.74,-18,17-i*2],[1.2,1.2,2],s>0?signal:green,.25);
    plate(g,[[4,28,32,14,5,2],[19,24,33,23,5,2],[35,16,29,28,9,3],[42,13,24,30,12,1]],mid);
    line(g,[[30,-15,-14],[31,-12,0],[30,-12,17]],1.2,seal);
    fold(g,[[31,-21,22],[31,-13,18],[31,-10,17]],[[30,-21,9],[32,-13,2],[31,-9,3]],mid);
    const cheekLip:Pt[]=[[28,-9,28],[26,5,32],[22,14,37],[17,22,40],[17,30,39],[14,37,35]];
    const cheekRidge:Pt[]=[[32,-10,17],[33,3,20],[31,15,27],[26,25,31],[24,31,29],[19,37,28]];
    fold(g,cheekLip,cheekRidge,blue);
    fold(g,cheekRidge,[[32,-10,7],[33,3,8],[32,15,9],[29,24,8],[25,31,8],[18,36,10]],mid);
    line(g,cheekRidge,.34,edge);
    for(let j=0;j<3;j++)beam(g,[26+j,12-j*1.5,33-j*1.8],[29+j,15-j*1.5,30-j*1.8],.33,iron);
    box(g,[27,-6,19],[1,1.6,5],s>0?green:signal,.32);
    const jaw=plate(g,[[18.2,0,15.6,45,39,.34,26.5],[22,0,16,47,40,.44,28],[35,0,15,45,38,.46,34],[43,0,12,36,33,.18,39]],blue,true,.62);
    for(let i=0;i<3;i++){
      const v=.437+i*.099;
      fold(g,[jaw(v,.36),jaw(v-.084,.84)],[jaw(v+.041,.36),jaw(v-.043,.84)],seal).position.z=.49;
      beam(g,jaw(v+.041,.36),jaw(v-.043,.84),.21,edge);
    }
  });
  const pilot=group(skull,'Centre marker',[0,-17.5,44.8]);pilot.rotation.x=.47;
  drum(pilot,[0,0,0],2.43,2.3,iron);drum(pilot,[0,0,1.36],1.67,.8,led);
  plate(skull,[[18.5,-1.2,1.2,45,45,.34],[22,-1.1,1.1,47,47,.63],[35,-.96,.96,45,45,.34],[43,-.5,.5,36,36,.2]],mid,true,.24);
  // The helmet terminates in a male taper. The fixed socket is an annulus,
  // not a solid cylinder. Both use the same raked parting line and axis.
  const socket=group(upper,'Thoracic receiver',[0,80,40]);
  const seatRing=(radius:number,y:number,rake=14)=>Array.from({length:97},(_,i):Pt=>{
    const a=i*tau/96;return [radius*Math.sin(a),y+rake*Math.cos(a),radius*Math.cos(a)];
  });
  function turn(g:T.Group,profile:[number,number,number][],finish:T.Material){
    const rings=profile.map(row=>seatRing(...row));
    for(let i=1;i<rings.length;i++)fold(g,rings[i-1],rings[i],finish);
  }
  turn(pod,[[29,9,5],[36,15,9],[39.6,23,14],[40.8,27,14]],mid);
  turn(pod,[[40.8,27,14],[41.6,28,14],[41.6,31,14],[40.8,32,14]],steel);
  turn(pod,[[40.8,32,14],[35,48,14],[32,52,14],[0,52,0]],iron);
  turn(socket,[[0,54,0],[33,54,14],[36,48,14],[41.8,32,14],[43,30,14],[45.6,30,14],[46.5,27,14]],seal);
  turn(socket,[[46.5,27,14],[47.6,26,14],[49.6,26,14]],edge);
  turn(socket,[[49.6,26,14],[53,28,14],[59,40,16],[67,55,20]],blue);
  turn(socket,[[67,55,20],[71,63,21],[70.5,66,21]],mid);
  for(let i=0;i<12;i++){
    const a=(i+.5)*tau/12;
    const lug=group(socket,'Recessed bayonet catch',[0,14*Math.cos(a),0]);lug.rotation.y=a;
    box(lug,[0,29,44.35],[6,3,2.7],iron,.48);
    beam(lug,[0,28.1,54.2],[0,40+2*Math.cos(a),59.1],.29,deep);
    const pin=group(lug,'Flush catch',[0,33,56.4]);pin.rotation.x=.37;
    bolt(pin,[0,0,0],.97);
  }
  for(const s of [-1,1]){
    const collar=group(chest,'Gorget');collar.scale.x=s;
    const gorget=plate(collar,[[109,48,56,33,26,1,111],[129,40,58,57,43,1,119],[145,29,56,71,57,2,137],[158,9,48,82,70,2,152],[168,27,43,81,77,1,164],[178,36,41,78,76,.5,175]],mid,true,1.34);
    seams(collar,gorget,[.82],[.63,.827]);
    for(let i=0;i<4;i++)bolt(collar,gorget(.25+i*.135,.72),.79);
    const lock=group(collar,'Gorget latch');
    const clasp=plate(lock,[[127,0,13,76,75,0,128],[143,0,10,84,84,.23,144],[153,0,14,89,88,.27,152],[158,0,10,90,89,.14,157]],blue,true,.95);
    const socketWing=plate(collar,[[126,13,39,73,62,1,125],[132,12,40,78,68,1,132],[141,11,43,82,72,1,143],[152,13,42,85,77,1,149]],mid,true,.76,true);
    const lamp=fitting(collar,'Collar floodlight',socketWing,.52,.443);
    box(lamp,[0,0,.3],[19.5,6.3,2.7],deep,.59);
    for(let j=-3;j<=3;j++)box(lamp,[j*2.41,0,1.76],[1.97,3.93,.72],led,.21);
    line(lock,[clasp(0,.28),clasp(.36,.28),clasp(.57,.28),clasp(.77,.64)],.54,iron);
    line(lock,[[13,132,77],[28,130,74],[45,120,63]],1.32,seal);
  }

  // Rear: swept shields above the articulated spine.
  const back=group(upper,'Dorsal bus');back.rotation.y=Math.PI;
  back.scale.z=1.38;
  // Three constant-gauge shields. Each front and back use the same rulings;
  // the narrow edge remains visible from the side, with air behind the lip.
  function shield(g:T.Group,top:Pt[],base:Pt[]){
    const rear=(row:Pt[])=>row.map(([x,y,z]):Pt=>[x,y-1.3,z-4.5]);
    const backTop=rear(top),backBase=rear(base);
    fold(g,top,base,mid);fold(g,backBase,backTop,blue);
    fold(g,top,backTop,edge);fold(g,base,backBase,edge);
    for(const i of [0,top.length-1])fold(g,[top[i],base[i]],[backTop[i],backBase[i]],iron);
    line(g,top,.86,steel);
    const at=(i:number,t:number):Pt=>new T.Vector3(...top[i]).lerp(new T.Vector3(...base[i]),t).toArray();
    for(let i=2;i<top.length-1;i+=2){
      beam(g,top[i],base[i],.37,iron);
      beam(g,backTop[i],backBase[i],.3,mid);
    }
    line(g,top.map((_,i)=>at(i,.36)),.46,iron);
    for(const i of [1,top.length-2])bolt(g,at(i,.37),.88);
  }
  const nape=group(upper,'Forward swept nape shield');
  const arc=Array.from({length:17},(_,i)=>(i-8)/8);
  shield(nape,arc.map(u=>[70*u,5+14*u*u,-20+28*u*u]),arc.map(u=>[46*u,121,-68+26*u*u]));
  const crownBand=arc.slice(3,-3);
  fold(nape,crownBand.map(u=>[70*u,6+14*u*u,-20+28*u*u]),crownBand.map(u=>[69*u,10+14*u*u,-22+28*u*u]),red);
  pair(nape,'Corner marker',g=>{
    const marker=group(g,'Recessed light',[63,22,1]);marker.rotation.set(-.58,-.52,0);
    drum(marker,[0,0,0],2.51,2.5,iron);drum(marker,[0,0,1.4],1.34,.62,led);
  });
  pair(upper,'Swept shoulder shield',g=>{
    const span=Array.from({length:13},(_,i)=>i/12);
    // Keep the leading edge behind the raised deltoid. The root seats on
    // the scapular yoke rather than passing through the shoulder housing.
    const leading=span.map((u):Pt=>[71+114*u,47+8*u+22*u*u,-14-24*u*u]);
    shield(g,leading,span.map(u=>[43+85*u,162-67*u,-86-9*u]));
    const tip=group(g,'Wingtip light',leading.at(-1)!);
    box(tip,[-3,0,0],[7,3.1,3.7],deep,.62);
    box(tip,[-3,0,2],[4.8,1.6,1],led,.3);
    beam(g,[49,155,-88],[118,108,-93],5,iron);
    for(let i=0;i<4;i++){
      const shoe=group(g,'Shield anchor',[54+17*i,153-13*i,-86-2*i]);shoe.rotation.set(-.68,.1,-.54);
      blank(shoe,[[-6,-9],[6,-9],[8,6],[6,11],[-6,11],[-8,6]],5,12,deep);
      bolt(shoe,[0,-3,5],1.68);
    }
  });
  hull(back,[[102,28,11,39],[125,41,23,39],[151,39,31,39],[169,31,23,44],[188,18,14,42]],mid,.52);
  plate(back,[[105,-27,27,48,48,4],[121,-37,37,59,59,6],[148,-32,32,68,68,4],[169,-16,16,66,66,4]],blue);
  // A centre keel follows the rake of the thin nape plate. Two conduits
  // descend to a chain of universal joints in the lumbar opening.
  const keel=plate(back,[[31,-6,6,35,35,3],[51,-23,23,42,42,6],[87,-26,26,55,55,9],[121,-21,21,68,68,8],[157,-14,14,70,70,9]],blue,true,1.27);
  seams(back,keel,[.18,.82],[.25,.49,.76]);
  line(back,[keel(.02,.5),keel(.24,.5),keel(.51,.5),keel(.76,.5),keel(.99,.5)],1.5,red);
  for(let i=0;i<7;i++){
    const y=176+i*27,z=66-i*2.45;
    const vertebra=group(back,'Spinal coupling',[0,y,z]);
    drum(vertebra,[0,0,0],12,29,iron,'y',12,9);
    pin(vertebra,[0,8,1],7.7,31);
    for(const k of [-1,1]){
      beam(vertebra,[k*12,-12,7],[k*5,7,11],3.6,i%2?bronze:edge,5);
      beam(vertebra,[k*5,7,11],[k*8,16,5],3.6,iron);
      bolt(vertebra,[k*5,7,14],1.34);
    }
  }
  pair(back,'Scapular yoke',g=>{
    const spar=plate(g,[[57,65,81,17,9,3,62],[86,44,89,33,24,7,81],[123,32,80,58,43,9,113],[156,24,73,70,57,7,146],[195,20,55,68,62,6,179],[207,21,42,63,60,3,201]],mid,true,1.45);
    seams(g,spar,[.19,.84],[.23,.45,.72]);
    const scapula=plate(g,[[109,88,109,45,37,3,116],[141,70,135,57,43,9,145],[175,62,131,64,45,10,171],[212,66,112,58,43,8,197],[239,80,98,48,39,2,229]],blue,true,2);
    seams(g,scapula,[.18,.79],[.38]);
    for(const t of [.27,.33,.58,.67])bolt(g,scapula(t,.64),1.3);
    plate(g,[[174,14,47,59,56,8],[216,13,85,51,43,9],[269,17,62,54,43,7],[288,20,57,51,37,6]],deep);
    line(g,[[10,143,69],[14,164,81],[18,187,79],[17,218,69],[19,252,64]],4.5,seal);
    ram(g,[9,138,74],[14,213,74],5.6);
    for(const y of [161,169,203])drum(g,[11,y,75],6.2,2.2,bronze,'y');
    const vent=group(g,'Recessed bronze vanes',[47,235,61]);vent.rotation.z=.22;
    blank(vent,[[-14,-33],[-8,-39],[9,-39],[15,-28],[13,27],[8,34],[-9,34],[-14,26]],5,16,iron,[[[-9,-26],[-5,-31],[6,-31],[10,-26],[8,24],[4,29],[-8,26]]]);
    box(vent,[0,0,-3],[20,62,6],seal);
    for(let j=0;j<10;j++)box(vent,[0,-26+j*5.6,2],[17,2.6,5],brass,.48).rotation.x=.49;
    beam(g,[120,141,35],[91,223,38],7,steel);
    line(g,[[118,138,43],[111,179,53],[99,213,49],[78,246,41]],3.11,seal);
    for(let i=0;i<3;i++)ram(g,[27+i*11,174,24],[33+i*12,244,42],4.6);
    line(g,[[24,161,51],[25,187,62],[32,226,66],[49,257,57],[38,294,57]],3,seal);
    beam(g,[76,138,30],[142,142,32],11,iron,14);
    for(let j=0;j<4;j++){
      const hanger=group(g,'Dorsal rack',[89+8*j,172-4*j,47]);hanger.rotation.z=-.39;
      drum(hanger,[0,0,0],5.2,38,iron,'y');drum(hanger,[0,13,0],5.8,3,brass,'y');
      bolt(hanger,[0,2,5],1.5);
    }
    line(g,[[48,300,33],[76,259,34],[88,208,36],[111,170,47]],3.6,iron);
    line(g,[[37,318,43],[71,278,34],[90,234,37],[99,197,44]],2,brass);
    ram(g,[84,227,34],[117,174,38],5.7);
  });

  // Set the clasp as one rigid assembly, then solve each elbow for its wrist.
  // Mirroring happens at the arm root, so its local rotation needs the same
  // change of basis as the wrist position.
  const claspFrame=new T.Matrix4().makeRotationFromEuler(new T.Euler(.59,0,-.13,'ZYX'));
  pair(upper,'Arms',(g,s)=>{
    const shoulder:Pt=[191,192,-2];
    // The right palm closes over the left fist above the reactor. The elbows
    // travel forward, not sideways, so both upper arms stay inside the hoods.
    const restElbow:Pt=[216,328,-28],restWrist:Pt=[209,465,79];
    const datum=s<0?new T.Vector3(-49.002,179,178):new T.Vector3(67,157,190);
    const origin=new T.Vector3(...shoulder),joint=new T.Vector3(...restElbow);
    const upperSq=joint.distanceToSquared(origin),lowerSq=joint.distanceToSquared(new T.Vector3(...restWrist));
    const firingElbow=origin.clone().addScaledVector((s<0?new T.Vector3(88,104,-46):new T.Vector3(51,128,-29)).normalize(),Math.sqrt(upperSq));
    const aim=(s<0?new T.Vector3(-.041,.487,.89):new T.Vector3(.176,.482,.86)).normalize();
    const wrist:Pt=clasped?datum.sub(new T.Vector3(6,165,188)).applyMatrix4(claspFrame)
      .add(new T.Vector3(2,161,194)).multiply(new T.Vector3(s,1,1)).toArray():firingElbow.clone().addScaledVector(aim,Math.sqrt(lowerSq)).toArray();
    function elbowAtReach():Pt{
      const axis=new T.Vector3(...wrist).sub(origin),reach=axis.length();axis.normalize();
      const along=(upperSq-lowerSq+reach*reach)/(2*reach);
      const bend=new T.Vector3(0,s<0?-.034:-.064,1).projectOnPlane(axis).normalize();
      return origin.addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(upperSq-along*along)).toArray();
    }
    const elbow:Pt=clasped?elbowAtReach():firingElbow.toArray();
    pin(g,shoulder,29,63);
    const {g:bicep,length:len}=strut(g,shoulder,elbow,'Humerus');
    bicep.scale.set(1.14,1,1.29);
    hull(bicep,[[1,25,21],[37,24,20],[len-25,15,14],[len,15,12]],seal);
    for(const k of [-1,1]){
      ram(bicep,[k*21,30,24],[k*14,len-5,17],6);
      line(bicep,[[k*19,18,-19],[k*27,67,-30],[k*19,len-21,-25],[k*14,len,-15]],4,seal);
    }
    hull(bicep,[[37,21,22],[52,27,23],[79,26,22],[len-38,15,15]],iron,.56);
    // A two-piece sliding sleeve, open over the forward piston rods.
    const sleeve=plate(bicep,[[30,-21,21,15,15,15],[41,-29,29,14,14,19],[60,-30,30,14,14,21],[70,-28,28,15,15,21]],blue,true,1.16,true);
    seams(bicep,sleeve,[.19,.81],[.31]);
    const cuffSkin=plate(bicep,[[71,-28,28,15,15,20],[77,-29,29,15,15,21],[89,-26,26,13,13,20],[94,-18,18,16,16,15]],mid,true,1.25,true);
    seams(bicep,cuffSkin,[.19,.81],[]);
    for(const u of [.13,.87]){
      bolt(bicep,cuffSkin(.44,u),.91);
      bolt(bicep,sleeve(.67,u),.97);
    }
    const seam=Array.from({length:25},(_,i)=>i/24);
    fold(bicep,seam.map(u=>sleeve(1,u)),seam.map(u=>cuffSkin(.08,u)),seal);
    for(const k of [-1,1]){
      beam(bicep,[k*9,14,22],[k*12,46,24],4.2,iron);
      beam(bicep,[k*12,21,22],[k*12,39,24],2.2,steel);
    }
    for(const k of [-1,1]){
      const face=group(bicep,'Armature side plate');face.scale.x=k;
      plate(face,[[42,23,26,25,6,2,37],[54,26,35,31,7,1,46],[71,26,35,30,4,2,66],[78,18,28,27,5,2,88]],blue);
      ram(face,[9,86,18],[11,len-5,16],4.1);
      beam(face,[6,81,23],[8,len-12,23],1.54,brass);
      for(let i=0;i<5;i++)box(face,[13,99+i*4,19],[6,2,8],edge,.28);
    }
    for(const k of [-1,1]){
      ram(bicep,[k*24,44,-24],[k*17,len-8,-23],5.5);
      line(bicep,[[k*28,46,3],[k*33,71,2],[k*27,len-23,5],[k*20,len-8,8]],2.2,seal);
      box(bicep,[k*17,len-14,7],[6,31,19],iron,1.5).rotation.x=.228;
      bolt(bicep,[k*17,len-20,19],1.84);
    }
    const capRear=group(bicep,'Actuator backing');capRear.rotation.y=Math.PI;
    const cuffArm=plate(capRear,[[36,-26,24,14,15,13],[43,-34,31,13,16,20],[54,-36,34,12,16,21],[60,-36,34,12,16,19],[69,-35,34,13,15,21],[85,-31,28,12,15,18,78]],blue,true,1.34,true);
    seams(capRear,cuffArm,[.17],[.49,.62]);
    for(const k of [-1,1]){
      beam(capRear,[k*11,71,24],[k*9,len-17,19],4.2,bronze);
      line(capRear,[[k*18,66,20],[k*16,93,26],[k*7,len-11,23]],2.15,seal);
    }
    const hinge=group(g,'Elbow pivot',elbow);
    if(clasped){
      const u=new T.Vector3(...shoulder).sub(hinge.position),v=new T.Vector3(...wrist).sub(hinge.position);
      hinge.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),u.cross(v).normalize());
    }
    ribbed(hinge,[0,0,0],25,51);
    const trunnion=group(hinge,'Elbow locking sleeve');trunnion.rotation.y=Math.PI/2;
    drum(trunnion,[0,0,30],18,6,deep,'z',24);
    hoop(trunnion,[0,0,33],15.3,1.12,edge);
    drum(trunnion,[0,0,33],12,3,iron,'z',16);
    drum(trunnion,[0,0,35],8.4,2,steel,'z',8);
    drum(trunnion,[0,0,36],5.5,1.5,seal,'z',6);
    for(let j=0;j<12;j++){
      const keeper=group(trunnion,'Elbow locking dog');keeper.rotation.z=tau*j/12;
      box(keeper,[0,19,28],[4.6,6,7],j===2?brass:iron,.57);
      bolt(keeper,[0,19,31.6],.94);
    }
    const cylinder=group(bicep,'Elbow actuator shroud',[27,len-39,1]);cylinder.rotation.y=Math.PI/2;
    blank(cylinder,[[-14,-21],[11,-21],[18,-12],[15,10],[7,18],[-12,13]],4,9,deep,slots(-9,-14,19,5),.5);
    for(const x of [-8,8])bolt(cylinder,[x,10,4],1.07);
    drum(cylinder,[0,10,4.3],1.52,1,green);
    // Shoulder armour returns over the arm bearing, not a floating cap.
    const cap=group(g,'Shoulder hood');
    if(!clasped){
      // Lift the outboard rim away from the biceps as the upper arms spread.
      cap.rotation.z=s<0?-.213:-.091;
      const pivot=new T.Vector3(137,137,0);
      cap.position.copy(pivot).applyQuaternion(cap.quaternion).negate().add(pivot);
    }
    hull(cap,[[128,33,25,0,166],[141,46,31,0,170],[148,47,28,-4,173],[154,35,17,-12,184],[161,29,11,-16,190]],deep,.64);
    // The rear saddle stays on the axle. Only the numbered apron rolls
    // forward over the humerus. Both positions use the same stamped panel.
    const skirt=group(cap,'Deltoid blast shield');
    if(clasped){
      skirt.rotation.x=1.54;
      skirt.position.set(0,151,54).applyQuaternion(skirt.quaternion).negate().add(new T.Vector3(0,113,27));
    }
    const fascia=plate(skirt,[[118,126,206,14,9,2,121],[120,126,212,27,19,4,123],[126,128,216,41,31,5,129],[136,132,219,49,36,5,139],[145,136,221,53,38,6,148],[151,141,222,54,39,6,153]],blue,true,.83,true);
    seams(skirt,fascia,[.32,.83],[.86]);
    const grid=Array.from({length:21},(_,i)=>i/20);
    fold(skirt,grid.map(u=>fascia(.33,u)),grid.map(u=>fascia(.41,u)),red).position.z=.65;
    fold(skirt,grid.map(t=>fascia(.41+.59*t,.17+.045*t)),grid.map(t=>fascia(.41+.59*t,.219+.041*t)),ivory).position.z=.6;
    const bib=plate(skirt,[[151,141,222,54,39,6,153],[156,146,224,55,39,6,157],[165,161,228,56,38,6,167],[181,174,232,55,36,6,182],[202,187,234,52,33,5,201],[210,195,231,49,32,4,210]],blue,true,.93,true);
    skirt.updateMatrix();
    const seat=(t:number,u:number):Pt=>new T.Vector3(...fascia(t,u)).applyMatrix4(skirt.matrix).toArray();
    const inboard=grid.map(t=>seat(t,0));
    fold(cap,inboard,inboard.map(([x,y,z])=>[x+3,y+5,z-10]),deep);
    const apronRail=grid.map(u=>seat(clasped?.67:0,u));
    const ridge=grid.map((u):Pt=>[125+83*u,117+5*u,-13]);
    fold(cap,ridge,apronRail,blue);
    line(cap,ridge,.67,edge);
    for(const u of [.16,.84])line(cap,[ridge[Math.round(20*u)],seat(clasped?.67:0,u)],.54,iron);
    for(const u of [.24,.71]){
      const [x,y,z]=seat(.69,u);
      ram(cap,[144+60*u,150,-2],[x,y+(clasped?8:0),z-(clasped?0:8)],3.6);
    }
    seams(skirt,bib,[.71,.84],[.21]);
    const edgeLoop=grid.map(t=>bib(t,0)).concat(grid.slice(1).map(u=>bib(1,u)));
    fold(skirt,edgeLoop,edgeLoop.map(([x,y,z])=>[x+1,y+1,z-6]),deep);
    line(skirt,edgeLoop,1.02,iron);
    const lip=grid.map(t=>bib(t,1));
    fold(skirt,lip,lip.map(([x,y,z])=>[x+4,y,z-5]),red);
    fold(skirt,lip.map(([x,y,z])=>[x+4,y,z-5]),lip.map(([x,y,z])=>[x+4,y,z-(clasped?9:19)]),mid);
    for(const t of [.28,.51,.85])bolt(skirt,bib(t,.91),.91);
    for(let i=0;i<4;i++)beam(skirt,bib(.29+i*.024,.18),bib(.32+i*.024,.23),.78,pistonGold);
    transfer(skirt,'34',(t,u)=>{
      const x=178+u*48,v=.266+t*.435;
      return bib(v,(x-bib(v,0)[0])/(bib(v,1)[0]-bib(v,0)[0]));
    },.5,.5,1.14,.97,s);
    transfer(skirt,'PPDC',fascia,.69,.59,.16,.135,s);
    for(let i=0;i<4;i++){
      ram(cap,[128+i*5,145,16],[142+i*4,168,26],3.6);
      beam(cap,[137+i*4,177,18],[142+i*4,168,26],2.5,steel);
    }
    const hoodSide=group(cap,'Recessed shoulder journal',[215,clasped?145:151,clasped?-16:-3]);hoodSide.rotation.y=Math.PI/2;
    drum(hoodSide,[0,0,0],17,20,seal);
    for(let i=0;i<4;i++)drum(hoodSide,[0,0,1+3*i],17.2-i*.41,1.71,i===2?brass:iron);
    drum(hoodSide,[0,0,10],13,3,bronze,'z',24);
    hoop(hoodSide,[0,0,12],11,.95,edge);
    drum(hoodSide,[0,0,12],9,1.8,deep);drum(hoodSide,[0,0,13],5,1,iron,'z',8);
    for(let j=0;j<8;j++)bolt(hoodSide,[7.5*Math.cos(j*tau/8),7.5*Math.sin(j*tau/8),13],.63);
    for(let j=0;j<3;j++){
      const a=j*2.7;
      line(hoodSide,[[-19,-9+a,5],[-14,-18+a,5],[0,-21+a,4],[15,-16+a,3],[22,2+a,0]],1.26,j===1?brass:seal);
    }
    const shoulderBack=group(cap,'Shoulder return');shoulderBack.scale.z=-1;
    const rearShell=plate(shoulderBack,[[117,125,208,13,13,0,122],[124,121,211,38,30,5,129],[144,117,218,49,36,8],[171,132,224,58,41,10],[191,163,227,54,43,7],[202,181,222,51,44,6]],blue,true,1.04,true);
    seams(shoulderBack,rearShell,[.37,.755],[.459]);
    line(shoulderBack,grid.map(t=>rearShell(t,.91)),1.3,red);
    for(const v of [.21,.28,.35])line(shoulderBack,[rearShell(v,.69),rearShell(v,.75),rearShell(v,.81)],.74,ivory);
    for(const u of [.21,.51,.79])bolt(shoulderBack,rearShell(.334,u),1.2);
    const cowl=grid.map(t=>seat(t,1));
    fold(cap,cowl,cowl.map(([x,y,z])=>[x+3,y+4,z-9]),red);
    fold(cap,grid.map(t=>rearShell(t,1)).map(([x,y,z])=>[x,y,-z]),grid.map(t=>[214+12*t,131+71*t,-17]),mid);
    const {g:arm,length:l}=strut(g,elbow,wrist,'Gauntlet');
    if(mountCannon){
      const across=new T.Vector3(aim.z,0,-aim.x).normalize();
      arm.setRotationFromMatrix(new T.Matrix4().makeBasis(across,aim,across.clone().cross(aim)));
      const gun=group(arm,'Plasma caster',[0,l,0]);gun.rotation.x=-Math.PI/2;
      gun.scale.set(1.145,1.145,1);
      mountCannon(gun,l,s);
      emitters.push(gun.localToWorld(new T.Vector3(0,0,76)));
      if(s<0)targets.电击炮=gun.localToWorld(new T.Vector3(0,0,31));
      else targets.前臂=gun.localToWorld(new T.Vector3(0,0,-41));
      return;
    }
    arm.scale.set(.986,1,1.09);
    hull(arm,[[9,13,14],[26,18,17],[l-23,19,17],[l-7,17,14]],seal,.56);
    for(const k of [-1,1])ram(arm,[k*16,14,-16],[k*16,l-16,-17],5);
    for(const k of [-1,1]){
      ram(arm,[k*18,13,15],[k*17,l-8,15],6.2);
      const clevis=group(arm,'Wrist actuator cap',[k*23,l-8,15]);
      clevis.rotation.y=k*Math.PI/2;
      drum(clevis,[0,0,.35],5.5,1.2,edge,'z',16);
      hoop(clevis,[0,0,.97],4.36,.48,seal);
      drum(clevis,[0,0,1.1],2.87,1,iron,'z',8);
      drum(clevis,[0,0,1.63],1.55,.36,brass,'z',6);
      beam(arm,[k*7,13,19],[k*7,l-9,19],3.2,edge);
      for(const y of [36,86,l-38])box(arm,[k*16,y,5],[15,5,30],iron,.6);
    }
    // A swept ridge continues from the elbow fin to the wrist. The lower
    // margin turns in under the shell, leaving the flexor stack in view.
    const brace=group(arm,'Folded radial shield');
    brace.scale.x=-1;
    const web=plate(brace,[[33,-18,29,30,28,7,24],[41,-21,32,32,28,8,34],[77,-11,32,36,26,7,73],[104,-6,30,36,25,7,107],[118,-14,28,34,24,6,120],[128,-23,27,30,23,5,131],[l-22,-21,21,26,17,4,l-10],[l-15,-14,15,21,15,4,l-6]],blue,true,1.4,true);
    const fin=plate(brace,[[10,32,37,23,14,1,3],[24,29,40,28,10,2,22],[34,32,42,28,9,2],[73,32,42,26,6,3],[107,30,37,25,6,2],[131,27,31,23,8,1],[l-10,21,25,17,6,1],[l-6,15,19,15,7,1]],mid,true,1.2,true);
    seams(brace,fin,[.18],[.43,.72]);
    seams(brace,web,[.83],[.28,.535,.78]);
    const path=Array.from({length:33},(_,i)=>i/32);
    const edgePath=path.map(t=>web(t,0));
    const rolledEdge=edgePath.map(([x,y,z]):Pt=>[x-4,y,z-6]);
    fold(brace,edgePath,rolledEdge,red);
    fold(brace,rolledEdge,rolledEdge.map(([x,y,z])=>[x+3,y,z-7]),deep);
    const paintWidth=(t:number)=>.078+.067*Math.sin(Math.PI*t)**2+.135*T.MathUtils.smoothstep(t,.55,.75);
    fold(brace,path.map(t=>web(t,0)),path.map(t=>web(t,paintWidth(t))),red).position.z=.56;
    fold(brace,path.map(u=>web(0,u)),path.map(u=>web(.086,u)),red).position.z=.7;
    line(brace,path.map(t=>web(t,paintWidth(t)+.016)),.7,steel);
    line(brace,path.map(t=>fin(t,.04)),1.12,edge);
    for(const t of [.14,.68,.89])bolt(brace,web(t,.16),1.03);
    for(let i=0;i<3;i++)box(brace,web(.196,.16+i*.049),[1.7,5,1.5],pistonGold,.22).rotation.z=.27;
    const rail=group(brace,'Outboard blade fairing',[24,0,0]);rail.rotation.y=Math.PI/2;
    const blade=plate(rail,[[6,-18,-9,11,10,1],[25,-17,12,15,6,3],[65,-12,24,17,9,4],[102,-9,23,13,10,3],[138,-8,16,6,3,3],[l-12,-6,9,-1,-4,2]],blue,true,1.24,true);
    seams(rail,blade,[.14,.78],[.38,.81]);
    for(const t of [.29,.68])pistonHead(rail,blade(t,.62),3.86);
    const flexor=group(brace,'Exposed flexor bank',[-17,0,0]);flexor.rotation.y=-.72;
    ram(flexor,[-5,40,16],[-4,l-24,17],6);
    for(let j=0;j<5;j++)box(flexor,[-1,83+7*j,21],[22,3.6,7],j===0?bronze:edge,.86).rotation.z=.17;
    plate(flexor,[[45,-24,-15,1,17,4,58],[64,-27,-13,4,22,5],[97,-26,-14,2,24,6],[125,-23,-12,4,20,5],[l-19,-14,-5,2,14,3]],mid,true,1.3,true);
    for(const k of [-1,1]){
      const side=group(arm,'Bracer linkage');side.scale.x=k;
      beam(side,[21,13,13],[28,37,6],4,steel,6);beam(side,[28,37,6],[26,l-28,9],3,iron,5);
      line(side,[[14,3,-14],[25,26,-15],[29,65,-16],[18,l-11,-8]],2,seal);
      for(let j=0;j<3;j++)drum(side,[20+2*j,18+j*4,8],5.5,2,iron,'y',12);
    }
    drum(arm,[0,l-11,0],20,8,steel,'y');drum(arm,[0,l-5,0],19,4,iron,'y');
    const aft=group(arm,'Rear ulna shield');aft.rotation.y=Math.PI;
    plate(aft,[[23,-22,20,26,26,5],[34,-26,26,31,27,7],[l-27,-23,23,24,21,4],[l-13,-17,17,17,17,3]],mid);
    for(const k of [-1,1])ram(aft,[k*19,22,21],[k*20,l-14,23],3.4);
    const backplate=plate(aft,[[33,-19,9,27,29,4],[61,-24,15,28,32,7],[115,-22,11,26,29,5],[148,-15,18,17,18,5]],blue,true,1.22,true);
    seams(aft,backplate,[.23],[.58]);
    fold(aft,path.map(t=>backplate(t,.8)),path.map(t=>backplate(t,.98)),red).position.z=.55;
    // Five-digit hand with individual knuckle hinges. Local +X faces outwards.
    const hand=group(g,'Manipulator',wrist);
    const gripping=s<0;
    hand.rotation.set(0,-Math.PI/2,gripping?1.87:1.46,'ZYX');
    if(gripping)hand.rotateZ(-.6);
    const mirror=new T.Matrix4().makeScale(s,1,1);
    hand.quaternion.premultiply(new T.Quaternion().setFromRotationMatrix(mirror.clone().multiply(claspFrame).multiply(mirror)));
    pin(hand,[0,0,0],16.3,37);
    hand.scale.setScalar(1.14);
    const pad=group(hand,'Palm pad');
    hull(pad,[[0,12,12],[16,14,19,0,1],[32,14,23,0,1],[42,13,24,0,2],[49,9,22,0,4]],seal,.64);
    for(let i=0;i<4;i++){
      const z=(i-1.5)*12;
      box(pad,[-12.4,32,z],[5.2,21,10.8],iron,1.8);
      for(let j=0;j<4;j++)box(pad,[-15,25+4.6*j,z],[1.35,3.3,9.4],seal,.6);
    }
    const cuff=group(hand,'Wrist flange');
    for(let i=0;i<4;i++)drum(cuff,[0,5+i*3,0],16+i,2,i===1?brass:iron,'y',16);
    for(const k of [-1,1]){
      const side=group(hand,'Carpal guard');side.scale.z=k;
      const knuckle=plate(side,[[12,-8,12,14,15,4],[23,-12,17,19,19,5],[40,-9,18,23,23,4],[48,1,14,22,23,3]],mid);
      seams(side,knuckle,[.21],[.68]);
      for(let i=0;i<3;i++)bolt(side,knuckle(.48,.38+i*.17),.91);
    }
    const palm=group(hand,'Metacarpal cover',[16,0,0]);palm.rotation.y=Math.PI/2;
    const gauntlet=plate(palm,[[10,-14,14,-4,-4,6],[20,-21,21,-2,-2,7],[37,-24,24,0,0,5],[44,-22,20,-1,-1,3]],mid,true,.78);
    seams(palm,gauntlet,[.1,.9],[.31]);
    for(let i=0;i<4;i++){
      const u=.165+i*.223;
      const rail=[.39,.52,.66,.84,.95].map(t=>gauntlet(t,u));
      line(palm,rail,1.71,seal);
      line(palm,rail.map(([x,y,z])=>[x,y,z+1.04]),.91,steel);
      const stop=fitting(palm,'Tendon restraint',gauntlet,.8,u);
      box(stop,[0,0,1],[5.75,4.6,3.2],edge,.54);bolt(stop,[0,0,2.46],.8);
    }
    // Both hands use the same three castings, rotating about shared endpoints.
    function digitPin(p:T.Group,at:Pt,r:number,width:number){
      drum(p,at,r,width,iron,'z',16);
      for(const k of [-1,1]){
        const cheek=group(p,'Pivot cap',at);cheek.scale.z=k;
        drum(cheek,[0,0,width*.5],r*.8,.52,seal,'z',16);
        drum(cheek,[0,0,width*.5+.29],r*.58,.38,edge,'z',12);
        drum(cheek,[0,0,width*.5+.53],r*.32,.27,brass,'z',6);
      }
    }
    function phalanx(p:T.Group,len:number,j:number){
      const width=[5.27,5.04,4.77][j];
      hull(p,[[.3,4.1,width-.4],[3.5,5.1,width],[len-3,4.7,width-.14],[len,j===2?3.6:4,width-.98]],iron,.52);
      const shell=group(p,'Knuckle shoe');shell.rotation.y=Math.PI/2;
      const w=width-.31;
      const shoe=plate(shell,[[1.1,-w+.8,w-.8,4.7,4.7,.94],[3.3,-w,w,5.63,5.63,1.08],[len-3,-w,w,5.28,5.28,.94],[len-.68,-w+1,w-1,4.24,4.24,.8]],j===0?blue:mid,true,.46);
      for(const u of [.155,.845])line(shell,[shoe(.19,u),shoe(.34,u),shoe(.66,u),shoe(.84,u)],.39,edge);
      if(j===2){
        for(const t of [.44,.59,.74])beam(shell,[-2.44,t*len,6.33],[2.44,t*len,6.33],.36,iron);
      }else{
        box(shell,[0,len*.52,6.34],[3.5,len*.45,.86],seal,.38);
        beam(shell,[0,len*.36,6.88],[0,len*.7,6.88],.61,steel);
        box(shell,[0,len*.35,6.96],[2.6,1.64,1.5],j?iron:bronze,.33);
      }
      box(p,[-4.84,len*.49,0],[2.6,len*.62,width*1.77],seal,.84);
      for(const k of [-1,1])box(p,[-.46,len*.51,k*width],[2.1,len*.45,.49],steel,.21);
    }
    // Absolute angles in each knuckle's flexion plane, little finger first.
    const wrap=[[.41,.4905,.8343],[.41,.5277,.7485],[.45,.5372,.9208],[.49,.5875,1.1176]];
    for(let i=0;i<4;i++){
      const size=[.87,.98,1.03,.97][i];
      const z=(i-1.5)*12;
      const f=group(hand,'Digit '+i,[10,[46,48,49,47.8][i],z]);
      const angles=gripping?wrap[i]:i===0?[1.21,1.98,2.98]:[1.13+i*.026,2.12+i*.027,3.21+i*.026];
      let base:Pt=[0,0,0];
      for(let j=0;j<3;j++){
        const len=[22,16.8,13.8][j]*size;
        const link=group(f,'Link '+j,base);link.rotation.z=angles[j];
        digitPin(link,[0,0,0],j?4.8:6.17,10.34-j*.34);
        phalanx(link,len,j);
        base=[base[0]-len*Math.sin(angles[j]),base[1]+len*Math.cos(angles[j]),0];
      }
    }
    const thumb=group(hand,'Opposing thumb');
    const joints:Pt[]=gripping?[[-8,18,19],[-29,28,20],[-45,21.99,8],[-51,16.57,-9]]:[[-8,18,19],[-26,32,33],[-40,47,26],[-40,51,9]];
    const saddle=group(thumb,'Thenar saddle');
    hull(saddle,[[13,6,6,15,-9],[20,9,9,16,-13],[28,8,10,gripping?14:25,-15],[32,6,7,gripping?11:27,-14]],deep,.66);
    if(gripping){
      box(saddle,[-23,24.5,8],[14,13,22],iron,3);
      for(let i=0;i<4;i++)box(saddle,[-30,20+3*i,8],[2,2.2,19],seal,.6);
    }
    for(let j=0;j<3;j++){
      const {g:link,length}=strut(thumb,joints[j],joints[j+1],'Thenar link');
      link.scale.set(1.23,1,1.24);
      digitPin(link,[0,0,0],j?5.6:6.4,10.3);phalanx(link,length,j);
    }
    if(s>0)targets.前臂=arm.localToWorld(new T.Vector3(0,l*.49,9));
  });

  pair(root,'Locomotion',(leg,s)=>{
    const hip:Pt=[63,425+drop,0];
    const ankle:Pt=clasped?(s<0?[184,877,57]:[178,877,-68]):(s<0?[214,877,-90]:[196,877,102]);
    const toeOut=clasped?(s<0?.18:.49):(s<0?.57:.34);
    // Analytic two-link leg: the knee describes a circle in a plane normal
    // to the hip–ankle axis, so the cylinders never stretch between poses.
    const axis=new T.Vector3(...ankle).sub(new T.Vector3(...hip));
    const reach=axis.length();axis.normalize();
    const bend=new T.Vector3(clasped?(s<0?.28:.64):(s<0?.78:.48),0,1).projectOnPlane(axis).normalize();
    if(reach>458)throw new RangeError('Leg exceeds the available hip-to-ankle travel');
    const knee:Pt=new T.Vector3(...hip).lerp(new T.Vector3(...ankle),.5).addScaledVector(bend,Math.sqrt(229**2-reach**2/4)).toArray();
    const {g:femur,length:l}=strut(leg,hip,knee,'Femur');
    femur.rotateY(toeOut*.72);
    femur.scale.set(1.23,1,1.36);
    const kneeHub=group(leg,'Transverse knee pivot',knee);kneeHub.rotation.y=toeOut*.84;
    pin(leg,hip,27,67);ribbed(kneeHub,[0,0,0],29,75);pin(leg,ankle,23,78);
    hull(femur,[[-6,22,21],[55,22,17],[l-56,30,23],[l,18,15]],seal);
    for(const k of [-1,1]){
      ram(femur,[k*15,6,-18],[k*17,l-13,-21],7);
      beam(femur,[k*28,-9,2],[k*27,74,6],4,steel);
      line(femur,[[k*21,3,-8],[k*31,47,-12],[k*26,97,-19],[k*15,137,-18]],3.3,iron);
    }
    for(const k of [-1,1]){
      const cylinder=group(femur,'Hydraulic quadriceps',[k*11,0,25]);cylinder.rotation.x=.065;
      drum(cylinder,[0,34,0],5.6,58,bronze,'y');
      drum(cylinder,[0,80,0],7.4,62,pistonGold,'y');
      for(const y of [23,39,45,50,95,103])drum(cylinder,[0,y,0],y<30?7:8.2,3,y===45?brass:iron,'y');
      line(femur,[[k*25,-4,14],[k*24,34,12],[k*23,66,14],[k*14,99,25]],2.5,seal);
    }
    pin(femur,[0,11,15],13,54);
    const distributor=group(femur,'Twin cylinder crosshead',[0,11,28]);
    blank(distributor,[[-23,-6],[-15,-13],[15,-13],[23,-6],[21,12],[13,18],[-13,18],[-21,12]],8,17,seal,[],1.1);
    for(const k of [-1,1]){
      pistonHead(distributor,[k*11,2,8],5.7);
      drum(distributor,[k*11,19,-1],8.4,6,bronze,'y',12);
      line(distributor,[[k*16,-5,7],[k*22,-2,8],[k*24,12,5],[k*24,24,-3],[k*20,36,-7]],1.48,seal);
    }
    // The outer thigh hangs from the hip, the long inset apron rides on the
    // cylinders. The split between the two exposes the travelling rod ends.
    hull(femur,[[79,22,18],[107,32,26],[143,33,28],[185,29,23],[209,20,15]],iron,.59);
    const apron=plate(femur,[[92,-11,16,37,40,2,82],[101,-12,21,39,42,4,94],[144,-12,22,40,40,4],[171,-11,20,38,38,4,172],[181,-8,14,36,36,3,180]],blue,true,1.21,true);
    line(femur,[apron(0,0),apron(.3,0),apron(.68,0),apron(.88,0),apron(1,.12),apron(1,.8),apron(.88,1),apron(.66,1),apron(.29,1),apron(0,1)],1.13,seal);
    const inboard=plate(femur,[[67,-31,-16,21,35,3,85],[97,-37,-14,20,34,5,103],[145,-37,-14,19,35,5],[177,-31,-13,19,34,4],[198,-25,-12,16,27,4]],mid);
    seams(femur,inboard,[.22],[.46]);
    const thighFork=plate(femur,[[47,-24,-19,31,34,1,49],[55,-34,-17,26,38,2,61],[72,-41,-15,23,39,3,86],[87,-42,-4,22,42,2,98],[97,-41,-2,23,41,2,110]],blue,true,1.17);
    seams(femur,thighFork,[.23],[]);
    plate(femur,[[81,-41,-29,22,32,1,95],[128,-40,-29,23,32,1,130],[145,-37,-28,20,33,1]],blue);
    plate(femur,[[148,-37,-13,21,36,5],[153,-36,-13,21,36,5]],red,true,.3);
    plate(femur,[[154,-36,-13,21,36,5],[157,-36,-13,21,36,5]],ivory,true,.25);
    const patella=plate(femur,[[168,-9,29,32,25,4],[181,-10,27,36,25,4],[206,-8,19,30,20,4],[215,-6,13,27,21,2]],mid);
    seams(femur,patella,[.28],[.44]);
    for(let j=0;j<3;j++)bolt(femur,patella(.77,.38+.19*j),.85);
    for(const k of [-1,1]){
      const rail=group(femur,'Thigh clevis');rail.scale.x=k;
      ram(rail,[20,17,-13],[28,86,-18],5.4);
      line(rail,[[23,12,8],[30,33,14],[32,63,18],[26,94,27]],2.71,seal);
      pistonHead(rail,[22,43,21],5);
      box(rail,[30,19,2],[6,46,27],iron,2).rotation.z=.142;
      ram(rail,[12,176,19],[17,l-9,12],4.7);
      ram(rail,[31,69,17],[30,184,11],5.2);
      if(k>0){
        const shell=plate(rail,[[-39,22,25,3,-6,1,-35],[-8,25,41,26,0,4,1],[37,24,45,33,1,5,39],[70,20,44,38,4,6,61],[85,16,44,42,4,6,70],[112,23,43,41,3,7,106],[166,21,39,37,3,7,166],[207,12,30,30,3,6,192]],blue,true,1.4,true);
        seams(rail,shell,[.65],[.29,.6,.88]);
        for(const v of [.16,.43,.61,.87])bolt(rail,shell(v,.74),.91);
        const arc=Array.from({length:25},(_,i)=>i/24);
        const arcLine=(offset:number)=>arc.map(u=>shell(.58-.162*Math.sqrt(u)+offset,u));
        fold(rail,arcLine(-.033),arcLine(0),red).position.z=.86;
        fold(rail,arcLine(0),arcLine(.013),ivory).position.z=.87;
        const reveal=arc.map(t=>shell(.18+.39*t,0));
        fold(rail,reveal,reveal.map(([x,y,z])=>[x-1,y,z-9]),deep);
        line(rail,reveal,.79,edge);
      }
    }
    const flank=group(femur,'External saddle',[26,0,0]);flank.rotation.y=Math.PI/2;
    blank(flank,[[-16,46],[-6,13],[9,17],[26,75],[26,149],[8,190],[-10,175],[-21,126]],16,10,mid);
    pistonHead(flank,[0,48,17],11);
    blank(flank,[[-12,69],[14,61],[21,129],[8,171],[-10,167],[-17,124]],18,5,blue);
    for(let j=0;j<2;j++)box(flank,[-18,103+j*6,18.4],[9,4,1],j?red:ivory,.22).rotation.z=.23;
    fasteners(flank,14,[[-5,48],[13,80],[14,118],[2,161]]);
    const rear=group(femur,'Thigh return');rear.rotation.y=Math.PI;
    // The rear shell forks around an open service well. Its two returns
    // meet the rolled lower skin at the same stations, leaving the rods visible.
    const aft=plate(rear,[[94,-39,39,16,16,28],[111,-41,41,15,15,30],[142,-39,39,14,14,30],[174,-32,32,14,14,23],[192,-23,23,14,14,14],[196,-18,18,14,14,12]],blue,true,1.42,true);
    seams(rear,aft,[.14,.86],[.51,.84]);
    const well:Pt[]=[];
    for(const k of [-1,1]){
      const skirt=group(rear,'Femoral return');skirt.scale.x=k;
      const wing=plate(skirt,[[-29,19,24,22,7,1,-27],[-8,21,38,31,9,4,1],[23,22,43,36,10,5,31],[62,21,42,38,12,6,64],[85,18,40,39,16,4,84],[94,12,39,41,16,4]],blue,true,1.3,true);
      seams(skirt,wing,[.72],[.41,.68]);
      const edgeLine=Array.from({length:21},(_,i)=>wing(i/20,0));
      fold(skirt,edgeLine,edgeLine.map(([x,y,z])=>[x-1,y,z-7]),deep);
      line(skirt,edgeLine,1.2,iron);
      const outer=Array.from({length:21},(_,i)=>wing(i/20,1));
      fold(skirt,outer,outer.map(([x,y])=>[x-2,y,-3]),mid);
      well.push([k*12,94,41]);
    }
    line(rear,[well[0],[-8,98,43],[0,99,44],[8,98,43],well[1]],1.32,iron);
    plate(rear,[[69,-15,15,32,32,3],[74,-17,17,34,34,4],[92,-13,13,38,38,4],[97,-9,9,39,39,3]],mid,true,1.06);
    for(const k of [-1,1]){
      ram(rear,[k*24,l-69,22],[k*21,l-10,18],4.4);
      beam(rear,[k*13,l-41,20],[k*13,l-12,25],3.7,steel);
      line(rear,[[k*13,l-55,27],[k*12,l-35,32],[k*9,l-19,33],[k*7,l-8,25]],2,seal);
    }
    for(const k of [-1,1]){
      ram(rear,[k*10,2,21],[k*11,87,31],5.4);
      for(const y of [26,32,38,44])drum(rear,[k*10,y,21+y*.118],6.2,2.6,bronze,'y',16);
      box(rear,[k*16,l-29,19],[12,39,16],iron,2.4).rotation.z=k*.132;
      for(let j=0;j<5;j++)box(rear,[k*13,l-18+j*4,23],[13,1.5,3],steel,.6);
      line(rear,[[k*16,5,22],[k*17,49,29],[k*20,73,29],[k*28,111,24]],2.4,seal);
    }
    for(const k of [-1,1])beam(femur,[k*17,l-69,20],[k*14,l-7,10],6,steel);
    const {g:shin,length:h}=strut(leg,knee,ankle,'Tibia');
    shin.rotateY(toeOut*.91);
    shin.scale.set(1.27,1,1.31);
    const legCentre=leg.localToWorld(new T.Vector3((hip[0]+ankle[0])/2,(hip[1]+markIII.floor)/2,ankle[2]/2));
    if(s<0)targets.腿部=legCentre;else targets.腿部.lerp(legCentre,.5);
    // Two fork cheeks straddle the knee axle. Central travel remains open
    // for the ram while the lower bezel overlaps the upper shin casting.
    for(const k of [-1,1]){
      const fork=group(shin,'Patellar yoke');fork.scale.x=k;
      hull(fork,[[-29,3,7,3,23],[-17,6,17,6,23],[2,8,22,8,24],[25,7,17,13,23],[51,5,12,17,20]],iron,.68);
      drum(fork,[16,0,0],27,4,red,'x');
      drum(fork,[23,0,0],28,8,bronze,'x');
      const wing=plate(fork,[[12,14,26,24,5,2,6],[28,13,33,34,1,2,18],[62,11,36,39,-7,3,55],[91,13,34,36,-8,2,71]],mid,true,1.25);
      seams(fork,wing,[.26],[.62]);
      ram(fork,[9,-23,15],[9,38,26],3.56);
      line(fork,[[12,-20,19],[14,2,23],[13,28,27],[18,54,27]],1.71,seal);
      const valve=group(fork,'Ankle damper',[24,h-9,0]);valve.rotation.y=1.571;
      pin(fork,[24,h-10,2],9,17);
      beam(fork,[24,h-12,2],[28,h-43,-11],5.7,iron);
      line(valve,[[7,-34,3],[12,-18,6],[9,0,4],[4,13,2]],1.55,seal);
    }
    // Two folded knee plates break at the transverse seam. Wrap the hem
    // up at both corners to make a chevron over the exposed damper stops.
    const kneeGuard=plate(shin,[[19,-19,19,26,26,7],[25,-22,22,29,29,8],[57,-25,25,33,33,9],[61,-26,26,33,33,9]],blue,true,1.1);
    seams(shin,kneeGuard,[.285,.715],[]);
    const skirt=plate(shin,[[62,-26,26,33,33,9],[66,-28,28,34,34,10],[87,-34,34,37,37,10],[92,-33,33,37,37,10]],mid,true,1.14);
    seams(shin,skirt,[.285,.715],[.86]);
    for(const k of [-1,1]){
      const lip=group(shin,'Patellar hem');lip.scale.x=k;
      const rim=plate(lip,[[90,0,33,47,37,4,88],[96,0,34,48,36,4,89],[101,0,31,46,35,4,92]],blue,true,.75);
      line(lip,[rim(1,0),rim(1,.42),rim(1,.76),rim(1,1)],.86,iron);
    }
    blank(shin,[[-18,18],[18,18],[20,23],[-20,23]],31,10,iron,[],.6);
    for(const k of [-1,1]){
      bolt(shin,kneeGuard(.29,k<0?.09:.91),1);
      bolt(shin,skirt(.65,k<0?.12:.88),.94);
    }
    hull(shin,[[0,18,18],[38,24,24],[99,33,29],[h-56,31,27],[h-11,18,14]],seal);
    ram(shin,[0,4,-21],[0,86,-26],13);
    for(const y of [27,47,64])drum(shin,[0,y,-21-y*.06],14.8,5,bronze,'y');
    beam(shin,[0,86,-23],[0,201,-17],10,seal,7);
    for(const y of [27,57])pin(shin,[0,y,-22],y===27?12:15,y===27?44:50);
    line(shin,[[-11,14,-30],[-17,33,-33],[-19,72,-33],[-15,108,-31]],2.48,seal);
    for(const k of [-1,1]){
      ram(shin,[k*24,-8,-5],[k*24,83,-23],4.1);
      line(shin,[[k*20,-9,19],[k*15,13,22],[k*13,32,24],[k*22,66,21]],2.2,iron);
    }
    for(const k of [-1,1]){
      beam(shin,[k*17,-6,0],[k*23,46,9],4.5,steel);
      ram(shin,[k*17,7,14],[k*23,115,18],5);
      line(shin,[[k*18,12,-18],[k*25,37,-27],[k*29,88,-17],[k*21,177,-11]],3,iron);
    }
    hull(shin,[[52,21,19],[89,28,26],[131,32,25],[h-39,24,18],[h-21,18,14]],iron,.53);
    // Upper and lower greaves have independent lips around the articulation gap.
    const face=plate(shin,[[111,-17,17,41,41,3],[117,-17,17,43,43,4],[157,-13,13,38,38,4],[193,-12,12,31,31,3],[208,-12,12,30,30,2]],blue,true,1.1,true);
    seams(shin,face,[.13,.87],[.51]);
    blank(shin,[[-16,101],[16,101],[18,110],[-18,110]],41,13,seal);
    for(let j=0;j<6;j++)box(shin,[-12.5+5*j,106,41.5],[3.2,5.2,1],j%2?brass:pistonGold,.15).rotation.z=.35;
    for(const k of [-1,1]){
      const rail=group(shin,'Tibia spur');rail.scale.x=k;
      ram(rail,[18,53,21],[16,156,24],5.32);
      const spur=plate(rail,[[111,16,32,42,13,3,94],[120,16,39,43,1,4,100],[148,14,43,40,-2,4,124],[174,13,39,35,1,4,159],[202,12,28,31,2,2,187],[209,11,24,29,2,2,208]],blue,true,1.15);
      seams(rail,spur,[.45],[.41,.76]);
      const samples=Array.from({length:41},(_,i)=>i/40);
      const stripe=(d:number)=>samples.map(t=>spur(.02+t*.966,.048+d/(spur(t,1)[0]-spur(t,0)[0])));
      fold(rail,stripe(0),stripe(3.1),red).position.z=.77;
      fold(rail,samples.map(u=>spur(.025,.068+.878*u)),samples.map(u=>spur(.116,.068+.878*u)),red).position.z=.79;
      line(rail,stripe(3.2),.47,edge);
      const side=group(rail,'Calf stay',[25,0,0]);side.rotation.y=Math.PI/2;
      const guard=plate(side,[[25,-13,1,5,4,1,38],[45,-18,11,9,6,2,59],[72,-21,14,10,8,2,82],[87,-16,11,9,8,1,91]],blue,true,1.16);
      seams(side,guard,[.19],[.5,.69]);
      const calf=plate(side,[[93,-17,12,7,6,2,90],[119,-9,30,17,9,3,106],[146,-7,25,16,10,4,128],[163,-6,14,12,9,4,147],[190,-6,9,3,1,2,167],[206,-6,6,-1,-3,2,192]],blue,true,1.3,true);
      seams(side,calf,[.2],[.36]);
      ram(side,[13,76,1],[19,158,2],3.7);
      for(const y of [76,158])pistonHead(side,[y===76?13:19,y,5],4.4);
    }
    const duct=group(shin,'Achilles drive');duct.rotation.y=Math.PI;
    drum(duct,[0,88,39],18,17,bronze);drum(duct,[0,88,48],15,4,iron);
    hoop(duct,[0,88,51],10,1.8,brass);drum(duct,[0,88,51],8,2,seal,'z',12);
    const shroud=plate(duct,[[101,-19,19,34,34,9],[112,-18,18,39,39,9],[140,-13,13,35,35,7],[151,-11,11,32,32,6]],blue,true,1.27);
    seams(duct,shroud,[.49],[.34]);
    const chevron=Array.from({length:25},(_,i)=>shroud(.074+.124*(1-Math.abs(i/12-1)),i/24));
    fold(duct,chevron,chevron.map(([x,y,z])=>[x,y+4.5,z+2]),red).position.z=.86;
    const stirrup=plate(duct,[[194,-19,19,35,35,8],[202,-22,22,36,36,8],[212,-18,18,32,32,8],[218,-15,15,26,26,6]],blue,true,1.36);
    seams(duct,stirrup,[.2,.8],[.37]);
    for(const k of [-1,1]){
      const f=group(duct,'Heat shield');f.scale.x=k;
      const baffle=plate(f,[[83,32,35,12,8,1],[101,24,40,27,4,6],[135,24,43,26,1,6],[191,19,29,15,5,5]],blue);
      seams(f,baffle,[.57,.81],[.49,.76]);
      ram(f,[22,94,32],[18,190,32],4.1);
      ram(f,[8,146,31],[8,201,32],5.6);
      for(let j=0;j<10;j++)drum(f,[8,155+4*j,31.5],6.3,1.54,bronze,'y',16);
      ram(f,[19,4,16],[22,95,36],3.1);
      line(f,[[13,7,24],[19,21,36],[17,55,39],[14,81,42],[10,98,46]],1.91,seal);
      line(f,[[21,98,35],[25,135,34],[21,181,31]],1,brass);
    }
    const foot=group(leg,'Split load sole',[ankle[0],978,ankle[2]]);foot.rotation.y=toeOut;foot.scale.set(1.12,1,1.16);
    if(s<0)targets.足弓=foot.localToWorld(new T.Vector3(0,-57,17));
    // Two independent contact patches. Only the ankle bridge crosses the
    // gap, preserving the through-arch even when viewed from underneath.
    const toe=group(foot,'Forefoot rocker',[0,0,65]);
    const spur=group(foot,'Heel spur',[0,0,-42]);
    hull(toe,[[-52,22,10,-16],[-35,32,17,-13],[-23,39,24,-8],[-13,44,36,0],[-6,41,33,-2]],mid,.53);
    hull(spur,[[-61,20,13,10],[-42,32,20,1],[-26,36,22,-1],[-12,35,21,-1],[-6,33,19,-1]],mid,.5);
    for(const [pad,w,d] of [[toe,42,33],[spur,34,20]] as const){
      hull(pad,[[-16,w,d],[-8,w+1,d],[0,w-2,d-1]],seal,.42);
      for(let j=-2;j<=2;j++)box(pad,[j*w*.37,-5,0],[w*.307,10,d*2-.9-j*j*1.5],iron,.8);
    }
    hull(foot,[[-99,17,19],[-78,23,25],[-64,28,30,2],[-51,23,34,4],[-44,19,28,3]],deep,.56);
    pin(foot,[0,-34,53],11.5,86);pin(foot,[0,-34,-40],10.7,74);
    beam(foot,[0,-79,0],[0,-36,54],15,iron,13);
    beam(foot,[0,-77,-4],[0,-35,-42],13,iron);
    for(const k of [-1,1]){
      ram(foot,[k*19,-99,4],[k*22,-44,43],4.3);
      beam(foot,[k*22,-91,-8],[k*25,-48,-38],5,steel);
      const shoe=group(foot,'Toe rocker');shoe.scale.x=k;
      const arch=group(shoe,'Walking beam',[26,0,0]);arch.rotation.y=Math.PI/2;
      blank(arch,[[-66,-27],[-62,-43],[-28,-74],[-12,-92],[10,-95],[44,-52],[50,-31],[38,-22],[25,-27],[10,-46],[-10,-47],[-36,-24],[-51,-21]],6,12,iron,[[[-28,-58],[-10,-78],[5,-78],[24,-52],[13,-55],[-9,-57]]],1.1);
      blank(arch,[[-59,-36],[-54,-45],[-21,-76],[-14,-74],[-34,-48],[-45,-36]],8,5,blue,[],.71);
      blank(arch,[[12,-81],[38,-51],[38,-41],[29,-48],[9,-72]],8,5,mid);
      for(const [x,y] of [[-43,-42],[-32,-54],[31,-55]])bolt(arch,[x,y,8],1.23);
      ram(shoe,[22,-87,6],[31,-39,49],4.1);
      const toeCap=plate(shoe,[[-48,0,25,59,49,2,-45],[-32,0,33,81,64,3,-34],[-21,0,39,94,81,2,-19],[-14,0,42,114,97,1,-15],[-9,0,41,116,99,1,-10]],blue,true,1.04);
      seams(shoe,toeCap,[.74],[.48,.78]);
      const tip=Array.from({length:13},(_,i)=>toeCap(1,i/12));
      fold(shoe,tip,tip.map(([x,y,z])=>[x,y+5,z-3]),iron);
      fold(shoe,tip.map(([x,y,z])=>[x,y+5,z-3]),tip.map(([x])=>[x*.92,-6,93]),seal);
      ram(foot,[k*16,-92,-25],[k*25,-41,-46],5);
      const brace=group(foot,'Ankle knuckle');brace.scale.x=k;
      beam(brace,[31,-29,35],[19,-74,13],4.8,iron);
      pistonHead(brace,[25,-42,55],6.5);
      const cuff=plate(brace,[[-99,17,25,19,9,3,-95],[-81,14,28,30,16,3,-75],[-60,17,36,41,22,5,-56],[-42,26,39,49,29,4,-36]],blue);
      seams(brace,cuff,[.74],[.55]);
      const boot=group(brace,'Heel counter',[26,0,-30]);boot.rotation.y=Math.PI/2;
      const counter=plate(boot,[[-60,-7,3,2,1,1,-58],[-45,-17,20,6,2,3,-39],[-29,-18,30,9,6,4,-24],[-13,-17,33,10,6,3,-12]],blue,true,1.01,true);
      seams(boot,counter,[.66],[.72]);
      const stay=plate(boot,[[-65,-8,-2,1,1,1],[-54,-21,2,6,2,1],[-34,-21,8,8,5,2],[-24,-15,11,9,5,2]],mid,true,.99);
      bolt(boot,stay(.55,.71),1.09);
      plate(brace,[[-65,6,22,41,36,2,-63],[-56,5,29,52,37,2,-57],[-44,11,34,68,46,2,-49],[-37,18,34,70,55,2,-42]],deep);
      line(brace,[[25,-67,24],[31,-49,49],[38,-33,72]],1.27,edge);
      for(let i=0;i<3;i++)box(brace,[42,-10,46+i*17],[6,12,15],i===1?iron:mid,1);
      const tread=group(shoe,'Toe sidewall',[41,-25,73]);tread.rotation.y=Math.PI/2;
      blank(tread,[[-17,4],[-13,-3],[5,-9],[10,-6],[12,3]],2,7,mid,[],.46);
      for(const x of [-9,6])bolt(tread,[x,0,2],1.01);
      for(const x of [-4,-1,2])box(tread,[x,-1,2.4],[1.4,4,.81],x===2?ivory:brass,.18).rotation.z=.32;
    }
    const instep=plate(foot,[[-69,-16,16,42,42,3],[-55,-24,24,51,51,5],[-38,-22,22,71,71,6],[-29,-14,14,79,79,4]],blue,true,1.18);
    seams(foot,instep,[.19,.81],[.46]);
    const instepHem=Array.from({length:25},(_,i)=>instep(1,i/24));
    fold(foot,instepHem,instepHem.map(([x,y,z])=>[x,y+4,z-5]),deep);
    drum(foot,[0,-72,32],12,28,iron,'x');
    for(const k of [-1,1])drum(foot,[k*12,-72,32],12.8,3,edge,'x');
    blank(foot,[[-24,-74],[-23,-92],[-16,-97],[16,-97],[23,-92],[24,-74],[17,-74],[14,-85],[-14,-85],[-17,-74]],33,18,mid);
    const heel=group(foot,'Heel return');heel.rotation.y=Math.PI;
    for(const x of [-16,0,16]){
      box(heel,[x,-21,64],[13,8,7],iron,.7);
      box(heel,[x,-21,67.6],[9,4,2],led,.5);
    }
    plate(heel,[[-68,-15,16,32,32,4],[-56,-22,24,39,39,8],[-24,-31,32,49,49,7],[-17,-22,23,58,58,5]],mid);
    box(heel,[0,-33,56],[19,14,7],iron,3);
    for(let j=0;j<5;j++)box(heel,[(j-2)*6,-12,56],[4,18,6],iron,.8);
    for(const k of [-1,1]){
      line(foot,[[k*24,-32,79],[k*36,-37,46],[k*34,-57,11],[k*24,-77,-13]],1.6,edge);
      bolt(foot,[k*15,-57,47],1.42);
      box(foot,[k*31,-31,-34],[6,18,21],deep,2);
    }
  });
  root.updateMatrixWorld(true);
  root.userData.targets=targets;
  root.userData.emitters=emitters;
  root.userData.ignition=reactor.localToWorld(new T.Vector3(0,0,24)).toArray();
  root.userData.beacons=beacons.map(lamp=>lamp.localToWorld(new T.Vector3(0,0,2)).toArray());
  root.userData.forward=reactor.getWorldDirection(new T.Vector3()).toArray();
  root.userData.contacts=root.children.filter(p=>p.name.startsWith('Locomotion')).map(p=>p.getObjectByName('Split load sole')!.localToWorld(new T.Vector3(0,0,19)).toArray());
  return root;
}
