// Exports the book songs as simple note steps for the native iPad app (ios/PianoTutor.swiftpm/Resources/songs.json). Run: node tests/export-songs.mjs
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {chromium} from 'playwright';
const root=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const srv=http.createServer((q,r)=>{const f=path.join(root,q.url==='/'?'index.html':q.url);if(!fs.existsSync(f)){r.writeHead(404);r.end();return;}r.writeHead(200,{'content-type':f.endsWith('.js')?'text/javascript':'text/html'});fs.createReadStream(f).pipe(r);});
await new Promise(ok=>srv.listen(0,ok));
const b=await chromium.launch({...(process.env.CHROME?{executablePath:process.env.CHROME}:{}),args:['--no-sandbox']});const p=await b.newPage();
await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`);await p.waitForFunction(()=>typeof S!=='undefined'&&S&&S.steps);
const data=await p.evaluate(()=>[...$('demo').options].map(o=>{const sc=parseScore(DEMOS[o.value]());
  const map=new Map();sc.notes.forEach(n=>{if(n.rest||n.tieStop)return;const k=n.t.toFixed(4);if(!map.has(k))map.set(k,{beat:+n.t.toFixed(3),bar:n.measure+1,notes:[]});map.get(k).notes.push({midi:n.midi,name:n.name,hand:n.staff?'L':'R'});});
  return {id:o.value,title:o.textContent,bars:sc.measures.length,steps:[...map.values()].sort((a,b)=>a.beat-b.beat)};}));
fs.mkdirSync(root+'/ios/PianoTutor.swiftpm/Resources',{recursive:true});fs.writeFileSync(root+'/ios/PianoTutor.swiftpm/Resources/songs.json',JSON.stringify(data));
console.log(data.length,'songs',fs.statSync(root+'/ios/PianoTutor.swiftpm/Resources/songs.json').size,'bytes');await b.close();srv.close();
