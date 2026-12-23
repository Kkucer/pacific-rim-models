import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const dir='shots/mark-iii';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try {
  const page=await browser.newPage({offline:true,viewport:{width:1440,height:900}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.goto(pathToFileURL(resolve('危险流浪者.html')).href);
  const stage=page.locator('.gipsy-stage');
  const button=name=>page.getByRole('button',{name,exact:true});
  const ready=page.locator('.gipsy-page [data-ready=true]');
  await ready.waitFor({timeout:20000}).catch(e=>{throw Error(errors.join('; ')||e.message)});
  const capture=async name=>stage.screenshot({path:`${dir}/${name}.png`,style:'.ct-views,.ct-drag-hint{visibility:hidden!important}.gipsy-stage canvas{outline:none!important}'});
  // A redraw can round an isolated antialiased edge one RGB level differently.
  // Count real pixel changes so this cannot pass as motion or fail as a reset.
  async function frameDelta(before,after){
    if(before.equals(after))return {changed:0,peak:0};
    return page.evaluate(async images=>{
      const [a,b]=await Promise.all(images.map(async data=>{
        const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();
        const ctx=new OffscreenCanvas(img.width,img.height).getContext('2d');
        ctx.drawImage(img,0,0);return ctx.getImageData(0,0,img.width,img.height);
      }));
      if(a.width!==b.width||a.height!==b.height)throw Error('Camera frame dimensions changed');
      let changed=0,peak=0;
      for(let i=0;i<a.data.length;i+=4){
        let d=0;
        for(let c=i;c<i+4;c++)d=Math.max(d,Math.abs(a.data[c]-b.data[c]));
        if(d){changed++;peak=Math.max(peak,d)}
      }
      return {changed,peak};
    },[before.toString('base64'),after.toString('base64')]);
  }
  async function expectSameFrame(before,name,message){
    const {changed,peak}=await frameDelta(before,await capture(name));
    assert.ok(changed<=4&&peak<=1,`${message}: ${changed} pixels, maximum difference ${peak}`);
  }
  await page.screenshot({path:`${dir}/网站.png`});
  assert.equal(await button('出战').getAttribute('aria-pressed'),'true');
  await capture('出战');
  await button('电影近景').click();await capture('双炮近景');
  await button('电击炮').click();const muzzle=await capture('电击炮');
  await button('双炮放电').click();
  assert.equal(await button('停止放电').getAttribute('aria-pressed'),'true');
  const live=await capture('三爪放电');
  const next=await capture('三爪放电');
  for(const [before,after] of [[muzzle,live],[live,next]]){
    const {changed,peak}=await frameDelta(before,after);
    assert.ok(changed>500&&peak>20,'Discharge must start and continue moving between frames');
  }
  await button('停止放电').click();
  await expectSameFrame(muzzle,'电击炮','Stopping restores the idle current');
  await button('双炮放电').click();
  await button('警戒').click();
  assert.equal(await button('停止放电').count(),0);
  assert.equal(await button('手部').getAttribute('aria-pressed'),'true');
  assert.equal(await button('电击炮').count(),0);
  await capture('手部');
  await button('全身').click();await capture('警戒');
  for(const name of ['电影近景','俯视','前臂','腿部','足弓']){await button(name).click();await capture(['前臂','腿部','足弓'].includes(name)?'警戒-'+name:name)}
  await button('手部').click();await button('出战').click();
  assert.equal(await button('双炮放电').getAttribute('aria-pressed'),'false');
  assert.equal(await button('电击炮').getAttribute('aria-pressed'),'true');
  assert.equal(await button('手部').count(),0);
  await expectSameFrame(muzzle,'电击炮','Returning to the guns must restore the same muzzle, lights and camera');
  await button('港口雨夜').click();await capture('雨夜电击炮');
  await button('肩部').click();await capture('雨夜肩甲');
  await button('电影近景').click();await capture('雨夜双炮');
  await button('港口雨夜').click();await button('全身').click();await capture('港口雨夜');
  await button('仰视').click();await capture('仰视');
  await button('反应堆').click();await capture('雨夜反应堆');await capture('雨夜胸甲');
  await button('头盔').click();const wet=await capture('雨夜头盔');
  await button('海岸晨曦').click();const dry=await capture('晨曦头盔');
  assert.ok(!wet.equals(dry),'Scene change must update the close-up too');
  await button('港口雨夜').click();
  await expectSameFrame(wet,'雨夜头盔','Returning to rain must restore the same reflections and camera');
  const framing=()=>stage.evaluate(el=>getComputedStyle(el).backgroundSize);
  const closeUp=await framing();
  await stage.locator('canvas').press('ArrowRight');
  assert.equal(await framing(),closeUp,'Orbiting the visor must keep the close-up backdrop');
  await button('头盔').click();
  await button('结构检视').click();
  const frames=new Set();
  for(const name of ['头盔','足弓','正面','侧面','背面','驾驶舱','反应堆','肩部','腰胯','背部','膝后传动','前臂','电击炮','腿部']){
    await button(name).click();assert.equal(await button(name).getAttribute('aria-pressed'),'true');
    frames.add((await capture(name==='电击炮'?'炮口结构':name)).toString('base64'));
  }
  assert.equal(frames.size,14);
  await button('全身').click();const still=await capture('结构');
  const rect=await stage.boundingBox(),x=rect.x+rect.width/2,y=rect.y+rect.height/2;
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+145,y+26,{steps:6});await page.mouse.up();
  const rotated=await stage.screenshot();assert.ok(!rotated.equals(still));
  await page.mouse.wheel(0,-221);await page.evaluate(()=>new Promise(requestAnimationFrame));assert.ok(!rotated.equals(await stage.screenshot()));
  // At the lower stop further input must leave the image stable. Repeat
  // after dollying out, which otherwise puts a low-angle lens below the feet.
  await button('全身').click();
  const canvas=stage.locator('canvas');
  await canvas.focus();
  await page.mouse.move(x,y+150);await page.mouse.down();await page.mouse.move(x,y-150);await page.mouse.up();
  const floor=await capture('视角下限');
  await page.keyboard.press('ArrowDown');
  await expectSameFrame(floor,'视角下限','Dragging and the down key must reach the same floor limit');
  await page.mouse.wheel(0,440);await page.evaluate(()=>new Promise(requestAnimationFrame));
  const far=await capture('远距下限');
  assert.ok(!far.equals(floor),'The wheel must still move the camera at the lower stop');
  await page.keyboard.press('ArrowDown');
  await expectSameFrame(far,'远距下限','Zooming out must preserve the floor limit');
  await page.keyboard.press('ArrowUp');
  assert.ok(!far.equals(await capture('抬升镜头')),'The lens must lift off the lower stop');
  await page.keyboard.press('Home');
  await button('出战').click();await button('海岸晨曦').click();
  for(const width of [1024,768,390,320]){
    await page.setViewportSize({width,height:width<600?844:900});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    if(width===390)await page.screenshot({path:`${dir}/手机.png`});
  }
  await page.getByText('对照上一版整机').click();await page.getByText('返回新版整机').waitFor();
  await page.getByText('返回新版整机').click();await button('出战').waitFor();
  await button('暴风赤红').click();await page.locator('.ct-export:enabled').waitFor();
  await button('危险流浪者').click();await ready.waitFor();assert.equal(await page.locator('canvas').count(),1);
  assert.deepEqual(errors,[]);console.log('Offline Chrome PASS: 2 poses, 3 lighting modes, 18 views, orbit/zoom, 320–1440px, previous version and Crimson switch, 0 errors.');
} finally {await browser.close()}
