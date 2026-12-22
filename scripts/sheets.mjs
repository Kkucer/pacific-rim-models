import {readFile, access} from 'node:fs/promises';

// Real camera renders, one row per assembly, in the same order as the UI.
export async function survey(page,parts) {
  const {writeFile}=await import('node:fs/promises');
  const button=name=>page.getByRole('button',{name,exact:true});
  const directions=['正视','侧视','后视'];
  await page.setViewportSize({width:1112,height:806});
  await page.addStyleTag({content:`.ct-stage-wrap{height:736px;flex:none}.ct-stage-wrap::before,.ct-stage-wrap::after,.ct-weather,.ct-views,.ct-coordinate,.ct-stage-controls,.ct-drag-hint{visibility:hidden!important}.ct-stage{background:#34404a!important}`}).then(el=>el.evaluate(node=>node.id='inspection-style'));
  await page.evaluate(rows=>{window.contactSheet=document.createElement('canvas');window.contactSheet.width=1920;window.contactSheet.height=rows*582},parts.length);
  for(const [row,name] of parts.entries()){
    await button(name).click();
    if((await button('单独显示').getAttribute('aria-pressed'))!=='true')await button('单独显示').click();
    for(const [col,axis] of directions.entries()){
      await button(axis).click();
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      const image=await page.locator('.ct-stage').screenshot();
      await page.evaluate(async ({row,col,name,axis,data})=>{
        const canvas=window.contactSheet,ctx=canvas.getContext('2d');
        const im=new Image();im.src='data:image/png;base64,'+data;await im.decode();
        const left=col*640,top=row*582;
        ctx.fillStyle='#141c22';ctx.fillRect(left,top,640,582);
        ctx.drawImage(im,left+2,top+36,636,544);
        ctx.fillStyle='#e8ce9e';ctx.font='17px monospace';ctx.fillText(`${String(row+1).padStart(2,'0')}   ${name}   /   ${axis}`,left+16,top+24);
      },{row,col,name,axis,data:image.toString('base64')});
    }
    console.log('3 directions captured:',name,'isolated');
  }
  const result=await page.evaluate(()=>{const out=window.contactSheet.toDataURL('image/jpeg',.95);delete window.contactSheet;document.getElementById('inspection-style').remove();return out.split(',')[1]});
  await writeFile('shots/分部检查.jpg',Buffer.from(result,'base64'));
  await button('重置视角').click();
}

// Use the existing headless Chrome session so a clean checkout needs no photo editor.
export async function sheets(page, output) {
  const load = async path => (await readFile(path)).toString('base64');
  const views = await Promise.all(['正面','双臂侧','背面'].map(name=>load(`shots/${name}.png`)));
  const compare = await access('.workshop/wrist-before/机甲预览.png').then(()=>true,()=>false);
  if(compare)views.push(...await Promise.all(['.workshop/wrist-before/机甲预览.png','shots/机甲预览.png'].map(load)));
  const files = await page.evaluate(async data => {
    const sources=await Promise.all(data.map(async source=>{
      const image=new Image();image.src=`data:image/png;base64,${source}`;await image.decode();return image;
    }));
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    canvas.width=2400;canvas.height=831;
    sources.slice(0,3).forEach((im,i)=>ctx.drawImage(im,176,0,800,831,i*800,0,800,831));
    const encode=()=>canvas.toDataURL('image/jpeg',.965).split(',')[1];
    const result={'三视图.jpg':encode()};
    if(sources.length===5){
      canvas.width=1504;canvas.height=800;
      sources.slice(3).forEach((im,i)=>{
        ctx.drawImage(im,200,69,752,767,i*752,0,752,767);
        ctx.fillStyle='#121b1f';ctx.fillRect(i*752,767,752,33);
        ctx.fillStyle='#efdab0';ctx.font='16px monospace';ctx.fillText(i?'本次修订':'上版',i*752+18,789);
      });
      result['前后对比.jpg']=encode();
    }
    return result;
  },views);
  const {writeFile}=await import('node:fs/promises');
  await Promise.all(Object.entries(files).map(([name,data])=>writeFile(`${output}/${name}`,Buffer.from(data,'base64'))));
  return Object.keys(files);
}
