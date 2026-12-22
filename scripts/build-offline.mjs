import { build } from "esbuild";
import { chromium } from "playwright-core";
import { readFile, writeFile, copyFile, mkdir, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { pathToFileURL } from 'node:url';
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { sheets, survey } from './sheets.mjs';

const outDir = homedir()+"/Desktop/暴风赤红建模/";
const entry = await build({stdin:{contents:`import {createRoot} from "react-dom/client"; import {JaegerArchive} from "./components/jaeger-archive"; createRoot(document.getElementById("root")).render(<JaegerArchive/>);`,loader:"tsx",resolveDir:process.cwd()},jsx:"automatic",bundle:true,write:false,minify:true,format:"iife",define:{"process.env.NODE_ENV":"\"production\""}});
const [globalCSS, styles, quay] = await Promise.all([readFile("app/globals.css","utf8"),readFile("components/crimson-typhoon/crimson-typhoon.css","utf8"),readFile('components/crimson-typhoon/quay.webp')]);
const storm=await readFile('components/crimson-typhoon/storm.webp');
const componentCSS=styles.replaceAll('./quay.webp',`data:image/webp;base64,${quay.toString('base64')}`).replaceAll('./storm.webp',`data:image/webp;base64,${storm.toString('base64')}`);
const html=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#101414"><title>PPDC 机体档案 | 暴风赤红与危险流浪者</title><style>${globalCSS}\n${componentCSS}</style></head><body><div id="root"></div><script>${entry.outputFiles[0].text.replace(/<\/script/gi,"<\\/script")}</script></body></html>`;
if(process.argv.includes('--web-only')){
  await writeFile('暴风赤红.html',html);
  console.log(`Built offline dual Jaeger viewer (${Buffer.byteLength(html)} bytes)`);
  process.exit(0);
}
await mkdir("shots",{recursive:true});await writeFile("暴风赤红.html",html); const browser=await chromium.launch({channel:"chrome",headless:true,args:["--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
try {
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true,offline:true}); const errors=[];
 page.on("pageerror",e=>errors.push(e.message)); page.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
 await page.goto(new URL("暴风赤红.html",`file://${process.cwd()}/`).href); await page.waitForSelector("button.ct-export:enabled",{timeout:20000});
 await page.screenshot({path:"shots/机甲预览.png"});
 const [download]=await Promise.all([page.waitForEvent("download",{timeout:30000}),page.getByRole("button",{name:"导出机甲 GLB"}).click()]);
 const asset="crimson-typhoon-mark-iv.glb",combat="crimson-typhoon-combat.glb"; await download.saveAs(asset);
 const {Matrix4,BufferGeometry,BufferAttribute,Vector3}=await import('three');
 const {MeshBVH}=await import('three-mesh-bvh');
 async function validate(file){
 const bytes=await readFile(file);
 assert.equal(bytes.toString("ascii",0,4),"glTF");assert.equal(bytes.readUInt32LE(4),2);assert.equal(bytes.readUInt32LE(8),bytes.length);
 const json=JSON.parse(bytes.toString("utf8",20,20+bytes.readUInt32LE(12))); const nodes=json.nodes.filter(n=>/^\d{2} ·/.test(n.name));
  assert.equal(nodes.length,10);assert.ok(json.images.every(i=>i.bufferView!==undefined));
 const decal=json.materials.findIndex(m=>m.name==='左胸 · 暴風赤紅 / CRIMSON TYPHOON');
 assert.ok(decal>=0&&json.materials[decal].pbrMetallicRoughness.baseColorTexture);
 const front=nodes.find(n=>n.name.startsWith('01 '));
 const label=front.children.flatMap(i=>json.meshes[json.nodes[i].mesh].primitives).find(p=>p.material===decal);
 assert.ok(label&&json.accessors[label.attributes.POSITION].min[0]>0);
 assert.ok(!json.materials.some(m=>/Crimson mesh|Deck edge|Turntable/.test(m.name)));
 console.log(file,'Left chest decal embedded, bounds:',json.accessors[label.attributes.POSITION].min.map(x=>x.toFixed(3)));
 const geometries=new Map();const start=28+bytes.readUInt32LE(12);
 function array(index){const a=json.accessors[index],v=json.bufferViews[a.bufferView];const C=({5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array})[a.componentType];return new C(bytes.buffer,bytes.byteOffset+start+(v.byteOffset??0)+(a.byteOffset??0),a.count*(a.type==='VEC3'?3:1));}
 for(const node of nodes){
   const src=[];
   function add(n,mat){const transform=mat.clone().multiply(n.matrix?new Matrix4().fromArray(n.matrix):new Matrix4());
    for(const p of json.meshes[n.mesh]?.primitives??[]){const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(array(p.attributes.POSITION).slice(),3));g.applyMatrix4(transform);const a=g.attributes.position.array;if(p.indices!==undefined){for(const i of array(p.indices))src.push(a[3*i],a[3*i+1],a[3*i+2])}else for(const x of a)src.push(x)}
    for(const c of n.children??[])add(json.nodes[c],transform);
   }
   add(node,new Matrix4());const geo=new BufferGeometry();geo.setAttribute('position',new BufferAttribute(new Float32Array(src),3));geo.boundsTree=new MeshBVH(geo);geometries.set(parseInt(node.name),geo);
 }
  console.log('Exported triangles:',[...geometries.values()].reduce((a,g)=>a+g.attributes.position.count/3,0));
 // Inspect the exported inner friction surfaces, not the viewer's camera angle.
 for(const id of [7,8,9]){
   const arm=nodes.find(n=>parseInt(n.name)===id);
   const parts=arm.children.flatMap(i=>json.meshes[json.nodes[i].mesh].primitives);
   const material=name=>parts.find(p=>json.materials[p.material].name===name);
   const axis=new Vector3();
   if(id!==7){
     const face=material('Starboard · inward clutch face');
     const normals=array(face.attributes.NORMAL);
     for(let i=0;i<normals.length;i+=3)axis.add(new Vector3().fromArray(normals,i));
     axis.normalize();console.log('Arm',id,'palm normal:',axis.toArray().map(n=>n.toFixed(3)));
     if(file===combat&&id===9)assert.ok(axis.z>.74&&axis.y<-.1,'Reaching combat palm must face forward and tilt down');
     else if(file===combat)assert.ok(axis.z>.85,'Combat palm must face forward');
     else assert.ok(axis.x>.86&&axis.z<0,'Alert palm must face inward');
   }
   const edges=material(id===7?'Port · three hooks':'Starboard · six sickles');
   const points=array(edges.attributes.POSITION);
   if(id!==7&&file===combat){
     let low=Infinity,high=-Infinity;const point=new Vector3();
     for(let i=0;i<points.length;i+=3){const depth=point.fromArray(points,i).dot(axis);low=Math.min(low,depth);high=Math.max(high,depth)}
     console.log('Arm',id,'cutting plane depth:',(high-low).toFixed(3));
     assert.ok(high-low<.18,'Deployed blades must share the rotary cutting plane');
   }
   // Count separate blade shells by welding coincident vertices and joining triangles.
   const roots=new Map();const find=v=>roots.get(v)===v?v:find(roots.get(v));
   function vertex(index){const key=points.slice(index,index+3).map(x=>Math.round(x*100000)).join(':');if(!roots.has(key))roots.set(key,key);return find(key)}
   for(let i=0;i<points.length;i+=9){const a=vertex(i);roots.set(vertex(i+3),a);roots.set(vertex(i+6),a)}
   const count=new Set([...roots.keys()].map(find)).size;
   console.log('Arm',id,'separate hooks:',count);assert.equal(count,id===7?3:6);
 }
 for(const id of [1,8,9]){
   const connected=geometries.get(10).boundsTree.intersectsGeometry(geometries.get(id),new Matrix4());
   assert.ok(connected,`No contact between shoulder rotor and ${id}`);
 }
 console.log('Rotor contacts: chest, aft arm, forward arm');
 for(const [i,j] of [[1,2],[1,3],[1,4],[1,7],[4,5],[4,6]]){
   const connected=geometries.get(i).boundsTree.intersectsGeometry(geometries.get(j),new Matrix4());
   assert.ok(connected,`Missing structural connection ${i}/${j}`);
 }
 console.log('Structural contacts: cockpit, back, waist, heavy shoulder and both hips');
 const intersections=[];
 for(const [i,j] of [[5,6],[7,8],[7,9],[8,9],[5,8],[5,9],[6,7],[4,9],[4,8],[4,7],[2,9],[2,8],[2,7]]){
   const a=geometries.get(i),b=geometries.get(j),I=new Matrix4();const hit=a.boundsTree.intersectsGeometry(b,I);
   if(hit)intersections.push([i,j]);
   if(hit)console.error(`Mesh ${i}/${j}: INTERSECTION`);
 }
 // The shared shoulder axle is designed to touch. Test the full chest against the distal arm below the axle.
 for(const n of [7,8,9]){
   const pos=geometries.get(n).attributes.position.array,buf=[];
   for(let k=0;k<pos.length;k+=9){if(Math.max(pos[k+1],pos[k+4],pos[k+7])<4.08)buf.push(...pos.subarray(k,k+9))}
   assert.ok(buf.length>900);const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(new Float32Array(buf),3));g.boundsTree=new MeshBVH(g);
   const hit=geometries.get(1).boundsTree.intersectsGeometry(g,new Matrix4());console.log('Chest / distal arm '+n,hit?'INTERSECTION':'clear');if(hit)intersections.push([1,n]);
 }
 assert.deepEqual(intersections,[]);
 const floor=json.nodes[json.scenes[0].nodes[0]].matrix[13];
 for(const n of [5,6]){
   const geo=geometries.get(n);geo.computeBoundingBox();const h=geo.boundingBox.min.y+floor;
   const sole=geo.attributes.position;let min=Infinity,max=-Infinity;
   for(let i=0;i<sole.count;i++)if(Math.abs(sole.getY(i)+floor)<.001){min=Math.min(min,sole.getZ(i));max=Math.max(max,sole.getZ(i))}
   console.log('Foot',n,'height:',h.toFixed(5),'heel-to-forefoot contact span:',(max-min).toFixed(3));assert.ok(Math.abs(h)<.001&&max-min>1.06);
 }
 console.log(`16 inter-assembly clearance checks passed. GLB: ${bytes.length} bytes, ${nodes.length} assemblies, ${json.meshes.length} meshes, ${json.materials.length} materials, ${json.images.length} embedded images.`);
 return json;
 }
 const json=await validate(asset);
  const parts=['驾驶舱','胸背','腹部','肩架','左肩','双臂','重臂','右手圆盘','左手三爪','髋膝','小腿与脚','足部'];
  const labels=['正面','双臂侧','背面','左胸','喷气背包','膝后',...parts];
 for(const label of labels){
   const button=page.getByRole('button',{name:label,exact:true});await button.click();
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   assert.equal(await button.getAttribute('aria-pressed'),'true');
    await page.locator('.ct-stage').screenshot({path:`shots/${label}.png`,style:'.ct-weather,.ct-views,.ct-coordinate,.ct-stage-controls,.ct-drag-hint { visibility:hidden!important }'});
 }
 await page.getByRole('button',{name:'重置视角'}).click();
 await page.getByRole('button',{name:'黄昏'}).click();
 await page.waitForSelector('button[aria-pressed=true]:text-is("黄昏")');
 await page.screenshot({path:'shots/黄昏.png'});
 await page.getByRole('button',{name:'喷气背包',exact:true}).click();
 await page.getByRole('button',{name:'单独显示'}).click();
 await page.getByRole('button',{name:'后视',exact:true}).click();
 await page.locator('.ct-stage').screenshot({path:'shots/喷口正后方.png',style:'.ct-weather,.ct-views,.ct-coordinate,.ct-stage-controls,.ct-drag-hint {visibility:hidden!important}'});
 await page.getByRole('button',{name:'重置视角'}).click();
 await survey(page,parts);
 await page.getByRole('button',{name:'雨夜'}).click();
 await page.getByRole('button',{name:'腹部',exact:true}).click();
 await page.getByRole('button',{name:'单独显示'}).click();
 const isolatedExport=await Promise.all([page.waitForEvent('download'),page.locator('.ct-export').click()]);
 const checked=await readFile(await isolatedExport[0].path());
 const soloJSON=JSON.parse(checked.toString('utf8',20,20+checked.readUInt32LE(12)));
 assert.deepEqual(soloJSON.nodes.map(n=>n.name),json.nodes.map(n=>n.name));
 console.log('Solo export retains every mesh:',soloJSON.meshes.length===json.meshes.length);
 await page.getByRole('button',{name:'重置视角'}).click();
 assert.equal(await page.getByRole('button',{name:'全身',exact:true}).getAttribute('aria-pressed'),'true');
 const sheetFiles=await sheets(page,'shots');
 await page.setViewportSize({width:1440,height:900});
 await page.getByRole('button',{name:'迎战',exact:true}).click();
 await page.waitForSelector('button[aria-pressed=true]:text-is("迎战")');
 await page.screenshot({path:'shots/迎战.png'});
 for(const name of ['左肩','左手三爪','右手圆盘','足部']){
   await page.getByRole('button',{name,exact:true}).click();
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   await page.locator('.ct-stage').screenshot({path:`shots/迎战${name}.png`,style:'.ct-weather,.ct-views,.ct-coordinate,.ct-stage-controls,.ct-drag-hint { visibility:hidden!important }'});
 }
 const [second]=await Promise.all([page.waitForEvent('download'),page.locator('.ct-export').click()]);
 assert.equal(second.suggestedFilename(),combat);await second.saveAs(combat);await validate(combat);
 await page.getByRole('button',{name:'警戒',exact:true}).click();
 await page.waitForSelector('button[aria-pressed=true]:text-is("警戒")');
 for (const [width,height] of [[1440,900],[1024,768],[820,1180],[768,1024],[390,844],[320,720]]) {
  await page.setViewportSize({width,height}); const result=await page.evaluate(async()=>{await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));const canvas=document.querySelector("canvas");return {width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,canvas:[canvas.width,canvas.height],ready:!document.querySelector(".ct-export").disabled}});
  assert.equal(result.overflow,0); assert.ok(result.ready); console.log(result); if(width===390)await page.screenshot({path:"shots/手机预览.png",fullPage:true});
 }
 assert.equal(errors.length,0,errors.join("\n"));console.log("Offline Chrome passed without runtime errors.");
 if(process.argv.includes("--preview"))process.exitCode=0;else {
 const files=[["scripts/build-offline.mjs","scripts/build-offline.mjs"],["scripts/harbour.py","scripts/harbour.py"],...labels.map(n=>[`shots/${n}.png`,`${n}.png`]),["暴风赤红.html","暴风赤红.html"],[asset,asset],["shots/机甲预览.png","机甲预览.png"],["shots/手机预览.png","手机预览.png"],["README.md","README.md"],...["package.json","package-lock.json"].map(f=>[f,f]),...["crimson-typhoon.tsx","crimson-typhoon.css","model.ts","quay.webp"].flatMap(f=>[[`components/crimson-typhoon/${f}`,`components/crimson-typhoon/${f}`],[`components/crimson-typhoon/${f}`,f]])];
 files.push([combat,combat],['scripts/sheets.mjs','scripts/sheets.mjs'],['components/crimson-typhoon/storm.webp','components/crimson-typhoon/storm.webp'],['components/crimson-typhoon/storm.webp','storm.webp'],...[...sheetFiles,'分部检查.jpg','迎战.png','黄昏.png'].map(name=>[`shots/${name}`,name]));
 files.push(['shots/喷口正后方.png','喷口正后方.png'],['scripts/proportions.py','scripts/proportions.py'],...['左肩','左手三爪','右手圆盘','足部'].map(n=>[`shots/迎战${n}.png`,`迎战${n}.png`]));
 for (const file of ['app/page.tsx','components/jaeger-archive.tsx','components/gipsy-danger-viewer.tsx','components/gipsy-danger-model.ts','scripts/import-gipsy.py','scripts/capture-gipsy.cpp','public/models/gipsy-danger.glb']) files.push([file,file]);
 await mkdir(outDir+'public/models',{recursive:true});
 await mkdir(outDir+"scripts",{recursive:true});await mkdir(outDir+"components/crimson-typhoon",{recursive:true});
 for(const [from,to] of files){if(process.cwd()+"/"+from!==outDir+to)await copyFile(from,outDir+to);assert.ok((await stat(outDir+to)).size>0)}
 console.log(`Copied ${files.length} current source/build files to the Desktop project.`);
 const url=pathToFileURL(outDir+'暴风赤红.html');url.hash='hands';
 execFileSync('open',['-a','Google Chrome',url.href]); console.log('Opened wrist detail in Chrome:',url.href);
}} finally {await browser.close()}
