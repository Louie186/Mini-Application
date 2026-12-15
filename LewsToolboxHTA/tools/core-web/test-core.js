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
// ---------- round 3: Task list, quick add, bulk done + undo, open task, map ports, planner working days, delegate ----------
let FAILS=0;const ok=(c,w,x)=>{if(!c)FAILS++;console.log((c?'PASS ':'FAIL ')+w+(x!==undefined?'  | '+x:''));};
const TR=async()=>(await rd('tracker.json')).o, byT=(o,f)=>o.tasks.find(f);
const blur=()=>p.evaluate(()=>document.activeElement&&document.activeElement.blur());
const isoD=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const nextDow=w=>{const d=new Date();let a=(w-d.getDay()+7)%7;if(!a)a=7;d.setDate(d.getDate()+a);return isoD(d);};
await p.click('#tkTabs [data-k=list]');await p.waitForTimeout(300);
ok(await p.isVisible('#tk-list')&&await p.getAttribute('#tkTabs [data-k=list]','aria-pressed')==='true','Task opens on the List');
console.log('views:',(await p.textContent('#tlViews')).replace(/\s+/g,' '));
await p.click('#tlViews [data-v=all]');await p.waitForTimeout(200);let o=await TR();
ok(await p.locator('#tlBody tr[data-i]').count()===o.tasks.length,'All shows every task of this project',await p.locator('#tlBody tr[data-i]').count());
// quick add, the toolbox's words
await p.fill('#tlQuick','Check RFI drawings fri #Tower_1 &Sam !');await p.press('#tlQuick','Enter');await p.waitForTimeout(500);
await p.fill('#tlQuick','Write minutes tomorrow @Client');await p.press('#tlQuick','Enter');await p.waitForTimeout(500);
o=await TR();const q1=byT(o,t=>t.title==='Check RFI drawings'),q2=byT(o,t=>t.title==='Write minutes');
ok(q1&&q1.project==='Tower 1'&&q1.who==='Sam'&&q1.priority==='High'&&q1.due===nextDow(5)&&/^TL-\d{3}$/.test(q1.code),'quick add: #project, &who, !, fri',q1&&JSON.stringify({p:q1.project,w:q1.who,pr:q1.priority,d:q1.due,c:q1.code}));
ok(q2&&q2.waitingOn==='Client'&&q2.status==='Waiting'&&q2.project==='5013 Akala Hotels and Residences'&&q2.due===isoD(new Date(Date.now()+864e5)),'quick add: @waiting on, tomorrow, project = this project',q2&&JSON.stringify({w:q2.waitingOn,s:q2.status,p:q2.project,d:q2.due}));
ok(o.zzKeep===42,'tracker.json keeps fields the core does not use');
// the Tower 1 task is in another project: All projects shows it
ok(!(await p.locator(`#tlBody tr[data-id="${q1.id}"]`).count()),'a task of another project is hidden in This project');
await p.click('#tkScope [data-a="1"]');await p.waitForTimeout(200);ok(await p.locator(`#tlBody tr[data-id="${q1.id}"]`).count()===1,'All projects shows it');
// bulk done with Space, one undo
await p.click(`#tlBody tr[data-id="${q1.id}"] td:nth-child(2)`);await p.click(`#tlBody tr[data-id="${q2.id}"] td:nth-child(2)`,{modifiers:['Control']});
ok((await p.textContent('#tlN'))==='2 picked','Ctrl+click picks two',await p.textContent('#tlN'));
ok((await p.textContent('#tlDet')).includes(q2.code),'details panel shows the clicked task');
await blur();await p.keyboard.press(' ');await p.waitForTimeout(600);o=await TR();
ok(byT(o,t=>t.id===q1.id).status==='Done'&&byT(o,t=>t.id===q2.id).status==='Done','Space marks the picked done');
await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(600);o=await TR();
ok(byT(o,t=>t.id===q1.id).status==='To do'&&byT(o,t=>t.id===q2.id).status==='Waiting','one Ctrl+Z puts both back',byT(o,t=>t.id===q1.id).status+'/'+byT(o,t=>t.id===q2.id).status);
await p.keyboard.press('Control+a');ok((await p.textContent('#tlN'))===(await p.locator('#tlBody tr[data-i]').count())+' picked','Ctrl+A picks all');await p.keyboard.press('Escape');ok((await p.textContent('#tlN'))==='Nothing picked','Esc picks none');
await p.click('#tlGrp [data-g=due]');await p.waitForTimeout(200);ok(await p.locator('#tlBody tr.sec').count()>=2,'group by due',(await p.locator('#tlBody tr.sec').allTextContents()).join(' / '));await p.click('#tlGrp [data-g=""]');
await p.click('#tlViews [data-v=waiting]');await p.waitForTimeout(200);ok(await p.locator(`#tlBody tr[data-id="${q2.id}"]`).count()===1,'Waiting view has the @Client task');
await p.click('#tlViews [data-v=all]');await p.click('#tkScope [data-a="0"]');await p.waitForTimeout(200);
await p.screenshot({path:SHOT+'c3-list.png'});
// bulk priority (menu) + undo
await p.click('#tlBody tr[data-id=tB] td:nth-child(2)');await p.click('#tlBar [data-b=prio]');await p.click('#pmenu button:has-text("Low")');await p.waitForTimeout(500);o=await TR();ok(byT(o,t=>t.id==='tB').priority==='Low','bulk priority');
await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(500);o=await TR();ok((byT(o,t=>t.id==='tB').priority||'Normal')!=='Low','undo bulk priority');
// open task: edit fields, add items, save, undo, keep unknown fields
await p.dblclick('#tlBody tr[data-id=tA] td:nth-child(2)');await p.waitForTimeout(300);ok(await p.isVisible('#edScrim.on'),'double-click opens the task');
await p.fill('#edT','Lobby RCP update rev B');await p.selectOption('#edPr','High');await p.selectOption('#edR','Weekly');await p.fill('#edN','Ceiling heights from the client');
await p.click('#edAddI');await p.fill('#edIBody tr[data-r="0"] input[data-f=title]','Check soffit levels');await p.fill('#edIBody tr[data-r="0"] input[data-f=who]','Ana');
await p.click('#edFromI');await p.click('#pmenu button:has-text("Part of the MIDP")');await p.waitForTimeout(200);await p.selectOption('#edCat',{index:1});await p.click('#dYes');await p.waitForTimeout(200);
const nI=await p.locator('#edIBody tr[data-r]').count();ok(nI>2,'items added from the MIDP',nI);
await p.screenshot({path:SHOT+'c3-open.png'});
await p.click('#edSave');await p.waitForTimeout(600);o=await TR();let tA2=byT(o,t=>t.id==='tA');
ok(tA2.title==='Lobby RCP update rev B'&&tA2.priority==='High'&&tA2.repeat==='Weekly'&&tA2.subs.length===nI&&tA2.subs[0].code==='TL-001.1'&&tA2.subs[0].who==='Ana'&&tA2.zz===1&&/Edited/.test(tA2.events.slice(-1)[0].text),'open task saves fields + items, keeps unknown fields',JSON.stringify({t:tA2.title,n:tA2.subs.length,c:tA2.subs[0].code,zz:tA2.zz}));
await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(500);o=await TR();ok(byT(o,t=>t.id==='tA').title==='Lobby RCP update'&&byT(o,t=>t.id==='tA').subs.length===0,'undo puts the task back');
await blur();await p.keyboard.press('Control+y');
// redo by hand, then Done -> the next repeat
await p.dblclick('#tlBody tr[data-id=tA] td:nth-child(2)');await p.waitForTimeout(200);await p.selectOption('#edR','Weekly');await p.click('#edAddI');await p.fill('#edIBody tr[data-r="0"] input[data-f=title]','Check soffit levels');await p.click('#edSave');await p.waitForTimeout(500);
await p.dblclick('#tlBody tr[data-id=tA] td:nth-child(2)');await p.waitForTimeout(200);await p.selectOption('#edS','Done');await p.click('#edSave');await p.waitForTimeout(600);o=await TR();
const rep=o.tasks.filter(t=>t.title==='Lobby RCP update'&&t.id!=='tA');ok(byT(o,t=>t.id==='tA').status==='Done'&&rep.length===1&&rep[0].due==='2026-12-25'&&rep[0].status==='To do'&&rep[0].subs[0].status==='To do','Done on a weekly task makes the next one',rep[0]&&rep[0].code+' '+rep[0].due);
await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(500);o=await TR();ok(byT(o,t=>t.id==='tA').status==='To do'&&!o.tasks.some(t=>t.title==='Lobby RCP update'&&t.id!=='tA'),'undo takes the repeat away too');
// new task from the header: the full editor
await p.click('#hTask');await p.waitForTimeout(200);await p.fill('#edT','Coordinate MEP ceiling');await p.click('#edSave');await p.waitForTimeout(500);o=await TR();const nt2=byT(o,t=>t.title==='Coordinate MEP ceiling');ok(nt2&&nt2.project==='5013 Akala Hotels and Residences','New task opens the editor; project = this project');
// map: send dot -> another task, each kind, undo, line click, zoom + drag maths, tidy, tray
await p.click('#tkTabs [data-k=map]');await p.waitForTimeout(300);await p.check('#mapAll');await p.waitForTimeout(400);
const portLink=async(a,b,kind,why)=>{await p.click('#mapZoom [data-z=fit]');await p.waitForTimeout(150);const hd=await p.locator(`#mapIn .node[data-id="${a}"] .port.out`).boundingBox(),tg=await p.locator(`#mapIn .node[data-id="${b}"]`).boundingBox();
  await p.mouse.move(hd.x+6,hd.y+6);await p.mouse.down();await p.mouse.move(tg.x+40,tg.y+40,{steps:8});await p.mouse.up();await p.waitForTimeout(200);
  await p.click(`#pmenu [data-lk=${kind}]`);await p.waitForTimeout(200);if(kind==='after'){await p.fill('#lkWhy',why||'');await p.click('#dYes');}await p.waitForTimeout(500);};
await p.click('#mapZoom [data-z=fit]');await p.waitForTimeout(200);
await portLink('tA',nt.id,'from');o=await TR();ok(byT(o,t=>t.id===nt.id).from==='tA','send → receive: came up while doing (t.from)');
await portLink(nt.id,'tB','after','needs the RCP first');o=await TR();ok((byT(o,t=>t.id==='tB').after||[]).includes(nt.id)&&byT(o,t=>t.id==='tB').holdWhy==='needs the RCP first','waits for (t.after + holdWhy)');
await portLink('tB',nt2.id,'cont');o=await TR();ok(byT(o,t=>t.id===nt2.id).cont==='tB','continues (t.cont)');
ok(await p.locator('#mapSvg .lk-after').count()===1&&await p.locator('#mapSvg .lk-from').count()===1&&await p.locator('#mapSvg .lk-cont').count()===1,'three line styles drawn');
await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(500);o=await TR();ok(!byT(o,t=>t.id===nt2.id).cont,'undo takes the last link away');
await portLink('tB',nt2.id,'cont');
// loop refused
await portLink('tB','tA','from');o=await TR();ok(!byT(o,t=>t.id==='tA').from,'a link that makes a loop is refused',await p.textContent('#toast'));
await p.screenshot({path:SHOT+'c3-map.png'});
// click a line: remove + undo
const hit=p.locator(`#mapSvg .lk-hit[data-k=after]`);const hb=await hit.boundingBox();await p.evaluate(()=>{const e=document.querySelector('#mapSvg .lk-hit[data-k=after]');e.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:300,clientY:300}));});await p.waitForTimeout(200);
await p.click('#pmenu [data-lk=rm]');await p.waitForTimeout(500);o=await TR();ok(!(byT(o,t=>t.id==='tB').after||[]).length&&!byT(o,t=>t.id==='tB').holdWhy,'click a line → remove the link');
await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(500);o=await TR();ok((byT(o,t=>t.id==='tB').after||[]).includes(nt.id),'undo puts the link back');
// side panel disconnect
await p.click(`#mapIn .node[data-id="${nt2.id}"] b`);await p.waitForTimeout(200);ok((await p.textContent('#mapSide')).includes('Continues'),'side panel lists the links');
// zoom + scroll: dragging moves by the right amount
await p.click('#mapZoom [data-z="1"]');await p.click('#mapZoom [data-z="+"]');await p.click('#mapZoom [data-z="+"]');await p.waitForTimeout(200);const z=await p.evaluate(()=>LTcore.MP.z);
await p.evaluate(()=>{const m=document.querySelector('#map'),n=document.querySelector('#mapIn .node[data-id=tB]'),z=LTcore.MP.z;m.scrollLeft=Math.max(30,n.offsetLeft*z-120);m.scrollTop=Math.max(20,n.offsetTop*z-80);});await p.waitForTimeout(100);console.log('map scroll',await p.evaluate(()=>[document.querySelector('#map').scrollLeft,document.querySelector('#map').scrollTop].join(',')));
const before0=await p.evaluate(id=>({...LTcore.NP[id]}),'tB');const nb=await p.locator('#mapIn .node[data-id=tB] b').boundingBox();
await p.mouse.move(nb.x+10,nb.y+5);await p.mouse.down();await p.mouse.move(nb.x+60,nb.y+25,{steps:5});await p.mouse.move(nb.x+110,nb.y+45,{steps:5});await p.mouse.up();await p.waitForTimeout(500);
o=await TR();const np=(o.nodePos||{}).tB||[0,0];ok(Math.abs(np[0]-before0.x-100/z)<=2&&Math.abs(np[1]-before0.y-40/z)<=2,'drag when zoomed '+z+' and scrolled: moves 100/z, 40/z',JSON.stringify({from:before0,to:np}));
await p.click('#mapTidy');await p.waitForTimeout(500);o=await TR();ok(!o.nodePos.tB,'Tidy up clears the places');await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(500);o=await TR();ok(!!o.nodePos.tB,'undo Tidy up');
// tray: not connected yet -> drag onto the map
await p.uncheck('#mapAll');await p.waitForTimeout(300);const trayN=await p.locator('#mapTray li[data-id]').count();ok(trayN>=1,'Not connected yet lists open tasks',trayN);
const li=p.locator('#mapTray li[data-id]').first(),lid=await li.getAttribute('data-id'),lb=await li.boundingBox(),mb=await p.locator('#map').boundingBox();
await p.mouse.move(lb.x+20,lb.y+10);await p.mouse.down();await p.mouse.move(mb.x+mb.width-120,mb.y+mb.height-80,{steps:10});await p.mouse.up();await p.waitForTimeout(500);o=await TR();
ok(!!(o.nodePos||{})[lid]&&await p.locator(`#mapIn .node[data-id="${lid}"]`).count()===1,'drag from the tray puts it on the map');
await p.click('#mapZoom [data-z="1"]');
await p.screenshot({path:SHOT+'c3-map2.png'});
// planner: working days
await p.click('#tkTabs [data-k=plan]');await p.waitForTimeout(300);await p.selectOption('#plTask',nt.id);await p.waitForTimeout(300);
const heads=()=>p.evaluate(()=>[...document.querySelectorAll('#plDays .pwh')].map(x=>x.textContent).filter(Boolean).join(','));
await p.click('#plPre [data-p="1111100"]');await p.waitForTimeout(500);o=await TR();
ok(JSON.stringify(byT(o,t=>t.id===nt.id).plan.days)==='[1,1,1,1,1,0,0]'&&(await heads())==='Sunday,Monday,Tuesday,Wednesday,Thursday','Sun–Thu: t.plan.days + columns Sunday..Thursday',await heads());
await p.click('#plPre [data-p="0111110"]');await p.waitForTimeout(500);ok((await heads())==='Monday,Tuesday,Wednesday,Thursday,Friday','Mon–Fri columns',await heads());
await p.click('#plWd [data-d="6"]');await p.waitForTimeout(500);ok((await heads()).split(',').length===6&&(await heads()).endsWith('Saturday'),'Saturday toggled on: 6 columns',await heads());
await p.click('#plDist');await p.waitForTimeout(500);o=await TR();ok(byT(o,t=>t.id===nt.id).subs.every(s=>!s.plan||new Date(s.plan+'T00:00').getDay()!==0),'share out by weight uses the working days only');
const sz=await p.evaluate(()=>{const L=[...document.querySelectorAll('#plDays .pday')];return {n:L.length,w:[...new Set(L.map(x=>Math.round(x.getBoundingClientRect().width)))],h:[...new Set(L.map(x=>Math.round(x.getBoundingClientRect().height)))]};});
ok(sz.n>=12&&sz.w.length===1&&sz.h.length===1&&sz.h[0]>=140&&sz.h[0]<=260,'every day card the same size',JSON.stringify(sz));
await p.click('#plDef');await p.waitForTimeout(400);o=await TR();ok(JSON.stringify(o.planDays)==='[0,1,1,1,1,1,1]','Use as my default writes tracker.json planDays',JSON.stringify(o.planDays));
for(let i=0;i<7;i++){if(i!==1){}}await p.click('#plWd [data-d="1"]');await p.click('#plWd [data-d="2"]');await p.click('#plWd [data-d="3"]');await p.click('#plWd [data-d="4"]');await p.click('#plWd [data-d="5"]');await p.waitForTimeout(400);await p.click('#plWd [data-d="6"]');await p.waitForTimeout(400);
o=await TR();ok((byT(o,t=>t.id===nt.id).plan.days||[]).some(Boolean),'keeps at least one working day',await p.textContent('#toast'));
await p.screenshot({path:SHOT+'c3-plan.png'});
// delegate: order, inline edit, hand out to the toolbox's Delegate, undo, take back
await p.click('#tkTabs [data-k=dele]');await p.waitForTimeout(300);await p.click('#dgF [data-f=all]');await p.waitForTimeout(200);
const rows=async()=>p.evaluate(()=>[...document.querySelectorAll('#dgBody tr[data-id]')].map(r=>r.dataset.id));let R0=await rows();
const h3=await p.locator('#dgBody tr[data-id] td.hd').nth(2).boundingBox(),r1=await p.locator('#dgBody tr[data-id]').first().boundingBox();
await p.mouse.move(h3.x+8,h3.y+8);await p.mouse.down();await p.mouse.move(r1.x+40,r1.y+6,{steps:8});await p.mouse.up();await p.waitForTimeout(500);
o=await TR();ok(o.dgOrder&&o.dgOrder[0]===R0[2]&&(await rows())[0]===R0[2],'drag ⋮⋮ sets the hand-out order (tracker.json dgOrder)',JSON.stringify(o.dgOrder&&o.dgOrder.slice(0,3)));
await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(400);ok((await rows())[0]===R0[0],'undo the order');
await p.fill(`#dgBody tr[data-id="${nt.id}"] input[data-e=due]`,'2026-12-30');await p.dispatchEvent(`#dgBody tr[data-id="${nt.id}"] input[data-e=due]`,'change');await p.waitForTimeout(400);
await p.selectOption(`#dgBody tr[data-id="${nt.id}"] select[data-e=priority]`,'High');await p.waitForTimeout(400);o=await TR();ok(byT(o,t=>t.id===nt.id).due==='2026-12-30'&&byT(o,t=>t.id===nt.id).priority==='High','due + priority edited in the row');
await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(400);o=await TR();ok(byT(o,t=>t.id===nt.id).priority!=='High','undo a row edit');
await p.click(`#dgBody tr[data-id="${nt.id}"] td.tt`);await p.fill('#dgWho','Sam');await p.fill('#dgDue','2026-12-28');await p.click('#dgGo');await p.waitForTimeout(800);
let dg=await rd('delegate.json'),fd=await rd('delegate-feed.json');o=await TR();const ntT=byT(o,t=>t.id===nt.id),rec=dg.o.tasks.find(x=>x.log===ntT.code);
ok(dg.bom&&rec&&rec.code===ntT.code&&rec.who==='Sam'&&rec.status==='Not started'&&rec.due==='2026-12-28'&&rec.subs.length===ntT.subs.length&&rec.subs[0].code===ntT.subs[0].code&&/From Tasks/.test(rec.history[0]),'hand out writes the toolbox Delegate record (delegate.json, BOM)',rec&&JSON.stringify({code:rec.code,who:rec.who,n:rec.subs.length,h:rec.history[0]}));
ok(fd.bom&&fd.o.some(f=>f.log===ntT.code&&f.who==='Sam'),'delegate-feed.json written for Tasks');
ok(ntT.who==='Sam'&&ntT.delegated&&ntT.delegated.code===rec.code&&ntT.status==='Waiting','task: who + delegated + Waiting, like the toolbox',JSON.stringify(ntT.delegated));
await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(700);dg=await rd('delegate.json');o=await TR();ok(!dg.o.tasks.some(x=>x.log===ntT.code)&&!byT(o,t=>t.id===nt.id).delegated&&!byT(o,t=>t.id===nt.id).who,'undo takes the hand-out back from both files');
await p.click(`#dgBody tr[data-id="${nt.id}"] td.tt`);await p.fill('#dgWho','Sam');await p.click('#dgGo');await p.waitForTimeout(800);
await p.screenshot({path:SHOT+'c3-dele.png'});
await p.click('#dgF [data-f=with]');await p.waitForTimeout(200);ok(await p.locator(`#dgBody tr[data-id="${nt.id}"]`).count()===1,'With someone shows it');
await p.click(`#dgBody tr[data-id="${nt.id}"] td.tt`);await p.click('#dgBack');await p.waitForTimeout(200);ok((await p.textContent('#dTitle')).startsWith('Take back'),'Take back asks first');await p.click('#dYes');await p.waitForTimeout(800);
dg=await rd('delegate.json');o=await TR();ok(!dg.o.tasks.some(x=>x.log===ntT.code)&&byT(o,t=>t.id===nt.id).status==='To do'&&!byT(o,t=>t.id===nt.id).who&&!byT(o,t=>t.id===nt.id).delegated,'Take back: To do, nobody, out of delegate.json');
await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(700);dg=await rd('delegate.json');ok(dg.o.tasks.some(x=>x.log===ntT.code),'undo take back puts the record back');
await p.click('#dgF [data-f=all]');await p.waitForTimeout(100);
await p.click('#tkTabs [data-k=list]');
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
// ---------- round 4: Folder Check: Review (toolbox's review.json), Replace by file type, Every folder, other options ----------
const mk=(dir,files)=>p.evaluate(async([dir,files])=>{const r=await navigator.storage.getDirectory();try{await r.removeEntry(dir,{recursive:true});}catch{}let d=await r.getDirectoryHandle(dir,{create:true});
  for(const [n,t,wait] of files){if(wait)await new Promise(z=>setTimeout(z,wait));let x=d;const ps=n.split('/'),fn=ps.pop();for(const q of ps)x=await x.getDirectoryHandle(q,{create:true});const w=await(await x.getFileHandle(fn,{create:true})).createWritable();await w.write(t);await w.close();}},[dir,files]);
const rdTxt=(dir,path)=>p.evaluate(async([dir,path])=>{let d=await(await navigator.storage.getDirectory()).getDirectoryHandle(dir);const ps=path.split('/'),n=ps.pop();for(const q of ps)d=await d.getDirectoryHandle(q);return await(await(await d.getFileHandle(n)).getFile()).text();},[dir,path]);
const putJ=(path,o)=>p.evaluate(async([path,o])=>{const enc=t=>{const b=new Uint8Array(2+t.length*2);b[0]=255;b[1]=254;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);b[2+i*2]=c&255;b[3+i*2]=c>>8;}return b;};const d=await(await navigator.storage.getDirectory()).getDirectoryHandle('LTD');const w=await(await d.getFileHandle(path,{create:true})).createWritable();await w.write(enc(JSON.stringify(o)));await w.close();},[path,o]);
await mk('REV',[['5013-KEO-XX-ZZ-DRG-INT-00001-T0.pdf','a'],['5013-KEO-XX-ZZ-DRG-INT-00001-T0.dwg','a'],['5013-KEO-T1-T1-DRG-INT-0101-T1.pdf','b'],['sub/5013-KEO-T1-T1-DRG-INT-0102-T1.pdf','c'],['notes.txt','d']]);
await putJ('review.json',{zz:7,last:'C:\\IN\\REV',reviews:{'c:\\in\\rev':{folder:'C:\\IN\\REV',from:'Ana',title:'GA plans',made:'2026-12-10',by:'drawing',subs:true,started:1,seen:{'5013-keo-xx-zz-drg-int-00001-t0':1},items:{'5013-keo-xx-zz-drg-int-00001-t0':{st:'no',note:'hta note',by:'Lew',at:'2026-12-10 10:00',name:'5013-KEO-XX-ZZ-DRG-INT-00001-T0',rel:''}},keepMe:1}}});
await p.click('.tab[data-v=check]');await p.click('#fcTools [data-t=review]');await p.waitForTimeout(200);
ok(await p.isVisible('#rvPane')&&!(await p.isVisible('#fcPane')),'Review has its own pane');
await p.evaluate(()=>window.__dir='REV');await p.click('#rvPick');await p.waitForTimeout(700);
ok(await p.evaluate(()=>LTcore.RV.key)==='c:\\in\\rev'&&(await p.inputValue('#rvFull'))==='C:\\IN\\REV','review: found the toolbox review by the folder name',await p.evaluate(()=>LTcore.RV.key));
ok(await p.locator('#rvBody tr[data-i]').count()===4,'review: one line per drawing (pdf + dwg = one), subfolders, other files',await p.locator('#rvBody tr[data-i]').count());
ok(/Not OK/.test(await p.textContent('#rvBody'))&&/hta note/.test(await p.textContent('#rvBody')),'review: the toolbox mark and note show');
ok(await p.locator('#rvBody .tag.new').count()===3,'review: files that came later are new',await p.locator('#rvBody .tag.new').count());
await p.fill('#rvMe','Lew');await p.dispatchEvent('#rvMe','change');
await p.click('#rvBody tr[data-i] >> nth=0');await blur();await p.keyboard.press(' ');await p.waitForTimeout(500);
let rvj=(await rd('review.json')).o,rvR=rvj.reviews['c:\\in\\rev'],k0=await p.evaluate(()=>LTcore.RV.shown[0].key);
ok(rvR.items[k0]&&rvR.items[k0].st==='ok'&&rvR.items[k0].by==='Lew'&&/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(rvR.items[k0].at),'review: Space = Checked, saved in review.json with who and when',JSON.stringify(rvR.items[k0]));
ok(rvj.zz===7&&rvR.keepMe===1&&rvR.items['5013-keo-xx-zz-drg-int-00001-t0'].note==='hta note','review.json keeps the toolbox fields and marks');
ok(await p.locator('#rvBody tr[data-i] >> nth=0').evaluate(tr=>tr.classList.contains('pick'))&&/Checked/.test(await p.locator('#rvBody tr[data-i] >> nth=0').textContent()),'review: the row stays picked, only its cells change');
await p.keyboard.press('ArrowDown');await p.keyboard.press('x');await p.waitForTimeout(400);
const k1=await p.evaluate(()=>LTcore.RV.shown[1].key);rvR=(await rd('review.json')).o.reviews['c:\\in\\rev'];ok(rvR.items[k1]&&rvR.items[k1].st==='no','review: arrow down, X = Not OK');
await p.keyboard.press('n');await p.waitForTimeout(100);ok(await p.evaluate(()=>document.activeElement.id)==='rvNote','review: N goes to the note');
await p.fill('#rvNote','door tag missing');await p.dispatchEvent('#rvNote','change');await p.waitForTimeout(400);await blur();
rvR=(await rd('review.json')).o.reviews['c:\\in\\rev'];ok(rvR.items[k1].note==='door tag missing','review: note saved');
await p.keyboard.press('Control+z');await p.waitForTimeout(400);rvR=(await rd('review.json')).o.reviews['c:\\in\\rev'];ok(!rvR.items[k1].note&&rvR.items[k1].st==='no','review: Ctrl+Z takes the note back');
await p.keyboard.press('c');await p.waitForTimeout(400);rvR=(await rd('review.json')).o.reviews['c:\\in\\rev'];ok(rvR.items[k1].st==='cm','review: C = Comments');await blur();
ok(/2 of 4 reviewed|3 of 4 reviewed/.test(await p.textContent('#rvSum')),'review: summary counts',(await p.textContent('#rvSum')).replace(/\s+/g,' ').slice(0,60));
await p.click('#rvRep');await p.click('#pmenu button:has-text("Copy the review as text")');await p.waitForTimeout(300);
ok(/^Review: GA plans/.test(await p.evaluate(()=>navigator.clipboard.readText())),'review: report copied as text');
await p.click('#rvF [data-f=left]');await p.waitForTimeout(100);ok(await p.locator('#rvBody tr[data-i]').count()===await p.evaluate(()=>LTcore.RV.lines.filter(l=>!(LTcore.RV.R.items[l.key]||{}).st).length),'review: filter To check');await p.click('#rvF [data-f=all]');
await p.screenshot({path:SHOT+'c4-review.png'});
// Replace by file type
await mk('SWP',[['M1.nwc','old1'],['M1.nwd','clean1'],['M2.nwd','clean2'],['M3.nwd','clean3'],['M3.nwc','newer3',2100],['M4.nwc','alone']]);
await p.click('#fcTools [data-t=swap]');await p.waitForTimeout(100);await p.evaluate(()=>window.__dir='SWP');await p.click('#fcPick');await p.waitForTimeout(900);
ok(await p.inputValue('#swFrom')==='nwd'&&await p.inputValue('#swTo')==='nwc','replace by file type: nwd becomes nwc by default');
ok(await p.locator('#fcBody tr[data-i]').count()===3&&/newer/.test(await p.textContent('#fcBody')),'replace: 3 clean files, the newer old one waits',(await p.textContent('#fcSum')).replace(/\s+/g,' '));
await p.click('#fcAct [data-a=swap]');await p.waitForTimeout(500);const swd=(await p.textContent('#dBody')).replace(/\s+/g,' ');
ok(/_Replaced/.test(swd)&&/Run 3/.test(await p.textContent('#dYes')),'replace: check list first (old one to _Replaced, then the rename)',swd.slice(0,160));
await p.click('#dYes');await p.waitForTimeout(1200);let swl=await ls('SWP');
ok(swl.includes('M1.nwc')&&!swl.includes('M1.nwd')&&swl.some(f=>/^_Replaced\/\d{4}-\d\d-\d\d [\d.]+\/M1\.nwc$/.test(f))&&swl.includes('M2.nwc')&&!swl.includes('M2.nwd')&&swl.includes('M3.nwd'),'replace: clean file took the name, old one in _Replaced\\<date>',swl.join(' | '));
ok(await rdTxt('SWP','M1.nwc')==='clean1','replace: the new .nwc is the clean file');
await p.click('#fcUndo');await p.waitForTimeout(300);await p.click('#dYes');await p.waitForTimeout(1200);swl=await ls('SWP');
ok(['M1.nwc','M1.nwd','M2.nwd','M3.nwc','M3.nwd','M4.nwc'].every(f=>swl.includes(f))&&await rdTxt('SWP','M1.nwc')==='old1'&&!swl.includes('M2.nwc'),'replace: Undo puts both back',swl.join(' | '));
let swj=(await rd('swap.json')).o;ok(swj.from==='nwd'&&swj.to==='nwc','replace: settings in the toolbox\'s swap.json');
// Every folder
await mk('PAR',[['A/5013-KEO-XX-ZZ-DRG-INT-00001-T0.pdf','1'],['A/5013-KEO-XX-ZZ-DRG-INT-00001-T0 (1).pdf','1'],['B/5013-KEO-XX-ZZ-DRG-INT-00002-T1.pdf','2'],['B/5013-KEO-XX-ZZ-DRG-INT-00002-T1.dwg','2'],['C/readme.txt','x']]);
await p.click('#fcTools [data-t=every]');await p.evaluate(()=>window.__dir='PAR');await p.click('#fcPick');await p.waitForTimeout(300);await p.click('#fcRun');await p.waitForTimeout(1200);
ok(await p.locator('#fcBody tr[data-i]').count()===3,'every folder: one line per folder',(await p.textContent('#fcBody')).replace(/\s+/g,' ').slice(0,200));
ok(await p.locator('#fcBody tr[data-i] >> nth=0').evaluate(tr=>/1/.test(tr.cells[7].textContent)),'every folder: folder A shows its duplicate');
await p.screenshot({path:SHOT+'c4-every.png'});
await p.click('#fcBody tr[data-i] >> nth=1');await p.waitForTimeout(1200);
ok(await p.getAttribute('#fcTools [aria-selected=true]','data-t')==='quick'&&(await p.textContent('#qcFolders')).replace(/\u00d7/g,'').trim()==='B'&&await p.locator('#qcCards .qc').count()===4,'every folder: click a line = that folder in Quick check',(await p.textContent('#qcFolders')).trim());
// superseded with the toolbox's revision order: C after P after T
await mk('SUP',[['5013-KEO-XX-ZZ-DRG-INT-00001-T1.pdf','a'],['5013-KEO-XX-ZZ-DRG-INT-00001-P01.pdf','b']]);
await p.click('#fcTools [data-t=super]');await p.evaluate(()=>window.__dir='SUP');await p.click('#fcPick');await p.waitForTimeout(800);
ok(await p.inputValue('#revOrd')==='T, P, C'&&/P01/.test(await p.locator('#fcBody tr[data-i] >> nth=0').evaluate(tr=>tr.cells[2].textContent))&&/T1/.test(await p.locator('#fcBody tr[data-i] >> nth=0').evaluate(tr=>tr.cells[3].textContent)),'superseded: P01 is newer than T1 (toolbox order T, P, C)');
await mk('CNT',[['5013-KEO-XX-ZZ-DRG-INT-00001-T1.pdf','a'],['5013-KEO-XX-ZZ-DRG-INT-00001-T1.dwg','a'],['5013-KEO-XX-ZZ-DRG-INT-00002-T1.pdf','b']]);
await p.click('#fcTools [data-t=contents]');await p.evaluate(()=>window.__dir='CNT');await p.click('#fcPick');await p.waitForTimeout(600);await p.fill('#needT','pdf dwg');await p.dispatchEvent('#needT','change');await p.waitForTimeout(800);
{const rs=await p.evaluate(()=>[...document.querySelectorAll('#fcBody tr[data-i]')].map(r=>r.textContent));const r1=rs.find(x=>/00001/.test(x)),r2=rs.find(x=>/00002/.test(x));
ok(r1&&r2&&!/No (PDF|DWG)/i.test(r1)&&/No DWG/.test(r2)&&!/No PDF/.test(r2),'contents: only the drawing without a DWG is flagged (one has both)',JSON.stringify([r1,r2]));}
await p.fill('#needT','');await p.dispatchEvent('#needT','change');await p.waitForTimeout(300);
await p.click('#fcTools [data-t=accepted]');await p.waitForTimeout(200);ok(await p.isVisible('#fcPane')&&/Accepted/.test(await p.textContent('#fcSum')),'accepted rows: still its own tool');
await p.click('#fcTools [data-t=quick]');
// ---------- round 4: task extras (timer, add time, how closed, templates, calendar, checklist, milestones, task menu, email, weekly, group, map ring) ----------
{
const T0=isoD(new Date()),T7=isoD(new Date(Date.now()+7*864e5)),T3=isoD(new Date(Date.now()+3*864e5));
await p.evaluate(async([T0,T7,T3])=>{const L=LTcore;L.S.TR=await L.update('tracker.json',d=>{d.groups=d.groups||[];d.groups.push({id:'g4',name:'Podium pack'});
  d.tasks.push({id:'r4a',code:'TL-401',title:'Round4 alpha',status:'To do',due:T7,created:T0,project:'5013 Akala Hotels and Residences',subs:[],events:[],groups:['g4'],zzT:'keep'},
    {id:'r4b',code:'TL-402',title:'Round4 beta',status:'Doing',due:T3,created:T0,project:'5013 Akala Hotels and Residences',who:'Sam',notes:'Note line',subs:[{code:'TL-402.1',title:'Plan check',status:'To do',refs:[]},{code:'TL-402.2',title:'Sections',status:'Done',refs:[]}],events:[]});});L.index();L.renderTask();},[T0,T7,T3]);
await p.click('.tab[data-v=task]');await p.waitForTimeout(200);await p.click('#tkTabs [data-k=list]');await p.click('#tkScope [data-a="1"]');await p.click('#tlViews [data-v=all]');await p.waitForTimeout(300);
const menuPick=async(sel,label)=>{await p.click(sel,{button:'right'});await p.waitForTimeout(150);await p.locator('#pmenu').getByText(label,{exact:false}).first().click();await p.waitForTimeout(400);};
// right-click menu has the toolbox entries
await p.click('#tlBody tr[data-id=r4a] td:nth-child(3)',{button:'right'});await p.waitForTimeout(150);const mt=(await p.textContent('#pmenu')).replace(/\s+/g,' ');
ok(['Open','Delegate','Planner','Due today','Due tomorrow','Due next Monday','No due date','Start timer','Add time','New task that came up','continues','Copy as email','Duplicate','Delete','Save as template'].every(w=>mt.includes(w)),'right-click task menu has the toolbox entries',mt.slice(0,200));
await p.keyboard.press('Escape');await p.waitForTimeout(100);
// timer: start on alpha (To do -> Doing), start on beta stops alpha
await menuPick('#tlBody tr[data-id=r4a] td:nth-child(3)','Start timer');let o=await TR();
ok(byT(o,t=>t.id==='r4a').timer>0&&byT(o,t=>t.id==='r4a').status==='Doing','Start timer: timer on, To do becomes Doing');
ok(await p.isVisible('#tkTimer')&&(await p.textContent('#tkTimer')).includes('TL-401'),'running timer shows at the top',(await p.textContent('#tkTimer')).trim());
await menuPick('#tlBody tr[data-id=r4b] td:nth-child(3)','Start timer');o=await TR();
ok(!byT(o,t=>t.id==='r4a').timer&&byT(o,t=>t.id==='r4b').timer>0,'one timer at a time: starting beta stops alpha');
// add time 0:45, undo, 1.5
await menuPick('#tlBody tr[data-id=r4a] td:nth-child(3)','Add time');await p.fill('#atH','0:45');await p.click('#dYes');await p.waitForTimeout(500);o=await TR();
const lg=t=>(t.log||[]).reduce((a,l)=>a+l.hours,0);ok(Math.abs(lg(byT(o,t=>t.id==='r4a'))-0.75)<.001,'Add time 0:45 logs 0.75 h',JSON.stringify(byT(o,t=>t.id==='r4a').log));
ok((await p.textContent('#tlBody tr[data-id=r4a]')).includes('0:45'),'hours show in the list');
await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(500);o=await TR();ok(!lg(byT(o,t=>t.id==='r4a')),'Ctrl+Z takes the time back');
await menuPick('#tlBody tr[data-id=r4a] td:nth-child(3)','Add time');await p.fill('#atH','1.5');await p.click('#dYes');await p.waitForTimeout(500);o=await TR();ok(Math.abs(lg(byT(o,t=>t.id==='r4a'))-1.5)<.001,'Add time 1.5 logs 1.5 h');
await p.click('#tkTimer [data-stop]');await p.waitForTimeout(500);o=await TR();ok(!byT(o,t=>t.id==='r4b').timer,'Stop in the timer strip stops it');
// done -> how was it closed? (closeAsk setting saved in tracker.json)
await menuPick('#tlBody tr[data-id=r4a] td:nth-child(3)','Done');await p.waitForTimeout(500);
ok(await p.isVisible('#coBox')&&(await p.textContent('#coBox')).includes('How was it closed'),'Done asks how it was closed',(await p.textContent('#coBox')).replace(/\s+/g,' ').slice(0,120));
await p.selectOption('#coAsk','dwg');await p.waitForTimeout(400);o=await TR();ok(o.closeAsk==='dwg'&&o.zzKeep===42,'ask setting saved as the toolbox closeAsk',o.closeAsk);
await p.click('#coBox [data-co=tr]');await p.fill('#coTr','TR-014');await p.click('#dYes');await p.waitForTimeout(500);o=await TR();let a=byT(o,t=>t.id==='r4a');
ok(a.status==='Done'&&a.close&&a.close.how==='tr'&&a.close.tr==='TR-014'&&a.zzT==='keep','Issued + TR no saved on the task (t.close)',JSON.stringify(a.close));
await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(500);o=await TR();ok(!byT(o,t=>t.id==='r4a').close,'Ctrl+Z takes the close note back');
await p.evaluate(async()=>{LTcore.S.TR=await LTcore.update('tracker.json',d=>{d.closeAsk='always';});});
// R16: undo of Done takes the close strip away; toasts have no full stop at the end
await menuPick('#tlBody tr[data-id=r4b] td:nth-child(3)','Done');await p.waitForTimeout(600);ok(await p.isVisible('#coBox'),'Done on beta shows the close strip');
await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(600);o=await TR();
ok(!await p.isVisible('#coBox')&&byT(o,t=>t.id==='r4b').status!=='Done','Ctrl+Z of Done takes the close strip away',byT(o,t=>t.id==='r4b').status);
{const tt=await p.textContent('#toast');ok(!/[^.]\.$/.test(tt.trim()),'toast has no full stop at the end',tt);}
// templates: save beta as one, new task from it
await menuPick('#tlBody tr[data-id=r4b] td:nth-child(3)','Save as template');await p.fill('#tpN','Coordination round');await p.click('#dYes');await p.waitForTimeout(500);o=await TR();
const tp=(o.templates||[]).find(x=>x.name==='Coordination round');ok(tp&&tp.subs.length===2&&tp.title==='Round4 beta'&&tp.who==='Sam'&&tp.days===3&&!('status' in tp.subs[0]),'Save as template: the toolbox template fields',tp&&JSON.stringify(tp).slice(0,160));
await p.click('#tlTpl');await p.waitForTimeout(150);await p.locator('#pmenu').getByText('Coordination round').first().click();await p.waitForTimeout(300);
ok(await p.inputValue('#edT')==='Round4 beta'&&await p.inputValue('#edD')===T3,'From template opens a new task filled in',await p.inputValue('#edD'));
await p.fill('#edT','From template test');await p.click('#edSave');await p.waitForTimeout(500);o=await TR();const ft=byT(o,t=>t.title==='From template test');
ok(ft&&ft.subs.length===2&&ft.fromTpl==='Coordination round'&&ft.subs.every(s=>s.status==='To do'),'the new task has the template items',ft&&ft.subs.map(s=>s.code+' '+s.status).join(', '));
// group by Group (toolbox groups)
await p.click('#tlGrp [data-g=grp]');await p.waitForTimeout(200);const secs=(await p.locator('#tlBody tr.sec').allTextContents()).join(' / ');ok(secs.includes('Podium pack')&&secs.includes('No group'),'group by Group',secs.slice(0,120));await p.click('#tlGrp [data-g=""]');
// copy as email, week summary
await menuPick('#tlBody tr[data-id=r4b] td:nth-child(3)','Copy as email');let clip=await p.evaluate(()=>navigator.clipboard.readText());
ok(clip.startsWith('TL-402 Round4 beta')&&clip.includes('Checklist:')&&clip.includes('[x] TL-402.2 Sections'),'Copy as email: subject, items',clip.slice(0,90).replace(/\r?\n/g,' | '));
await p.click('#tlWeek');await p.waitForTimeout(200);clip=await p.evaluate(()=>navigator.clipboard.readText());ok(/^Week /.test(clip)&&clip.includes('DONE (')&&clip.includes('Round4 alpha')&&clip.includes('TIME ('),'week summary copies done, open and time',clip.slice(0,80).replace(/\r?\n/g,' | '));
// found while doing -> new task
await menuPick('#tlBody tr[data-id=r4b] td:nth-child(3)','New task that came up');await p.fill('#fuT','Fix lobby clash');await p.check('#fuW');await p.click('#dYes');await p.waitForTimeout(600);
o=await TR();const fu=byT(o,t=>t.title==='Fix lobby clash');ok(fu&&fu.from==='r4b'&&(byT(o,t=>t.id==='r4b').after||[]).includes(fu.id),'found while doing: new task linked, beta waits for it');
if(await p.isVisible('#edScrim.on'))await p.click('#edCancel');await p.waitForTimeout(200);
await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(500);o=await TR();ok(!byT(o,t=>t.title==='Fix lobby clash')&&!(byT(o,t=>t.id==='r4b').after||[]).length,'Ctrl+Z takes the new task and the wait away');
// due next Monday
await menuPick('#tlBody tr[data-id=r4b] td:nth-child(3)','Due next Monday');o=await TR();const nm=byT(o,t=>t.id==='r4b').due;ok(new Date(nm+'T00:00').getDay()===1&&nm>T0,'Due next Monday',nm);
await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(400);
// board right-click
await p.click('#tkTabs [data-k=board]');await p.waitForTimeout(300);await p.click('.tcard[data-id=r4b]',{button:'right'});await p.waitForTimeout(150);ok((await p.textContent('#pmenu')).includes('Start timer'),'board card right-click = the task menu');await p.keyboard.press('Escape');
// calendar: drag = move (undo), Ctrl+drag = copy
await p.click('#tkTabs [data-k=cal]');await p.waitForTimeout(300);await p.screenshot({path:SHOT+'r4-cal.png'});
ok(await p.locator('#cal .cday').count()===42&&await p.locator('#cal .ev[data-id=r4b]').count()===1,'calendar: 6 weeks, beta on its due day');
const dragTo=async(id,day,ctrl)=>{const s=await p.locator(`#cal .ev[data-id=${id}]`).first().boundingBox(),t=await p.locator(`#cal .cday[data-day="${day}"]`).boundingBox();await p.mouse.move(s.x+10,s.y+6);await p.mouse.down();if(ctrl)await p.keyboard.down('Control');await p.mouse.move(s.x+30,s.y+20,{steps:3});await p.mouse.move(t.x+t.width/2,t.y+t.height-10,{steps:6});await p.mouse.up();if(ctrl)await p.keyboard.up('Control');await p.waitForTimeout(600);};
const tgt=await p.evaluate(()=>[...document.querySelectorAll('#cal .cday:not(.oth)')].map(x=>x.dataset.day).filter(d=>!document.querySelector(`#cal .cday[data-day="${d}"] .ev`))[3]);
await dragTo('r4b',tgt,false);o=await TR();ok(byT(o,t=>t.id==='r4b').due===tgt,'drag on the calendar moves the due date',tgt);
await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(500);o=await TR();ok(byT(o,t=>t.id==='r4b').due===T3,'Ctrl+Z puts it back');
const nT=o.tasks.length;await dragTo('r4b',tgt,true);o=await TR();const cp=o.tasks.length===nT+1&&o.tasks[o.tasks.length-1];ok(cp&&cp.due===tgt&&cp.title==='Round4 beta'&&byT(o,t=>t.id==='r4b').due===T3,'Ctrl + drag makes a copy on that day',cp&&cp.code);
await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(500);o=await TR();ok(o.tasks.length===nT,'Ctrl+Z takes the copy away');
// R15: the calendar week follows the working days (Sun-Thu starts on Sunday, Fri and Sat shaded)
{const pd0=(await TR()).planDays;await p.evaluate(async()=>{LTcore.S.TR=await LTcore.update('tracker.json',d=>{d.planDays=[1,1,1,1,1,0,0];});});
await p.click('#tkTabs [data-k=list]');await p.click('#tkTabs [data-k=cal]');await p.waitForTimeout(300);
const cw=await p.evaluate(()=>({h:[...document.querySelectorAll('#cal .calh')].map(x=>x.textContent),we:[...new Set([...document.querySelectorAll('#cal .cday.we')].map(x=>new Date(x.dataset.day+'T12:00').getDay()))].sort()}));
ok(cw.h[0]==='Sun'&&cw.h[6]==='Sat'&&JSON.stringify(cw.we)==='[5,6]','calendar: Sun-Thu week starts on Sunday, Fri and Sat are the days off',JSON.stringify(cw));
await p.evaluate(async pd=>{LTcore.S.TR=await LTcore.update('tracker.json',d=>{if(pd)d.planDays=pd;else delete d.planDays;});},pd0);await p.click('#tkTabs [data-k=list]');await p.click('#tkTabs [data-k=cal]');await p.waitForTimeout(200);}
// checklist: every item, edit in place
await p.click('#tkTabs [data-k=ck]');await p.waitForTimeout(300);await p.click('#ckS [data-s=all]');await p.waitForTimeout(200);await p.selectOption('#ckT','r4b');await p.waitForTimeout(200);
const ck0=p.locator('#ckBody tr[data-k]').filter({has:p.locator('input[value="Plan check"]')}).first(),ckK=await ck0.getAttribute('data-k'),ckr=p.locator('#ckBody tr[data-k="'+ckK+'"]');ok(await ck0.count()===1&&(await p.locator('#ckBody tr.sec').count())>=1,'checklist lists the items by task');
await ckr.locator('input[data-f=title]').fill('Plan check rev');await ckr.locator('input[data-f=title]').press('Tab');await p.waitForTimeout(500);
await ckr.locator('select[data-f=status]').selectOption('Done');await p.waitForTimeout(500);o=await TR();let it=byT(o,t=>t.id==='r4b').subs[0];
ok(it.title==='Plan check rev'&&it.status==='Done'&&it.doneOn===T0,'checklist row edits save the item',JSON.stringify(it));
await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(500);await p.keyboard.press('Control+z');await p.waitForTimeout(500);o=await TR();it=byT(o,t=>t.id==='r4b').subs[0];ok(it.title==='Plan check'&&it.status==='To do','Ctrl+Z twice puts the item back',JSON.stringify(it)+' '+await p.textContent('#toast'));
await p.click('#ckS [data-s=todo]');await p.waitForTimeout(200);ok(!(await p.locator('#ckBody input[value="Sections"]').count()),'Still to do hides done items');
await p.screenshot({path:SHOT+'r4-ck.png'});
// map: ring + health on every card, same size; milestone
await p.click('#tkTabs [data-k=map]');await p.waitForTimeout(400);await p.check('#mapAll');await p.waitForTimeout(400);
const nd=await p.evaluate(()=>{const L=[...document.querySelectorAll('#mapIn .node')];return{n:L.length,r:L.filter(x=>x.querySelector('.ring')).length,h:L.filter(x=>x.querySelector('.hl')).length,sz:[...new Set(L.map(x=>x.offsetWidth+'x'+x.offsetHeight))]};});
ok(nd.n>0&&nd.r>0&&nd.r<=nd.n&&nd.h===nd.n&&nd.sz.length===1,'map cards: health line on each, ring where it has items, all one size',JSON.stringify(nd));
if(await p.locator('#mapIn .node[data-id=r4b]').count()){await p.click('#mapIn .node[data-id=r4b] b');await p.waitForTimeout(200);
  ok(/days? left|Due today|late/.test(await p.textContent('#mapIn .node[data-id=r4b] .hl'))&&(await p.textContent('#mapIn .node[data-id=r4b] .hl')).includes('1/2')&&!(await p.textContent('#mapIn .node[data-id=r4b] .ring')).trim(),'beta card: days left and 1/2 in the health line, ring without text',await p.textContent('#mapIn .node[data-id=r4b] .hl'));
  await p.click('#mapMs');await p.waitForTimeout(150);await p.locator('#pmenu').getByText('New milestone').click();await p.fill('#msN','IFC submission');await p.fill('#msD',T7);await p.click('#dYes');await p.waitForTimeout(600);
  o=await TR();const ms=(o.miles||[])[0];ok(ms&&ms.name==='IFC submission'&&ms.date===T7&&byT(o,t=>t.id==='r4b').ms===ms.id,'New milestone saved as the toolbox data.miles, task.ms',JSON.stringify(o.miles));
  ok(await p.locator('#mapIn .msnode').count()===1&&await p.locator('#mapSvg .lk-ms').count()===1,'milestone node and its dashed line on the map',await p.locator('#mapIn .msnode').count()+' nodes, '+await p.locator('#mapSvg .lk-ms').count()+' lines, errs '+errs.join('|').slice(0,300));
  await p.screenshot({path:SHOT+'r4-map.png'});
  await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(500);o=await TR();ok(!(o.miles||[]).length&&!byT(o,t=>t.id==='r4b').ms,'Ctrl+Z takes the milestone away');
  // R5: at 1366 the tray and the side panel are overlays, the map gets the width
  await p.setViewportSize({width:1366,height:657});await p.evaluate(()=>{LTcore.MP.pick='';});await p.click('#tkTabs [data-k=list]');await p.click('#tkTabs [data-k=map]');await p.waitForTimeout(500);
  {const v=await p.evaluate(()=>({tray:getComputedStyle(document.querySelector('.mapw .mtray')).display,side:getComputedStyle(document.querySelector('.mapw .mside')).display,b:getComputedStyle(document.querySelector('#mapTrayB')).display,w:document.querySelector('#mapIn').parentElement.clientWidth,z:LTcore.MP?LTcore.MP.z:1}));
  ok(v.tray==='none'&&v.side==='none'&&v.b!=='none'&&v.w>1000&&v.z>=.85,'map at 1366: tray behind a button, no side panel until a pick, map over 1000px wide, zoom 85% or more',JSON.stringify(v));}
  await p.click('#mapTrayB');await p.waitForTimeout(200);ok(await p.isVisible('.mapw .mtray'),'Not connected button opens the tray');await p.click('#mapTrayB');
  await p.click('#mapIn .node[data-id=r4b] b');await p.waitForTimeout(200);ok(await p.isVisible('.mapw .mside'),'picking a card opens the side panel over the map');
  await p.screenshot({path:SHOT+'r5-map1366.png'});
  await p.setViewportSize({width:1600,height:950});await p.waitForTimeout(300);
}else ok(false,'beta is on the map');
}
// ---------- round 4: QA round-3 fixes: many saves in one session, editor keeps toolbox changes, group undo, waitSince ----------
{
await p.click('.tab[data-v=task]');await p.click('#tkTabs [data-k=list]');await p.waitForTimeout(200);
let o=await TR();const n0=o.tasks.length;
for(let i=0;i<20;i++){await p.fill('#tlQuick','Load test '+i);await p.press('#tlQuick','Enter');await p.waitForTimeout(120);}
o=await TR();ok(o.tasks.length===n0+20,'20 quick adds in one session',o.tasks.length-n0);
await blur();for(let i=0;i<20;i++){await p.keyboard.press('Control+z');await p.waitForTimeout(150);}
await p.waitForTimeout(300);o=await TR();const tst=await p.textContent('#toast');
ok(o.tasks.length===n0&&!/Invalid string/.test(tst),'40 saves and undos: all back, no "Invalid string length"',o.tasks.length-n0+' '+tst);
// editor: the toolbox changes notes and adds an item while the editor is open; only the title changes here
await p.evaluate(()=>LTcore.openTask('r4b'));await p.waitForTimeout(300);
await p.evaluate(async()=>{LTcore.S.TR=await LTcore.update('tracker.json',d=>{const t=d.tasks.find(x=>x.id==='r4b');t.notes='Written by the toolbox';t.subs.push({code:'TL-402.9',title:'Added in the toolbox',status:'To do',refs:[]});});});
await p.fill('#edT','Round4 beta renamed');await p.click('#edSave');await p.waitForTimeout(500);o=await TR();let b4=byT(o,t=>t.id==='r4b');
ok(b4.title==='Round4 beta renamed'&&b4.notes==='Written by the toolbox'&&b4.subs.some(s=>s.code==='TL-402.9')&&b4.subs.length===3,'editor Save keeps what the toolbox changed meanwhile',JSON.stringify({t:b4.title,n:b4.notes,s:b4.subs.map(s=>s.code)}));
await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(400);
// bulk Group undo takes the new group away
await p.click('#tlBody tr[data-id=r4a] td:nth-child(2)');await p.click('#tlBar [data-b=grp]');await p.fill('#bdG','QA group');await p.click('#dYes');await p.waitForTimeout(500);
o=await TR();ok((o.groups||[]).some(g=>g.name==='QA group'),'bulk Group makes the group');
await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(500);o=await TR();ok(!(o.groups||[]).some(g=>g.name==='QA group')&&!(byT(o,t=>t.id==='r4a').groups||[]).some(g=>g!=='g4'),'one undo takes the group away too',JSON.stringify(o.groups));
ok(JSON.stringify(await p.evaluate(()=>LTcore.weekOrder([1,0,1,0,1,0,0]).o))==="[0,2,4]"&&JSON.stringify(await p.evaluate(()=>LTcore.weekOrder([0,1,1,1,1,1,0]).o))==="[1,2,3,4,5]"&&JSON.stringify(await p.evaluate(()=>LTcore.weekOrder([1,1,1,1,1,0,0]).o))==="[0,1,2,3,4]","custom days Sun, Tue, Thu show in week order");
// a new task saved as Waiting gets waitSince
await p.click('#tlNew');await p.waitForTimeout(300);
await p.fill('#edT','Waiting test task');await p.selectOption('#edS','Waiting');await p.click('#edSave');await p.waitForTimeout(500);o=await TR();const wt=byT(o,t=>t.title==='Waiting test task');
ok(wt&&wt.waitSince===isoD(new Date()),'new task saved as Waiting gets waitSince',wt&&wt.waitSince);
}
// ---------- round 5: QA fixes (Superseded follows superseded.json, template / milestone undo keep the toolbox's additions, Review skip list, Replace undo after restart) ----------
{
const regRev=await p.evaluate(()=>{const d=Object.values(LTcore.S.P.drawings).find(x=>/DRG-INT-00001$/.test(x.num));return d&&d.rev||'';});
const other=regRev==='T1'?'T2':'T1';
await mk('SUP2',[['5013-KEO-XX-ZZ-DRG-INT-00001-'+regRev+'.pdf','a'],['5013-KEO-XX-ZZ-DRG-INT-00001-'+other+'.pdf','b']]);
await putJ('superseded.json',{order:'T, P, C',keepBy:'midp',zzS:1});
await p.click('.tab[data-v=check]');await p.waitForTimeout(400);
// R19: Compare with only the first folder: no error, the table says to pick the second
await p.click('#fcTools [data-t=compare]');await p.evaluate(()=>{LTcore.CK.dirB=null;window.__dir='SUP2';});await p.click('#fcPick');await p.waitForTimeout(700);
{const tv=await p.isVisible('#toast.on'),tt=await p.textContent('#toast'),et=await p.textContent('#fcBody');ok(!(tv&&/second folder/i.test(tt))&&/Pick the second folder/.test(et),'compare: first folder alone gives no error, the table asks for the second',tt+' | '+et);}
{const D5='5013-KEO-XX-ZZ-DRG-INT-';await mk('CMPA',[[D5+'00001-T0.pdf','a'],[D5+'00002-T1.pdf','b'],[D5+'00003-T0.pdf','c'],[D5+'00004-T0.pdf','d']]);await mk('CMPB',[[D5+'00002-T1.pdf','b'],[D5+'00004-T1.pdf','d']]);
await p.evaluate(()=>window.__dir='CMPA');await p.click('#fcPick');await p.waitForTimeout(500);await p.evaluate(()=>window.__dir='CMPB');await p.click('#fcPickB');await p.waitForTimeout(900);
const secs=await p.locator('#fcBody tr.sec').evaluateAll(L=>L.map(x=>x.textContent));ok(secs.length===new Set(secs).size&&secs[0]==='Second is newer'&&secs.filter(x=>x==='Only in the first').length===1,'compare: rows sorted by result, "Only in the first" is one group',secs.join(' | '));
ok(await p.evaluate(()=>{const d=[...document.querySelectorAll('#fcSum > div')].find(x=>/Different revision/.test(x.textContent));return d&&d.className==='warn';}),'compare: "Different revision" number is amber');
await p.evaluate(()=>{LTcore.CK.dirB=null;});}
ok(await p.isHidden('#fcF [data-f=extra]')&&/Ctrl\+C copies/.test(await p.textContent('#fcHint'))&&!/choose a fix/.test(await p.textContent('#fcHint')),'compare: no "Not on the list" filter, hint without "choose a fix"');
await p.click('#fcTools [data-t=super]');await p.evaluate(()=>window.__dir='SUP2');await p.click('#fcPick');await p.waitForTimeout(800);
{const c=await p.locator('#fcBody tr[data-i] >> nth=0').evaluate(tr=>[tr.cells[2].textContent,tr.cells[3].textContent]).catch(()=>null);
ok(!!regRev&&c&&c[0].includes(regRev)&&/as the MIDP/.test(c[0])&&c[1].includes(other),'superseded: keepBy "midp" keeps the MIDP revision '+regRev,JSON.stringify(c));}
await mk('SUP3',[['5013-KEO-XX-ZZ-DRG-INT-00002-T0.pdf','a'],['5013-KEO-XX-ZZ-DRG-INT-00002-T1.pdf','b']]);
await putJ('superseded.json',{order:'T, P, C',keepBy:'latest',subName:'Old revs',keep:{'p:\\5013\\out\\sup3|5013-keo-xx-zz-drg-int-00002|pdf':'T0'},zzS:2});
await p.evaluate(()=>window.__dir='SUP3');await p.click('#fcPick');await p.waitForTimeout(800);
{const c=await p.locator('#fcBody tr[data-i] >> nth=0').evaluate(tr=>[tr.cells[2].textContent,tr.cells[3].textContent]).catch(()=>null);
ok(c&&c[0].includes('T0')&&/your choice/.test(c[0])&&c[1].includes('T1'),'superseded: your ★ Keep choice (superseded.json keep) stays',JSON.stringify(c));}
await p.click('#fcAct [data-a=super]');await p.waitForTimeout(300);await p.click('#dYes');await p.waitForTimeout(800);
{const names=await p.evaluate(async()=>{const d=await(await navigator.storage.getDirectory()).getDirectoryHandle('SUP3');const o=[];for await(const [n,h] of d.entries())o.push(n+(h.kind==='directory'?'/':''));try{const s=await d.getDirectoryHandle('Old revs');for await(const [n] of s.entries())o.push('Old revs/'+n);}catch{}return o.sort();});
ok(names.includes('5013-KEO-XX-ZZ-DRG-INT-00002-T0.pdf')&&names.includes('Old revs/5013-KEO-XX-ZZ-DRG-INT-00002-T1.pdf'),'superseded: T1 goes to the toolbox folder name (subName "Old revs"), T0 stays',names.join(' | '));}
{const o=(await rd('superseded.json')).o;ok(o.zzS===2&&o.keep&&o.subName==='Old revs','superseded.json keeps its fields');}
await p.click('#fcUndo');await p.waitForTimeout(200);if(await p.isVisible('#scrim.on'))await p.click('#dYes');await p.waitForTimeout(600);
await putJ('superseded.json',{order:'T, P, C'});
// Review lists what the toolbox lists: Old / Archive folders and .bak files too; only Superseded, _Replaced and skipfolders.json names are left out
await mk('RV2',[['5013-KEO-XX-ZZ-DRG-INT-00001-T0.pdf','a'],['Old/5013-KEO-XX-ZZ-DRG-INT-00003-T0.pdf','b'],['x.bak','c'],['Superseded/5013-KEO-XX-ZZ-DRG-INT-00001-P01.pdf','d'],['Skipme/5013-KEO-XX-ZZ-DRG-INT-00004-T0.pdf','e']]);
await putJ('skipfolders.json',{list:['Skipme']});
await p.click('#fcTools [data-t=review]');await p.evaluate(()=>window.__dir='RV2');await p.click('#rvPick');await p.waitForTimeout(800);
{const L=await p.evaluate(()=>LTcore.RV.lines.map(l=>l.key).sort());ok(L.length===3&&L.some(k=>/^old\\/.test(k))&&L.includes('x')&&!L.some(k=>/00004|p01/.test(k)),'review: same lines as the toolbox (Old folder and .bak in, Superseded and skipfolders.json out)',JSON.stringify(L));}
await p.click('#rvBody tr[data-i] >> nth=0');await p.keyboard.press('c');await p.waitForTimeout(400);{const tt=await p.textContent('#toast');ok(tt.startsWith('1 line marked Comments'),'review toast: "1 line marked Comments"',tt);}
await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(400);
ok(await p.evaluate(()=>!!document.querySelector('.pl-items .pl-h #plDist')&&!!document.querySelector('.pl-items .pl-h #plUndo')&&!!document.querySelector('.mapw .mapleg')&&!document.querySelector('.mapbar .chip')),'planner buttons in the Items header; line legend inside the map');
await putJ('skipfolders.json',{list:[]});
// Replace: wording, and undo after a restart
await mk('SWP2',[['N1.nwc','old'],['N1.nwd','clean']]);
await p.click('#fcTools [data-t=swap]');await p.evaluate(()=>window.__dir='SWP2');await p.click('#fcPick');await p.waitForTimeout(800);
ok((await p.textContent('#fcN'))==='None picked = every ready row','replace: bar says every ready row',await p.textContent('#fcN'));
await p.click('#fcAct [data-a=swap]');await p.waitForTimeout(300);await p.click('#dYes');await p.waitForTimeout(900);
ok(/N1/.test(JSON.stringify((await rd('swap.json')).o.coreLast||{})),'replace: the run is written in swap.json (coreLast)');
await p.reload();await p.waitForTimeout(600);if(await p.isVisible('#cGo'))await p.click('#cGo');await p.waitForTimeout(900);
await p.click('.tab[data-v=check]');await p.click('#fcTools [data-t=swap]');await p.waitForTimeout(300);
ok(!(await p.isDisabled('#fcUndo')),'replace: Undo last run is still there after a restart');
await p.click('#fcUndo');await p.waitForTimeout(300);if(await p.isVisible('#scrim.on'))await p.click('#dYes');await p.waitForTimeout(900);
{const t=await p.evaluate(async()=>{const d=await(await navigator.storage.getDirectory()).getDirectoryHandle('SWP2');return{nwc:await(await(await d.getFileHandle('N1.nwc')).getFile()).text(),nwd:await(await(await d.getFileHandle('N1.nwd')).getFile()).text()};}).catch(e=>String(e));
ok(t&&t.nwc==='old'&&t.nwd==='clean','replace: undo after the restart puts both files back',JSON.stringify(t));}
await p.click('.tab[data-v=task]');await p.waitForTimeout(200);
// template and milestone undo keep what the toolbox added meanwhile
await p.evaluate(async()=>{LTcore.S.TR=await LTcore.update('tracker.json',d=>{d.templates=[{name:'QA tpl',title:'a',subs:[]},{name:'Made in HTA',title:'b',subs:[]}];d.miles=[{id:'mA',name:'MA',date:''},{id:'mH',name:'MH',date:''}];});LTcore.index();});
await p.click('#tkTabs [data-k=list]');await p.click('#tlTpl');await p.waitForTimeout(150);await p.locator('#pmenu').getByText('Delete QA tpl').click();await p.click('#dYes');await p.waitForTimeout(500);
await p.evaluate(async()=>{LTcore.S.TR=await LTcore.update('tracker.json',d=>{d.templates.push({name:'Added by HTA after',title:'c',subs:[]});});});
await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(500);
{const o=await TR();ok(JSON.stringify((o.templates||[]).map(x=>x.name).sort())===JSON.stringify(['Added by HTA after','Made in HTA','QA tpl']),'undo delete template: back, and the toolbox one added meanwhile is kept',JSON.stringify((o.templates||[]).map(x=>x.name)));}
await p.evaluate(()=>{LTcore.msEdit('mA');});await p.waitForTimeout(300);await p.check('#msX');await p.click('#dYes');await p.waitForTimeout(500);
await p.evaluate(async()=>{LTcore.S.TR=await LTcore.update('tracker.json',d=>{d.miles.push({id:'mH2',name:'MH2',date:''});});});
await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(500);
{const o=await TR();ok(JSON.stringify((o.miles||[]).map(x=>x.id).sort())===JSON.stringify(['mA','mH','mH2']),'undo delete milestone: back, and the toolbox one added meanwhile is kept',JSON.stringify((o.miles||[]).map(x=>x.id)));}
}
const themes=await p.evaluate(()=>LTcore.THEMES);await p.click('#themeBtn');await p.waitForTimeout(150);console.log('themes',themes.join(' '),'menu',(await p.textContent('#pmenu')).replace(/\s+/g,' '));await p.keyboard.press('Escape');
await p.evaluate(()=>LTcore.setTheme('carbon'));console.log('saved carbon falls back to',await p.evaluate(()=>document.documentElement.dataset.theme));
await p.click('#motion [data-m=still]');console.log('motion still: html.still',await p.evaluate(()=>document.documentElement.classList.contains('still')),'sphere still',await p.evaluate(()=>LTcore.still),'#mStill',await p.getAttribute('#mStill','aria-pressed'));await p.click('#motion [data-m=on]');
console.log('motion on: html.still',await p.evaluate(()=>document.documentElement.classList.contains('still')),'sphere still',await p.evaluate(()=>LTcore.still));
await p.click('#proj');await p.waitForTimeout(300);await p.click('#dYes');await p.waitForTimeout(300);await p.fill('#npName','5013 akala hotels and residences');await p.click('#dYes');await p.waitForTimeout(400);
console.log('new project with an existing name refused:',await p.isVisible('#scrim.on'),'|',await p.textContent('#dErr'));await p.fill('#npName','');await p.click('#dYes');await p.waitForTimeout(200);console.log('empty name refused:',await p.textContent('#dErr'));await p.click('#dNo');
for(const th of themes){await p.click('#themeBtn');await p.click(`#pmenu [data-t=${th}]`);await p.click('.tab[data-v=memory]');await p.waitForTimeout(500);await p.screenshot({path:SHOT+`c2-memory-${th}.png`});await p.click('.tab[data-v=check]');await p.click('#fcTools [data-t=quick]');await p.waitForTimeout(300);await p.screenshot({path:SHOT+`c2-check-${th}.png`});console.log('theme',th,await p.evaluate(()=>document.documentElement.dataset.theme));}
// ---------- motion and effects (core 2026.12.9): Full | Calm | Still ----------
{
const anims=()=>p.evaluate(()=>document.getAnimations().length);
await p.evaluate(()=>{if(window.__rafW)return;window.__rafW=1;window.__raf=0;const r=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>{window.__raf++;return r(f);};});
const rafRun=async ms=>{const a=await p.evaluate(()=>window.__raf);await p.waitForTimeout(ms);return (await p.evaluate(()=>window.__raf))-a;};
await p.click('#themeBtn');await p.click('#pmenu [data-t=slate]');
ok(await p.evaluate(()=>LTcore.motion)==='on','Motion is Full by default (data-m=on)',await p.evaluate(()=>LTcore.motion));
{const t=(await p.locator('#motion button').evaluateAll(L=>L.map(b=>b.textContent))).join(' ');ok(t==='Full Calm Still','three Motion buttons: Full, Calm, Still',t);}
// Full: the sphere loop runs while Memory shows, and stops when another tab shows
await p.click('.tab[data-v=memory]');await p.waitForTimeout(400);
ok(await rafRun(500)>10,'Full: the sphere animates while it shows');
await p.click('.tab[data-v=task]');await p.waitForTimeout(400);
ok(await rafRun(500)===0,'Full: no animation frames while the sphere is hidden (loop paused)');
// Full: the board stamp on Done, then the final state
await p.click('#tkTabs [data-k=board]');await p.waitForTimeout(300);
const card=await p.evaluate(()=>{const ids=[...document.querySelectorAll('.bcol:not([data-col=Done]) .tcard')].map(c=>c.dataset.id);const t=ids.map(id=>LTcore.S.TR.tasks.find(x=>x.id===id)).find(t=>t&&!t.repeat);return t?t.id:null;});ok(!!card,'a task with no repeat to drop in Done',card);
let full1=null;
if(card){
  await p.locator(`.tcard[data-id="${card}"]`).dragTo(p.locator('.bcol[data-col=Done]'));await p.waitForTimeout(450);
  await p.screenshot({path:'/tmp/claude-0/s/993412231382/scratchpad/fx/stamp-done.png'});
  ok(await p.locator('.fxstamp').count()===1&&/DONE/.test(await p.textContent('.fxstamp')),'Full: Done slams a DONE stamp onto the card');
  ok(await anims()>0,'Full: the stamp and the card glide are animations');
  await p.waitForTimeout(2200);ok(await p.locator('.fxstamp').count()===0&&await anims()===0,'Full: the stamp goes away, nothing left running',await anims());
  full1={st:(await TR()).tasks.find(t=>t.id===card).status,dom:await p.evaluate(()=>{const c=document.querySelector('#board').cloneNode(true);c.querySelectorAll('[style]').forEach(x=>{x.style.transform='';if(!x.getAttribute('style'))x.removeAttribute('style');});return c.innerHTML;})};
  await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(1200);
}
// picking rows starts no new animations (Full)
await p.click('#tkTabs [data-k=list]');await p.waitForTimeout(800);await p.click('#tlViews [data-v=all]');await p.waitForTimeout(800);
{const a0=await anims();await p.click('#tlBody tr[data-i] >> nth=0');await p.click('#tlBody tr[data-i] >> nth=1',{modifiers:['Shift']});await p.click('#tlBody tr[data-i] >> nth=0',{modifiers:['Control']});await p.waitForTimeout(80);
 ok(await anims()<=a0,'picking task rows starts no animations',a0+' -> '+await anims());await p.keyboard.press('Escape');}
await p.click('.tab[data-v=memory]');await p.click('#mSeg [data-m=list]');await p.waitForTimeout(500);
{const a0=await anims();await p.click('#mlBody tr[data-i] >> nth=0');await p.click('#mlBody tr[data-i] >> nth=3',{modifiers:['Shift']});await p.waitForTimeout(80);
 ok(await anims()<=a0,'picking Memory list rows starts no animations',a0+' -> '+await anims());await p.keyboard.press('Escape');}
await p.click('#mSeg [data-m=sphere]');await p.waitForTimeout(300);
// Still: nothing runs, no animation frame is asked for, after each action
await p.click('#motion [data-m=still]');await p.waitForTimeout(150);
ok(await p.evaluate(()=>LTcore.motion)==='still'&&await p.evaluate(()=>document.documentElement.classList.contains('still')),'Still: html.still and the sphere still');
const quiet=async w=>{await p.waitForTimeout(250);const n=await anims(),r=await rafRun(400);ok(n===0&&r===0,'Still, '+w+': no animations, no animation frames',n+' animations, '+r+' frames');};
await quiet('Memory sphere');
await p.selectOption('#gby','tower');await quiet('group by changed');await p.selectOption('#gby','cat');
await p.evaluate(()=>LTcore.showHistory(LTcore.items.find(i=>!i.isModel)));await quiet('a drawing picked');
await p.click('.tab[data-v=task]');await quiet('Task tab');
await p.click('#tkTabs [data-k=board]');await quiet('board');
if(card){await p.locator(`.tcard[data-id="${card}"]`).dragTo(p.locator('.bcol[data-col=Done]'));await p.waitForTimeout(500);
  ok(await p.locator('.fxstamp').count()===0,'Still: no stamp');await quiet('card dropped in Done');
  const still1={st:(await TR()).tasks.find(t=>t.id===card).status,dom:await p.evaluate(()=>{const c=document.querySelector('#board').cloneNode(true);c.querySelectorAll('[style]').forEach(x=>{x.style.transform='';if(!x.getAttribute('style'))x.removeAttribute('style');});return c.innerHTML;})};
  ok(full1&&full1.st===still1.st&&full1.dom===still1.dom,'Done on the board ends in the same data and the same board in Full and Still',full1&&full1.st+' / '+still1.st+(full1&&full1.dom!==still1.dom?' (board differs at '+[...full1.dom].findIndex((c,i)=>c!==still1.dom[i])+': '+full1.dom.slice([...full1.dom].findIndex((c,i)=>c!==still1.dom[i])-60).slice(0,160)+' || '+still1.dom.slice([...full1.dom].findIndex((c,i)=>c!==still1.dom[i])-60).slice(0,160)+')':''));
  await blur();await p.keyboard.press('Control+z');await p.waitForTimeout(500);}
await p.click('#tkTabs [data-k=plan]');await quiet('planner');
await p.click('#tkTabs [data-k=map]');await quiet('task map');
await p.click('.tab[data-v=check]');await quiet('Folder Check');
await p.click('.tab[data-v=inbox]');await quiet('Smart Inbox');
await p.click('.tab[data-v=memory]');await quiet('back to Memory');
// Calm: glides only, no sphere loop
await p.click('#motion [data-m=calm]');await p.waitForTimeout(200);
ok(await rafRun(500)===0,'Calm: the sphere does not turn on its own');
ok(await p.evaluate(()=>document.documentElement.classList.contains('m-calm')),'Calm: html.m-calm');
// the Motion setting is saved
await p.reload();await p.waitForTimeout(1500);if(await p.isVisible('#cGo'))await p.click('#cGo');await p.waitForTimeout(1200);
ok(await p.evaluate(()=>LTcore.motion)==='calm'&&await p.getAttribute('#motion [data-m=calm]','aria-pressed')==='true','the Motion setting is saved (Calm after a reload)',await p.evaluate(()=>LTcore.motion));
await p.click('#motion [data-m=on]');await p.waitForTimeout(200);ok(await p.evaluate(()=>LTcore.motion)==='on','back to Full');
}
console.log(errs.length?'FAIL page errors '+errs.join(' | '):'PASS no page errors');console.log(FAILS?'FAIL '+FAILS+' check(s) failed':'PASS all checks');if(errs.length||FAILS)process.exitCode=1;console.log('screenshots in',SP);await b.close();srv.close();})();
