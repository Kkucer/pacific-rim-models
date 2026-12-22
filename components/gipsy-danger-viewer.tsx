"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildGipsyDanger } from "./gipsy-danger-model";

const views = {
  全身: { angle: -.438, pitch: -.197, y: 3.18, z: 0, span: 7.63, width: 4.28 },
  正面: { angle: 0, pitch: 0, y: 3.26, z: 0, span: 7.32, width: 4.18 },
  侧面: { angle: Math.PI / 2, pitch: 0, y: 3.26, z: 0, span: 7.32, width: 2.31 },
  背面: { angle: Math.PI, pitch: 0, y: 3.26, z: 0, span: 7.32, width: 4.18 },
  电影近景: { angle: -.49, pitch: -.29, y: 4.87, z: .12, span: 4.26, width: 4.1 },
  驾驶舱: { angle: -.39, pitch: -.155, y: 5.89, z: .22, span: 1.61, width: 2.2 },
  反应堆: { angle: .43, pitch: .016, y: 5.01, z: .31, span: 2.12, width: 2.5 },
  膝后传动: { angle: Math.PI - .32, pitch: .13, y: 1.64, z: -.065, span: 2.7, width: 2.8 },
} as const;
type View = keyof typeof views;
const fullViews: View[] = ["全身", "正面", "侧面", "背面"];
const details: View[] = ["电影近景", "驾驶舱", "反应堆", "膝后传动"];

function makeRain() {
  const canvas = document.createElement("canvas");
  canvas.width = 1200; canvas.height = 980;
  const ctx = canvas.getContext("2d")!;
  let salt = 1729;
  const random = () => (salt = (Math.imul(salt, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 1050; i++) {
    const x = random()*1200, y = random()*980;
    const length = 6 + random()**3*45;
    ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x-length*.3,y+length);
    ctx.lineWidth = .39 + random()*.57;
    ctx.strokeStyle = `rgba(192,222,255,${.025+random()*.155})`;ctx.stroke();
  }
  return `url(${canvas.toDataURL()})`;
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
    }
  });
  materials.forEach(material => material.dispose());
  textures.forEach(texture => texture.dispose());
}

export function GipsyDangerViewer() {
  const mount = useRef<HTMLDivElement>(null);
  const setView = useRef<(view: View) => void>(() => {});
  const setLight = useRef<(cinema: boolean) => void>(() => {});
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [view, setActiveView] = useState<View | null>("全身");
  const [cinema, setCinema] = useState(true);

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
    canvas.setAttribute("aria-label", "危险流浪者 3D 模型，可拖动环视");
    host.append(canvas);
    host.parentElement?.style.setProperty("--gipsy-rain", makeRain());

    const scene = new THREE.Scene();
    const room = new RoomEnvironment();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const environment = pmrem.fromScene(room, .09);
    room.dispose();
    pmrem.dispose();
    scene.environment = environment.texture;
    const sky = new THREE.HemisphereLight(0xc6e5ff, 0x324458, 1.07);
    const key = new THREE.DirectionalLight(0xb9d8fb, 2.35);
    key.position.set(-4, 7.2, 4);
    key.target.position.set(0,3.42,0);
    key.castShadow=true;
    const shadowCamera=key.shadow.camera;
    shadowCamera.left=-4.15;shadowCamera.right=4.15;shadowCamera.bottom=-4.13;shadowCamera.top=4.13;
    shadowCamera.near=.3;shadowCamera.far=19;
    key.shadow.mapSize.set(1536,1536);key.shadow.normalBias=.015;key.shadow.bias=-.00022;
    const rim = new THREE.DirectionalLight(0x8cc3ff, 4.3);
    rim.position.set(2.8, 4.8, -5.2);
    const warm = new THREE.DirectionalLight(0xff9350, 2.55);
    warm.position.set(-.9, -.36, 2.1);
    const engine = new THREE.PointLight(0xff701b, .91, 1.75, 1.61);
    engine.position.set(0, 5.061, .98);
    const aft = new THREE.DirectionalLight(0xbadfff, 1.35);
    aft.position.set(-3.5, 2.8, -4.5);
    scene.add(sky, key, key.target, rim, warm, engine, aft);

    const canvasGlow=document.createElement("canvas"); canvasGlow.width=canvasGlow.height=128;
    const ctx=canvasGlow.getContext("2d")!;
    const light=ctx.createRadialGradient(64,64,0,64,64,64);
    light.addColorStop(0,"#ffc481ab"); light.addColorStop(.248,"#ff942c45");
    light.addColorStop(.62,"#ff5d0b13"); light.addColorStop(1,"#ff550000");
    ctx.fillStyle=light;ctx.fillRect(0,0,128,128);
    const glowMap=new THREE.CanvasTexture(canvasGlow);
    glowMap.colorSpace=THREE.SRGBColorSpace;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({map: glowMap, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, toneMapped:false}));
    glow.position.set(0,5.059,.808); glow.scale.setScalar(1.49); scene.add(glow);
    const contact=document.createElement("canvas"); contact.width=contact.height=128;
    const shadow=contact.getContext("2d")!;
    const shade=shadow.createRadialGradient(64,64,6,64,64,64);
    shade.addColorStop(0,"#01050aef");shade.addColorStop(.42,"#01050a9e");shade.addColorStop(1,"#01050a00");
    shadow.fillStyle=shade;shadow.fillRect(0,0,128,128);
    const contactMap=new THREE.CanvasTexture(contact);
    const contactMaterial=new THREE.MeshBasicMaterial({map:contactMap,transparent:true,depthWrite:false,toneMapped:false});
    const contactGeometry=new THREE.PlaneGeometry(1.82,2.71);
    for(const side of [-1,1]) {
      const footShadow=new THREE.Mesh(contactGeometry,contactMaterial);
      footShadow.position.set(side*1.007,.001,side<0?.337:-.057);footShadow.rotation.x=-Math.PI/2;
      scene.add(footShadow);
    }

    const camera = new THREE.PerspectiveCamera(31, 1, .05, 100);
    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0, 3.24, 0);
    controls.enablePan = false;
    controls.minDistance = 1.43;
    controls.maxDistance = 35;
    controls.maxPolarAngle = Math.PI * .79;
    let model: THREE.Object3D | undefined;
    let selected: View = "全身";

    function render() { renderer.render(scene, camera); }
    function orient(next: View) {
      selected = next;
      const {angle,pitch,y,z,span,width} = views[next];
      camera.fov=next==="全身"||next==="电影近景"?34:fullViews.includes(next)?18:32;
      camera.updateProjectionMatrix();
      const distance = Math.max(span, width / camera.aspect) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      controls.target.set(0,y,z);
      camera.position.set(distance*Math.sin(angle)*Math.cos(pitch), y+distance*Math.sin(pitch), z+distance*Math.cos(angle)*Math.cos(pitch));
      controls.update();
      render();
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
      setActiveView(null);
    }
    setView.current = orient;
    setLight.current = (enabled) => {
      scene.environmentIntensity=enabled?.26:.77;
      key.color.set(enabled?0xa6d3ff:0xf3f5ff); key.intensity=enabled?2.89:3.06;
      sky.intensity=enabled?1.08:1.9;
      rim.intensity=enabled?5.34:1.89;
      aft.intensity=enabled?1.35:1.88;
      warm.intensity=enabled?2.75:.4;
      renderer.toneMappingExposure=enabled?.923:1.06;
      glow.visible=enabled;
      render(); setCinema(enabled);
    };
    controls.addEventListener("change", render);
    controls.addEventListener("start", () => setActiveView(null));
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

    try {
      model = buildGipsyDanger();
      scene.add(model);
      renderer.shadowMap.needsUpdate=true;
      setLight.current(true);
      setStatus("ready");
    } catch (error) {
      console.error("Gipsy Danger could not be built", error);
      setStatus("error");
    }

    return () => {
      size.disconnect();
      canvas.removeEventListener("keydown", onKey);
      controls.dispose();
      if (model) disposeModel(model);
      glowMap.dispose(); glow.material.dispose();
      key.shadow.dispose();
      contactMap.dispose();contactMaterial.dispose();contactGeometry.dispose();
      environment.dispose();
      renderer.dispose();
      canvas.remove();
    };
  }, []);

  const buttons=(names: View[])=>names.map(name=><button key={name} type="button" disabled={status !== "ready"} aria-pressed={view === name} onClick={()=>setView.current(name)}>{name}</button>);

  return <main className="ct-page gipsy-page" aria-labelledby="gipsy-title">
    <header className="ct-heading">
      <div className="ct-titleblock"><h1 id="gipsy-title">危险流浪者</h1><p className="ct-subtitle">GIPSY DANGER <i/> MARK III</p></div>
    </header>
    <section className="ct-workbench" aria-label="危险流浪者模型检视台">
      <div className="ct-stage-wrap" data-ready={status === "ready"} data-cinema={cinema} data-wide={!view||fullViews.includes(view)||view==="电影近景"} data-close={view==="电影近景"}>
        <div ref={mount} className="ct-stage gipsy-stage"/>
        {status !== "ready" && <div className="ct-loading" role="status">{status === "error" ? "三维模型未能加载" : "正在载入三维模型"}</div>}
        <nav className="ct-views" aria-label="危险流浪者观察角度">{buttons(fullViews)}</nav>
        <p className="ct-drag-hint">拖动环视 <b>·</b> 滚轮或双指缩放</p>
      </div>
      <aside className="ct-specs" aria-label="危险流浪者资料">
        <div className="ct-spec-head"><span>机体档案</span><span>MK — 03</span></div>
        <p className="ct-spec-label">GIPSY DANGER</p>
        <h2>第三代猎人机甲</h2>
        <nav className="ct-details gipsy-details" aria-label="取景与局部检视"><p>取景</p><div>{buttons(details)}</div></nav>
        <nav className="ct-details gipsy-light" aria-label="灯光模式"><p>灯光</p><div>
          <button type="button" disabled={status!=="ready"} aria-pressed={cinema} onClick={()=>setLight.current(true)}>港口雨夜</button>
          <button type="button" disabled={status!=="ready"} aria-pressed={!cinema} onClick={()=>setLight.current(false)}>结构检视</button>
        </div></nav>
      </aside>
    </section>
  </main>;
}
