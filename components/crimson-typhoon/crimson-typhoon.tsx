"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Maximize2, Pause, Play, RotateCcw } from "lucide-react";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildJaeger, randomSource, torsoLift, combatDrop, headLift, type Stance } from "./model";

// One static, seeded foreground pass, outside the exported model. Avoid the face
// and chest; the shipyard mist is only visible in the full-length composition.
function seaSpray(){
  const canvas=document.createElement('canvas');canvas.width=1440;canvas.height=480;
  const ctx=canvas.getContext('2d')!,rng=randomSource(341);
  ctx.scale(1,.56);
  for(let i=0;i<628;i++){
    const x=rng()*1440,y=445+Math.sin(x*.016)*36+rng()*139,r=29+125*rng();
    const cloud=ctx.createRadialGradient(x,y,0,x,y,r);
    cloud.addColorStop(0,i%3===0?'rgba(236,215,178,.043)':'rgba(166,188,200,.055)');
    cloud.addColorStop(1,'rgba(149,168,184,0)');
    ctx.fillStyle=cloud;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  ctx.resetTransform();
  for(let i=0;i<1600;i++){
    const x=rng()*1440,y=290+rng()*131;
    const c=Math.abs(Math.sin(x*.011)*Math.sin(x*.03));
    ctx.fillStyle=`rgba(195,206,209,${rng()*.17*c})`;
    ctx.fillRect(x,y,1+rng()*18,.31+rng()*.84);
  }
  return `url(${canvas.toDataURL()})`;
}

const views = {
  全身: {angle:-.235, pitch:-.149, x:-.16, y:3.245, z:0, span:8.17, width:6.432, fov:31},
  正面: {angle:0, pitch:0, x:-.23, y:3.41, z:0, span:7.62, width:6.89, fov:10},
  双臂侧: {angle:-Math.PI/2, pitch:0, x:0, y:3.41, z:.025, span:7.73, width:4, fov:10},
  背面: {angle:Math.PI, pitch:0, x:-.23, y:3.41, z:0, span:7.62, width:6.89, fov:10},
  驾驶舱: {angle:.553, pitch:.174, x:0, y:5.717+headLift, z:.74, span:2.22, width:2.73, fov:31},
  左肩: {angle:.57, pitch:.29, x:1.75, y:5.89, z:.18, span:2.20, width:2.55, fov:25},
  肩架: {angle:-.922, pitch:.407, x:-1.588, y:5.488, z:.035, span:2.213, width:2.759, fov:25},
  右手圆盘: {angle:-1.092, pitch:.131, x:-2.173, y:2.865, z:.374, span:2.313, width:3.145, fov:20},
  左手三爪: {angle:.167, pitch:-.38, x:1.936, y:2.695, z:.541, span:1.624, width:1.69, fov:22},
  足部: {angle:-1.697, pitch:.062, x:-1.107, y:.662, z:.015, span:1.897, width:2.43, fov:21},
  喷气背包: {angle:Math.PI-.377, pitch:.068, x:0, y:5.327, z:-.824, span:3.09, width:3.44, fov:25},
  膝后: {angle:Math.PI+.23, pitch:.047, x:0, y:2.443, z:-.117, span:3.37, width:3.97, fov:23},
  胸背: {angle:.49, pitch:.07, x:0, y:5.57, z:0, span:3.42, width:4.94, fov:23},
  左胸: {angle:.494, pitch:.282, x:.634, y:5.566, z:.788, span:1.25, width:1.63, fov:17},
  腹部: {angle:-.19, pitch:.041, x:0, y:4.194, z:.442, span:2.369, width:2.296, fov:28},
  双臂: {angle:-.862, pitch:.02, x:-2.07, y:4.411, z:.2, span:5.327, width:4.177, fov:30},
  重臂: {angle:.56, pitch:.04, x:1.95, y:4.075, z:.514, span:5.229, width:3.6, fov:25},
  髋膝: {angle:-.35, pitch:.03, x:0, y:3.036, z:.244, span:2.797, width:3.93, fov:23},
  小腿与脚: {angle:.66, pitch:.132, x:0, y:1.256, z:.165, span:3.193, width:4.246, fov:25},
};
type ViewName = keyof typeof views;
const details:ViewName[]=['驾驶舱','胸背','左胸','腹部','肩架','左肩','喷气背包','双臂','重臂','右手圆盘','左手三爪','髋膝','膝后','小腿与脚','足部'];
const assemblyIDs:Partial<Record<ViewName,number[]>>={驾驶舱:[2],胸背:[1,3],左胸:[1],腹部:[1,4],肩架:[10],左肩:[7],双臂:[8,9,10],右手圆盘:[8,9],重臂:[7],左手三爪:[7],足部:[5],髋膝:[4,5,6],膝后:[5,6],小腿与脚:[5,6],喷气背包:[3]};
const angles={正视:0,侧视:Math.PI/2,后视:Math.PI};
type Angle=keyof typeof angles;

export function CrimsonTyphoon() {
  const host=useRef<HTMLDivElement>(null), model=useRef<THREE.Group|null>(null);
  const [active,setActive]=useState<ViewName|null>('全身');
  const [direction,setDirection]=useState<Angle|null>(null);
  const [isolated,setIsolated]=useState(false);
  const [stance,setStance]=useState<Stance>('警戒');
  const [night,setNight]=useState(true);
  const lighting=useRef<(rain:boolean)=>void>(()=>{});
  const switchStance=useRef<(next:Stance)=>void>(()=>{});
  const isolate=useRef<(enabled:boolean)=>void>(()=>{});
  const [exportFailed,setExportFailed]=useState(false);
  const [playing,setPlaying]=useState(false),[ready,setReady]=useState(false),[error,setError]=useState(false),[exporting,setExporting]=useState(false);
  const view=useRef<(name:ViewName,dir?:Angle)=>void>(()=>{});const play=useRef(playing);useEffect(()=>{play.current=playing},[playing]);

  useEffect(()=>{
    const root=host.current;if(!root)return;const mount=root;let frame=0;
    let renderer:THREE.WebGLRenderer|undefined,scene:THREE.Scene|undefined,observer:ResizeObserver|undefined;
    const disposers:(()=>void)[]=[];
    async function init(){try{
      mount.parentElement?.style.setProperty('--spray',seaSpray());
      const streaks=document.createElement('canvas');streaks.width=1600;streaks.height=1200;
      const drizzle=streaks.getContext('2d')!,r=randomSource(654);
      for(let i=0;i<2400;i++){
        const x=r()*1600,y=r()*1200,l=4+Math.pow(r(),3)*32;
        drizzle.strokeStyle=`rgba(182,218,249,${r()*.19})`;drizzle.lineWidth=.3+r()*.85;
        drizzle.beginPath();drizzle.moveTo(x,y);drizzle.lineTo(x-l*.281,y+l);drizzle.stroke();
      }
      mount.style.setProperty('--drizzle',`url(${streaks.toDataURL()})`);
      const world=new THREE.Scene();scene=world;
      let preset=views.全身;
      const camera=new THREE.PerspectiveCamera(preset.fov,1,.05,220);let distance=11,azimuth=preset.angle,elevation=preset.pitch;
      const target=new THREE.Vector3(preset.x,preset.y,preset.z);
      function aim(){camera.position.set(target.x+distance*Math.sin(azimuth)*Math.cos(elevation),target.y+distance*Math.sin(elevation),target.z+distance*Math.cos(azimuth)*Math.cos(elevation));camera.lookAt(target)}aim();
      const gl=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});renderer=gl;
      gl.setPixelRatio(Math.min(devicePixelRatio,1.8));gl.shadowMap.enabled=true;gl.shadowMap.type=THREE.PCFSoftShadowMap;
      gl.shadowMap.autoUpdate=false;gl.shadowMap.needsUpdate=true;
      gl.outputColorSpace=THREE.SRGBColorSpace;gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=.792;mount.appendChild(gl.domElement);
      gl.domElement.setAttribute('aria-label','可旋转、可导出的暴风赤红详细三维模型');gl.domElement.tabIndex=0;

      const pmrem=new THREE.PMREMGenerator(gl),room=new RoomEnvironment(),env=pmrem.fromScene(room,.09);world.environment=env.texture;disposers.push(()=>env.dispose());world.environmentIntensity=.245;room.dispose();pmrem.dispose();
      world.add(new THREE.HemisphereLight('#c6d5da','#202326',.58));
      const keyLight=new THREE.DirectionalLight('#ffe6d0',2.85);keyLight.position.set(-7,9,4);keyLight.target.position.set(0,3,0);world.add(keyLight.target);keyLight.shadow.normalBias=.008;keyLight.castShadow=true;keyLight.shadow.mapSize.set(2048,2048);keyLight.shadow.bias=-.00012;world.add(keyLight);
      const warm=new THREE.SpotLight('#ff9a4c',95,17,.62,.52,1.2);warm.position.set(-5.8,4,-2.8);warm.target.position.set(-.1,3.1,0);warm.castShadow=true;warm.shadow.mapSize.set(1024,1024);warm.shadow.normalBias=.015;world.add(warm,warm.target);
      const rim=new THREE.SpotLight('#a8dafa',121,18,.68,.55,1.25);rim.position.set(5,7,-4.5);rim.target.position.set(0,3.4,0);world.add(rim,rim.target);
      const top=new THREE.SpotLight('#f9f2dc',31,18,.78,.7,1);top.position.set(0,10,2);top.target.position.set(0,3,0);world.add(top,top.target);
      const redFill=new THREE.PointLight('#ff6a36',5,10,1.4);redFill.position.set(-3.9,2.3,2.1);world.add(redFill);
      const tealFill=new THREE.PointLight('#98c7ea',15,11,1.5);tealFill.position.set(3.6,4.1,3.6);world.add(tealFill);
      const bounce=new THREE.PointLight('#ffdfbe',2.9,6,1.6);bounce.position.set(-.75,4.23,2.62);world.add(bounce);
      // Keep the harbour skyline behind the feet; a contact shadow follows each sole.
      const occlusion=document.createElement('canvas');occlusion.width=occlusion.height=256;
      const brush=occlusion.getContext('2d')!,fade=brush.createRadialGradient(128,128,0,128,128,128);
      fade.addColorStop(0,'rgba(3,8,12,.96)');fade.addColorStop(.42,'rgba(4,9,13,.85)');fade.addColorStop(1,'rgba(5,9,13,0)');
      brush.fillStyle=fade;brush.fillRect(0,0,256,256);
      const soleMap=new THREE.CanvasTexture(occlusion);
      const shadows:THREE.Mesh[]=[];
      for(const side of [-1,1]){
        const shadow=new THREE.Mesh(new THREE.PlaneGeometry(2.8,3.68),new THREE.MeshBasicMaterial({map:soleMap,transparent:true,depthWrite:false,side:THREE.DoubleSide}));
        shadow.rotation.set(-Math.PI/2,0,side*.24);shadow.position.set(side*1.05,.003,side*.179+.12);world.add(shadow);shadows.push(shadow);
      }
      const backlight=new THREE.DirectionalLight('#c6ddff',4.6);backlight.position.set(2,5,-5);world.add(backlight);
      const nacelleFill=new THREE.PointLight('#daebff',8,6,1.55);nacelleFill.position.set(-.95,4.86,-3.4);world.add(nacelleFill);
      let pose:Stance='警戒';
      function install(next:Stance){
        const robot=buildJaeger(next);
        // Layer membership only affects rendering; the exported pose stays complete.
        for(const assembly of robot.children){
          const id=parseInt(assembly.name,10);assembly.traverse(o=>o.layers.enable(id));
        }
        const previous=model.current;
        if(previous){
          world.remove(previous);
          const materials=new Set<THREE.MeshStandardMaterial>();
          previous.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();materials.add(o.material)}});
          materials.forEach(m=>{m.map?.dispose();m.dispose()});
        }
        pose=next;setStance(next);model.current=robot;world.add(robot);
        robot.updateMatrixWorld(true);
        for(const [i,foot] of shadows.entries()){
          const pad=new THREE.Box3(),v=new THREE.Vector3();
          robot.children.find(part=>part.name.startsWith(`0${i+5} ·`))!.traverse(part=>{
            if(!(part instanceof THREE.Mesh))return;
            const pos=part.geometry.getAttribute('position');
            for(let j=0;j<pos.count;j++){
              v.fromBufferAttribute(pos,j).applyMatrix4(part.matrixWorld);
              if(v.y<.035)pad.expandByPoint(v);
            }
          });
          pad.getCenter(foot.position);foot.position.y=.003;
        }
      }
      install(pose);
      let selected:ViewName='全身',solo=false;
      isolate.current=(enabled)=>{
        const ids=assemblyIDs[selected];solo=enabled&&!!ids;setIsolated(solo);
        camera.layers.set(0);
        if(solo&&ids){camera.layers.disableAll();for(const id of ids)camera.layers.enable(id)}
        for(const source of [keyLight,warm])source.shadow.camera.layers.mask=camera.layers.mask;
        gl.shadowMap.needsUpdate=true;
        gl.render(world,camera);
      };
      world.traverse(o=>{if(o instanceof THREE.Light)o.layers.enableAll()});
      const flare=document.createElement('canvas');flare.width=flare.height=128;
      const ctx=flare.getContext('2d')!,light=ctx.createRadialGradient(64,64,0,64,64,64);
      light.addColorStop(0,'#ffedb5ed');light.addColorStop(.22,'#ffb82c75');light.addColorStop(.49,'#ff680c28');light.addColorStop(1,'#ff730000');
      ctx.fillStyle=light;ctx.fillRect(0,0,128,128);
      const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(flare),blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));
      glow.layers.enable(2);
      glow.scale.set(.55,.55,1);world.add(glow);
      function placeOpticGlow(){
        const lens=model.current?.getObjectByName('Lens centre') as THREE.Mesh|undefined;
        if(!lens?.isMesh)return;
        lens.geometry.computeBoundingBox();lens.geometry.boundingBox!.getCenter(glow.position);
        lens.localToWorld(glow.position);glow.position.z+=.025;
      }
      placeOpticGlow();
      lighting.current=(rain)=>{
        setNight(rain);
        world.environmentIntensity=rain?.171:.245;
        keyLight.color.set(rain?'#b1d8ff':'#ffe6d0');keyLight.intensity=rain?1.85:2.85;
        warm.color.set(rain?'#4bc9fe':'#ff9a4c');warm.intensity=rain?131:95;
        top.color.set(rain?'#99c4ee':'#f9f2dc');top.intensity=rain?14:31;
        tealFill.color.set(rain?'#ffac77':'#98c7ea');tealFill.intensity=rain?14:15;
        redFill.intensity=rain?11:5;
        rim.color.set(rain?'#ff833e':'#a8dafa');rim.intensity=rain?174:121;
        backlight.color.set(rain?'#7bbaff':'#c6ddff');backlight.intensity=rain?3.75:3.4;
        glow.material.opacity=rain?.89:.5;
        gl.render(world,camera);
      };
      lighting.current(true);
      disposers.push(()=>{glow.material.map?.dispose();glow.material.dispose();keyLight.shadow.dispose();warm.shadow.dispose()});
      const fit=()=>Math.max(preset.span,preset.width/camera.aspect)/(2*Math.tan(camera.fov*Math.PI/360));
      const resize=()=>{const r=mount.getBoundingClientRect();if(!r.width||!r.height)return;camera.aspect=r.width/r.height;distance=fit();camera.updateProjectionMatrix();aim();gl.setSize(r.width,r.height,false);gl.render(world,camera)};
      observer=new ResizeObserver(resize);observer.observe(mount);resize();
      const touches=new Map<number,THREE.Vector2>();
      const freeView=()=>{setPlaying(false);play.current=false;setDirection(null);setActive(name=>name&&details.includes(name)?name:null)};
      const zoom=(factor:number)=>{distance=THREE.MathUtils.clamp(distance*factor,Math.max(3.5,fit()*.27),fit()*1.8);aim()};
      const pointerDown=(e:PointerEvent)=>{touches.set(e.pointerId,new THREE.Vector2(e.clientX,e.clientY));gl.domElement.setPointerCapture(e.pointerId)};
      const pointerMove=(e:PointerEvent)=>{
        const prev=touches.get(e.pointerId);if(!prev)return;freeView();
        const next=new THREE.Vector2(e.clientX,e.clientY);
        const second=[...touches.values()].find(pt=>pt!==prev);
        if(second)zoom(prev.distanceTo(second)/Math.max(1,next.distanceTo(second)));
        else{azimuth-=(next.x-prev.x)*.0075;elevation=THREE.MathUtils.clamp(elevation+(next.y-prev.y)*.006,-.34,.72);aim()}
        prev.copy(next);
      };
      const pointerUp=(e:PointerEvent)=>{touches.delete(e.pointerId)};
      const wheel=(e:WheelEvent)=>{e.preventDefault();freeView();zoom(Math.exp(e.deltaY*.001))};
      const keyboard=(e:KeyboardEvent)=>{
        if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home'].includes(e.key))return;
        e.preventDefault();if(e.key==='Home')return view.current('全身');freeView();
        if(e.key==='ArrowLeft')azimuth-=.1;if(e.key==='ArrowRight')azimuth+=.1;
        if(e.key==='ArrowUp')elevation=Math.min(.72,elevation+.075);if(e.key==='ArrowDown')elevation=Math.max(-.34,elevation-.075);
        if(e.key==='+'||e.key==='=')zoom(.92);if(e.key==='-')zoom(1.08);aim();
      };
      gl.domElement.addEventListener('pointerdown',pointerDown);gl.domElement.addEventListener('pointermove',pointerMove);gl.domElement.addEventListener('pointerup',pointerUp);gl.domElement.addEventListener('pointercancel',pointerUp);gl.domElement.addEventListener('wheel',wheel,{passive:false});gl.domElement.addEventListener('keydown',keyboard);
      view.current=(name,dir)=>{
        setPlaying(false);play.current=false;setActive(name);setDirection(dir??null);preset=views[name];
        if(name==='全身'&&pose==='迎战')preset={...preset,angle:-.25,pitch:-.025,width:7.85,span:7.85,x:-.38,y:3.12};
        if(pose==='迎战'){
          if(name==='左手三爪')preset={...preset,x:1.72,y:4.01,z:1.36,pitch:-.13,angle:.36};
          if(name==='右手圆盘')preset={...preset,x:-3.04,y:5.18,z:.73,angle:.26,pitch:.04,span:3.65,width:4.4};
          if(name==='双臂')preset={...preset,x:-2.55,y:4.76,z:.19,angle:-.15,span:4.25,width:4.5};
          if(name==='正面'||name==='背面')preset={...preset,x:-.52,width:8.3};
          if(name==='足部')preset={...preset,x:-1.82,span:2.072,width:2.92};
          if(name==='重臂')preset={...preset,x:1.94,y:4.766,z:.65,span:3.85};
        }
        if(name==='左胸'&&dir)preset=views.胸背;
        if(dir){
          // Use a long lens and the same image scale across the three inspection axes.
          const sign=name==='重臂'||name==='左肩'||name==='左手三爪'||name==='胸背'?1:-1;
          preset={...preset,angle:angles[dir]*sign,pitch:0,fov:9};
        }
        selected=name;
        if(solo&&name==='驾驶舱')preset={...preset,y:5.787+headLift,z:.76,span:1.76,width:1.76};
        if(solo&&name==='髋膝')preset={...preset,y:3.129,span:2.679};
        if(solo&&name==='喷气背包')preset={...preset,y:5.385,span:3.32,width:3.11};
        const lift=name==='全身'?0:details.includes(name)?(torsoLift-(pose==='迎战'?combatDrop:0))*Math.min(1,preset.y/3.724):torsoLift/2;
        azimuth=preset.angle;elevation=preset.pitch;target.set(preset.x,preset.y+lift,preset.z);
        camera.fov=preset.fov;camera.updateProjectionMatrix();distance=fit();aim();
        if(solo)isolate.current(true);
      };
      switchStance.current=next=>{
        if(next===pose)return;
        install(next);placeOpticGlow();view.current('全身');isolate.current(false);
      };
      disposers.push(()=>gl.domElement.removeEventListener('pointerdown',pointerDown),()=>gl.domElement.removeEventListener('pointermove',pointerMove),()=>gl.domElement.removeEventListener('pointerup',pointerUp),()=>gl.domElement.removeEventListener('pointercancel',pointerUp),()=>gl.domElement.removeEventListener('wheel',wheel),()=>gl.domElement.removeEventListener('keydown',keyboard));

      const last=new THREE.Vector3(Infinity,0,0);let lastAspect=0,previousTime=0;
      const draw=(time:number)=>{frame=requestAnimationFrame(draw);if(play.current&&!touches.size){azimuth+=.000166*Math.min(60,time-previousTime);aim()}previousTime=time;
        if(!last.equals(camera.position)||lastAspect!==camera.aspect){gl.render(world,camera);last.copy(camera.position);lastAspect=camera.aspect}
      };draw(0);setReady(true);
      if(location.hash==='#rear')view.current('喷气背包');
      if(location.hash==='#feet')view.current('足部');
      if(location.hash==='#knees'){
        view.current('膝后');isolate.current(true);
        azimuth+=.9;aim();
      }
      if(location.hash==='#hands')view.current('右手圆盘');
    }catch(e){console.error('Jaeger scene failed to initialize',e);setError(true)}}
    void init();
    return()=>{cancelAnimationFrame(frame);observer?.disconnect();disposers.forEach(f=>f());renderer?.dispose();scene?.traverse(o=>{if(o instanceof THREE.Mesh||o instanceof THREE.Points){o.geometry.dispose();const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>{m.map?.dispose();m.dispose()})}});if(renderer?.domElement.parentNode===mount)mount.removeChild(renderer.domElement);model.current=null};
  },[]);

  async function exportGLB(){if(!model.current)return;setExporting(true);setExportFailed(false);try{const exporter=new GLTFExporter();const glb=await exporter.parseAsync(model.current,{binary:true,trs:false,onlyVisible:true});const blob=new Blob([glb as ArrayBuffer],{type:'model/gltf-binary'});const href=URL.createObjectURL(blob);const a=document.createElement('a');a.href=href;a.download=stance==='迎战'?'crimson-typhoon-combat.glb':'crimson-typhoon-mark-iv.glb';a.click();window.setTimeout(()=>URL.revokeObjectURL(href),1500)}catch(e){console.error('GLB export failed',e);setExportFailed(true)}finally{setExporting(false)}}

  const buttons=(names:ViewName[])=>names.map(name=><button disabled={!ready} type="button" key={name} aria-pressed={active===name} onClick={()=>view.current(name)}>{name}</button>);

  return <main className="ct-page" aria-labelledby="ct-title">
    <header className="ct-heading">
      <div className="ct-titleblock"><p className="ct-kicker"><i/>PAN PACIFIC DEFENSE CORPS <span> / </span> DIGITAL ARCHIVE <b>07</b></p><h1 id="ct-title">暴风赤红</h1><p className="ct-subtitle">三臂猎人机甲 <i/> 香港防线</p></div>
      <nav className="ct-pose" aria-label="机体姿态">{(['警戒','迎战'] as const).map(name=><button type="button" key={name} disabled={!ready||exporting} aria-pressed={stance===name} onClick={()=>switchStance.current(name)}>{name}</button>)}</nav>
    </header>
    <section className="ct-workbench" aria-label="暴风赤红模型检视台">
      <div className="ct-stage-wrap" data-night={night} data-wide={!isolated&&(!active||!details.includes(active))}>
        <div className="ct-stage" ref={host}>{!ready&&<div className="ct-loading" role="status">{error?'机库渲染暂不可用':'正在载入机体'}<i/></div>}</div>
        <div className="ct-coordinate"><span>JAEGER / MARK IV</span><span>HONG KONG</span></div>
        <nav className="ct-weather" aria-label="港口灯光"><button type="button" aria-pressed={night} onClick={()=>lighting.current(true)}>雨夜</button><button type="button" aria-pressed={!night} onClick={()=>lighting.current(false)}>黄昏</button></nav>
        <nav className="ct-views" aria-label="观察角度">{buttons(['全身','正面','双臂侧','背面'])}</nav>
        <div className="ct-stage-controls">
          <button type="button" onClick={()=>view.current('全身')} aria-label="重置视角" title="重置视角"><RotateCcw size={17}/></button>
          <button type="button" onClick={()=>{setDirection(null);setActive(name=>name&&details.includes(name)?name:null);setPlaying(v=>!v)}} aria-label={playing?'暂停自动转台':'继续自动转台'} title={playing?'暂停转台':'继续转台'}>{playing?<Pause size={17}/>:<Play size={17}/>}</button>
          <button type="button" onClick={()=>{if(document.fullscreenElement)void document.exitFullscreen();else void host.current?.parentElement?.requestFullscreen?.()}} aria-label="全屏检视模型" title="全屏检视"><Maximize2 size={17}/></button>
        </div>
        <p className="ct-drag-hint">拖动 环视 <b>·</b> 滚轮 缩放 <span>· 方向键 / Home</span></p>
        <div className="ct-stage-corner">PPDC<br/>HEAVY ASSAULT</div>
      </div>
      <aside className="ct-specs" aria-label="机甲结构档案">
        <div className="ct-spec-head"><span>机体档案</span><span>MK — 04</span></div>
        <p className="ct-spec-label">CRIMSON TYPHOON</p><h2>暴风赤红</h2><p className="ct-pinyin">中国 · 香港机库</p>
        <div className="ct-rule"/>
        <dl>
          <div><dt>机甲序列</dt><dd>第四代猎人</dd></div><div><dt>驾驶系统</dt><dd>三人神经同步</dd></div><div><dt>主要武装</dt><dd>三臂 / 机械爪</dd></div><div><dt>标准涂装</dt><dd><i className="ct-swatch"/>赤红珐琅 · 黄铜</dd></div>
        </dl>
        <nav className="ct-details" aria-label="分部检视">
          <p>分部检视{active&&details.includes(active)&&<button className="ct-solo" type="button" aria-pressed={isolated} onClick={()=>{isolate.current(!isolated);view.current(active,direction??undefined)}}>单独显示</button>}</p>
          <div>{buttons(details)}</div>
          {active&&details.includes(active)&&<div className="ct-angles">{(Object.keys(angles) as Angle[]).map(dir=><button key={dir} type="button" aria-pressed={dir===direction} onClick={()=>view.current(active,dir)}>{dir}</button>)}</div>}
        </nav>
        <button className="ct-export" type="button" onClick={exportGLB} disabled={!ready||exporting}><Download size={16}/>{exporting?'正在打包 GLB…':'导出机甲 GLB'}</button>
        {exportFailed&&<p role="alert">导出失败，请重试。</p>}
      </aside>
    </section>
    <footer className="ct-footer"><span>PPDC / PAN-PACIFIC DEFENSE CORPS</span><span>MODELING BAY <b>07</b></span></footer>
  </main>;
}
