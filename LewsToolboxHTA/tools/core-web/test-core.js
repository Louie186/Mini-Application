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
const themes=await p.evaluate(()=>LTcore.THEMES);await p.click('#themeBtn');await p.waitForTimeout(150);console.log('themes',themes.join(' '),'menu',(await p.textContent('#pmenu')).replace(/\s+/g,' '));await p.keyboard.press('Escape');
await p.evaluate(()=>LTcore.setTheme('carbon'));console.log('saved carbon falls back to',await p.evaluate(()=>document.documentElement.dataset.theme));
await p.click('#motion [data-m=still]');console.log('motion still: html.still',await p.evaluate(()=>document.documentElement.classList.contains('still')),'sphere still',await p.evaluate(()=>LTcore.still),'#mStill',await p.getAttribute('#mStill','aria-pressed'));await p.click('#motion [data-m=on]');
console.log('motion on: html.still',await p.evaluate(()=>document.documentElement.classList.contains('still')),'sphere still',await p.evaluate(()=>LTcore.still));
await p.click('#proj');await p.waitForTimeout(300);await p.click('#dYes');await p.waitForTimeout(300);await p.fill('#npName','5013 akala hotels and residences');await p.click('#dYes');await p.waitForTimeout(400);
console.log('new project with an existing name refused:',await p.isVisible('#scrim.on'),'|',await p.textContent('#dErr'));await p.fill('#npName','');await p.click('#dYes');await p.waitForTimeout(200);console.log('empty name refused:',await p.textContent('#dErr'));await p.click('#dNo');
for(const th of themes){await p.click('#themeBtn');await p.click(`#pmenu [data-t=${th}]`);await p.click('.tab[data-v=memory]');await p.waitForTimeout(500);await p.screenshot({path:SHOT+`c2-memory-${th}.png`});await p.click('.tab[data-v=check]');await p.click('#fcTools [data-t=quick]');await p.waitForTimeout(300);await p.screenshot({path:SHOT+`c2-check-${th}.png`});console.log('theme',th,await p.evaluate(()=>document.documentElement.dataset.theme));}
console.log(errs.length?'FAIL page errors '+errs.join(' | '):'PASS no page errors');console.log(FAILS?'FAIL '+FAILS+' check(s) failed':'PASS all checks');if(errs.length||FAILS)process.exitCode=1;console.log('screenshots in',SP);await b.close();srv.close();})();
