"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { buildGipsyDanger, type DangerPose } from "./gipsy-danger-model";
import { buildLegacyDanger } from "./gipsy-legacy";
import { buildGipsyConnPod } from "./gipsy-conn-pod";

const views = {
  全身: { angle: .26, pitch: -.15, y: 3.03, z: 0, span: 7.85, width: 5.53 },
  正面: { angle: 0, pitch: 0, y: 3.36, z: 0, span: 7.56, width: 5.33 },
  侧面: { angle: Math.PI / 2, pitch: 0, y: 3.36, z: 0, span: 7.79, width: 3.48 },
  背面: { angle: Math.PI, pitch: 0, y: 3.36, z: 0, span: 7.56, width: 5.33 },
  电影近景: { angle: -.285, pitch: -.126, y: 5.59, z: .68, span: 2.7, width: 4.48 },
  驾驶舱: { angle: .553, pitch: .35, y: 6.1, z: .48, span: 1.52, width: 2.2 },
  肩部: { angle: -.89, pitch: .085, y: 5.42, z: .04, span: 2.25, width: 2.75 },
  背部: { angle: 2.881, pitch: .1, y: 5.28, z: -.24, span: 3.35, width: 3.75 },
  腰胯: { angle: .284, pitch: -.061, y: 4.016, z: .167, span: 2.173, width: 2.51 },
  俯视: { angle: .474, pitch: .48, y: 3.557, z: .01, span: 7.083, width: 5.52 },
  反应堆: { angle: .29, pitch: -.115, y: 5.01, z: .74, span: 1.68, width: 2.5 },
  膝后传动: { angle: Math.PI - .32, pitch: .13, y: 1.64, z: -.065, span: 2.7, width: 2.8 },
  前臂: { angle: .73, pitch: .08, y: 4.2, z: 0, span: 2.12, width: 1.74 },
  手部: { angle: -.55, pitch: 1.03, y: 5.57, z: 1.41, span: 1.2, width: 1.61 },
  电击炮: { angle: -.465, pitch: -.206, y: 4, z: 1, span: 1.37, width: 1.46 },
  腿部: { angle: -.48, pitch: .055, y: 2.19, z: 0, span: 4.87, width: 3.72 },
  足弓: { angle: -1.48, pitch: .012, y: .38, z: 0, span: 1.32, width: 1.78 },
  头盔: { angle: 0, pitch: .32, y: 6.2, z: .47, span: 1.36, width: 1.98 },
  仰视: { angle: 0, pitch: -.307, y: 3.08, z: 0, span: 7.52, width: 5.38 },
} as const;
type View = keyof typeof views;
const fullViews: View[] = ["全身", "正面", "侧面", "背面"];
const details: View[] = ["电影近景", "俯视", "驾驶舱", "反应堆", "肩部", "背部", "腰胯", "膝后传动"];
const currentDetails: View[] = ['电影近景','仰视','俯视','头盔',...details.slice(2),'前臂','手部','腿部','足弓'];
type Lighting='海岸晨曦'|'港口雨夜'|'结构检视';

// Linear radiance in world space. Keep the broad sky, thin dock lamps and
// broken water reflections in the same map so GGX can filter them separately
// for polished glass, coated armour and exposed steel.
function makeReflection(pmrem:THREE.PMREMGenerator,mode:Lighting){
  const night=mode==='港口雨夜',day=mode==='海岸晨曦';
  const w=512,h=256,data=new Float32Array(w*h*4);
  const panels=night?[
    [-2.54,.08,8,.9,.31,.13],[-1.4,.095,7,.2,.62,1],[-.66,.042,14,.6,.9,1],
    [-.28,.077,8,1,.56,.23],[.63,.081,6,.3,.76,1],[1.76,.153,6,.95,.18,.11],[2.94,.13,7,.18,.47,1],
  ]:[[-2.3,.25,day?14:4,1,day?.52:.89,day?.2:.73],[-1.13,.12,5,.81,.9,1],[-.45,.076,8,1,.93,.8],
    [.29,.042,5,.84,.97,1],[.93,.155,4,1,.91,.74],[1.95,.078,6,.65,.84,1],[2.82,.15,4,.74,.9,1]];
  for(let j=0;j<h;j++){
    const altitude=(j/h-.5)*Math.PI;
    const sky=THREE.MathUtils.smoothstep(altitude,-.07,.16);
    for(let i=0;i<w;i++){
      const azimuth=(.75-i/w)*Math.PI*2;
      const x=azimuth>Math.PI?azimuth-2*Math.PI:azimuth;
      const wave=Math.sin(j*2.94+Math.sin(9*x+j)*.84)+.37*Math.cos(j*9.13+24*x);
      const ripple=altitude<-.21?wave*.025:0;
      const level=(.27+.17*Math.cos(x*5+altitude*4)+.065*wave)*(1-sky)+sky*(night?.34:1.18)*(.87+.23*Math.sin(6*x+3*altitude));
      let r=level*(night?.47:.74),g=level*(night?.74:.89),b=level;
      for(const [angle,width,power,red,green,blue] of panels){
        const offset=(x-angle+ripple)/width;
        if(Math.abs(offset)>4)continue;
        const elevation=.21+.24*Math.sin(angle*5.7);
        const mask=1-THREE.MathUtils.smoothstep(Math.abs(altitude-elevation),.22,.61);
        const strength=mask*power*Math.exp(-offset*offset)*(altitude<-.25?.66+.19*wave:1);
        r+=red*strength;g+=green*strength;b+=blue*strength;
      }
      const k=(j*w+i)*4;data[k]=r;data[k+1]=g;data[k+2]=b;data[k+3]=1;
    }
  }
  const source=new THREE.DataTexture(data,w,h,THREE.RGBAFormat,THREE.FloatType);
  source.mapping=THREE.EquirectangularReflectionMapping;source.needsUpdate=true;
  const target=pmrem.fromEquirectangular(source);source.dispose();return target;
}

// Keep the matte transparent. Both the occlusion radius and the falloff of the
// scattered highlights are derived from the lens, not the size of a screenshot.
function filmPass(renderer:THREE.WebGLRenderer, camera:THREE.PerspectiveCamera){
  if(!renderer.extensions.has('EXT_color_buffer_float'))return;
  const frame=new THREE.WebGLRenderTarget(1,1,{
    type:THREE.HalfFloatType,samples:Math.min(4,renderer.capabilities.maxSamples),
    depthTexture:new THREE.DepthTexture(1,1,THREE.UnsignedIntType),
  });
  const bright=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:false});
  const size=new THREE.Vector2();
  const uniforms={
    image:{value:frame.texture},depthMap:{value:frame.depthTexture},halo:{value:bright.texture},
    resolution:{value:size},focal:{value:1},clip:{value:new THREE.Vector2(camera.near,camera.far)},
    strength:{value:1},
  };
  const vertexShader=`varying vec2 coord;
    void main(){ coord=uv; gl_Position=vec4(position.xy,0.,1.); }`;
  const scatter=new THREE.ShaderMaterial({uniforms,vertexShader,depthTest:false,depthWrite:false,fragmentShader:`
    uniform sampler2D image;
    uniform vec2 resolution;
    varying vec2 coord;
    void main(){
      vec3 c=vec3(0.);
      for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
        vec3 col=texture2D(image,coord+vec2(float(i),float(j))*1.65/resolution).rgb;
        // Keep out-of-range samples on subpixel bevels out of the halo.
        col=clamp(col,vec3(0.),vec3(9.));
        float peak=max(col.r,max(col.g,col.b));
        c+=col*smoothstep(.7,2.,peak);
      }
      gl_FragColor=vec4(c/25.,1.);
    }`});
  const composite=new THREE.ShaderMaterial({uniforms,vertexShader,depthTest:false,depthWrite:false,fragmentShader:`
    #include <packing>
    uniform sampler2D image,depthMap,halo;
    uniform vec2 resolution,clip;
    uniform float focal,strength;
    varying vec2 coord;
    float distanceAt(vec2 p){return -perspectiveDepthToViewZ(texture2D(depthMap,p).x,clip.x,clip.y);}
    float horizon(vec2 offset,float z,float radius){
      float h=z-distanceAt(coord+offset/resolution);
      return h*inversesqrt(h*h+radius*radius)*(1.-smoothstep(.11,.5,abs(h)));
    }
    void main(){
      vec4 sampleColor=texture2D(image,coord);
      float z=distanceAt(coord);
      vec3 scattered=texture2D(halo,coord).rgb*.12;
      float blocked=0.;
      vec2 dir=vec2(.932,.362);
      for(int i=0;i<16;i++){
        float t=(float(i)+.5)/16.;
        dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
        if(z<clip.y-.1){
          float r=max(z/focal*1.45,.184*t*t);
          vec2 offset=dir*r*focal/z;
          blocked+=max(0.,horizon(offset,z,r)+horizon(-offset,z,r)-.12);
        }
        if(strength>0.){
          vec2 offset=dir*(.003+.06*t*t)*resolution.y/resolution;
          scattered+=(texture2D(halo,coord+offset).rgb+texture2D(halo,coord-offset).rgb)*.026;
        }
      }
      float occlusion=exp(-blocked*.141);
      vec3 spill=scattered*strength;
      float a=max(sampleColor.a,clamp(max(spill.r,max(spill.g,spill.b))*1.8,0.,1.));
      vec3 finalColor=(clamp(sampleColor.rgb,vec3(0.),vec3(64.))*occlusion+spill)/max(a,.0001);
      gl_FragColor=vec4(finalColor,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb*=a;
    }`});
  const quad=new FullScreenQuad(composite);
  return {
    draw(scene:THREE.Scene,bloom:number){
      renderer.getDrawingBufferSize(size);
      frame.setSize(size.x,size.y);bright.setSize(Math.ceil(size.x/6),Math.ceil(size.y/6));
      uniforms.focal.value=camera.projectionMatrix.elements[5]*size.y*.5;
      uniforms.strength.value=bloom;
      renderer.setRenderTarget(frame);renderer.render(scene,camera);
      if(bloom){renderer.setRenderTarget(bright);quad.material=scatter;quad.render(renderer)}
      renderer.setRenderTarget(null);quad.material=composite;quad.render(renderer);
    },
    dispose(){quad.dispose();scatter.dispose();composite.dispose();frame.dispose();bright.dispose()},
  };
}
const podViews = {
  全身: {angle: -.41, pitch: .085, y: 1.27, z: 0, span: 2.95, width: 1.82},
  正面: {angle: 0, pitch: 0, y: 1.27, z: 0, span: 2.92, width: 1.76},
  侧面: {angle: Math.PI / 2, pitch: 0, y: 1.27, z: 0, span: 2.92, width: 1.77},
  背面: {angle: Math.PI, pitch: 0, y: 1.27, z: 0, span: 2.92, width: 1.76},
} as const;

function makeRain() {
  const canvas = document.createElement("canvas");
  canvas.width = 1200; canvas.height = 980;
  const ctx = canvas.getContext("2d")!;
  let salt = 1729;
  const random = () => (salt = (Math.imul(salt, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 2380; i++) {
    const x = random()*1200, y = random()*980;
    const length = 8 + random()**3*60;
    ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x-length*.3,y+length);
    ctx.lineWidth = .36 + random()**3*1.55;
    ctx.strokeStyle = `rgba(192,222,255,${.025+random()*.206})`;ctx.stroke();
  }
  for(let i=0;i<125;i++){
    const x=random()*1200,y=random()*980,r=3+random()**3*23;
    const bokeh=ctx.createRadialGradient(x,y,0,x,y,r);
    bokeh.addColorStop(0,'#99caff08');bokeh.addColorStop(.64,'#a5d2ff13');bokeh.addColorStop(1,'#badeff00');
    ctx.fillStyle=bokeh;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  for(let i=0;i<65;i++){
    const x=random()*1200,y=random()*980,r=30+random()**3*216;
    const haze=ctx.createRadialGradient(x,y,0,x,y,r);
    haze.addColorStop(0,i%3?'#81b4cc17':'#46769726');haze.addColorStop(1,'#688cbb00');
    ctx.fillStyle=haze;ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  return `url(${canvas.toDataURL()})`;
}

// Ground spray is anchored in world space at the two contact patches. A few
// separate plumes preserve parallax when the viewer goes behind the ankles.
function makeSpray() {
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=256;
  const ctx=canvas.getContext('2d')!;
  let seed=264;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<620;i++){
    const t=rand()*2-1,edge=1-t*t;
    const x=384+t*342,y=201-edge*(6+rand()**3*106)*(.36+Math.abs(t)*1.62);
    const radius=8+rand()*edge*31;
    const cloud=ctx.createRadialGradient(x,y,0,x,y,radius);
    cloud.addColorStop(0,i%2?'#c6e1ef4a':'#7b9aae5a');cloud.addColorStop(1,'#8bb4c600');
    ctx.fillStyle=cloud;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
  }
  for(let i=0;i<4700;i++){
    const t=rand()*2-1,x=384+t*366,y=195+rand()*38-(1-t*t)*rand()**3*183*(.2+Math.abs(t)*1.87);
    ctx.strokeStyle=`rgba(220,244,255,${rand()*.82})`;ctx.lineWidth=.4+rand()*2.45;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+rand()*18*t,y-rand()*8);ctx.stroke();
  }
  // Feather the waterline in both directions so overlapping plumes leave no
  // straight billboard edge when viewed across the forefoot or from above.
  ctx.globalCompositeOperation='destination-in';
  const foot=ctx.createLinearGradient(0,155,0,233);
  foot.addColorStop(0,'#fff');foot.addColorStop(.52,'#ffffffbc');foot.addColorStop(1,'#fff0');
  ctx.fillStyle=foot;ctx.fillRect(0,0,768,256);
  const edge=ctx.createLinearGradient(0,0,768,0);
  edge.addColorStop(0,'#fff0');edge.addColorStop(.32,'#fff');edge.addColorStop(.68,'#fff');edge.addColorStop(1,'#fff0');
  ctx.fillStyle=edge;ctx.fillRect(0,0,768,256);
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;return tex;
}

function disposeModel(model: THREE.Object3D) {
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  model.traverse(part => {
    if (!(part instanceof THREE.Mesh)) return;
    part.geometry.dispose();
    for (const material of [part.material].flat() as THREE.MeshStandardMaterial[]) {
      materials.add(material);
      if (material.map) textures.add(material.map);
      if (material.emissiveMap) textures.add(material.emissiveMap);
      if (material.bumpMap) textures.add(material.bumpMap);
      if (material.roughnessMap) textures.add(material.roughnessMap);
    }
  });
  materials.forEach(material => material.dispose());
  textures.forEach(texture => texture.dispose());
}

export function GipsyDangerViewer({connPod = false,legacy=false}: {connPod?: boolean,legacy?:boolean}) {
  const mount = useRef<HTMLDivElement>(null);
  const setView = useRef<(view: View) => void>(() => {});
  const setLight = useRef<(mode: Lighting) => void>(() => {});
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [view, setActiveView] = useState<View>("全身");
  const [orbiting,setOrbiting]=useState(false);
  const [mode, setMode] = useState<Lighting>(connPod?'结构检视':legacy?'港口雨夜':'海岸晨曦');
  const [pose,setPose]=useState<DangerPose>('出战');
  const [charging,setCharging]=useState(false);
  const toggleDischarge=useRef<()=>void>(()=>{});
  const changePose=useRef<(next:DangerPose)=>void>(()=>{});
  const current=!connPod&&!legacy;

  useEffect(() => {
    const host = mount.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      setStatus("error");
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = .91;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate=false;
    renderer.shadowMap.needsUpdate=true;
    const canvas = renderer.domElement;
    canvas.tabIndex = 0;
    canvas.setAttribute("aria-label", connPod ? "危险流浪者独立头舱 3D 样件，可拖动环视" : "危险流浪者 3D 模型，可拖动环视");
    host.append(canvas);
    host.parentElement?.style.setProperty("--gipsy-rain", makeRain());

    const scene = new THREE.Scene();
    let stance:DangerPose='出战';
    const pmrem = new THREE.PMREMGenerator(renderer);
    const reflections=new Map<Lighting,THREE.WebGLRenderTarget>();
    if(!current){
      const room=new RoomEnvironment();
      const environment=pmrem.fromScene(room,.09);room.dispose();
      reflections.set('结构检视',environment);scene.environment=environment.texture;
    }
    const sky = new THREE.HemisphereLight(0xc6e5ff, 0x324458, 1.07);
    const key = new THREE.DirectionalLight(0xb9d8fb, 2.35);
    key.position.set(-4, 7.2, 4);
    key.target.position.set(0,connPod?1.24:3.42,0);
    key.castShadow=true;
    const shadowCamera=key.shadow.camera;
    shadowCamera.left=-4.15;shadowCamera.right=4.15;shadowCamera.bottom=-4.13;shadowCamera.top=4.13;
    if(connPod){shadowCamera.left=-1.66;shadowCamera.right=1.66;shadowCamera.top=1.72;shadowCamera.bottom=-1.72;shadowCamera.updateProjectionMatrix();}
    shadowCamera.near=.3;shadowCamera.far=19;
    key.shadow.mapSize.set(2048,2048);key.shadow.normalBias=.015;key.shadow.bias=-.00022;
    const rim = new THREE.DirectionalLight(0x8cc3ff, 4.3);
    rim.position.set(2.8, 4.8, -5.2);
    const warm = new THREE.DirectionalLight(0xff9350, 2.55);
    warm.position.set(-.9, -.36, 2.1);
    const engine = new THREE.PointLight(0xff701b, current?.155:.30, 1.17, 1.61);
    const muzzleLights=current?[0,1].map(()=>{
      const light=new THREE.PointLight(0x359fff,0,.69,1.65);
      scene.add(light);return light;
    }):[];
    engine.position.set(0, 5.061, .98);
    const aft = new THREE.DirectionalLight(0xbadfff, 1.35);
    aft.position.set(-3.5, 2.8, -4.5);
    const ocean = new THREE.DirectionalLight(0x99e1ff,0);
    ocean.position.set(5,2.71,1.48);
    const fire = new THREE.PointLight(0xff7622,0,5.9,1.4);
    fire.position.set(-2.5,1.1,1.3);
    scene.add(sky, key, key.target, rim, warm, aft, ocean, fire);
    if(current){
      const dock=new THREE.SpotLight(0xff903c,104,17,.64,.55,1.23);
      dock.position.set(-5.8,4,-2.8);dock.target.position.set(0,3.1,0);
      const cool=new THREE.SpotLight(0xa8dafa,99,18,.68,.55,1.25);
      cool.position.set(5,7,-4.5);cool.target.position.set(0,3.4,0);
      const top=new THREE.SpotLight(0xfff3db,24,18,.78,.7,1);
      top.position.set(0,10,2);top.target.position.set(0,3,0);
      scene.add(dock,dock.target,cool,cool.target,top,top.target);
    }
    if(!connPod)scene.add(engine);

    const canvasGlow=document.createElement("canvas"); canvasGlow.width=canvasGlow.height=128;
    const ctx=canvasGlow.getContext("2d")!;
    const light=ctx.createRadialGradient(64,64,0,64,64,64);
    light.addColorStop(0,"#ffc481ab"); light.addColorStop(.248,"#ff942c45");
    light.addColorStop(.62,"#ff5d0b13"); light.addColorStop(1,"#ff550000");
    ctx.fillStyle=light;ctx.fillRect(0,0,128,128);
    const glowMap=new THREE.CanvasTexture(canvasGlow);
    glowMap.colorSpace=THREE.SRGBColorSpace;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({map: glowMap, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, toneMapped:false}));
    glow.position.set(0,5.059,.808); glow.scale.setScalar(1.92);
    if(!connPod)scene.add(glow);
    const beacons=current?[-1,1].map(()=>{
      const m=new THREE.SpriteMaterial({map:glowMap,blending:THREE.AdditiveBlending,depthWrite:false,color:0x9deaff,transparent:true,toneMapped:false});
      const sprite=new THREE.Sprite(m);sprite.scale.set(.347,.193,1);scene.add(sprite);return sprite;
    }):[];
    const contact=document.createElement("canvas"); contact.width=contact.height=128;
    const shadow=contact.getContext("2d")!;
    const shade=shadow.createRadialGradient(64,64,6,64,64,64);
    shade.addColorStop(0,"#01050aef");shade.addColorStop(.42,"#01050a9e");shade.addColorStop(1,"#01050a00");
    shadow.fillStyle=shade;shadow.fillRect(0,0,128,128);
    const contactMap=new THREE.CanvasTexture(contact);
    const contactMaterial=new THREE.MeshBasicMaterial({map:contactMap,transparent:true,depthWrite:false,toneMapped:false});
    const shadows:THREE.Mesh[]=[];
    const sprayMap=makeSpray();
    const plumes:THREE.Sprite[]=[];
    let sprayEnabled=false;
    if(current)for(let i=0;i<8;i++){
      const plume=new THREE.Sprite(new THREE.SpriteMaterial({map:sprayMap,transparent:true,depthWrite:false,toneMapped:false}));
      const width=2.16+(i%3)*.436;
      plume.scale.set(width,width*.31,1);plume.material.opacity=.46+i%3*.084;scene.add(plume);plumes.push(plume);
    }
    const contactGeometry=new THREE.PlaneGeometry(connPod?2.38:1.82,connPod?2.38:2.71);
    for(const side of connPod?[0]:[-1,1]) {
      const footShadow=new THREE.Mesh(contactGeometry,contactMaterial);
      footShadow.position.set(side*1.007,.001,side<0?.337:-.057);footShadow.rotation.x=-Math.PI/2;
      scene.add(footShadow);shadows.push(footShadow);
    }

    const camera = new THREE.PerspectiveCamera(31, 1, .05, 100);
    const film=current?filmPass(renderer,camera):undefined;
    let bloom=0;
    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0, connPod?1.27:3.24, 0);
    controls.enablePan = false;
    controls.minDistance = connPod?1.6:1.43;
    controls.maxDistance = connPod?13:75;
    controls.maxPolarAngle = current ? Math.PI / 2 + .58 : Math.PI * .79;
    let model: THREE.Object3D | undefined;
    let selected: View = "全身";
    const facing=new THREE.Vector3(),ray=new THREE.Vector3();

    // OrbitControls clamps angles, but dollying out can still cross the floor.
    // Keep the focus and orbit radius fixed at the waterline for any input.
    function keepAboveGround(){
      const floor=.145;
      if(connPod||camera.position.y>=floor)return;
      const offset=ray.subVectors(camera.position,controls.target);
      const dy=floor-controls.target.y;
      const horizontal=Math.sqrt(Math.max(0,offset.lengthSq()-dy*dy));
      offset.y=0;offset.setLength(horizontal);offset.y=dy;
      camera.position.copy(controls.target).add(offset);
      camera.position.y=floor;
      camera.lookAt(controls.target);
    }
    function render() {
      keepAboveGround();
      if(current){
        glow.material.opacity=THREE.MathUtils.smoothstep(ray.subVectors(camera.position,glow.position).normalize().dot(facing),.08,.64);
        for(const flare of beacons)flare.material.opacity=glow.material.opacity*.65;
      }
      if(film)film.draw(scene,bloom);else renderer.render(scene, camera);
    }
    function orient(next: View) {
      selected = next;
      setOrbiting(false);
      for(const plume of plumes)plume.visible=sprayEnabled&&next!=='足弓';
      const clasped=current&&stance==='警戒';
      const fullBody=current&&next==='全身';
      // Match the 31-degree three-quarter lens of Crimson Typhoon, fitted to
      // the narrower span of this two-arm rig. Reserve the low shot for 仰视.
      const {angle,pitch,y,z,span,width} = connPod ? podViews[next as keyof typeof podViews] : fullBody ? {
        angle:clasped?-.25:-.56,pitch:clasped?-.025:-.136,y:clasped?3.27:3.245,z:0,
        span:clasped?7.92:7.79,width:clasped?5.14:5.84,
      } : current&&next==='电影近景'&&!clasped ? {
        angle:-.61,pitch:-.29,y:4.84,z:.31,span:4.08,width:6.19,
      } : views[next];
      if(current&&next==='仰视'){
        const yaw=-.26,eye=.16;
        const range=Math.max(6.35,(clasped?5.5:6.01)/camera.aspect);
        const top=Math.atan2(6.85-eye,range-(clasped?.72:.35));
        const bottom=-Math.atan2(eye,range-2.33);
        const tilt=(top+bottom)/2;
        camera.fov=THREE.MathUtils.radToDeg((top-bottom)*1.081);
        camera.updateProjectionMatrix();
        controls.target.set(0,eye+range*Math.tan(tilt),0);
        camera.position.set(controls.target.x+range*Math.sin(yaw),eye,range*Math.cos(yaw));
        if(!controls.update())render();setActiveView(next);return;
      }
      camera.fov=connPod?(next==="全身"?27:17):fullBody?31:next==="全身"?41:next==="电影近景"?29:next==='头盔'?18:fullViews.includes(next)?10:next==='足弓'?21:next==='驾驶舱'?29:25;
      camera.updateProjectionMatrix();
      const distance = Math.max(span, width / camera.aspect) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      const x=next==='肩部'?-1.18:fullBody&&clasped?-.05:0;
      const nearUpper=clasped&&!fullViews.includes(next)&&next!=='膝后传动'&&next!=='俯视'&&next!=='仰视';
      const joint=model?.userData.targets?.[next];
      if(next==='手部')controls.target.set(.073,y,z);
      else if(joint)controls.target.copy(joint);
      else controls.target.set(x,y-(nearUpper?.084:0),z);
      camera.position.set(distance*Math.sin(angle)*Math.cos(pitch),distance*Math.sin(pitch),distance*Math.cos(angle)*Math.cos(pitch)).add(controls.target);
      if(!controls.update())render();
      setActiveView(next);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Home") { e.preventDefault(); orient("全身"); return; }
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
      e.preventDefault();
      const spherical = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      if (e.key === "ArrowLeft") spherical.theta -= .17;
      if (e.key === "ArrowRight") spherical.theta += .17;
      if (e.key === "ArrowUp") spherical.phi -= .12;
      if (e.key === "ArrowDown") spherical.phi += .12;
      camera.position.setFromSpherical(spherical.makeSafe()).add(controls.target);
      controls.update();
      setOrbiting(true);
    }
    setView.current = orient;
    let weather:Lighting='海岸晨曦';
    function surfaceFinish(){
      model?.traverse(part=>{
        if(!(part instanceof THREE.Mesh)||!part.material.userData.wetness)return;
        const coat=part.material;
        coat.userData.wetness.value=weather==='港口雨夜'?1:0;
        coat.roughness=weather==='港口雨夜'?.53:weather==='海岸晨曦'?.65:.7;
        coat.bumpScale=weather==='港口雨夜'?.0048:.0038;
        coat.clearcoat=weather==='港口雨夜'?.32:.145;
        coat.clearcoatRoughness=weather==='港口雨夜'?.24:.355;
      });
    }
    setLight.current = (lightMode) => {
      const day=lightMode==='海岸晨曦',night=lightMode==='港口雨夜';
      scene.environmentIntensity=day?.433:night?.29:.76;
      key.color.set(day?0xc4e0ff:night?0xa6d3ff:0xf3f5ff); key.intensity=day?3.37:night?2.84:2.43;
      sky.intensity=day?1.51:night?1.08:1.75;
      rim.intensity=day?6.81:night?5.34:2.18;
      aft.intensity=day?2.35:night?1.35:1.88;
      warm.intensity=day?.71:night?(connPod?1.53:1.73):.35;
      ocean.intensity=day?1.48:night?.75:0;
      fire.intensity=day?8.3:night?12.9:0;
      renderer.toneMappingExposure=day?1.019:night?.946:1.01;
      if(current){
        weather=lightMode;surfaceFinish();
        if(!reflections.has(lightMode))reflections.set(lightMode,makeReflection(pmrem,lightMode));
        scene.environment=reflections.get(lightMode)!.texture;
        bloom=day?.235:night?.365:0;
        scene.environmentIntensity=day?.29:night?.235:.44;
        sky.intensity=day?.67:night?.46:.94;
        key.color.set(day?0xffdab3:night?0xb6dbff:0xfff5eb);
        key.position.set(-7,day?6:9,day?2:4);key.intensity=day?3.4:night?2.52:3.05;
        key.shadow.normalBias=.007;key.shadow.bias=-.00009;
        rim.position.set(2,5,-5);rim.intensity=day?4.62:night?4.9:2.5;
        aft.color.set(day?0xffa75c:0xbadfff);aft.intensity=day?4.25:night?.76:1.45;
        fire.intensity=day?3.1:night?7.5:0;
        fire.color.set(night?0xff472b:0xffa347);
        fire.position.set(night?3.3:-3.9,night?3.96:2.3,2.1);
        warm.intensity=day?.25:.16;
        ocean.intensity=day?.66:night?.78:.45;
        renderer.toneMappingExposure=day?.846:night?.765:.98;
        engine.intensity=day?.365:night?.47:.145;
        for(const lamp of muzzleLights)lamp.intensity=day?.103:night?.158:.068;
        glow.scale.setScalar(1.33);
        renderer.shadowMap.needsUpdate=true;
      }
      glow.visible=!film&&(day||night);
      for(const flare of beacons)flare.visible=day||night;
      sprayEnabled=day||night;
      for(const plume of plumes){
        plume.visible=sprayEnabled&&selected!=='足弓';
        plume.material.color.set(day?0xffeedd:0x8ec5eb);
      }
      render(); setMode(lightMode);
    };
    controls.addEventListener("change", render);
    controls.addEventListener("start", () => setOrbiting(true));
    canvas.addEventListener("keydown", onKey);
    const size = new ResizeObserver(() => {
      const {clientWidth: width, clientHeight: height} = host;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      orient(selected);
    });
    size.observe(host);

    let arcTime:{value:number}|undefined;
    let pulseFrame=0;
    function discharge(seconds:number){
      if(!arcTime)return;
      arcTime.value=seconds;
      const intensity=weather==='港口雨夜'?.158:weather==='海岸晨曦'?.103:.068;
      muzzleLights.forEach((light,i)=>{
        const pulse=.5+.5*Math.sin(4.2*seconds+i*2.5+.47*Math.sin(seconds*13));
        light.intensity=intensity*(seconds?1.1+pulse*1.65:1);
      });
    }
    function stopDischarge(){
      cancelAnimationFrame(pulseFrame);pulseFrame=0;
      discharge(0);setCharging(false);
    }
    toggleDischarge.current=()=>{
      if(!arcTime)return;
      if(pulseFrame){stopDischarge();render();return}
      const start=performance.now();let last=-Infinity;
      function animate(now:number){
        pulseFrame=requestAnimationFrame(animate);
        if(now-last<1000/30)return;
        last=now;discharge((now-start)/1000);render();
      }
      pulseFrame=requestAnimationFrame(animate);setCharging(true);
    };
    function install(next:DangerPose){
      const fresh=connPod?buildGipsyConnPod():legacy?buildLegacyDanger():buildGipsyDanger(next);
      if(pulseFrame)stopDischarge();
      arcTime=undefined;
      if(model){scene.remove(model);disposeModel(model)}
      model=fresh;stance=next;
      scene.add(model);
      if(current){
        surfaceFinish();
        const streamer=model.getObjectByName('Electrode streamer');
        if(streamer instanceof THREE.Mesh)arcTime=streamer.material.userData.arcTime;
        const ignition=model.userData.ignition as number[];
        muzzleLights.forEach((lamp,i)=>{
          const source=model!.userData.emitters[i];
          lamp.visible=!!source;
          if(source)lamp.position.copy(source);
        });
        facing.fromArray(model.userData.forward);
        glow.position.fromArray(ignition);engine.position.copy(glow.position).addScaledVector(facing,.25);
        for(const [i,flare] of beacons.entries())flare.position.fromArray(model.userData.beacons[i]);
        for(const [i,shadow] of shadows.entries())shadow.position.fromArray(model.userData.contacts[i]).setY(.001);
        plumes.forEach((plume,i)=>{
          const a=i*Math.PI*.5+.391;
          plume.position.copy(shadows[i<4?0:1].position).add(new THREE.Vector3(.46*Math.cos(a),plume.scale.y*.249,.94*Math.sin(a)));
        });
      }
      renderer.shadowMap.needsUpdate=true;
      setPose(next);
    }
    changePose.current=(next)=>{
      if(next===stance)return;
      install(next);
      orient(selected==='手部'||selected==='电击炮'?(next==='警戒'?'手部':'电击炮'):selected);
    };
    try {
      install(stance);
      setLight.current(connPod?'结构检视':legacy?'港口雨夜':'海岸晨曦');
      setStatus("ready");
    } catch (error) {
      console.error("Gipsy Danger could not be built", error);
      setStatus("error");
    }

    return () => {
      cancelAnimationFrame(pulseFrame);
      size.disconnect();
      canvas.removeEventListener("keydown", onKey);
      controls.dispose();
      if (model) disposeModel(model);
      glowMap.dispose(); glow.material.dispose();
      for(const flare of beacons)flare.material.dispose();
      plumes.forEach(plume=>plume.material.dispose());sprayMap.dispose();
      key.shadow.dispose();
      contactMap.dispose();contactMaterial.dispose();contactGeometry.dispose();
      reflections.forEach(target=>target.dispose());pmrem.dispose();
      film?.dispose();
      renderer.dispose();
      canvas.remove();
    };
  }, [connPod,legacy,current]);

  const buttons=(names: View[])=>names.map(name=><button key={name} type="button" disabled={status !== "ready"} aria-pressed={!orbiting&&view === name} onClick={()=>setView.current(name)}>{name}</button>);

  return <main className="ct-page gipsy-page" data-conn-pod={connPod} aria-labelledby="gipsy-title">
    <header className="ct-heading">
      <div className="ct-titleblock"><h1 id="gipsy-title">危险流浪者</h1><p className="ct-subtitle">GIPSY DANGER <i/> {connPod?"01 · 驾驶舱":"MARK III"}</p></div>
      {current&&<nav className="ct-pose" aria-label="机体姿势">{(['警戒','出战'] as const).map(p=><button key={p} type="button" disabled={status!=='ready'} aria-pressed={p===pose} onClick={()=>changePose.current(p)}>{p}</button>)}</nav>}
    </header>
    <section className="ct-workbench" data-pacific={current} aria-label="危险流浪者模型检视台">
      <div className="ct-stage-wrap" data-ready={status === "ready"} data-cinema={mode!=='结构检视'} data-day={mode==='海岸晨曦'} data-wide={fullViews.includes(view)||view==="电影近景"||view==="俯视"||view==='仰视'} data-close={!fullViews.includes(view)}>
        <div ref={mount} className="ct-stage gipsy-stage"/>
        {status !== "ready" && <div className="ct-loading" role="status">{status === "error" ? "三维模型未能加载" : "正在载入三维模型"}</div>}
        <nav className="ct-views" aria-label="危险流浪者观察角度">{connPod ? <>
          <button type="button" disabled={status!=="ready"} aria-pressed={!orbiting&&view==="全身"} onClick={()=>setView.current("全身")}>斜前方</button>
          {buttons(fullViews.slice(1))}
        </> : buttons(fullViews)}</nav>
        <p className="ct-drag-hint">拖动环视 <b>·</b> 滚轮或双指缩放</p>
      </div>
      <aside className="ct-specs" aria-label="危险流浪者资料">
        <div className="ct-spec-head"><span>{connPod?"分部建模 / 01":"机体档案"}</span><span>MK — 03</span></div>
        <p className="ct-spec-label">GIPSY DANGER</p>
        <h2>{connPod?"驾驶舱总成":"第三代猎人机甲"}</h2>
        {connPod ? <p className="gipsy-part-copy">独立样件：头盔、金色面罩、后部散热舱与颈座。拖动可检查背面和底部连接。</p> : <nav className="ct-details gipsy-details" aria-label="取景与局部检视">
          <p>取景{current&&pose==='出战'&&<button type="button" className="ct-solo" disabled={status!=='ready'} aria-pressed={charging} onClick={()=>toggleDischarge.current()}>{charging?'停止放电':'双炮放电'}</button>}</p>
          <div>{buttons(current?currentDetails.map(name=>name==='手部'&&pose==='出战'?'电击炮':name):details)}</div>
        </nav>}
        <nav className="ct-details gipsy-light" aria-label={current?'场景与灯光':'灯光模式'}><p>{current?'场景':'灯光'}</p><div>
          {current&&<button type="button" disabled={status!=="ready"} aria-pressed={mode==='海岸晨曦'} onClick={()=>setLight.current('海岸晨曦')}>海岸晨曦</button>}
          <button type="button" disabled={status!=="ready"} aria-pressed={mode==='港口雨夜'} onClick={()=>setLight.current('港口雨夜')}>{connPod?"电影布光":"港口雨夜"}</button>
          <button type="button" disabled={status!=="ready"} aria-pressed={mode==='结构检视'} onClick={()=>setLight.current('结构检视')}>结构检视</button>
        </div></nav>
        <a className="gipsy-previous" href={current?"#gipsy-previous":"#gipsy"}>{current?"对照上一版整机":"返回新版整机"}</a>
      </aside>
    </section>
  </main>;
}
