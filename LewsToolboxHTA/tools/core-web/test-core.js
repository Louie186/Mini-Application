const {chromium}=require('playwright');
// Test for the web core (LewsToolbox-Core.html): node tools/core-web/test-core.js  (serves the folder on 127.0.0.1:8767 itself)
const fs=require('fs'),path=require('path'),http=require('http'),os=require('os');
const APP=path.resolve(__dirname,'../..'),SP=fs.mkdtempSync(path.join(os.tmpdir(),'ltcore-')),SHOT=SP+'/';
const N=(z,t,n)=>'5013-KEO-'+z+'-'+t+'-INT-'+n;
const base=[['Project Number','5013'],['DELIVERABLE (TITLE)','DESCRIPTION'],['MODELS',''],[N('PD-ZZ','BIM','10001'),'Interior Design Podium'],[N('T1-T1','BIM','10011'),'Interior Design Residence 1 Tier 1'],['RESIDENTIAL - GENERAL DRAWINGS',''],
  ...['COVER SHEET','LIST OF DRAWINGS','GENERAL NOTES','MATERIAL PATTERNS, SYMBOLS & ABBREVIATIONS','MEP LEGENDS','RESIDENCE 1 APARTMENT MATRIX'].map((t,i)=>[N('XX-ZZ','DRG','0000'+i)+'-T0',t]),
  ['RESIDENCE 1 - TIER 1 PLANS',''],...Array.from({length:14},(_,i)=>[N('T1-T1','DRG','01'+String(i).padStart(2,'0'))+'-T1','LEVEL '+(i+1)+' FLOOR PLAN'])];
const csv=rows=>rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\n');
fs.writeFileSync(SP+'/akala.csv',csv(base));
const v2=base.map(r=>/00002/.test(r[0])?[r[0],'GENERAL NOTES AND LEGENDS']:r);v2.splice(5,0,[N('XX-ZZ','DRG','00098'),'NEW KEY PLAN'],[N('XX-ZZ','DRG','00099'),'NEW ABBREVIATIONS']);fs.writeFileSync(SP+'/akala2.csv',csv(v2));
const srv=http.createServer((q,r)=>{const f=path.join(APP,decodeURIComponent(q.url.split('?')[0]));if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':'text/html'});fs.createReadStream(f).pipe(r);}).listen(8767,'127.0.0.1');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1600,height:950}});await ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin:'http://127.0.0.1:8767'});const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.stack));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.addInitScript(()=>{window.showDirectoryPicker=async()=>{const r=await navigator.storage.getDirectory();return await r.getDirectoryHandle(window.__dir||'LTD',{create:true});};});
await p.goto('http://127.0.0.1:8767/LewsToolbox-Core.html');
// seed toolbox files, written the HTA way (UTF-16 LE + BOM)
await p.evaluate(async()=>{
  const enc=t=>{const b=new Uint8Array(2+t.length*2);b[0]=255;b[1]=254;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);b[2+i*2]=c&255;b[3+i*2]=c>>8;}return b;};
  const root=await navigator.storage.getDirectory();for(const n of ['LTD','OUT'])try{await root.removeEntry(n,{recursive:true});}catch{}
  const d=await root.getDirectoryHandle('LTD',{create:true});
  const put=async(path,o)=>{let x=d;const ps=path.split('/'),n=ps.pop();for(const q of ps)x=await x.getDirectoryHandle(q,{create:true});const w=await(await x.getFileHandle(n,{create:true})).createWritable();await w.write(enc(JSON.stringify(o)));await w.close();};
  await put('register.json',{projects:[{id:'p1',name:'5013 Akala Hotels and Residences'}],current:'p1'});
  await put('register/p1.json',{name:'5013 Akala Hotels and Residences',setup:{sheet:'',num:'',title:'',prefix:'',towerPart:0},rules:[],models:[],drawings:{},history:[],last:null,changes:{},zzKeep:'register extra'});
  await put('tracker.json',{seq:2,zzKeep:42,tasks:[
    {id:'tA',code:'TL-001',title:'Lobby RCP update',status:'To do',due:'2026-12-18',created:'2026-12-01',subs:[],events:[],zz:1},
    {id:'tB',code:'TL-002',title:'Joinery details',status:'Doing',due:'2026-12-10',created:'2026-12-02',subs:[{code:'TL-002.1',title:'x',status:'To do',refs:[]}],events:[]}]});
  await put('transmittals.json',{next:2,log:[{no:'TR-001',date:'2026-11-20',to:'Client PMC',purpose:'For approval',items:[{number:'5013-KEO-XX-ZZ-DRG-INT-00001',title:'LIST',rev:'T0',types:'PDF'}]}]});
  await put('diary.json',{events:[{at:'2026-12-01 09:00',kind:'note',text:'Kick-off for 5013-KEO-XX-ZZ-DRG-INT-00001'}]});
  const o=await root.getDirectoryHandle('OUT',{create:true});
  for(const n of ['5013-KEO-XX-ZZ-DRG-INT-00000-T1.pdf','5013-KEO-XX-ZZ-DRG-INT-00001-T0.pdf','5013-KEO-XX-ZZ-DRG-INT-00001-T1.pdf','5013-KEO-XX-ZZ-DRG-INT-00002-T1.dwg','random notes.txt']){const w=await(await o.getFileHandle(n,{create:true})).createWritable();await w.write('x');await w.close();}
});
const rd=path=>p.evaluate(async path=>{let d=await(await navigator.storage.getDirectory()).getDirectoryHandle('LTD');const ps=path.split('/'),n=ps.pop();for(const q of ps)d=await d.getDirectoryHandle(q);const u=new Uint8Array(await(await(await d.getFileHandle(n)).getFile()).arrayBuffer());return {bom:u[0]===255&&u[1]===254,o:JSON.parse(new TextDecoder('utf-16le').decode(u.subarray(2)))};},path);
const has=path=>p.evaluate(async path=>{let d=await(await navigator.storage.getDirectory()).getDirectoryHandle('LTD');const ps=path.split('/'),n=ps.pop();for(const q of ps)d=await d.getDirectoryHandle(q);try{await d.getFileHandle(n);return true;}catch{return false;}},path);
await p.reload();await p.waitForTimeout(500);
await p.click('#cGo');await p.waitForTimeout(800);
console.log('connected, project:',await p.textContent('#projName'),' board cards:',await p.locator('.tcard').count());
// 1st MIDP
let fc=p.waitForEvent('filechooser');await p.click('#hLoad');(await fc).setFiles(SP+'/akala.csv');await p.waitForTimeout(800);
console.log('dialog:',(await p.textContent('#dTitle')),'|',(await p.textContent('#dBody')).replace(/\s+/g,' ').slice(0,160));
await p.click('#dYes');await p.waitForTimeout(800);
let r=await rd('register/p1.json');console.log('register: bom',r.bom,'drawings',Object.keys(r.o.drawings).length,'history',r.o.history.length,'keep',r.o.zzKeep,'backup',await has('register/p1.json.backup'));
console.log('sphere items',await p.evaluate(()=>LTcore.items.length),'hubs',await p.evaluate(()=>LTcore.hubs.map(h=>h.name+':'+h.items.length).join(' | ')));
await p.screenshot({path:SHOT+'c2-memory.png'});
// 2nd MIDP: rows added above + a title change
fc=p.waitForEvent('filechooser');await p.click('#hLoad');(await fc).setFiles(SP+'/akala2.csv');await p.waitForTimeout(800);
console.log('2nd dialog:',(await p.textContent('#dBody')).replace(/\s+/g,' ').slice(0,420));
await p.screenshot({path:SHOT+'c2-midp.png'});
await p.click('#dYes');await p.waitForTimeout(800);
r=await rd('register/p1.json');const h0=r.o.history[0];console.log('history[0]: new',h0.newList.length,'chg',h0.chgList,'moved',Object.keys(h0.moved||{}).length,h0.movedKind);
// history of a moved drawing
await p.fill('#mFind','5013-KEO-XX-ZZ-DRG-INT-00001');await p.dispatchEvent('#mFind','change');await p.waitForTimeout(700);
console.log('side:',(await p.textContent('#side')).replace(/\s+/g,' ').slice(0,400));
await p.screenshot({path:SHOT+'c2-history.png'});
// new task from a group (via the group list)
await p.evaluate(()=>LTcore.showList(LTcore.hubs.find(h=>h.items.length>3&&!h.items[0].isModel)));await p.waitForTimeout(300);
await p.click('#glList li >> nth=0');await p.click('#glList li >> nth=3',{modifiers:['Shift']});
await p.click('#glTask');await p.waitForTimeout(300);await p.fill('#ntT','Enlarged plans T2');await p.fill('#ntD','2026-12-23');await p.click('#dYes');await p.waitForTimeout(800);
r=await rd('tracker.json');const nt=r.o.tasks.find(t=>t.title==='Enlarged plans T2');console.log('new task',nt&&nt.code,'subs',nt&&nt.subs.length,nt&&nt.subs[0].dwg,'keep',r.o.zzKeep,'seq',r.o.seq);
// board drag + undo
await p.click('#tkTabs [data-k=board]');await p.waitForTimeout(300);
await p.locator('.tcard[data-id=tA]').dragTo(p.locator('.bcol[data-col=Done]'));await p.waitForTimeout(600);
r=await rd('tracker.json');let tA=r.o.tasks.find(t=>t.id==='tA');console.log('tA',tA.status,tA.doneOn,'events',tA.events.length,'zz',tA.zz);
await p.keyboard.press('Control+z');await p.waitForTimeout(600);r=await rd('tracker.json');console.log('after undo',r.o.tasks.find(t=>t.id==='tA').status);
await p.screenshot({path:SHOT+'c2-board.png'});
// planner
await p.click('#tkTabs [data-k=plan]');await p.waitForTimeout(400);
await p.selectOption('#plTask',nt.id);await p.waitForTimeout(300);
await p.click('#plDist');await p.waitForTimeout(700);
r=await rd('tracker.json');let t2=r.o.tasks.find(t=>t.id===nt.id);console.log('planned',t2.subs.map(s=>s.plan+'/'+s.hrs).join(' '),'hpd',t2.plan.hpd);
console.log('finish:',(await p.textContent('#plFinish')));
await p.locator('.pc').first().dragTo(p.locator('.pday').nth(4));await p.waitForTimeout(600);
r=await rd('tracker.json');console.log('first item now',r.o.tasks.find(t=>t.id===nt.id).subs.map(s=>s.plan).join(' '));
await p.screenshot({path:SHOT+'c2-plan.png'});
// map: link tA -> new task
await p.click('#tkTabs [data-k=map]');await p.waitForTimeout(300);await p.check('#mapAll');await p.waitForTimeout(400);
const hd=await p.locator('.node[data-id=tA] .handle').boundingBox(),tg=await p.locator(`.node[data-id="${nt.id}"]`).boundingBox();
await p.mouse.move(hd.x+6,hd.y+6);await p.mouse.down();await p.mouse.move(tg.x+60,tg.y+30,{steps:8});await p.mouse.up();await p.waitForTimeout(600);
r=await rd('tracker.json');console.log('link from:',r.o.tasks.find(t=>t.id===nt.id).from);
await p.click('.node[data-id=tA]');await p.click('#mapAdd');await p.fill('#sbT','Client comment on lobby');await p.click('#dYes');await p.waitForTimeout(700);
r=await rd('tracker.json');const sb=r.o.tasks.find(t=>t.title==='Client comment on lobby');console.log('subtask',sb.code,'from',sb.from,'pos',JSON.stringify(r.o.nodePos[sb.id]));
await p.screenshot({path:SHOT+'c2-map.png'});
// delegate
await p.click('#tkTabs [data-k=dele]');await p.waitForTimeout(300);await p.click('#dgBody tr >> nth=0');await p.fill('#dgWho','Sam');await p.click('#dgGo');await p.waitForTimeout(600);
r=await rd('tracker.json');console.log('delegated:',r.o.tasks.filter(t=>t.waitingOn==='Sam').map(t=>t.code+' '+t.status).join(', '));
await p.screenshot({path:SHOT+'c2-dele.png'});
// folder check: against a list, superseded + undo, names + rename
const ls=dir=>p.evaluate(async dir=>{const out=[];const go=async(d,pre)=>{for await(const [n,h] of d.entries()){if(h.kind==='file')out.push(pre+n);else await go(h,pre+n+'/');}};await go(await(await navigator.storage.getDirectory()).getDirectoryHandle(dir),'');return out.sort();},dir);
await p.evaluate(async()=>{const o=await(await navigator.storage.getDirectory()).getDirectoryHandle('OUT');const w=await(await o.getFileHandle('5013_keo_xx_zz_drg_int_00003_t1 (1).pdf',{create:true})).createWritable();await w.write('y');await w.close();});
// quick check (the toolbox's Quick check, moved over): OUT folder, against a MIDP section
await p.click('.tab[data-v=check]');await p.waitForTimeout(300);
console.log('folder check default tool:',await p.getAttribute('#fcTools [aria-selected=true]','data-t'),'quick pane shown',await p.isVisible('#qcPane'));
await p.evaluate(()=>window.__dir='OUT');await p.click('#qcAdd');await p.waitForTimeout(500);
console.log('quick folders:',(await p.textContent('#qcFolders')).replace(/\s+/g,' ').trim());
await p.click('#qcAg');await p.waitForTimeout(200);await p.click('#pmenu button:has-text("Part of the MIDP")');await p.waitForTimeout(300);
const sec=await p.evaluate(()=>[...document.querySelectorAll('#dBody [data-pp=cat] option')].map(o=>o.value).find(v=>/GENERAL/.test(v)));
await p.selectOption('#dBody [data-pp=cat]',sec);await p.click('#dYes');await p.waitForTimeout(300);
console.log('against:',await p.textContent('#qcAg'));
await p.click('#qcRun');await p.waitForTimeout(900);
console.log('quick cards',await p.locator('#qcCards .qc').count(),'|',(await p.textContent('#qcCards')).replace(/\s+/g,' ').slice(0,300));
console.log('quick rows',await p.locator('#qcBody tr[data-i]').count(),'list lines',await p.locator('#qcPg .pl2').count(),'|',(await p.textContent('#qcPgF')).replace(/\s+/g,' '));
await p.screenshot({path:SHOT+'c2-check.png'});
// copy a column like the toolbox: click the heading, Ctrl+C
await p.click('.tab[data-v=check]');await p.click('#qcCards .ql[data-q=all]');await p.waitForTimeout(300);
await p.click('#qcTab thead th >> nth=0');await p.keyboard.press('Control+c');await p.waitForTimeout(300);
console.log('copied column:',JSON.stringify((await p.evaluate(()=>navigator.clipboard.readText())).slice(0,120)));
await p.click('#qcAct [data-q=rename]');await p.waitForTimeout(500);console.log('rename dialog:',(await p.textContent('#dBody')).replace(/\s+/g,' ').slice(0,200));
await p.click('#dYes');await p.waitForTimeout(1200);console.log('OUT after quick rename:',(await ls('OUT')).join(' | '));
await p.click('#qcUndo');await p.waitForTimeout(300);await p.click('#dYes');await p.waitForTimeout(1200);console.log('OUT after undo:',(await ls('OUT')).join(' | '));
await p.click('#qcCards .big[data-q=dup]');await p.waitForTimeout(300);
await p.click('#qcAct [data-q=keep]');await p.waitForTimeout(500);console.log('keep dialog:',(await p.textContent('#dBody')).replace(/\s+/g,' ').slice(0,200));
await p.click('#dYes');await p.waitForTimeout(1200);console.log('OUT after keep latest:',(await ls('OUT')).join(' | '));
await p.click('#qcUndo');await p.waitForTimeout(300);await p.click('#dYes');await p.waitForTimeout(1200);console.log('OUT after undo:',(await ls('OUT')).join(' | '));
// the other tools still work (they take the Quick check folder)
await p.click('#fcTools [data-t=super]');await p.waitForTimeout(200);console.log('fc pane shown',await p.isVisible('#fcPane'),'folder',await p.textContent('#fcPath'));await p.click('#fcRun');await p.waitForTimeout(700);
console.log('superseded rows',await p.locator('#fcBody tr[data-i]').count());
await p.click('#fcAct [data-a=super]');await p.waitForTimeout(500);console.log('super dialog:',(await p.textContent('#dBody')).replace(/\s+/g,' ').slice(0,200));
await p.click('#dYes');await p.waitForTimeout(900);console.log('OUT after super:',(await ls('OUT')).join(' | '));
await p.click('#fcUndo');await p.waitForTimeout(300);await p.click('#dYes');await p.waitForTimeout(900);console.log('OUT after undo:',(await ls('OUT')).join(' | '));
await p.click('#fcTools [data-t=names]');await p.click('#fcRun');await p.waitForTimeout(700);
console.log('names:',(await p.textContent('#fcBody')).replace(/\s+/g,' ').slice(0,300));
await p.screenshot({path:SHOT+'c2-names.png'});
await p.click('#fcBody tr[data-i] >> nth=0');await p.click('#fcAct [data-a=rename]');await p.waitForTimeout(300);console.log('toast:',await p.textContent('#toast'));await p.waitForTimeout(500);await p.click('#dYes');await p.waitForTimeout(900);
console.log('OUT after rename:',(await ls('OUT')).join(' | '));
// find (read only)
const before=(await ls('OUT')).join('|');
await p.click('.tab[data-v=find]');await p.click('#fAdd');await p.waitForTimeout(300);await p.click('#fReadGo');await p.waitForTimeout(800);
await p.fill('#fIn','00001\n5013-KEO-XX-ZZ-DRG-INT-00002-T1\n99999');await p.click('#fGo');await p.waitForTimeout(900);
console.log('find sum:',(await p.textContent('#fSum')).replace(/\s+/g,' '),'rows',await p.locator('#fBody tr[data-i]').count(),'latest',await p.locator('#fBody .latest').count());
console.log('find left OUT unchanged:',before===(await ls('OUT')).join('|'));
await p.screenshot({path:SHOT+'c2-find.png'});
// smart inbox
await p.evaluate(async()=>{const r=await navigator.storage.getDirectory();try{await r.removeEntry('INB',{recursive:true});}catch{}const d=await r.getDirectoryHandle('INB',{create:true});for(const n of ['5013-KEO-XX-ZZ-DRG-INT-00001-T2.pdf','5013_KEO_XX_ZZ_DRG_INT_00004_T1.pdf','minutes.docx','mystery.zzz']){const w=await(await d.getFileHandle(n,{create:true})).createWritable();await w.write('z');await w.close();}});
await p.click('.tab[data-v=inbox]');await p.evaluate(()=>window.__dir='INB');await p.click('#iIn');await p.waitForTimeout(600);await p.evaluate(()=>window.__dir='OUT');await p.click('#iRoot');await p.waitForTimeout(900);
console.log('inbox:',(await p.textContent('#iSum')).replace(/\s+/g,' '));
await p.screenshot({path:SHOT+'c2-inbox.png'});
await p.click('#iMode [data-m=copy]');await p.waitForTimeout(300);await p.click('#iGo');await p.waitForTimeout(500);console.log('inbox dialog:',(await p.textContent('#dBody')).replace(/\s+/g,' ').slice(0,300));
await p.click('#dYes');await p.waitForTimeout(1200);console.log('OUT after filing:',(await ls('OUT')).join(' | '));console.log('INB kept (copy):',(await ls('INB')).length);
r=await rd('inbox.json');console.log('inbox.json shared with the toolbox, mode:',r.o.mode);
await p.click('#iUndo');await p.waitForTimeout(300);await p.click('#dYes');await p.waitForTimeout(1200);console.log('OUT after inbox undo:',(await ls('OUT')).join(' | '));
// memory: list view, My list (+ undo), Save as My set, Still, Connections
await p.click('.tab[data-v=memory]');await p.waitForTimeout(300);
console.log('memory first in the menu:',await p.evaluate(()=>document.querySelector('nav .tab').dataset.v));
await p.click('#mSeg [data-m=list]');await p.waitForTimeout(400);
console.log('list view rows',await p.locator('#mlBody tr[data-i]').count(),'|',await p.textContent('#mlCount'));
await p.screenshot({path:SHOT+'c2-memory-list.png'});
await p.click('#mlBody tr[data-i] >> nth=0');await p.click('#mlBody tr[data-i] >> nth=2',{modifiers:['Shift']});
console.log('list picked:',await p.textContent('#mlN'));
await p.click('#mlAdd');await p.waitForTimeout(300);console.log('my list after add',await p.evaluate(()=>LTcore.myList().length),'badge',await p.textContent('#myN'));
await p.evaluate(()=>document.activeElement.blur());await p.keyboard.press('Control+z');await p.waitForTimeout(400);console.log('my list after undo',await p.evaluate(()=>LTcore.myList().length));
await p.click('#mlBody tr[data-i] >> nth=0');await p.click('#mlBody tr[data-i] >> nth=2',{modifiers:['Shift']});await p.click('#mlAdd');await p.waitForTimeout(300);
await p.dblclick('#mlBody tr[data-i] >> nth=1');await p.waitForTimeout(300);console.log('history from list:',(await p.textContent('#side')).replace(/\s+/g,' ').slice(0,80));
await p.click('#myBtn');await p.waitForTimeout(300);console.log('tray open',await p.isVisible('#myTray'),'items',await p.locator('#myList li[data-i]').count(),'|',await p.textContent('#myCnt'));
await p.click('#mySet');await p.waitForTimeout(300);await p.fill('#askT','Test set from my list');await p.click('#dYes');await p.waitForTimeout(800);
r=await rd('register/p1.json');console.log('register sets:',JSON.stringify((r.o.sets||[]).map(x=>({name:x.name,n:x.keys.length,made:!!x.made,id:/^s/.test(x.id)}))),'bom',r.bom,'keep',r.o.zzKeep);
await p.screenshot({path:SHOT+'c2-mylist.png'});
await p.click('#myCheck');await p.waitForTimeout(400);console.log('my list to quick check:',await p.textContent('#qcAg'),'view',await p.textContent('#vTitle'));
await p.click('.tab[data-v=memory]');await p.click('#mSeg [data-m=sphere]');await p.waitForTimeout(400);
console.log('connections (pairs)',await p.evaluate(()=>LTcore.links));
await p.click('#mLinks');await p.waitForTimeout(100);console.log('connections off',await p.getAttribute('#mLinks','aria-pressed'));await p.click('#mLinks');
await p.click('#mStill');await p.waitForTimeout(400);console.log('still',await p.evaluate(()=>LTcore.still),'nothing redrawn while still',await p.evaluate(()=>!LTcore.dirty));
await p.screenshot({path:SHOT+'c2-memory-still.png'});
await p.click('#myBtn');
// projects: picker, board scope
await p.click('#proj');await p.waitForTimeout(500);console.log('project picker:',await p.textContent('#dTitle'),'rows',await p.locator('#dBody .pjrow').count(),'|',(await p.textContent('#dBody .pjl')).replace(/\s+/g,' '));
await p.screenshot({path:SHOT+'c2-projects.png'});await p.click('#dNo');await p.waitForTimeout(200);
await p.click('.tab[data-v=task]');await p.click('#tkTabs [data-k=board]');await p.click('#tkScope [data-a="1"]');await p.waitForTimeout(200);console.log('board all projects',await p.getAttribute('#tkScope [data-a="1"]','aria-pressed'),'cards',await p.locator('.tcard').count());await p.click('#tkScope [data-a="0"]');
await p.click('.tab[data-v=logs]');await p.waitForTimeout(400);console.log('diary rows',await p.locator('#logMine li').count());
await p.screenshot({path:SHOT+'c2-logs.png'});
r=await rd('diary.json');console.log('diary core entries',r.o.events.filter(e=>/\(core\)$/.test(e.text)).length);
const themes=await p.evaluate(()=>LTcore.THEMES);await p.click('#themeBtn');await p.waitForTimeout(150);console.log('themes',themes.join(' '),'menu',(await p.textContent('#pmenu')).replace(/\s+/g,' '));await p.keyboard.press('Escape');
await p.evaluate(()=>LTcore.setTheme('carbon'));console.log('saved carbon falls back to',await p.evaluate(()=>document.documentElement.dataset.theme));
await p.click('#motion [data-m=still]');console.log('motion still: html.still',await p.evaluate(()=>document.documentElement.classList.contains('still')),'sphere still',await p.evaluate(()=>LTcore.still),'#mStill',await p.getAttribute('#mStill','aria-pressed'));await p.click('#motion [data-m=on]');
console.log('motion on: html.still',await p.evaluate(()=>document.documentElement.classList.contains('still')),'sphere still',await p.evaluate(()=>LTcore.still));
await p.click('#proj');await p.waitForTimeout(300);await p.click('#dYes');await p.waitForTimeout(300);await p.fill('#npName','5013 akala hotels and residences');await p.click('#dYes');await p.waitForTimeout(400);
console.log('new project with an existing name refused:',await p.isVisible('#scrim.on'),'|',await p.textContent('#dErr'));await p.fill('#npName','');await p.click('#dYes');await p.waitForTimeout(200);console.log('empty name refused:',await p.textContent('#dErr'));await p.click('#dNo');
for(const th of themes){await p.click('#themeBtn');await p.click(`#pmenu [data-t=${th}]`);await p.click('.tab[data-v=memory]');await p.waitForTimeout(500);await p.screenshot({path:SHOT+`c2-memory-${th}.png`});await p.click('.tab[data-v=check]');await p.click('#fcTools [data-t=quick]');await p.waitForTimeout(300);await p.screenshot({path:SHOT+`c2-check-${th}.png`});console.log('theme',th,await p.evaluate(()=>document.documentElement.dataset.theme));}
console.log(errs.length?'FAIL page errors '+errs.join(' | '):'PASS no page errors');console.log('screenshots in',SP);await b.close();srv.close();})();
