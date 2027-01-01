// Piano Tutor regression tests. Run: node tests/run.mjs   (needs the `playwright` package and a Chromium)
// Serves the folder over http (the page's security policy needs a real origin), then drives the app in a headless browser.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const types={'.html':'text/html','.js':'text/javascript','.json':'application/json'};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0])==='/'?'index.html':decodeURIComponent(q.url.split('?')[0]));
  if(!f.startsWith(root)||!fs.existsSync(f)){r.writeHead(404);r.end();return;}r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
await new Promise(ok=>srv.listen(0,ok));const URL_=`http://127.0.0.1:${srv.address().port}/index.html`;
const browser=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME,args:['--no-sandbox','--disable-background-networking','--disable-component-update','--no-first-run']}:{args:['--no-sandbox']});
let pass=0,fail=0;const results=[];
async function page(vp={width:1180,height:820},init){
  const ctx=await browser.newContext({viewport:vp});const p=await ctx.newPage();const errs=[];if(init)await p.addInitScript(init);
  p.on('pageerror',e=>errs.push('pageerror: '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/MIDI|requestMIDIAccess|ntfy/.test(m.text()))errs.push('console: '+m.text());});
  await p.addInitScript(()=>{window.__csp=[];addEventListener('securitypolicyviolation',e=>__csp.push(e.violatedDirective+' '+e.blockedURI));try{localStorage.clear();}catch(e){}});
  await p.goto(URL_);await p.waitForFunction(()=>typeof S!=='undefined'&&S&&S.steps&&S.steps.length>0);await p.waitForTimeout(700);
  await p.evaluate(()=>{wuHideModal();wuCard('');});
  return {p,ctx,errs};
}
async function test(name,fn){let t;try{await Promise.race([fn(),new Promise((_,no)=>t=setTimeout(()=>no(new Error('timed out after 40s')),40000))]);pass++;results.push('  ✓ '+name);}
  catch(e){fail++;results.push('  ✗ '+name+'\n      '+String(e.message||e).split('\n')[0]);}finally{clearTimeout(t);console.log(results[results.length-1]);}}
const ok=(c,msg)=>{if(!c)throw new Error(msg);};
// helpers run inside the page
const PLAY=`window.__play=(opts={})=>{const run=S.steps;let g=0,i=0,clock=1000;const now=performance.now.bind(performance);
  if(opts.spb)performance.now=()=>clock;
  while(S.steps===run&&cur()&&g<4000){g++;const st=cur();if(opts.spb)clock=1000+st.t*opts.spb*1000;
    if(opts.wrongAt===i){noteOn(30);noteOff(30);}for(const n of st.notes){if(cur()!==st)break;noteOn(n.midi);noteOff(n.midi);}i++;}
  if(opts.spb)performance.now=now;return g;};`;

await test('page loads with no errors and no blocked content',async()=>{const {p,ctx,errs}=await page();
  const csp=await p.evaluate(()=>__csp);ok(!errs.length,errs.join('; '));ok(!csp.length,'CSP: '+csp.join('; '));
  ok(await p.locator('script[src="app.js"]').count()===1,'app.js not loaded');await ctx.close();});

await test('every book song builds, and every lyric syllable lands on a note',async()=>{const {p,ctx}=await page();
  const bad=await p.evaluate(()=>{const out=[];for(const k of Object.keys(DEMOS)){let sc;try{sc=parseScore(DEMOS[k]());}catch(e){out.push(k+': '+e.message);continue;}
    if(!sc.notes.some(n=>!n.rest))out.push(k+': no notes');
    Object.entries(ANN[k]||{}).forEach(([b,a])=>{const mi=+b-1;if(mi>=sc.measures.length){out.push(`${k} bar ${b} beyond end`);return;}
      if(a.ly){const want=a.ly.trim().split(/\s+/).filter(w=>w!=='_').length,got=sc.notes.filter(n=>n.measure===mi&&n.lyric).length;if(want!==got)out.push(`${k} bar ${b}: ${got}/${want} syllables`);}});}
    return out;});
  ok(!bad.length,bad.slice(0,5).join('; '));await ctx.close();});

for(const [w,h] of [[1180,820],[820,1180]])await test(`both staves visible and nothing covers the music (${w}×${h})`,async()=>{const {p,ctx}=await page({width:w,height:h});
  const r=await p.evaluate(()=>{const sw=$('scoreWrap').getBoundingClientRect(),hud=$('hud').getBoundingClientRect();return {vis:sw.height,need:S.sysPx,gap:hud.top-sw.bottom};});
  ok(r.vis+2>=r.need,`score area ${Math.round(r.vis)}px shorter than one system ${Math.round(r.need)}px`);ok(r.gap>=-1,'card overlaps the music');await ctx.close();});

await test('free mode: play through, then a summary with tempo and Play again',async()=>{const {p,ctx}=await page();await p.evaluate(PLAY);
  const r=await p.evaluate(()=>{setMode('free');stRender();const btns=[...$('stActions').querySelectorAll('button')].map(b=>b.textContent).join('/');__play({spb:.75,wrongAt:3});
    return {btns,sum:$('summary').textContent,loop:S.idx===S.steps.length};});
  ok(/Pause/.test(r.btns)&&/Restart song/.test(r.btns)&&!/Skip/.test(r.btns),'free buttons: '+r.btns);ok(/BPM/.test(r.sum)&&/Play again/.test(r.sum),'summary: '+r.sum.slice(0,80));ok(r.loop,'did not reach the end');await ctx.close();});

await test('coach mode: controls, pause and resume',async()=>{const {p,ctx}=await page();
  const r=await p.evaluate(async()=>{setMode('coach');coRun('');stRender();const b1=[...$('stActions').querySelectorAll('button')].map(b=>b.textContent).join('/');
    ctlPause();stRender();const m1=CO.mode;ctlPause();await new Promise(r=>setTimeout(r,50));return {b1,m1,m2:CO.mode};});
  ok(/Pause/.test(r.b1)&&/Restart step/.test(r.b1)&&/Skip step/.test(r.b1)&&/Test this step/.test(r.b1),'coach buttons: '+r.b1);ok(r.m1==='paused','not paused: '+r.m1);ok(r.m2!=='paused','did not resume');await ctx.close();});

await test('coach messages carry no emoji',async()=>{const {p,ctx}=await page();
  const t=await p.evaluate(()=>{setMode('coach');coShow('Break? ☕','Rest 👋',[{t:'👂 Hear it',f:()=>{}}]);return $('coach').textContent;});
  ok(!/\p{Extended_Pictographic}/u.test(t),'emoji left: '+t.slice(0,60));await ctx.close();});

await test('warm-up: runs through and ticks off today',async()=>{const {p,ctx}=await page();await p.evaluate(PLAY);
  const r=await p.evaluate(()=>{wuStart();const blur=!$('wuModal').hidden;let g=0;while(WU.on&&WU_STEPS[WU.i]&&WU_STEPS[WU.i].k==='s'&&g++<20)$('wumBtns').children[1].click();
    const pianoModal=!$('wuModal').hidden;let n=0;while(WU.on&&n++<6)__play();return {blur,pianoModal,done:wuDoneToday()};});
  ok(r.blur,'stretch pop-up not shown');ok(!r.pianoModal,'pop-up covers the music during piano exercises');ok(r.done,'warm-up not recorded');await ctx.close();});

await test('song titles from files cannot inject HTML; bad backups are rejected',async()=>{const {p,ctx}=await page();
  const r=await p.evaluate(()=>{const x='<?xml version="1.0"?><score-partwise><work><work-title>&lt;img src=x onerror="window.__x=1"&gt;</work-title></work><part-list><score-part id="P1"/></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions></attributes><note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><type>whole</type></note></measure></part></score-partwise>';
    loadXml(x);refreshSavedSelect();updateProgressUI();const imgs=document.querySelectorAll('#msg img,#saved img,#progBody img').length;
    const songs=cleanImport(JSON.parse('{"songs":{"__proto__":{"p":1},"xml:ok":{"title":"t"},"bad id!":{}}}'));
    return {imgs,keys:Object.keys(songs),proto:({}).p};});
  ok(r.imgs===0,'HTML was injected');ok(r.keys.join()==='xml:ok','import kept '+r.keys);ok(r.proto===undefined,'prototype polluted');await ctx.close();});

await test('backup: saving and restoring round-trips progress',async()=>{const {p,ctx}=await page();
  const r=await p.evaluate(()=>{const rec=songRec();rec.sessions=[{ts:Date.now(),pct:77}];const txt=JSON.stringify(backupData());rec.sessions=[];restoreFrom(txt);return songRec().sessions.length;});
  ok(r===1,'restored sessions: '+r);await ctx.close();});

await test('theory drills: note reading, intervals, key signatures, sight-reading',async()=>{const {p,ctx}=await page();await p.evaluate(PLAY);
  const r=await p.evaluate(()=>{const prev=S.songId,out={};thStart('notes');out.notes=S.steps.length;__play();out.done=/right first time/.test($('wuCard').textContent);
    thStart('ivl');thTick();out.ivl=/Now:/.test($('wuCard').textContent);thStart('sight');out.sight=S.score.measures.length;
    thStart('keys');out.keys=$('wumBtns').children.length;thEnd();out.back=S.songId===prev;return out;});
  ok(r.notes===10,'notes drill steps '+r.notes);ok(r.done,'no result card');ok(r.ivl,'interval names not shown');ok(r.sight===4,'sight-reading bars '+r.sight);ok(r.keys===4,'key options '+r.keys);ok(r.back,'did not return to the song');await ctx.close();});

await test('insights work with and without data',async()=>{const {p,ctx}=await page();
  const r=await p.evaluate(()=>{const empty=habitInsights(allSongIds().map(songMetrics)).length;const rec=songRec();rec.sessions=[50,55,60,70,80,85].map((pct,i)=>({ts:Date.now()-i*864e5,pct}));
    rec.measures={3:{plays:8,bad:5,recent:[0,1,0,0,1]},5:{plays:6,bad:3,recent:[0,0,1,1,1]}};const m=songMetrics(S.songId);const ins=songInsights(m);openPane('dashPane');renderDash();return {empty,ins};});
  ok(r.ins.some(x=>/Stubborn/.test(x))&&r.ins.some(x=>/Fixed/.test(x)),'insights: '+r.ins.join(' / '));await ctx.close();});

await test('imported repeats with 1st/2nd endings play in order, and slurs are drawn',async()=>{const {p,ctx}=await page();
  const r=await p.evaluate(()=>{const N=(st,o,sl)=>`<note><pitch><step>${st}</step><octave>${o}</octave></pitch><duration>4</duration><type>whole</type>${sl?`<notations><slur type="${sl}"/></notations>`:''}</note>`;
    const x=`<?xml version="1.0"?><score-partwise><part-list><score-part id="P1"/></part-list><part id="P1">
      <measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>${N('C',4,'start')}</measure>
      <measure number="2"><barline location="left"><repeat direction="forward"/></barline>${N('D',4,'stop')}</measure>
      <measure number="3"><barline location="left"><ending number="1" type="start"/></barline>${N('E',4)}<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline></measure>
      <measure number="4"><barline location="left"><ending number="2" type="start"/></barline>${N('F',4)}<barline location="right"><ending number="2" type="discontinue"/></barline></measure>
      <measure number="5">${N('G',4)}</measure></part></score-partwise>`;
    loadXml(x);return {order:S.score.notes.map(n=>n.step).join(''),slurs:document.querySelectorAll('#score .slur, svg .slur').length};});
  ok(r.order==='CDEDFG','play order '+r.order);ok(r.slurs>=1,'no slur drawn');await ctx.close();});

await test('automatic copies: saved after a run, listed, and restorable',async()=>{const {p,ctx}=await page();await p.evaluate(PLAY);
  const r=await p.evaluate(async()=>{setMode('free');__play({spb:.75});await new Promise(r=>setTimeout(r,300));
    const list=await abList();const before=songRec().sessions.length;songRec().sessions=[];dbSave();
    abRender();await new Promise(r=>setTimeout(r,200));const btn=$('abList').querySelector('button');btn.click();btn.click();
    return {n:list.length,day:list[0]&&list[0].day,today:dayKey(),before,after:songRec().sessions.length,rows:$('abList').children.length};});
  ok(r.n===1&&r.day===r.today,'copies: '+r.n+' '+r.day);ok(r.rows===1,'list rows '+r.rows);ok(r.after===r.before&&r.before>0,`restore gave ${r.after}/${r.before} sessions`);await ctx.close();});

await test('pop songs: a file added there is filed under Pop songs and survives a backup',async()=>{const {p,ctx}=await page();
  await p.evaluate(()=>{setMode('free');fileCat='pop';fileCatAt=Date.now();
    const x='<?xml version="1.0"?><score-partwise><work><work-title>My pop tune</work-title></work><part-list><score-part id="P1"/></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions></attributes><note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><type>whole</type></note></measure></part></score-partwise>';
    const dt=new DataTransfer();dt.items.add(new File([x],'tune.musicxml'));const f=$('file');f.files=dt.files;f.onchange({target:f});});
  await p.waitForTimeout(500);
  const r=await p.evaluate(()=>{const g=[...$('songSel').querySelectorAll('optgroup')].find(o=>o.label==='Pop songs');const again=cleanImport(JSON.parse(JSON.stringify(backupData())));
    return {pop:g?[...g.querySelectorAll('option')].map(o=>o.textContent).join('|'):'none',kept:again[S.songId]&&again[S.songId].cat};});
  ok(/\|My pop tune\|Add a pop song file…$/.test(r.pop),'pop group: '+r.pop);ok(r.kept==='pop','category lost in backup');await ctx.close();});

await test('iPad app: its copy of the web app is up to date (run node tests/sync-ios.mjs)',async()=>{
  const stale=['index.html','core.js','songs.js','app.js'].filter(f=>!fs.existsSync(path.join(root,'ios/PianoTutor.swiftpm/Resources/web',f))||
    !fs.readFileSync(path.join(root,f)).equals(fs.readFileSync(path.join(root,'ios/PianoTutor.swiftpm/Resources/web',f))));
  ok(!stale.length,'stale: '+stale.join(', '));});

await test('iPad app: the CoreMIDI bridge gives the page working MIDI in and out, pairing and backup files',async()=>{
  const shim=fs.readFileSync(path.join(root,'ios/PianoTutor.swiftpm/Resources/native-midi.js'),'utf8');
  const fake=`window.__posts=[];window.webkit={messageHandlers:{native:{postMessage:m=>{__posts.push(m);if(m.type==='list')setTimeout(()=>__nativeMIDI.ports(window.__ports||{inputs:[],outputs:[]}),0);}}}};`;
  const {p,ctx,errs}=await page(undefined,fake+shim);
  const r=await p.evaluate(async()=>{setMode('free');const out={};
    $('btnMidi').click();await new Promise(r=>setTimeout(r,100));out.pair=__posts.some(m=>m.type==='pair');
    window.__ports={inputs:[{id:-42,name:'FP-10'}],outputs:[{id:-43,name:'FP-10'}]};__nativeMIDI.ports(__ports);await new Promise(r=>setTimeout(r,150));
    out.status=$('midiName').textContent;
    const before=S.idx,st=cur();st.notes.forEach(n=>__nativeMIDI.message(-42,[[0x90,n.midi,80],[0x80,n.midi,0]]));out.moved=S.idx>before;
    const o=listOutputs()[0];o.send([0x90,60,90],performance.now()+50);const sent=__posts.filter(m=>m.type==='send').pop();out.send=sent&&sent.port===-43&&sent.data.join()==='144,60,90'&&sent.delay>0;
    await backupSave();const sh=__posts.find(m=>m.type==='share');out.share=!!(sh&&/piano-tutor-backup/.test(sh.name)&&JSON.parse(sh.text).app==='piano-tutor');
    return out;});
  ok(!errs.length,errs.join('; '));ok(r.pair,'pairing screen not asked for');ok(/FP-10/.test(r.status),'status: '+r.status);ok(r.moved,'note from the piano not taken');ok(r.send,'MIDI out not sent');ok(r.share,'backup not handed to the share sheet');await ctx.close();});

await test('pop songs: the built-in originals are listed, every bar adds up, and they play through',async()=>{const {p,ctx}=await page();await p.evaluate(PLAY);
  const r=await p.evaluate(()=>{const g=[...$('songSel').querySelectorAll('optgroup')].find(o=>o.label==='Pop songs');
    const listed=[...g.querySelectorAll('option')].map(o=>o.value);const bad=[];setMode('free');
    POP_SONGS.forEach(([k])=>{const sc=parseScore(DEMOS[k]());sc.measures.forEach((m,i)=>{[0,1].forEach(st=>{const tot=sc.notes.filter(n=>n.measure===i&&n.staff===st&&n.voice===sc.notes.find(x=>x.measure===i&&x.staff===st)?.voice).reduce((a,n,j,arr)=>a+(arr.slice(0,j).some(o=>Math.abs(o.t-n.t)<1e-6)?0:n.dur),0);
        if(Math.abs(tot-(+m.beats))>1e-6)bad.push(`${k} bar ${i+1} staff ${st}: ${tot}`);});});
      const sel=$('songSel');sel.value='demo:'+k;sel.onchange();__play({spb:.6});if(S.idx!==S.steps.length)bad.push(k+' did not play through');});
    return {listed,bad};});
  ok(['demo:pop_drive','demo:pop_simple','demo:pop_lights'].every(v=>r.listed.includes(v)),'listed: '+r.listed);ok(!r.bad.length,r.bad.slice(0,4).join('; '));await ctx.close();});

await browser.close();srv.close();
console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
