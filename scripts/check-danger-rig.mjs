import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';

// Inspect the joints before finish batching removes the individual fingers.
const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
  export {buildDangerRig} from './components/gipsy-danger-model';
  export {BufferGeometry,Matrix4} from 'three';
  export {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
  export {MeshBVH} from 'three-mesh-bvh';
`},bundle:true,write:false,globalName:'inspection'});
const browser=await chromium.launch({channel:'chrome'});
try{
  for(const pose of ['警戒','出战']){
    const page=await browser.newPage({offline:true});
    await page.addScriptTag({content:bundle.outputFiles[0].text});
    const report=await page.evaluate(pose=>{
      const {buildDangerRig,Matrix4,BufferGeometry,mergeGeometries,MeshBVH}=window.inspection;
      const root=buildDangerRig(pose),datum=root.getObjectByName('Shoulder datum').matrixWorld.clone().invert();
      function mesh(group){
        const pieces=[];
        group.traverse(part=>{
          if(!part.isMesh)return;
          const source=part.geometry,g=new BufferGeometry();
          g.setAttribute('position',source.attributes.position.clone());
          g.setIndex(source.index||Array.from({length:source.attributes.position.count},(_,i)=>i));
          g.applyMatrix4(datum.clone().multiply(part.matrixWorld));pieces.push(g);
        });
        const geo=mergeGeometries(pieces);geo.boundsTree=new MeshBVH(geo);return geo;
      }
      const arms=['R','L'].map(side=>root.getObjectByName('Arms '+side));
      const hands=arms.map(arm=>arm.getObjectByName('Manipulator')).filter(Boolean);
      const guns=arms.map(arm=>arm.getObjectByName('Plasma caster')).filter(Boolean);
      const result={hands:hands.length,guns:guns.length,lights:root.userData.emitters.length};
      const identity=new Matrix4();
      const sump=mesh(root.getObjectByName('Pelvic pressure hull'));
      result.sumpClearance=[];
      result.hipClearance=['R','L'].map(side=>{
        const panel=mesh(root.getObjectByName('Pelvic cassette '+side));
        const thigh=mesh(root.getObjectByName('Locomotion '+side).getObjectByName('Femur'));
        result.sumpClearance.push(sump.boundsTree.closestPointToGeometry(thigh,identity).distance);
        return panel.boundsTree.closestPointToGeometry(thigh,identity).distance;
      });
      if(pose==='警戒'){
        const [right,left]=hands,fist=mesh(left);
        result.intersection=fist.boundsTree.intersectsGeometry(mesh(right),identity);
        const contacts=[right.getObjectByName('Palm pad'),right.getObjectByName('Opposing thumb').children.at(-1),
          ...[0,1,2,3].map(i=>right.getObjectByName('Digit '+i).getObjectByName('Link 2'))];
        result.clearances=contacts.map(part=>fist.boundsTree.closestPointToGeometry(mesh(part),identity).distance);
      }else{
        result.poles=guns.map(gun=>gun.children.filter(part=>part.name==='Discharge pole').length);
        result.electrodes=guns.map(gun=>gun.getObjectsByProperty('name','Fork electrode').length);
        const forks=guns.flatMap(gun=>gun.getObjectsByProperty('name','Discharge pole').map(pole=>pole.getObjectsByProperty('name','Electrode rail')));
        result.rails=forks.map(fork=>fork.length);
        result.railGap=forks.map(([a,b])=>mesh(a).boundsTree.closestPointToGeometry(mesh(b),identity).distance);
        result.paths=guns.map(gun=>{
          let paths=0;gun.traverse(m=>{if(m.material?.userData.arcTime)paths++});return paths;
        });
        const torso=mesh(root.getObjectByName('Keel and pressure hull'));
        result.intersection=guns.some((gun,i)=>{
          const geo=mesh(gun),leg=mesh(root.getObjectByName(i?'Locomotion L':'Locomotion R'));
          return [leg,torso].some(part=>part.boundsTree.intersectsGeometry(geo,identity));
        });
      }
      return result;
    },pose);
    await page.close();
    assert.equal(report.intersection,false,`${pose}: intersecting meshes`);
    assert.ok(report.hipClearance.every(d=>d>.25),`${pose}: pelvic fairing contacts thigh ${report.hipClearance}`);
    assert.ok(report.sumpClearance.every(d=>d>.25),`${pose}: inner hull contacts thigh ${report.sumpClearance}`);
    assert.equal(report.hands,pose==='警戒'?2:0);
    assert.equal(report.guns,pose==='出战'?2:0);
    assert.equal(report.lights,report.guns);
    // A single closest point cannot detect a palm that floats off the fist.
    if(pose==='警戒')assert.ok(report.clearances.every(d=>d<.05),JSON.stringify(report));
    else{
      assert.deepEqual(report.poles,[3,3]);
      assert.deepEqual(report.electrodes,[3,3]);
      assert.deepEqual(report.rails,[2,2,2,2,2,2]);
      assert.ok(report.railGap.every(d=>d>1),`Closed electrode slot: ${report.railGap}`);
      assert.deepEqual(report.paths,[9,9]);
    }
    console.log(pose,report);
  }
}finally{await browser.close()}
