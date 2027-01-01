// Piano Tutor — core: helpers, MusicXML reading and the song builder
// Classic script: loaded by index.html in this order: core.js, songs.js, app.js. They share one global scope.
'use strict';
// ---------- constants & helpers ----------
const STEP_SEMI={C:0,D:2,E:4,F:5,G:7,A:9,B:11}, STEP_IDX={C:0,D:1,E:2,F:3,G:4,A:5,B:6};
const NAMES=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
const ACC={'-2':'𝄫','-1':'♭','0':'♮','1':'♯','2':'𝄪'};
const midiName=m=>NAMES[m%12]+(Math.floor(m/12)-1);
const $=id=>document.getElementById(id);
const SVGNS='http://www.w3.org/2000/svg';
function el(n,a,p){const e=document.createElementNS(SVGNS,n);for(const k in a)e.setAttribute(k,a[k]);if(p)p.appendChild(e);return e;}

// ---------- MusicXML parsing ----------
function typeFromDur(q){return q>=4?'whole':q>=2?'half':q>=1?'quarter':q>=.5?'eighth':'16th';}
// Repeats: play order from repeat barlines and 1st/2nd endings, so a score with repeats is practised as it is played.
// The measures are copied out in that order (the book songs are already written out this way).
function unrollRepeats(part){
  const ms=[...part.children].filter(n=>n.nodeName==='measure');
  if(!ms.some(m=>m.querySelector('barline > repeat, barline > ending')))return;
  const bl=(m,side,sel)=>[...m.querySelectorAll(':scope > barline')].find(b=>(b.getAttribute('location')||'right')===side&&b.querySelector(sel));
  const order=[];let start=0,pass=1,i=0,guard=0;const done=new Set();
  while(i<ms.length&&guard++<4000){
    const m=ms[i];
    if(bl(m,'left','repeat[direction="forward"]')&&start!==i){start=i;pass=1;}
    const end=m.querySelector(':scope > barline > ending[type="start"]');
    if(end){const nums=(end.getAttribute('number')||'1').split(/[ ,]+/).map(Number);
      if(!nums.includes(pass)){let j=i;while(j<ms.length&&!ms[j].querySelector(':scope > barline > ending[type="stop"], :scope > barline > ending[type="discontinue"]'))j++;i=j+1;continue;}}
    order.push(m);
    const back=bl(m,'right','repeat[direction="backward"]');
    if(back&&!done.has(i)){const times=+(back.querySelector('repeat').getAttribute('times')||2);
      if(pass<times){pass++;i=start;continue;}done.add(i);pass=1;start=i+1;}
    i++;
  }
  ms.forEach(m=>m.remove());order.forEach(m=>part.appendChild(m.cloneNode(true)));
}
function parseScore(xmlText){
  if(xmlText.length>MAX_XML)throw new Error('That score is too big to open.');
  const doc=new DOMParser().parseFromString(xmlText,'application/xml');
  if(doc.querySelector('parsererror'))throw new Error('That is not valid MusicXML.');
  if(doc.documentElement.nodeName==='score-timewise')throw new Error('Please export "partwise" MusicXML.');
  const title=(doc.querySelector('work-title')||doc.querySelector('movement-title'))?.textContent||'Untitled';
  const parts=[...doc.documentElement.children].filter(n=>n.nodeName==='part');
  parts.forEach(unrollRepeats);
  const notes=[],measures=[],clefs={},dirs=[];let staffBase=0;
  parts.forEach((part,pi)=>{
    let divisions=1,fifths=0,beats='4',beatType='4',nstaves=1,tQ=0,prevTime='';
    [...part.children].filter(n=>n.nodeName==='measure').forEach((m,mi)=>{
      let cur=0,maxCur=0,lastStart=0,timeChanged=false;
      for(const c of m.children){
        const q=n=>c.querySelector(':scope > '+n);
        if(c.nodeName==='attributes'){
          const d=q('divisions');if(d)divisions=+d.textContent;
          const k=q('key > fifths');if(k)fifths=+k.textContent;
          const tm=q('time');if(tm){beats=tm.querySelector('beats').textContent;beatType=tm.querySelector('beat-type').textContent;}
          const st=q('staves');if(st)nstaves=+st.textContent;
          c.querySelectorAll(':scope > clef').forEach(cl=>{clefs[staffBase+(+(cl.getAttribute('number')||1))-1]=cl.querySelector('sign').textContent;});
        }else if(c.nodeName==='backup'){cur-=+q('duration').textContent;}
        else if(c.nodeName==='forward'){cur+=+q('duration').textContent;maxCur=Math.max(maxCur,cur);}
        else if(c.nodeName==='direction'){
          const off=+(q('offset')?.textContent||0),t=tQ+(cur+off)/divisions,staff=staffBase+(+(q('staff')?.textContent||1))-1,pl=c.getAttribute('placement')||'';
          c.querySelectorAll(':scope > direction-type').forEach(dt=>{
            const dy=dt.querySelector('dynamics');if(dy&&dy.firstElementChild)dirs.push({t,staff,measure:mi,kind:'dyn',text:dy.firstElementChild.nodeName,pl});
            const w=dt.querySelector('words');if(w&&w.textContent.trim())dirs.push({t,staff,measure:mi,kind:w.getAttribute('enclosure')==='none'?'chord':'words',text:w.textContent.trim(),pl,italic:(w.getAttribute('font-style')==='italic')});
            const wd=dt.querySelector('wedge');if(wd&&wd.getAttribute('type')!=='stop')dirs.push({t,staff,measure:mi,kind:'words',text:wd.getAttribute('type')==='crescendo'?'cresc.':'dim.',pl:'below',italic:true});
          });
        }
        else if(c.nodeName==='note'){
          if(q('grace')||q('cue'))continue;
          const isChord=!!q('chord'),dur=+(q('duration')?.textContent||0);
          const start=isChord?lastStart:cur;
          if(!isChord){lastStart=cur;cur+=dur;maxCur=Math.max(maxCur,cur);}
          const staff=staffBase+(+(q('staff')?.textContent||1))-1;
          const durQ=dur/divisions;
          const n={t:tQ+start/divisions,dur:durQ,staff,measure:mi,voice:q('voice')?.textContent||'1',
            type:q('type')?.textContent||typeFromDur(durQ),dots:c.querySelectorAll(':scope > dot').length,
            rest:!!q('rest'),tieStop:false,tieStart:false};
          c.querySelectorAll(':scope > tie').forEach(t=>{if(t.getAttribute('type')==='stop')n.tieStop=true;else n.tieStart=true;});
          if(!n.rest){
            const p=q('pitch');n.step=p.querySelector('step').textContent;
            n.alter=+(p.querySelector('alter')?.textContent||0);n.octave=+p.querySelector('octave').textContent;
            n.midi=12*(n.octave+1)+STEP_SEMI[n.step]+n.alter;
            n.name=n.step+(ACC[n.alter]&&n.alter?ACC[n.alter]:'')+n.octave;
            n.pos=n.octave*7+STEP_IDX[n.step];
          }
          const fg=c.querySelector(':scope > notations fingering');if(fg)n.finger=fg.textContent.trim();
          if(c.querySelector(':scope > notations fermata'))n.ferm=true;if(c.querySelector(':scope > notations accent'))n.accent=true;if(c.querySelector(':scope > notations staccato'))n.stacc=true;
          c.querySelectorAll(':scope > notations > slur').forEach(sl=>{const ty=sl.getAttribute('type');if(ty==='start')n.slurStart=true;else if(ty==='stop')n.slurStop=true;});
          const ly=c.querySelector(':scope > lyric');if(ly){const tx=ly.querySelector('text');if(tx)n.lyric={text:tx.textContent,syl:ly.querySelector('syllabic')?.textContent||'single'};}
          notes.push(n);
        }
      }
      const lenQ=maxCur/divisions;
      if(pi===0){measures.push({startQ:tQ,lenQ,fifths,beats,beatType});}
      tQ+=lenQ;
    });
    staffBase+=nstaves;
  });
  const used=notes.filter(n=>n.staff<2);
  if(!used.some(n=>!n.rest))throw new Error('No notes found in that file.');
  return {title,notes:used,measures,clefs,dirs:dirs.filter(d=>d.staff<2)};
}
const MAX_FILE=5*1024*1024,MAX_XML=20*1024*1024;
async function unzipMxl(buf){
  if(buf.byteLength>MAX_FILE)throw new Error('That file is too big (over 5 MB).');
  const dv=new DataView(buf),u8=new Uint8Array(buf);let eocd=-1;
  for(let i=u8.length-22;i>=0;i--){if(dv.getUint32(i,true)===0x06054b50){eocd=i;break;}}
  if(eocd<0)throw new Error('Not a valid .mxl file');
  const cnt=dv.getUint16(eocd+10,true);let p=dv.getUint32(eocd+16,true);const entries=[];
  for(let i=0;i<cnt;i++){
    const method=dv.getUint16(p+10,true),csize=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),lho=dv.getUint32(p+42,true);
    entries.push({name:new TextDecoder().decode(u8.subarray(p+46,p+46+nl)),method,csize,lho});p+=46+nl+xl+cl;
  }
  const read=async e=>{
    const start=e.lho+30+dv.getUint16(e.lho+26,true)+dv.getUint16(e.lho+28,true),data=u8.subarray(start,start+e.csize);
    if(e.method===0)return new TextDecoder().decode(data);
    // stop early if the file unpacks to more than MAX_XML (guards against "zip bombs")
    const rd=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),parts=[];let n=0;
    for(;;){const {done,value}=await rd.read();if(done)break;n+=value.length;if(n>MAX_XML){rd.cancel();throw new Error('That file unpacks to something far too big.');}parts.push(value);}
    return new TextDecoder().decode(await new Blob(parts).arrayBuffer());
  };
  let target;const cont=entries.find(e=>e.name==='META-INF/container.xml');
  if(cont){const m=/full-path="([^"]+)"/.exec(await read(cont));if(m)target=entries.find(e=>e.name===m[1]);}
  if(!target)target=entries.find(e=>/\.(xml|musicxml)$/i.test(e.name)&&!e.name.startsWith('META-INF'));
  return read(target);
}

// ---------- demo scores ----------
function buildXML(title,fifths,measures,beats=4){
  const DUR={w:24,h:12,q:6,e:3,t:2},TYPE={w:'whole',h:'half',q:'quarter',e:'eighth',t:'eighth'}; // t = eighth-note triplet
  const toXml=(str,staff,lys)=>{let total=0,out='',li=0;
    for(let tok of str.trim().split(/\s+/)){
      const fm=/\{([^}]*)\}$/.exec(tok);const fings=fm?fm[1].split('/'):[];if(fm)tok=tok.slice(0,fm.index);const [ps0,d0]=tok.split(':');const tS=ps0[0]==='_',tB=d0.endsWith('~'),ps=ps0.replace(/^_/,''),d=d0.replace('~','');const dot=d.endsWith('.');const base=d.replace('.','');
      const dur=DUR[base]*(dot?1.5:1);total+=dur;
      ps.split('+').forEach((p,i)=>{
        out+='<note>'+(i?'<chord/>':'');
        if(p==='r')out+='<rest/>';else{const m=/^([A-G])([#b]?)(\d)$/.exec(p);
          out+=`<pitch><step>${m[1]}</step>${m[2]?`<alter>${m[2]==='#'?1:-1}</alter>`:''}<octave>${m[3]}</octave></pitch>`;}
        let ext='';const fi=(fings[i]||'').replace(/[^0-9]/g,''),mk=(fings.join('/').match(/[F>s]/g)||[]);let nt='';
        if(fi)nt+=`<technical><fingering>${fi}</fingering></technical>`;
        if(!i){if(mk.includes('F'))nt+='<fermata/>';if(mk.includes('>')||mk.includes('s'))nt+=`<articulations>${mk.includes('>')?'<accent/>':''}${mk.includes('s')?'<staccato/>':''}</articulations>`;}
        if(nt)ext+=`<notations>${nt}</notations>`;
        if(!i&&p!=='r'&&!tS&&lys){const w=lys[li++];if(w&&w!=='_'){const cont=w.endsWith('-'),prev=li>1&&(lys[li-2]||'').endsWith('-');
          ext+=`<lyric number="1"><syllabic>${prev?(cont?'middle':'end'):(cont?'begin':'single')}</syllabic><text>${esc(w.replace(/-$/,'').replace(/~/g,' '))}</text></lyric>`;}}
        out+=`<duration>${dur}</duration>${tS?'<tie type="stop"/>':''}${tB?'<tie type="start"/>':''}<type>${TYPE[base]}</type>${dot?'<dot/>':''}${base==='t'?'<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>':''}<staff>${staff}</staff>${ext}</note>`;
      });}
    return [out,total];};
  let x=`<?xml version="1.0"?><score-partwise><work><work-title>${title}</work-title></work><part-list><score-part id="P1"/></part-list><part id="P1">`;
  let curB=beats; // a measure may set b (beats) to change the time signature
  const AN=(typeof ANN!=='undefined'&&ANNK&&ANN[ANNK])||{}; // book markings for this song, by bar number
  measures=measures.map((m,i)=>{const a=AN[i+1];if(!a)return m;const o=Object.assign({},m,a);
    const fz=(str,f)=>{if(!f)return str;const fs=f.trim().split(/\s+/);return str.trim().split(/\s+/).map((t,j)=>fs[j]&&fs[j]!=='.'&&!t.startsWith('r')?t+'{'+fs[j]+'}':t).join(' ');};
    o.rh=fz(o.rh,a.frh);o.lh=fz(o.lh,a.flh);return o;});
  measures.forEach((m,i)=>{
    let lys=m.ly?m.ly.trim().split(/\s+/):null,rhHas=/[A-G]/.test(m.rh),onL=m.lyOn==='lh'||(!rhHas&&lys);let lyR=onL?null:lys,lyL=onL?lys:null;
    if(lys&&m.lyOn==='both'){ // syllables follow the melody back and forth between the hands, in time order
      const ev=(str,st)=>{let t=0;const o=[];str.trim().split(/\s+/).forEach(tok=>{const tk=tok.replace(/\{[^}]*\}$/,''),[ps,d]=tk.split(':');const dd=d.replace('~','');const b=DUR[dd.replace('.','')]*(dd.endsWith('.')?1.5:1);
        if(!ps.startsWith('r')&&!ps.startsWith('_'))o.push({t,st});t+=b;});return o;};
      const all=[...ev(m.rh,'r'),...ev(m.lh,'l')].sort((a,b)=>a.t-b.t||(a.st<b.st?-1:1));lyR=[];lyL=[];
      all.forEach((e,k)=>(e.st==='r'?lyR:lyL).push(lys[k]||'_'));}
    const [r,tot]=toXml(m.rh,1,lyR),[l]=toXml(m.lh,2,lyL);
    let dx='';
    (m.dyn||'').trim().split(/\s+/).filter(Boolean).forEach(d=>{const [v,b]=d.split('@');dx+=`<direction placement="below"><direction-type><dynamics><${v}/></dynamics></direction-type>${b?`<offset>${Math.round(+b*6)}</offset>`:''}<staff>${m.dynOn==='lh'?2:1}</staff></direction>`;});
    (m.ch||'').trim().split(/\s+/).filter(Boolean).forEach(c=>{const [v,b]=c.split('@');dx+=`<direction placement="above"><direction-type><words font-weight="normal" enclosure="none">${esc(v)}</words></direction-type>${b?`<offset>${Math.round(+b*6)}</offset>`:''}<staff>1</staff></direction>`;});
    if(m.txt)[].concat(m.txt).forEach(w=>{const [v,b]=w.split('@');const above=!/^(cresc|dim|decresc|rit|a tempo|legato|simile)/i.test(v);
      dx+=`<direction placement="${above?'above':'below'}"><direction-type><words${above?'':' font-style="italic"'}>${esc(v)}</words></direction-type>${b?`<offset>${Math.round(+b*6)}</offset>`:''}<staff>1</staff></direction>`;});
    x+=`<measure number="${i+1}">`;
    if(i===0&&m.b)curB=m.b;
    if(i>0&&m.b&&m.b!==curB){curB=m.b;x+=`<attributes><time><beats>${curB}</beats><beat-type>4</beat-type></time></attributes>`;}
    if(i===0)x+=`<attributes><divisions>6</divisions><key><fifths>${fifths}</fifths></key><time><beats>${curB}</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign></clef><clef number="2"><sign>F</sign></clef></attributes>`;
    x+=dx+r+`<backup><duration>${tot}</duration></backup>`+l+'</measure>';
  });
  return x.replace(/&(?!(amp|lt|gt|quot|apos);)/g,'&amp;')+'</part></score-partwise>';
}
let ANNK=null;
const shiftOct=(s,o)=>s.replace(/([A-G][#b]?)(\d)/g,(m,p,n)=>p+(+n+o)),up8=s=>shiftOct(s,1),dn8=s=>shiftOct(s,-1);
