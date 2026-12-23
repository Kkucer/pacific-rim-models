import * as T from 'three';
import {tau, type Pt, type workshop} from './gipsy-fabrication';

// The wrist bearing is the datum. +Z runs along the barrel, -Y is the dorsal rail.
export function plasmaFoundry(tools:ReturnType<typeof workshop>){
  const {group,put,plate,blank,beam,box,bolt,drum,hoop,line,ram,metal,lamp,blue,mid,deep,red,iron,edge,seal,steel,brass}=tools;
  const winding=metal('Induction winding','#a56139',.82,.37);
  const nickel=metal('Burnished nickel','#82949b',.9,.27);
  const carbon=metal('Graphite nozzle','#16252e',.73,.46);
  const ions=lamp('Ionised gas',0x0868d9,2.5);
  const arc=lamp('Discharge filament',0x84e6ff,6.9);
  const corona=lamp('Corona',0x14a2ff,3.4);
  const liner=metal('Field cavity','#0c213d',.63,.36);
  liner.emissive.setHex(0x034488);liner.emissiveIntensity=.66;
  const ferrite=metal('Sintered insulator','#273034',.21,.54);
  const tungsten=metal('Tungsten carbide','#596169',.89,.35);
  const leader=new T.MeshBasicMaterial({name:'Electrode streamer',color:new T.Color(.56,3.12,9.2)});
  const time={value:0};
  leader.userData.arcTime=time;
  // A tube cross-section shares a longitudinal UV, so it moves as a unit.
  // Keep both attachment points fixed during the discharge.
  leader.onBeforeCompile=shader=>{
    shader.uniforms.arcTime=time;
    shader.vertexShader='uniform float arcTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      float t=uv.x;
      float phase=uv.y+arcTime*13.;
      float envelope=4.*t*(1.-t)*min(1.,arcTime*6.);
      transformed+=envelope*(.014*sin(phase+18.*t)+.005*cos(phase*3.+89.*t))*vec3(sin(phase*1.3),cos(phase),sin(phase*.73));`);
  };
  return function mount(gun:T.Group,length:number,side:number){
    function turn(profile:[number,number][],m:T.Material){
      const g=new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z)),80);
      put(gun,g,m).rotation.x=Math.PI/2;
    }
    const rear=12-length;
    // Jackets open along the sides to expose the return cylinders and bus bars.
    turn([[17,rear],[28,rear+19],[29,-111],[24,-82],[20,-39],[21,23]],carbon);
    for(let i=0;i<8;i++){
      const rib=group(gun,'Coil pack');rib.rotation.z=i*tau/8;
      ram(rib,[0,-28,rear+18],[0,-23,4],4.5);
      for(const x of [-5.4,5.4]){
        line(rib,[[x,-26,rear+20],[x,-29,-103],[x,-24,-51],[x,-22,14]],1.47,winding);
        beam(rib,[x,-25,-56],[x,-23,-39],1.86,brass);
      }
      for(let n=0;n<5;n++)box(rib,[0,-28,-112+n*5],[15,6,2.64],n%2?iron:edge,.52);
    }
    for(const z of [-128,-84,-44,-17,1])hoop(gun,[0,0,z],z<-68?29:25,1.9,iron);
    for(const k of [-1,1]){
      const shell=group(gun,'Sliding blast apron');shell.rotation.x=Math.PI/2;shell.scale.z=k;
      const rail=plate(shell,[[rear,8,31,14,12,4],[rear+20,-20,39,24,14,12],[-107,-29,42,25,15,15],[-76,-23,42,26,17,12],[-48,-17,38,26,14,10],[-28,3,33,26,11,7],[-20,14,28,22,13,3]],k>0?blue:mid,true,1.35,true);
      for(const t of [.29,.62])line(shell,[0,.16,.37,.57,.81,1].map(u=>rail(t,u)),.63,seal);
      const edgeLoop=Array.from({length:30},(_,i)=>rail(i/29,.875));
      line(shell,edgeLoop,.69,steel);
      for(const t of [.2,.4,.73])bolt(shell,rail(t,.8),1.22);
      if(k>0){
        const fin=group(shell,'Swept red breakwater');fin.rotation.y=.49;
        const blade=plate(fin,[[rear-15,1,6,51,46,2],[rear+14,-4,13,53,41,4],[-100,-2,20,49,39,6],[-51,2,19,39,35,3],[-27,6,14,32,28,1]],mid,true,.94,true);
        for(const u of [.08,.16])line(fin,Array.from({length:23},(_,i)=>blade(i/22,u)),1.19,red);
        line(fin,Array.from({length:23},(_,i)=>blade(i/22,.32)),.51,edge);
        for(const v of [.28,.72]){
          const p=blade(v,.62);
          box(fin,[p[0],p[1],p[2]-13],[9,13,17],deep,1.5);
          bolt(fin,p,.83);
        }
      }
      const jacket=plate(shell,[[-54,-17,18,25,25,7],[-26,-21,22,24,24,10],[-8,-19,20,23,23,8],[4,-12,12,24,24,5]],deep,true,.84);
      for(const u of [.18,.82])line(shell,[0,.33,.67,1].map(t=>jacket(t,u)),1.11,edge);
      for(let j=0;j<4;j++)line(shell,[.3,.5,.7].map(u=>jacket(.29+.127*j,u)),.86,seal);
    }
    // The muzzle is an open stack of machined lips. No opaque luminous disk
    // across the front: the electrode sits 19 drawing units behind the collar.
    turn([[20,-20],[25,-7],[26,13],[24,28],[26,41],[26,49],[25,54],[22,56],[20,54],[19,44],[15,39],[10,32],[0,30]],carbon);
    turn([[24,28],[27,33],[27,38],[25,40]],mid);
    turn([[26,46],[27,47],[27,51],[25.3,54.3],[22.8,56.4],[21.5,56.4],[20.7,55.1]],nickel);
    turn([[20.7,55],[19.5,52],[18.4,44],[15,40],[11,34],[6,33]],liner);
    for(const [r,z,w,m] of [[26,1,1,iron],[25,9,1.6,edge],[25,26,1.3,seal],[27,36,.56,steel],[25.8,43,1.2,winding],[26.7,48,.53,seal],[23.7,56,.6,iron],[21,55.5,.54,steel],[19.2,51,.67,ions],[17.9,46,1.06,carbon],[16.7,43,.58,corona],[12,37,.67,ions],[8,36,1.3,nickel]] as const)hoop(gun,[0,0,z],r,w,m);
    for(let i=0;i<12;i++){
      const shoe=group(gun,'Radial pole shoe');shoe.rotation.z=tau*i/12;
      box(shoe,[0,25.9,18],[9.6,4.3,25],i%3?iron:mid,1.34);
      if(i%4!==0){
        box(shoe,[0,28.1,19],[4.6,1,18],seal,.49);
        beam(shoe,[0,28.7,12],[0,28.7,26],.94,i%3?nickel:winding);
      }
      box(shoe,[0,26.3,41],[6.7,2.9,8],deep,.77);
      box(shoe,[0,27.67,41.6],[3.72,.53,1.32],i%3?ions:corona,.2);
      bolt(shoe,[0,24.3,55.25],.69);
      box(shoe,[0,18.7,49],[3.6,2.5,7.7],carbon,.5).rotation.x=-.126;
      box(shoe,[0,18.4,52.8],[2.5,1.55,1.1],i%3?nickel:brass,.21);
      for(const x of [-1.85,1.85])beam(shoe,[x,10,35],[x,15.8,43],.83,iron);
      beam(shoe,[0,9,36],[0,14.8,42],.58,i%2?ions:corona);
    }
    drum(gun,[0,0,36],6.5,6,iron,'z',24);
    hoop(gun,[0,0,39],5.4,.81,corona);
    put(gun,new T.SphereGeometry(3.68,32,18),arc,[0,0,39]);
    hoop(gun,[0,0,39.9],4.4,.31,ions);
    // Short, branching arcs between the cathode and staggered pole shoes.
    // These live in the cavity, so the near rim occludes them on orbit.
    let seed=side<0?9901:4573;
    const noise=()=>((seed=seed*16807%2147483647)/2147483647-.5);
    // Index the outriggers to shoes 0, 4 and 8: a low cradle and two
    // shoulders. The mirrored arm frame supplies the opposite handedness.
    for(let i=0;i<3;i++){
      const pole=group(gun,'Discharge pole');pole.rotation.z=i*tau/3;
      const base:Pt=[0,33,8],knuckle:Pt=[0,60,29];
      box(pole,[0,29.5,12],[21,6,25],carbon,1.35);
      for(const [joint,r,w] of [[base,6.1,23],[knuckle,5.7,24]] as const){
        drum(pole,joint,r,w,iron,'x',16);
        for(const s of [-1,1]){
          const cap=group(pole,'Insulated pivot',[s*w*.5,joint[1],joint[2]]);cap.rotation.y=s*Math.PI/2;
          drum(cap,[0,0,0],r*.91,1.36,tungsten,'z',14);
          hoop(cap,[0,0,.64],r*.64,.46,seal);
          drum(cap,[0,0,.84],r*.48,1.1,brass,'z',10);
          drum(cap,[0,0,1.44],r*.26,.7,seal,'z',6);
        }
      }
      for(const s of [-1,1]){
        // Local web X is forward, Y radial. The cut-out exposes the ram.
        const web=group(pole,'Outrigger cheek');web.rotation.y=-Math.PI/2;web.scale.z=s;
        blank(web,[[1,32],[6,28],[14,30],[30,53],[35,57],[33,64],[26,66],[16,57],[6,42]],10.2,4.2,mid,[[[11,39],[24,55],[20,55],[12,44]]],.61);
        blank(web,[[1,34],[7,39],[12,49],[20,57],[18,59],[5,48]],10.87,1.45,tungsten,[],.36);
        bolt(web,[9.3,45,11],.83);bolt(web,[17,55.3,11],.84);
        beam(pole,[s*8,31,23.6],[s*8,55,33.4],2.28,iron);
        beam(pole,[s*8,35,25.2],[s*8,47,30.1],2.48,tungsten);
        for(const y of [33,35,46,48,52]){
          const z=23.6+(y-31)*.408;
          beam(pole,[s*8,y,z],[s*8,y+1.14,z+.47],2.84,y===46?brass:carbon);
        }
        line(pole,[[s*4,27,-6],[s*5,36,-1],[s*4.8,48,9],[s*5,58,19],[s*5,59,29]],1.62,seal);
        line(pole,[[s*4,30,8],[s*4,44,12],[s*4,58,22],[s*4,62,35]],1.09,winding);
      }
      ram(pole,[0,30.3,22],[0,55.7,34],3.83);
      beam(pole,base,knuckle,4.2,seal);
      for(let n=0;n<6;n++){
        const a=new T.Vector3(...base),v=new T.Vector3(...knuckle),f=.26+n*.085;
        beam(pole,a.clone().lerp(v,f).toArray(),a.lerp(v,f+.043).toArray(),5.2,n===2?brass:ferrite);
      }
      const shield=group(pole,'Dorsal vane');shield.rotation.x=Math.PI/2;shield.scale.z=-1;
      const cover=plate(shield,[[-4,-8,8,34,34,2],[4,-11,11,47,47,3],[15,-10,10,58,58,2],[22,-7,7,62,62,2]],blue,true,.77);
      for(const u of [.15,.85])line(shield,[0,1/3,2/3,1].map(t=>cover(t,u)),.56,edge);
      // A single rigid fork per yoke. The twin rails have separate tungsten
      // contacts, an open slot between them and a shared ceramic bus block.
      const tooth=group(pole,'Fork electrode');tooth.rotation.y=-Math.PI/2;
      blank(tooth,[[26,56],[31,53],[46,54],[51,58],[48,64],[37,67],[28,65]],10.5,21,ferrite,[],.83);
      box(pole,[0,60,43],[26,11,6],tungsten,1.26);
      const saddle=plate(shield,[[29,-8,8,64,64,2],[36,-13,13,67,67,2],[46,-13,13,66,66,2],[50,-10,10,64,64,1]],mid,true,.84);
      for(const u of [.16,.84])bolt(shield,saddle(.45,u),1.04);
      for(const z of [34,37,40])box(pole,[0,54,z],[15,2.7,1.6],z===37?brass:iron,.45);
      const contact=(s:number):Pt=>[s*7.2,51.25,77];
      for(const s of [-1,1]){
        const face=group(tooth,'Electrode rail');face.scale.z=s;
        blank(face,[[43,54],[58,55],[69,53],[76,53],[77,56],[73,58],[54,64],[44,64]],10.45,6.5,tungsten,[],.58);
        blank(face,[[42,59],[47,56],[60,57],[72,54],[71,57],[58,62],[52,65],[44,65]],11.17,1.3,blue,[],.35);
        blank(face,[[64,53],[75,51],[79,51],[80,54],[76,56],[67,56]],10.04,5.68,nickel,[],.46);
        beam(face,[48,60,11.08],[59,59.5,11.08],.61,edge);
        bolt(face,[46,61,11.24],.88);
        const x=s*7.2;
        const crown=plate(shield,[[45,x-3.66,x+3.66,64,64,.85],[52,x-3.66,x+3.66,64.7,64.7,1],[63,x-3.12,x+3.12,61.3,61.3,.84],[72,x-2.6,x+2.6,58.5,58.5,.48]],mid,true,.56);
        for(const t of [.4,.5,.6])beam(shield,crown(t,.12),crown(t,.88),.47,edge);
        line(shield,[crown(.66,.5),crown(.83,.5),crown(.98,.5)],.66,nickel);
        line(pole,[[s*6,54,39],[x,53.6,48],[x,54.6,55],[x,52,69]],1.32,winding);
        for(const z of [47,50,53])drum(pole,[x,54,z],2.42,1.74,ferrite,'z',12);
        beam(pole,[x,52,68],contact(s),.97,corona);
        drum(pole,[x,53,79.4],2.06,1.4,tungsten,'z',8);
        drum(pole,[x,53,80.2],1.38,.4,brass,'z',8);
        drum(pole,[x,53,80.5],.86,.44,corona,'z',8);
        put(pole,new T.SphereGeometry(1.22,12,8),arc,contact(s));
      }
      // Route the leader over the lip, then split it at the hot end. The
      // branches stay inside the pole's sector, leaving the bore unobstructed.
      const span:Pt=[noise()*8,36+noise()*6,68+noise()*5];
      function streamer(a:Pt,b:Pt,r:number,phase:number){
        const path=Array.from({length:10},(_,j)=>{
          const p=new T.Vector3(...a).lerp(new T.Vector3(...b),j/9);
          if(j&&j<9)p.add(new T.Vector3(noise()*3.08,noise()*1.8,noise()*1.6));
          if(a[2]<56&&j&&j<9)p.z+=5.3*Math.sin(Math.PI*Math.sqrt(j/9));
          return p;
        });
        const tube=new T.TubeGeometry(new T.CatmullRomCurve3(path,false,'catmullrom',.08),27,r,5,false);
        const uv=tube.attributes.uv;
        for(let j=0;j<uv.count;j++)uv.setY(j,phase);
        put(pole,tube,leader);
      }
      const phase=i*2.7+side*.67;
      streamer([0,18.35,52.8],span,.212,phase);
      streamer(span,contact(1),.17,phase+.85);
      streamer(span,contact(-1),.115,phase+2.4);
    }
    for(const i of [0,1,4,6,9]){
      const spark=group(gun,'Arc discharge');spark.rotation.z=tau*i/12;
      const width=i%3?.115:.23;
      function fork(a:Pt,b:Pt,r:number,steps:number){
        if(!steps){beam(spark,a,b,r,arc,r*.78);return}
        const d=(b[1]-a[1])*.55;
        const mid:Pt=[(a[0]+b[0])*.5+noise()*d,(a[1]+b[1])*.5+noise()*d*.5,(a[2]+b[2])*.5+noise()*d*.65];
        fork(a,mid,r,steps-1);fork(mid,b,r*.91,steps-1);
      }
      const junction:Pt=[noise()*4,10+noise()*3,46+noise()*4];
      fork([0,1,41],junction,width,3);
      fork(junction,[0,17.8,50],width*.89,3);
      fork(junction,[i%2?-7.4:7.4,14.7,44],.078,2);
    }
  };
}
