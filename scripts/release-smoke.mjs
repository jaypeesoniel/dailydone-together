import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile,mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
const dir=resolve('.');
const types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png',webmanifest:'application/manifest+json'};
const server=createServer(async(req,res)=>{try{const p=new URL(req.url,'http://localhost').pathname;const path=resolve(dir,p==='/'?'index.html':'.'+p);if(!path.startsWith(dir+'/'))throw Error();const data=await readFile(path);res.writeHead(200,{'Content-Type':types[path.split('.').at(-1)]||'text/plain'});res.end(data)}catch{res.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({headless:true});
 await mkdir('release-screenshots',{recursive:true});
 for(const width of [320,390,430]){
  const context=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block'});
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/');
  await page.locator('[data-person=pogi]').click();await page.locator('#pin').fill('1234');await page.locator('#pinSubmit').click();
  await page.locator('#notesNew').click();await page.locator('#taskInput').fill('Release smoke task');await page.locator('#assign [data-owner=both]').click();await page.locator('#saveTask').click();
  const task=page.locator('#tasks article.task').filter({hasText:'Release smoke task'});
  await task.waitFor();await task.locator('.tasktitle').click();assert.equal(await task.evaluate(e=>e.classList.contains('complete')),false);
  await task.locator('.check').click();await page.locator('#notesUndo').waitFor();assert.equal(await task.evaluate(e=>e.classList.contains('complete')),true);
  await page.locator('#notesUndo button').click();assert.equal(await task.evaluate(e=>e.classList.contains('complete')),false);
  await task.locator('.check').click();await page.locator('#notesUndo').waitFor();
  await page.screenshot({path:'release-screenshots/notes-'+width+'.png',fullPage:true});
  await page.locator('[data-notes-tab=rewards]').click();await page.locator('#rewardPanel').waitFor();
  assert.ok(await page.locator('.rewardTile').filter({hasText:'Warm Hug'}).count());
  await page.screenshot({path:'release-screenshots/rewards-'+width+'.png',fullPage:true});
  await page.locator('#closeRewards').click();
  await page.locator('[data-notes-tab=settings]').click();await page.locator('#theme').selectOption('dark');await page.locator('#prefs [data-close=prefs]').click();
  await page.screenshot({path:'release-screenshots/dark-'+width+'.png',fullPage:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);await context.close();
 }
 console.log('Notes release browser smoke passed at 320, 390 and 430 pixels.');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
