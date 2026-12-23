import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Point = [number, number, number];
type Section = [height: number, width: number, depth: number, offset?: number];
const circle = Math.PI * 2;

function armourTextures() {
  const size = 768;
  const colour = document.createElement("canvas");
  colour.width = colour.height = size;
  const height = colour.cloneNode() as HTMLCanvasElement;
  const paint = colour.getContext("2d")!;
  const relief = height.getContext("2d")!;
  let seed = 973;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const pixels = paint.createImageData(size, size);
  const bumps = relief.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const n = (y * size + x) * 4;
    const streak = Math.sin(x * .087 + Math.sin(x * .023 + y * .007) * 3);
    const cloud = Math.sin((x + y) * .019) * Math.cos(y * .016);
    const edge = Math.min(x, size - 1 - x, y, size - 1 - y);
    const tone = 213 + streak * 16 + cloud * 16 + random() * 20 - Math.exp(-edge / 13) * 37;
    for (let c = 0; c < 3; c++) { pixels.data[n + c] = tone; bumps.data[n + c] = 122 + (tone - 215) * .39; }
    pixels.data[n + 3] = bumps.data[n + 3] = 255;
  }
  paint.putImageData(pixels, 0, 0);
  relief.putImageData(bumps, 0, 0);
  for (let i = 0; i < 420; i++) {
    const x = random() * size, y = random() * size, r = 4 + random() * 20;
    const stain = paint.createRadialGradient(x, y, 1, x, y, r);
    stain.addColorStop(0, "rgba(34,28,22,.23)"); stain.addColorStop(1, "rgba(34,28,22,0)");
    paint.fillStyle = stain; paint.fillRect(x - r, y - r, 2*r, 2*r);
  }
  for (let i = 0; i < 1850; i++) {
    const x = random() * size, y = random() * size, length = 1 + random() ** 3 * 36;
    paint.strokeStyle = i % 3 ? "rgba(16,18,22,.38)" : "rgba(255,247,221,.69)";
    relief.strokeStyle = i % 3 ? "#4d4d4d" : "#c0c0c0";
    for (const layer of [paint, relief]) {
      layer.lineWidth = i % 7 === 0 ? 1.8 : .65;
      layer.beginPath(); layer.moveTo(x, y); layer.lineTo(x + length * .31, y + length); layer.stroke();
    }
  }
  const map = new T.CanvasTexture(colour), bumpMap = new T.CanvasTexture(height);
  map.colorSpace = T.SRGBColorSpace;
  for (const texture of [map, bumpMap]) texture.anisotropy = 4;
  return {map, bumpMap};
}

export function buildLegacyDanger() {
  const gipsy = new T.Group();
  gipsy.name = "Gipsy Danger / Mark III";
  const {map, bumpMap} = armourTextures();
  const steel = (name: string, color: string, metalness = .67, roughness = .44) => new T.MeshStandardMaterial({name, color, metalness, roughness});
  const painted = (name: string, color: string) => new T.MeshPhysicalMaterial({name, color, map, bumpMap, bumpScale: .009, metalness: .71, roughness: .45, clearcoat: .38, clearcoatRoughness: .215});
  const blue = painted("Industrial blue enamel", "#354c66"), pale = painted("Faded cobalt panels", "#435e7a"), navy = painted("Deep blue plating", "#253950");
  const red = painted("Oxide identification stripe", "#974437"), black = steel("Graphite joint seals", "#11191f", .38, .55);
  const iron = steel("Forged actuator steel", "#38434a"), silver = steel("Brushed metal", "#88979d", .83, .35), rim = steel("Machined edges", "#586971", .79, .4);
  const bronze = steel("Warm bronze", "#9e7441", .76, .38), copper = steel("Heat marked alloy", "#67432d", .78, .48);
  const light = (name: string, color: string, emission: string, power: number) => new T.MeshStandardMaterial({name, color, emissive: emission, emissiveIntensity: power, metalness: .27, roughness: .31});
  const amber = light("Gold cockpit glazing", "#a17a25", "#ffc241", .76), orange = light("Reactor inducer", "#a34612", "#ff640d", 1.45);
  const hot = light("Reactor core", "#ffc76b", "#ff9a22", 3.2), white = light("Navigation lamps", "#b3dbe6", "#afeaff", 1.55);

  function group(parent: T.Object3D, name: string, point: Point = [0,0,0]) {
    const child = new T.Group(); child.name = name; child.position.set(...point); parent.add(child); return child;
  }
  function mesh(parent: T.Object3D, geometry: T.BufferGeometry, material: T.Material, point: Point = [0,0,0]) {
    const part = new T.Mesh(geometry, material); part.position.set(...point); parent.add(part); return part;
  }
  function box(parent: T.Object3D, p: Point, dimensions: Point, material: T.Material, radius = .024) {
    return mesh(parent, new RoundedBoxGeometry(...dimensions, 1, Math.min(radius, Math.min(...dimensions)*.46)), material, p);
  }
  function tube(parent: T.Object3D, p: Point, radius: number, length: number, material: T.Material, axis = "z", sides = 24, base = radius) {
    const part = mesh(parent, new T.CylinderGeometry(radius, base, length, sides), material, p);
    if (axis === "z") part.rotation.x = Math.PI / 2;
    if (axis === "x") part.rotation.z = Math.PI / 2;
    return part;
  }
  function ring(parent: T.Object3D, p: Point, r: number, width: number, material: T.Material) {
    return mesh(parent, new T.TorusGeometry(r, width, 7, 48), material, p);
  }
  function trim(parent: T.Object3D, path: Point[], radius: number, material: T.Material) {
    mesh(parent, new T.TubeGeometry(new T.CatmullRomCurve3(path.map(p => new T.Vector3(...p))), Math.max(10, path.length * 4), radius, 7), material);
  }
  function shaft(parent: T.Object3D, a: Point, b: Point, radius: number, material: T.Material) {
    const from = new T.Vector3(...a), to = new T.Vector3(...b), axis = to.clone().sub(from);
    const part = tube(parent, from.add(to).multiplyScalar(.5).toArray(), radius, axis.length(), material, "y", 12);
    part.quaternion.setFromUnitVectors(new T.Vector3(0,1,0), axis.normalize());
  }
  function ram(parent: T.Object3D, a: Point, b: Point, radius: number) {
    const from = new T.Vector3(...a), axis = new T.Vector3(...b).sub(from);
    const at = (p: number) => from.clone().addScaledVector(axis, p).toArray();
    shaft(parent, at(0), at(.62), radius, iron);
    shaft(parent, at(.56), at(1), radius*.63, silver);
    shaft(parent, at(.57), at(.64), radius*1.09, bronze);
    for (const t of [.11,.48,.92]) shaft(parent, at(t), at(t+.04), radius*(t < .8 ? 1.08 : .88), black);
  }
  function bolt(parent: T.Object3D, p: Point, r = .018) { tube(parent, p, r, r*.66, silver, "z", 6); }
  function bearing(parent: T.Object3D, p: Point, r: number, length: number) {
    const joint = group(parent, "Cross pin", p); joint.rotation.y = Math.PI/2;
    tube(joint, [0,0,0], r, length, black);
    for (const end of [-1,1]) {
      const z = end*length/2;
      tube(joint, [0,0,z], r*.88, .068, iron);
      ring(joint, [0,0,z+end*.037], r*.69, .019, rim);
      tube(joint, [0,0,z+end*.042], r*.39, .037, bronze, "z", 12);
    }
  }
  function loft(parent: T.Object3D, p: Point, material: T.Material, sections: Section[], exponent = .65) {
    const positions: number[] = [], indices: number[] = [], uv: number[] = [];
    const n = 36;
    const round = (a: number) => Math.sign(a) * Math.abs(a) ** exponent;
    for (const [row, [y,w,d,z=0]] of sections.entries()) for (let i=0;i<=n;i++) {
      const a = circle*i/n;
      positions.push(w*round(Math.sin(a)), y, z+d*round(Math.cos(a)));
      uv.push(i/n, row/(sections.length-1));
      const here = row*(n+1)+i;
      if (row && i) indices.push(here-n-2,here-n-1,here,here-n-2,here,here-1);
    }
    for (const row of [0, sections.length-1]) {
      const start = positions.length/3;
      for (let i=0;i<n;i++) {
        const k=3*(row*(n+1)+i); positions.push(positions[k],positions[k+1],positions[k+2]);
        uv.push(.5+Math.sin(circle*i/n)*.5,.5+Math.cos(circle*i/n)*.5);
      }
      for (let i=1;i<n-1;i++) indices.push(start,start+i+(row?0:1),start+i+(row?1:0));
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(positions,3)); geo.setAttribute("uv", new T.Float32BufferAttribute(uv,2));
    geo.setIndex(indices); geo.computeVertexNormals();
    return mesh(parent,geo,material,p);
  }
  function panel(parent: T.Object3D, p: Point, outline: [number,number][], depth: number, material: T.Material, bevel = .025) {
    const polygon = new T.Shape(outline.map(([x,y]) => new T.Vector2(x,y)));
    polygon.closePath();
    const geo = new T.ExtrudeGeometry(polygon,{depth, bevelEnabled: true, bevelSegments: 2, bevelSize: bevel, bevelThickness: bevel});
    geo.translate(0,0,-depth/2);
    const uv = geo.getAttribute("uv");
    const w = Math.max(...outline.map(v=>v[0])) - Math.min(...outline.map(v=>v[0]));
    const h = Math.max(...outline.map(v=>v[1])) - Math.min(...outline.map(v=>v[1]));
    for (let i=0;i<uv.count;i++) uv.setXY(i, .5+uv.getX(i)/w,.5+uv.getY(i)/h);
    return mesh(parent,geo,material,p);
  }
  function armour(parent: T.Object3D, p: Point, outline: [number,number][], crown: number, material: T.Material) {
    const corners=outline.map(([x,y])=>new T.Vector2(x,y));
    const center=corners.reduce((sum,v)=>sum.add(v),new T.Vector2()).divideScalar(corners.length);
    const edge: T.Vector2[]=[];
    for(let i=0;i<corners.length;i++) {
      const v=corners[i], left=corners[(i+corners.length-1)%corners.length], right=corners[(i+1)%corners.length];
      const from=v.clone().lerp(left,.13), to=v.clone().lerp(right,.13);
      for(let j=0;j<=4;j++) {
        const t=j/4;
        edge.push(from.clone().multiplyScalar((1-t)**2).addScaledVector(v,2*t*(1-t)).addScaledVector(to,t*t));
      }
    }
    const points:number[]=[], tex:number[]=[], faces:number[]=[];
    const extent=new T.Box2().setFromPoints(edge), size=extent.getSize(new T.Vector2());
    const bands=[[1,-.041],[1,0],[.956,.019],[.825,crown*.66],[.54,crown*.91],[.012,crown]];
    for(const [row,[scale,z]] of bands.entries()) for(let i=0;i<edge.length;i++){
      const v=center.clone().lerp(edge[i],scale), id=row*edge.length+i;
      points.push(v.x,v.y,z);tex.push((v.x-extent.min.x)/size.x,(v.y-extent.min.y)/size.y);
      const next=row*edge.length+(i+1)%edge.length;
      if(row)faces.push(id-edge.length,id,next,next,next-edge.length,id-edge.length);
    }
    // Close both ends; a fin seen in reverse must still have a solid underside.
    let area=0;
    for(let i=0;i<edge.length;i++)area+=edge[i].cross(edge[(i+1)%edge.length]);
    if(area>0)for(let i=0;i<faces.length;i+=3)[faces[i+1],faces[i+2]]=[faces[i+2],faces[i+1]];
    const end=(bands.length-1)*edge.length;
    const start=points.length/3;
    for (const v of edge) {points.push(v.x,v.y,-.041);tex.push((v.x-extent.min.x)/size.x,(v.y-extent.min.y)/size.y);}
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(edge,[])){
      faces.push(start+a,start+c,start+b,end+a,end+b,end+c);
    }
    const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(points,3));
    geo.setAttribute("uv",new T.Float32BufferAttribute(tex,2));geo.setIndex(faces);geo.computeVertexNormals();
    return mesh(parent,geo,material,p);
  }
  function louvers(parent: T.Object3D, p: Point, width: number, height: number, n: number, angle = 0) {
    const bay = group(parent,"Recessed radiator",p); bay.rotation.z = angle;
    box(bay,[0,0,0],[width+.048,height+.056,.071],rim);
    box(bay,[0,0,.039],[width,height,.027],black);
    for (let i=0;i<n;i++) box(bay,[0,height*(.41-.82*i/(n-1)),.062],[width*.88,height*.045,.041],iron,.006).rotation.x=.25;
  }
  function stencil(parent: T.Object3D, p: Point, label: string, width: number, height: number) {
    const canvas = document.createElement("canvas"); canvas.width=256; canvas.height=128;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle="#d7ded3"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.font="bold 105px monospace";
    ctx.fillText(label,128,65,250);
    for (let i=0;i<840;i++) ctx.clearRect((i*113)%251,(i*149)%127,1+i%6,1+i%3);
    const texture=new T.CanvasTexture(canvas); texture.colorSpace=T.SRGBColorSpace;
    return mesh(parent,new T.PlaneGeometry(width,height),new T.MeshStandardMaterial({map:texture,alphaTest:.43,roughness:.78}),p);
  }

  const spine = group(gipsy,"Spine, hip cage and layered abdomen");
  loft(spine,[0,0,0],black,[[3.19,.31,.26],[3.51,.54,.36],[3.83,.5,.34],[4.23,.49,.35],[4.83,.72,.43]]);
  bearing(spine,[0,3.52,0],.275,1.28);
  panel(spine,[0,3.45,.41],[[-.214,.32],[.214,.32],[.18,-.04],[.105,-.326],[-.105,-.326],[-.18,-.04]],.168,blue);
  panel(spine,[0,3.48,.518],[[-.092,.264],[.092,.264],[.085,-.15],[0,-.282],[-.085,-.15]],.04,pale,.012);
  ram(spine,[0,3.635,.381],[0,4.777,.43],.097);
  for(let i=0;i<5;i++) {
    const y=3.862+i*.177, w=.182+i*.022;
    panel(spine,[0,y,.466+i*.016],[[-w,.074],[-.053,.04],[0,.014],[.053,.04],[w,.074],[w*.91,-.026],[.054,-.083],[0,-.104],[-.054,-.083],[-w*.91,-.026]],.068,i%2?blue:navy,.018);
    panel(spine,[0,y-.014,.528+i*.016],[[-.044,.06],[.044,.06],[.058,-.063],[0,-.087],[-.058,-.063]],.031,iron,.01);
    box(spine,[0,y-.001,.551+i*.016],[.047,.022,.018],i===3?red:rim,.004);
    for(const s of [-1,1]) bolt(spine,[s*w*.74,y+.039,.513+i*.016],.014);
  }
  for (const s of [-1,1]) {
    const flank=group(spine,"Flank piston frame"); flank.scale.x=s;
    for (let i=0;i<4;i++) {
      const y=3.82+i*.211;
      const armour=panel(flank,[.24+i*.056,y,.404+i*.015],[[-.102,.082],[.269,.145],[.328,.019],[.169,-.104],[.018,-.105]],.101,i%2?blue:navy,.028);
      armour.rotation.y=.305;
      bolt(flank,[.43+i*.043,y+.075,.421+i*.01],.016);
      tube(flank,[.58+i*.065,y,-.033],.11,.25,iron,"x",14);
      trim(flank,[[.173+i*.049,y-.038,.443+i*.018],[.346+i*.044,y-.054,.435+i*.018],[.475+i*.05,y+.002,.401+i*.018]],.012,rim);
    }
    ram(flank,[.332,3.537,.136],[.711,4.501,.186],.088);
    ram(flank,[.357,3.497,-.24],[.686,4.55,-.34],.094);
    trim(flank,[[.405,3.388,-.16],[.529,3.763,-.41],[.653,4.23,-.426],[.788,4.56,-.32]],.045,black);
  }
  for (let i=0;i<9;i++) {
    const y=3.57+i*.154;
    box(spine,[0,y,-.398],[.297,.108,.15],iron);
    box(spine,[0,y,-.49],[.141,.054,.055],rim);
    for (const s of [-1,1]) box(spine,[s*.107,y+.012,-.482],[.022,.019,.044],bronze,.004);
  }

  const chest=group(gipsy,"Chest, reactor and dorsal cooling");
  loft(chest,[0,0,0],black,[[4.53,.65,.37],[4.86,1.08,.43],[5.36,1.29,.52],[5.63,1.05,.46],[5.83,.58,.38]]);
  for (const s of [-1,1]) {
    const pec=group(chest,"Radiused breastplate",[s*.548,5.269,.252]); pec.scale.x=s; pec.rotation.y=s*.15;
    loft(pec,[0,0,0],blue,[[-.364,.43,.226,.03],[-.26,.628,.354,.035],[.006,.734,.389],[.194,.699,.355,-.019],[.355,.506,.272,-.041],[.475,.252,.169,-.043]],.61);
    armour(pec,[.119,.188,.323],[[-.42,.087],[.022,.195],[.417,.124],[.517,-.064],[.36,-.173],[-.139,-.186],[-.354,-.096]],.083,blue).rotation.y=.15;
    armour(pec,[.043,-.118,.356],[[-.378,.146],[.212,.142],[.47,.016],[.36,-.141],[.17,-.223],[-.213,-.231]],.072,navy);
    trim(pec,[[-.385,.296,.233],[-.061,.381,.255],[.213,.304,.313],[.46,.215,.304],[.62,.066,.221]],.014,rim);
    trim(pec,[[-.276,-.251,.318],[.047,-.303,.331],[.321,-.21,.373],[.547,-.112,.308]],.012,iron);
    for (const [x,y,z] of [[-.257,.304,.301],[.011,.322,.358],[.249,.265,.352],[.468,.169,.324],[.346,-.14,.382],[.15,-.245,.372]]) bolt(pec,[x,y,z],.017);
    for (let i=0;i<3;i++) box(pec,[.353+i*.066,-.106,.352-i*.024],[.024,.122,.026],black,.008).rotation.z=-.31;
    for(let i=0;i<7;i++) {
      const x=.026+i*.069, y=.105+i*.013;
      bolt(pec,[x,y,.416-i*.009],.01);
      box(pec,[x-.006,y-.034,.41-i*.009],[.028,.008,.01],rim,.004);
    }
    panel(pec,[.185,-.236,.366],[[-.143,.062],[.129,.069],[.175,-.013],[.105,-.066],[-.101,-.081]],.019,iron,.007);
    for (const [x,y] of [[.113,-.207],[.185,-.196],[.254,-.199]]) bolt(pec,[x,y,.389],.014);
    box(pec,[.42,.21,.328],[.05,.035,.018],white,.006);
    const back=group(chest,"Dorsal shoulder frame",[s*.788,5.333,-.387]); back.scale.x=s; back.rotation.y=Math.PI;
    panel(back,[0,0,0],[[-.55,.381],[.287,.514],[.553,.273],[.457,-.195],[.227,-.431],[-.188,-.376],[-.417,-.19]],.19,blue,.05);
    panel(back,[.015,.117,.134],[[-.375,.2],[.277,.297],[.359,.025],[.251,-.226],[-.131,-.298],[-.279,-.133]],.06,navy,.025);
    stencil(back,[.077,.234,.178],"H-23",.238,.095).scale.x=s;
    const radiator=group(chest,"Flank exhaust",[s*.52,4.867,-.43]); radiator.rotation.y=Math.PI+s*-.18;
    louvers(radiator,[0,0,0],.263,.713,8,s*-.28);
    for (const k of [-1,1]) ram(chest,[s*(.366+.096*k),4.403,-.362],[s*(.706+.079*k),5.19,-.432],.044);
    const fin=group(chest,"Swept rear shoulder vane",[s*1.0,5.978,-.401]); fin.scale.x=s; fin.rotation.z=.13; fin.rotation.x=-.344;
    armour(fin,[0,0,0],[[-.479,-.445],[.148,-.415],[.591,.198],[.471,.252],[.193,.285],[-.277,.196],[-.417,.027]],.076,navy);
    trim(fin,[[-.279,.18,.018],[.177,.283,.021],[.435,.251,.021],[.536,.211,.018]],.013,rim);
  }
  panel(chest,[0,5.63,-.576],[[-.34,.642],[.34,.642],[.4,.484],[.32,.083],[.171,-.28],[-.171,-.28],[-.32,.083],[-.4,.484]],.146,navy,.044);
  for (let j=0;j<3;j++) box(chest,[0,5.59+j*.169,-.667],[.065,.11,.018],j===1?red:rim,.008);

  const reactor=group(chest,"Recessed orange reactor",[0,5.056,.652]);
  const profile=[[.441,-.132],[.467,-.067],[.454,.04],[.409,.117],[.353,.122],[.335,.091],[.31,-.029],[.224,-.088]].map(([r,z])=>new T.Vector2(r,z));
  mesh(reactor,new T.LatheGeometry(profile,72),iron).rotation.x=Math.PI/2;
  ring(reactor,[0,0,.104],.391,.032,rim); ring(reactor,[0,0,.119],.347,.017,bronze);
  ring(reactor,[0,0,.016],.318,.026,copper);
  tube(reactor,[0,0,-.078],.312,.044,black);
  ring(reactor,[0,0,-.038],.275,.012,orange);
  for (let i=0;i<24;i++) {
    const louver=group(reactor,"Reactor turbine blade"); louver.rotation.z=i*circle/24;
    panel(louver,[0,0,.004],[[-.027,.134],[.013,.168],[.07,.287],[.039,.304],[-.01,.247],[-.048,.153]],.017,i%4?copper:orange,.005).rotation.y=.47;
    const t=i*circle/24;
    bolt(reactor,[Math.cos(t)*.412,Math.sin(t)*.412,.132],.012);
  }
  ring(reactor,[0,0,.037],.167,.019,orange);
  tube(reactor,[0,0,.013],.124,.08,copper);
  ring(reactor,[0,0,.058],.092,.016,hot);
  tube(reactor,[0,0,.037],.055,.017,hot);

  const head=group(gipsy,"Armoured Conn-Pod",[0,6.019,.074]);
  loft(head,[0,-.24,0],black,[[-.233,.185,.173],[.008,.26,.226],[.199,.25,.19]]);
  loft(head,[0,0,0],blue,[[-.294,.15,.188,.057],[-.232,.226,.254,.025],[-.045,.292,.307],[.158,.295,.274,-.015],[.28,.208,.205,-.049],[.315,.115,.119,-.053]],.75);
  const visor:[number,number][]=[[-.248,.086],[-.131,.026],[0,-.038],[.131,.026],[.248,.086],[.228,-.02],[.144,-.089],[.068,-.137],[0,-.101],[-.068,-.137],[-.144,-.089],[-.228,-.02]];
  const gasket=panel(head,[0,0,.318],visor.map(([x,y])=>[1.095*x,y*1.19]),.024,black,.012);
  const glass=document.createElement("canvas");glass.width=512;glass.height=256;
  const gl=glass.getContext("2d")!;
  const glTint=gl.createLinearGradient(0,0,0,256);
  glTint.addColorStop(0,"#78601d");glTint.addColorStop(.37,"#d9b54e");glTint.addColorStop(.71,"#fbde79");glTint.addColorStop(1,"#af8629");
  gl.fillStyle=glTint;gl.fillRect(0,0,512,256);
  for(let j=0;j<17;j++)for(let i=0;i<34;i++){
    const x=i*16+(j%2)*8,y=j*15;
    gl.strokeStyle=i%4?"#352f2b58":"#3022178c";gl.lineWidth=1.6;gl.beginPath();
    for(let k=0;k<=6;k++)gl.lineTo(x+6*Math.sin(k*circle/6),y+6*Math.cos(k*circle/6));
    gl.stroke();
  }
  const tintMap=new T.CanvasTexture(glass);tintMap.colorSpace=T.SRGBColorSpace;tintMap.anisotropy=4;
  amber.map=tintMap;amber.emissiveMap=tintMap;amber.emissiveIntensity=.49;
  const face=panel(head,[0,.004,.352],visor,.014,amber,.005);
  for(const shield of [gasket,face]) {
    const positions=shield.geometry.getAttribute("position");
    for(let i=0;i<positions.count;i++) positions.setZ(i,positions.getZ(i)-.51*positions.getX(i)**2);
    shield.geometry.computeVertexNormals();
  }
  armour(head,[0,.128,.262],[[-.265,.066],[-.199,.138],[0,.164],[.199,.138],[.265,.066],[.245,-.034],[.098,-.067],[0,-.127],[-.098,-.067],[-.245,-.034]],.089,blue);
  trim(head,[[-.242,.09,.335],[-.142,.037,.347],[0,-.019,.344],[.142,.037,.347],[.242,.09,.335]],.008,rim);
  armour(head,[0,-.177,.267],[[-.108,.073],[0,.102],[.108,.073],[.182,-.032],[.127,-.123],[-.127,-.123],[-.182,-.032]],.06,navy);
  for (let i=0;i<4;i++) box(head,[0,-.155-i*.022,.319],[.116-i*.017,.009,.01],iron,.004);
  panel(head,[0,.244,.24],[[-.024,.057],[.024,.057],[.024,-.084],[0,-.113],[-.024,-.084]],.012,red,.007).rotation.x=-.52;
  bearing(head,[0,-.234,-.038],.137,.515);
  const collarRing=group(chest,"Open cockpit collar",[0,5.706,.164]);
  collarRing.rotation.x=-.21;
  const collarArc=new T.TorusGeometry(.421,.061,10,50,Math.PI*1.29);
  collarArc.rotateZ(Math.PI*.847);collarArc.rotateX(Math.PI*.5);
  mesh(collarRing,collarArc,iron);
  box(chest,[0,5.602,.485],[.221,.121,.11],navy,.014);
  for(let i=0;i<5;i++)box(chest,[(i-2)*.036,5.601,.545],[.012,.082,.021],rim,.003);
  for (const s of [-1,1]) {
    trim(head,[[s*.275,.13,.145],[s*.273,-.004,.228],[s*.207,-.17,.287],[s*.152,-.237,.258]],.022,rim);
    box(head,[s*.192,-.195,.262],[.025,.134,.014],red,.005).rotation.z=s*-.57;
    const cheek=panel(head,[s*.247,-.109,.205],[[-.057,.07],[.047,.083],[.066,-.064],[.013,-.119],[-.053,-.093]],.032,pale,.012);
    cheek.rotation.y=s*.64;
    for(let i=0;i<3;i++) box(head,[s*.171,-.191-i*.019,.296],[.049,.007,.011],iron,.003).rotation.z=s*.29;
    const sensor=group(head,"Cabin signal light",[s*.216,.144,.295]);sensor.rotation.y=s*.55;
    box(sensor,[0,0,0],[.032,.026,.027],black,.005);
    box(sensor,[0,.001,.016],[.017,.013,.006],white,.003);
    const collar=group(chest,"Gorget",[s*.329,5.747,.355]); collar.scale.x=s;
    armour(collar,[0,0,.04],[[0,.25],[.259,.183],[.325,.05],[.219,-.191],[.069,-.275],[-.19,-.179]],.094,blue).rotation.y=.21;
    for(let i=0;i<4;i++)bolt(collar,[.151+i*.039,.137-i*.05,.136],.013);
    ram(chest,[s*.233,5.662,.238],[s*.335,6.011,-.038],.043);
  }

  function limbFrame(parent:T.Object3D,name:string,a:Point,b:Point) {
    const frame=group(parent,name,a);
    const direction=new T.Vector3(...a).sub(new T.Vector3(...b)).normalize();
    const x=new T.Vector3().crossVectors(direction,new T.Vector3(0,0,1)).normalize();
    frame.setRotationFromMatrix(new T.Matrix4().makeBasis(x,direction,new T.Vector3().crossVectors(x,direction)));
    return frame;
  }
  for(const s of [-1,1]) {
    const arm=group(gipsy,s<0?"Starboard arm":"Port arm");
    const shoulder:Point=[s*1.35,5.623,0], elbow:Point=[s*1.69,4.511,s<0?.167:-.127], wrist:Point=[s*1.69,3.59,s<0?.337:.088];
    bearing(arm,shoulder,.265,.571); bearing(arm,elbow,.227,.454); bearing(arm,wrist,.158,.325);
    const humerus=limbFrame(arm,"Upper limb",shoulder,elbow);
    loft(humerus,[0,0,0],black,[[-1.1,.15,.147],[-.87,.203,.184],[-.28,.225,.21],[.067,.197,.202]]);
    for (const d of [-1,1]) {
      ram(humerus,[d*.157,-.268,.169],[d*.147,-.979,.135],.063);
      trim(humerus,[[d*.174,-.119,-.09],[d*.239,-.309,-.24],[d*.195,-.73,-.249],[d*.131,-1.026,-.104]],.033,black);
    }
    panel(humerus,[s*.122,-.46,.206],[[-.167,.237],[.1,.299],[.211,.14],[.146,-.255],[-.107,-.292]],.107,navy,.029).rotation.y=s*.357;
    const cap=group(arm,"Broad layered pauldron",[s*1.435,5.653,.059]); cap.scale.x=s; cap.rotation.z=s*-.29;
    loft(cap,[0,0,0],black,[[-.358,.315,.253],[-.223,.405,.381],[.14,.431,.415],[.356,.27,.307]]);
    loft(cap,[0,.04,.051],blue,[[-.324,.347,.297],[-.237,.414,.381],[.098,.454,.408],[.292,.376,.36],[.354,.279,.277]],.51);
    armour(cap,[0,.06,.416],[[-.386,.152],[-.149,.234],[.225,.205],[.333,.077],[.322,-.095],[.208,-.248],[-.204,-.245],[-.344,-.129]],.098,blue);
    trim(cap,[[-.349,.175,.446],[-.136,.256,.45],[.202,.238,.45],[.314,.116,.449],[.303,-.065,.462]],.015,rim);
    box(cap,[0,.238,.477],[.421,.025,.015],red,.006);
    const insignia=group(cap,"Stencil",[s*.054,-.035,.521]); insignia.scale.x=s;
    stencil(insignia,[0,0,0],s===1?"34":"03",.364,.209);
    for(let i=0;i<4;i++) box(cap,[0,.366-i*.008,-.178-i*.044],[.548,.041,.037],iron,.008);
    for (const x of [-.284,.276]) bolt(cap,[x,-.1,.497],.019);
    for(let i=0;i<5;i++) bolt(cap,[-.227+i*.116,.18,.498],.011);
    const beacon=group(arm,"Shoulder landing light",[s*1.111,5.501,.445]);beacon.rotation.y=s*.33;
    tube(beacon,[0,0,0],.064,.068,iron,"z",16);
    ring(beacon,[0,0,.042],.048,.012,black);
    tube(beacon,[0,0,.048],.038,.015,white,"z",18);

    const fore=limbFrame(arm,"Forearm shell with exposed yoke",elbow,wrist);
    loft(fore,[0,0,0],iron,[[-.927,.129,.123],[-.816,.2,.207],[-.436,.258,.206],[-.221,.248,.192],[-.089,.16,.143]]);
    armour(fore,[0,-.516,.187],[[-.207,.394],[.171,.379],[.254,.22],[.211,-.086],[.133,-.359],[-.034,-.43],[-.172,-.325],[-.226,.036]],.105,blue);
    panel(fore,[.041,-.494,.266],[[-.152,.313],[.1,.289],[.142,.143],[.067,-.278],[-.026,-.338],[-.113,-.203]],.039,pale,.016);
    panel(fore,[-s*.152,-.548,.275],[[-.031,.281],[.035,.268],[.034,-.245],[.003,-.296],[-.037,-.222]],.009,red,.005);
    for(const k of [-1,1]) {
      ram(fore,[k*.175,-.17,-.149],[k*.153,-.739,-.204],.049);
      trim(fore,[[k*.201,-.104,-.121],[k*.257,-.31,-.222],[k*.23,-.52,-.234],[k*.168,-.763,-.182]],.028,black);
      bolt(fore,[k*.127,-.246,.302],.02); bolt(fore,[k*.106,-.738,.297],.018);
    }
    const hand=limbFrame(arm,"Closed articulated hand",wrist,[s*1.623,3.153,.36]);
    loft(hand,[0,0,0],black,[[-.272,.11,.086],[-.202,.164,.147],[-.036,.171,.147],[.043,.115,.106]]);
    panel(hand,[0,-.128,.136],[[-.156,.071],[.153,.071],[.14,-.095],[.086,-.143],[-.108,-.147],[-.159,-.057]],.033,navy,.012);
    for(let i=0;i<4;i++) {
      const x=(i-1.5)*.081;
      const knuckle=group(hand,"Finger linkage",[x,-.241,.073]); knuckle.rotation.z=x*.76;
      tube(knuckle,[0,0,0],.049,.074,iron,"x",12);
      box(knuckle,[0,-.066,.01],[.069,.107,.083],blue,.012);
      box(knuckle,[0,-.132,-.029],[.066,.096,.084],iron,.013).rotation.x=.53;
      box(knuckle,[0,-.15,-.079],[.065,.063,.068],black,.011).rotation.x=.91;
    }
    box(hand,[s*.159,-.135,-.012],[.079,.169,.116],iron,.015).rotation.z=s*.34;
  }

  for(const s of [-1,1]) {
    const leg=group(gipsy,s<0?"Starboard leg":"Port leg");
    const hip:Point=[s*.536,3.48,0], knee:Point=[s*.825,1.966,s<0?.30:-.037], ankle:Point=[s*1.007,.502,s<0?.146:-.248];
    bearing(leg,hip,.252,.56); bearing(leg,knee,.245,.508); bearing(leg,ankle,.182,.451);
    const thigh=limbFrame(leg,"Tapered femur assembly",hip,knee);
    loft(thigh,[0,0,0],black,[[-1.561,.16,.153],[-1.261,.245,.222],[-.81,.338,.303],[-.371,.286,.25],[.009,.228,.211]]);
    for(const k of [-1,1]) {
      ram(thigh,[k*.183,-.05,-.14],[k*.139,-1.32,-.206],.068);
      ram(thigh,[k*.133,-.132,.159],[k*.147,-.597,.181],.073);
    }
    loft(thigh,[s*.095,-.644,.02],navy,[[-.699,.149,.119],[-.502,.251,.216],[-.072,.301,.268],[.244,.262,.237],[.4,.144,.145]],.61);
    armour(thigh,[0,-.797,.258],[[-.195,.356],[.156,.409],[.257,.181],[.237,-.183],[.111,-.524],[-.07,-.496],[-.203,-.294]],.105,blue);
    panel(thigh,[s*.05,-.847,.345],[[-.109,.291],[.1,.327],[.166,.122],[.078,-.314],[.012,-.369],[-.081,-.222]],.034,pale,.018);
    trim(thigh,[[s*.234,-.573,.322],[s*.272,-.723,.366],[s*.25,-.992,.356],[s*.177,-1.225,.333]],.012,rim);
    box(thigh,[s*.173,-.49,.318],[.045,.106,.019],red,.008).rotation.z=s*.39;
    for(let i=0;i<3;i++) bolt(thigh,[s*.123,-.696-i*.162,.378],.015);
    const backPlate=group(thigh,"Rear femur armour",[0,-.828,-.225]); backPlate.rotation.y=Math.PI;
    panel(backPlate,[0,0,0],[[-.224,.321],[.18,.367],[.248,.144],[.183,-.228],[.09,-.418],[-.103,-.429],[-.191,-.255]],.083,navy,.028);
    for(const k of [-1,1]) {
      ram(backPlate,[k*.215,.317,-.061],[k*.19,-.278,.014],.051);
      for(let i=0;i<3;i++) bolt(backPlate,[k*.114,.27-i*.142,.058],.013);
    }

    const calf=limbFrame(leg,"Greave, Achilles ram and exhaust",knee,ankle);
    loft(calf,[0,0,0],black,[[-1.479,.152,.148],[-1.2,.213,.227],[-.777,.274,.287],[-.385,.229,.234],[-.048,.149,.154]]);
    ram(calf,[0,-.157,-.247],[0,-1.415,-.161],.117);
    for(const k of [-1,1]) {
      ram(calf,[k*.159,-.147,-.179],[k*.143,-1.289,-.183],.052);
      trim(calf,[[k*.162,-.09,-.181],[k*.241,-.41,-.244],[k*.202,-.858,-.25],[k*.155,-1.251,-.209]],.025,black);
    }
    loft(calf,[0,-.824,.099],navy,[[-.622,.204,.153],[-.476,.252,.209],[-.041,.296,.229],[.264,.249,.179],[.4,.194,.106]],.59);
    panel(calf,[0,-.872,.306],[[-.227,.423],[-.082,.399],[0,.286],[.096,.384],[.225,.414],[.267,.032],[.201,-.271],[.098,-.44],[-.144,-.444],[-.245,-.253]],.093,blue,.04);
    panel(calf,[0,-1.017,.377],[[-.171,.147],[.171,.149],[.14,-.176],[.08,-.263],[-.094,-.263],[-.141,-.172]],.044,pale,.019);
    panel(calf,[0,-.762,.38],[[-.157,.185],[-.017,.132],[0,.064],[.017,.132],[.157,.185],[.122,-.112],[-.122,-.112]],.019,navy,.008);
    const cooling=group(calf,"Aft calf vent",[0,-.967,-.292]); cooling.rotation.y=Math.PI;
    louvers(cooling,[0,0,0],.309,.597,9);
    for(const k of [-1,1]) {
      ram(calf,[k*.213,-.144,-.106],[k*.219,-.663,-.226],.043);
      bolt(cooling,[k*.129,.297,.068],.015);
    }
    for(const k of [-1,1]) {
      const rib=panel(calf,[k*.206,-.804,.212],[[-.054,.439],[.054,.446],[.087,.181],[.053,-.244],[-.009,-.389],[-.074,-.258]],.079,blue,.021);
      rib.rotation.y=k*.53;
      trim(calf,[[k*.234,-.462,.271],[k*.268,-.759,.318],[k*.215,-1.061,.338],[k*.167,-1.233,.351]],.009,rim);
      box(calf,[k*.146,-1.019,.406],[.017,.206,.012],red,.004).rotation.z=k*.14;
      bolt(calf,[k*.146,-.589,.371],.019);
    }
    const kneePlate=group(leg,"Knee cap",[knee[0],knee[1]-.192,knee[2]+.232]);
    panel(kneePlate,[0,0,0],[[-.181,.13],[-.094,.17],[.093,.167],[.181,.101],[.149,-.125],[.035,-.213],[-.123,-.136]],.091,navy,.026);
    bolt(kneePlate,[0,-.03,.075],.037);
    const foot=group(leg,"Articulated heel and toe",[ankle[0],0,ankle[2]+.091]); foot.rotation.y=s*.133;
    loft(foot,[0,0,-.205],black,[[.011,.166,.207],[.061,.197,.24],[.166,.205,.245],[.295,.141,.165]],.6);
    loft(foot,[0,0,.265],black,[[.005,.225,.334],[.065,.251,.374],[.146,.253,.373],[.214,.212,.295]],.51);
    loft(foot,[0,0,.187],blue,[[.151,.224,.361,.017],[.233,.237,.352],[.294,.198,.309,-.035],[.418,.161,.222,-.156],[.517,.136,.129,-.185]],.54);
    panel(foot,[0,.234,.524],[[-.19,.065],[.19,.065],[.216,-.013],[.126,-.077],[-.156,-.077]],.121,iron,.018);
    for (const k of [-1,1]) {
      ram(foot,[k*.142,.48,-.102],[k*.198,.199,.344],.039);
      for(let i=0;i<4;i++) box(foot,[k*(.032+i*.051),.103,.633],[.025,.064,.031],rim,.006);
    }
  }

  // Batch the solid assemblies while preserving their names and UVs; ornament
  // and geometry share materials so all views use the same physical model.
  gipsy.updateMatrixWorld(true);
  for (const assembly of gipsy.children) {
    const byMaterial = new Map<T.Material,T.BufferGeometry[]>();
    assembly.traverse(part => {
      if (!(part instanceof T.Mesh) || Array.isArray(part.material)) return;
      const geometry:T.BufferGeometry=part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
      geometry.applyMatrix4(part.matrixWorld);
      if (part.matrixWorld.determinant() < 0) for (const attribute of Object.values(geometry.attributes)) {
        for (let i=0;i<attribute.count;i+=3) for(let k=0;k<attribute.itemSize;k++) {
          const a=(i+1)*attribute.itemSize+k,b=(i+2)*attribute.itemSize+k;
          [attribute.array[a],attribute.array[b]]=[attribute.array[b],attribute.array[a]];
        }
      }
      part.geometry.dispose();
      const list=byMaterial.get(part.material)??[]; list.push(geometry); byMaterial.set(part.material,list);
    });
    assembly.clear(); assembly.position.set(0,0,0);
    for(const [material,list] of byMaterial) {
      const combined=mergeGeometries(list);
      if(!combined) throw new Error("Invalid Danger assembly geometry");
      const part=mesh(assembly,combined,material);
      part.castShadow=part.receiveShadow=material.alphaTest===0;
      list.forEach(geometry=>geometry.dispose());
    }
  }
  return gipsy;
}
