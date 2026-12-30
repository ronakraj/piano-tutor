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
function parseScore(xmlText){
  if(xmlText.length>MAX_XML)throw new Error('That score is too big to open.');
  const doc=new DOMParser().parseFromString(xmlText,'application/xml');
  if(doc.querySelector('parsererror'))throw new Error('That is not valid MusicXML.');
  if(doc.documentElement.nodeName==='score-timewise')throw new Error('Please export "partwise" MusicXML.');
  const title=(doc.querySelector('work-title')||doc.querySelector('movement-title'))?.textContent||'Untitled';
  const parts=[...doc.documentElement.children].filter(n=>n.nodeName==='part');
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
const DEMOS={
  // p.23 pieces end with repeat dots; the app has no repeat support, so the repeat is written out (played twice)
  lightly:()=>{const a=[
    {rh:'G4:q E4:q E4:h',lh:'r:w'},{rh:'F4:q D4:q D4:h',lh:'r:w'},
    {rh:'C4:q D4:q E4:q F4:q',lh:'r:w'},{rh:'G4:q G4:q G4:h',lh:'r:w'},
    {rh:'r:w',lh:'G3:q E3:q E3:h'},{rh:'r:w',lh:'F3:q D3:q D3:h'},
    {rh:'r:w',lh:'C3:q E3:q G3:q G3:q'},{rh:'r:w',lh:'C3:w'}];return buildXML('Lightly Row',0,[...a,...a]);},
  rhody:()=>{const a=[
    {rh:'E4:h E4:q D4:q',lh:'r:w'},{rh:'C4:h C4:h',lh:'r:w'},
    {rh:'D4:h D4:q F4:q',lh:'r:w'},{rh:'E4:q D4:q C4:h',lh:'r:w'},
    {rh:'r:w',lh:'G3:h G3:q F3:q'},{rh:'r:w',lh:'E3:h E3:q E3:q'},
    {rh:'r:w',lh:'D3:q C3:q D3:q E3:q'},{rh:'r:w',lh:'C3:w'}];return buildXML('Aunt Rhody',0,[...a,...a]);},
  jingle:()=>buildXML('Jingle Bells',0,[
    {rh:'E4:q E4:q E4:h',lh:'C3+G3:w'},{rh:'E4:q E4:q E4:h',lh:'C3+G3:w'},
    {rh:'E4:q G4:q C4:q D4:q',lh:'C3+G3:w'},{rh:'E4:w',lh:'C3+G3:w'},
    {rh:'F4:q F4:q F4:q F4:q',lh:'D3+G3:w'},{rh:'F4:q E4:q E4:q E4:q',lh:'C3+G3:w'},
    {rh:'E4:q D4:q D4:q E4:q',lh:'D3:w'},{rh:'D4:h G4:h',lh:'G3:w'},
    {rh:'E4:q E4:q E4:h',lh:'C3+G3:w'},{rh:'E4:q E4:q E4:h',lh:'C3+G3:w'},
    {rh:'E4:q G4:q C4:q D4:q',lh:'C3+G3:w'},{rh:'E4:w',lh:'C3+G3:w'},
    {rh:'F4:q F4:q F4:q F4:q',lh:'D3+G3:w'},{rh:'F4:q E4:q E4:q E4:q',lh:'C3+G3:w'},
    {rh:'G4:q G4:q F4:q D4:q',lh:'D3+G3:h G3:h'},{rh:'C4:w',lh:'C3+G3:w'}]),
  harm45:()=>buildXML('Harmonic 4ths & 5ths',0,[
    {rh:'C4+F4:h C4+G4:h',lh:'r:w'},{rh:'r:w',lh:'C3+F3:h C3+G3:h'},
    {rh:'D4+G4:h C4+G4:h',lh:'r:w'},{rh:'r:w',lh:'C3+F3:h C3+G3:h'}]),
  dueling:()=>buildXML('Dueling Harmonics',0,[
    {rh:'C4+E4:q C4+F4:q C4+E4:h',lh:'r:w'},{rh:'r:w',lh:'C3+E3:q C3+F3:q C3+E3:h'},
    {rh:'C4+F4:q C4+G4:q C4+F4:q C4+E4:q',lh:'r:w'},{rh:'r:w',lh:'C3+F3:q C3+G3:q C3+F3:q C3+E3:q'},
    {rh:'E4+G4:q F4+G4:q E4+G4:h',lh:'r:w'},{rh:'r:w',lh:'E3+G3:q F3+G3:q E3+G3:h'},
    {rh:'D4+G4:q C4+G4:q D4+G4:q C4+F4:q',lh:'r:w'},{rh:'r:w',lh:'D3+G3:q C3+G3:q D3+G3:q C3+G3:q'}]),
  merrily:()=>{const C='C3+E3+G3',G7='B2+F3+G3';return buildXML('Merrily We Roll Along',0,[
    {rh:'E4:q D4:q C4:q D4:q',lh:`${C}:w~`},{rh:'E4:q E4:q E4:h',lh:`_${C}:w`},
    {rh:'D4:q D4:q D4:h',lh:`${G7}:w`},{rh:'E4:q G4:q G4:h',lh:`${C}:w`},
    {rh:'E4:q D4:q C4:q D4:q',lh:`${C}:w~`},{rh:'E4:q E4:q E4:h',lh:`_${C}:w`},
    {rh:'D4:q D4:q E4:q D4:q',lh:`${G7}:w`},{rh:'C4:w',lh:`${C}:w`}]);},
  largo:()=>{const C='C3+E3+G3',G7='B2+F3+G3';return buildXML('Largo (Going Home)',0,[
    {rh:'E4:q G4:q G4:h',lh:`${C}:w~`},{rh:'E4:q D4:q C4:h',lh:`_${C}:w`},
    {rh:'D4:q E4:q G4:q E4:q',lh:`${G7}:w~`},{rh:'D4:w',lh:`_${G7}:w`},
    {rh:'E4:q G4:q G4:h',lh:`${C}:w~`},{rh:'E4:q D4:q C4:h',lh:`_${C}:w`},
    {rh:'D4:q E4:q D4:q C4:q',lh:`${G7}:w`},{rh:'C4:w',lh:`${C}:w`}]);},
  rockets:()=>{const C='C3+E3+G3',G7='B2+F3+G3';return buildXML('Rockets',0,[
    {rh:'r:h.',lh:'C3:q E3:q G3:q'},{rh:'C4:q E4:q G4:q',lh:'r:h.'},
    {rh:'F4:q E4:q D4:q',lh:`${G7}:h.`},{rh:'C4:h r:q',lh:`${C}:h r:q`},
    {rh:'r:h.',lh:'C3:q E3:q G3:q'},{rh:'C4:q E4:q G4:q',lh:'r:h.'},
    {rh:'F4:q E4:q D4:q',lh:`${G7}:h.`},{rh:'C4:h.',lh:`${C}:h.`}],3);},
  maryann:()=>{const G7='B3+F4+G4',C='C4+E4+G4';return buildXML('Mary Ann',0,[
    {rh:'r:w',lh:'E3:h G3:h'},{rh:'r:w',lh:'C3:h E3:h'},
    {rh:'r:w',lh:'E3:q D3:q F3:h~'},{rh:`${G7}:q ${G7}:q ${G7}:h`,lh:'_F3:w'},
    {rh:'r:w',lh:'D3:h F3:q F3:q'},{rh:'r:w',lh:'B2:h D3:h'},
    {rh:'r:w',lh:'D3:q C3:q E3:h~'},{rh:`${C}:q ${C}:q ${C}:h`,lh:'_E3:w'},
    {rh:'r:w',lh:'E3:q E3:q G3:q G3:q'},{rh:'r:w',lh:'C3:h E3:q E3:q'},
    {rh:'r:w',lh:'E3:q D3:q F3:h~'},{rh:`${G7}:q ${G7}:q ${G7}:h`,lh:'_F3:w'},
    {rh:'r:w',lh:'D3:h F3:q F3:q'},{rh:'r:w',lh:'B2:h D3:h'},
    {rh:'r:w',lh:'D3:q C3:q C3:h~'},{rh:`${C}:q ${C}:q ${C}:h`,lh:'_C3:w'}]);},
  // p.45 warm-up: LH block chords. F chord keeps the pinky on C (C3+F3+A3)
  warmupcgf:()=>{const C='C3+E3+G3',G7='B2+F3+G3',F='C3+F3+A3';return buildXML('Warm-Up: C, G7 & F',0,[
    {rh:'r:w',lh:`${C}:q ${C}:q ${C}:q ${C}:q`},{rh:'r:w',lh:`${G7}:q ${G7}:q ${G7}:q ${G7}:q`},
    {rh:'r:w',lh:`${C}:q ${C}:q ${C}:q ${C}:q`},{rh:'r:w',lh:`${F}:q ${F}:q ${F}:q ${F}:q`},
    {rh:'r:w',lh:`${C}:w`}]);},
  // p.45 Saints: starts with a 3-count pickup (shown here with a rest on beat 1). The repeat is written out,
  // so the last measure + the pickup join into one full measure in the middle.
  saints:()=>{const C='C3+E3+G3',G7='B2+F3+G3',F='C3+F3+A3';
    const body=[
      {rh:'G4:w~',lh:`r:q ${C}:q ${C}:q ${C}:q`},{rh:'_G4:q C4:q E4:q F4:q',lh:`${C}:q r:q r:h`},
      {rh:'G4:w~',lh:`r:q ${C}:q ${C}:q ${C}:q`},{rh:'_G4:q C4:q E4:q F4:q',lh:`${C}:q r:q r:h`},
      {rh:'G4:h E4:h',lh:`r:q ${C}:q r:q ${C}:q`},{rh:'C4:h E4:h',lh:`r:q ${C}:q r:q ${C}:q`},
      {rh:'D4:w~',lh:`r:q ${G7}:q ${G7}:q ${G7}:q`},{rh:'_D4:q r:q E4:q D4:q',lh:`${G7}:q r:q r:h`},
      {rh:'C4:h C4:h',lh:`r:q ${C}:q r:q ${C}:q`},{rh:'E4:h G4:h',lh:`r:q ${C}:q r:q ${C}:q`},
      {rh:'G4:q F4:h.~',lh:`r:h ${F}:q ${F}:q`},{rh:'_F4:h E4:q F4:q',lh:`${F}:h r:h`},
      {rh:'G4:h E4:h',lh:`r:q ${C}:q r:q ${C}:q`},{rh:'D4:h D4:h',lh:`r:q ${G7}:q r:q ${G7}:q`},
      {rh:'C4:w~',lh:`r:q ${C}:q ${C}:q ${C}:q`}];
    return buildXML('When the Saints Go Marching In',0,[
      {rh:'r:q C4:q E4:q F4:q',lh:'r:w'},...body,
      {rh:'_C4:q C4:q E4:q F4:q',lh:`${C}:q r:q r:h`},...body,
      {rh:'_C4:q r:q r:h',lh:`${C}:q r:q r:h`}]);},
// p13
ode13:()=>buildXML('Ode to Joy (RH)',0,[
  {rh:'E4:q E4:q F4:q G4:q',lh:'r:w'},{rh:'G4:q F4:q E4:q D4:q',lh:'r:w'},
  {rh:'C4:q C4:q D4:q E4:q',lh:'r:w'},{rh:'E4:q D4:q D4:h',lh:'r:w'},
  {rh:'E4:q E4:q F4:q G4:q',lh:'r:w'},{rh:'G4:q F4:q E4:q D4:q',lh:'r:w'},
  {rh:'C4:q C4:q D4:q E4:q',lh:'r:w'},{rh:'D4:q C4:q C4:h',lh:'r:w'}]),
// p17
aura:()=>{const a=[{rh:'r:w',lh:'C3:q F3:q E3:q F3:q'},{rh:'r:w',lh:'G3:q D3:q G3:h'},
  {rh:'r:w',lh:'F3:q E3:q D3:q E3:q'},{rh:'r:w',lh:'F3:w'}];return buildXML('Aura Lee',0,[...a,...a]);},
// p21 (repeat written out)
hatdance:()=>{const a=[{rh:'r:w',lh:'G3:h E3:q r:q'},{rh:'r:w',lh:'G3:h E3:q r:q'},
  {rh:'r:w',lh:'D3:q E3:q F3:q D3:q'},{rh:'r:w',lh:'E3:h C3:q r:q'},
  {rh:'G4:h E4:q r:q',lh:'r:w'},{rh:'G4:h E4:q r:q',lh:'r:w'},
  {rh:'D4:q E4:q F4:q D4:q',lh:'r:w'},{rh:'C4:w',lh:'r:w'}];return buildXML('Mexican Hat Dance',0,[...a,...a]);},
// p24
claire:()=>{const a=[{rh:'C4:q C4:q C4:q D4:q',lh:'r:w'},{rh:'E4:h D4:h',lh:'r:w'},
  {rh:'C4:q E4:q D4:q D4:q',lh:'r:w'},{rh:'C4:w',lh:'r:w'}];return buildXML('Au Claire de la Lune',0,[...a,...a]);},
tisket:()=>buildXML('Tisket, a Tasket',0,[
  {rh:'r:w',lh:'G3:h E3:q F3:q'},{rh:'r:w',lh:'G3:h E3:q F3:q'},
  {rh:'r:w',lh:'G3:q G3:q E3:q F3:q'},{rh:'r:w',lh:'G3:h E3:h'},
  {rh:'r:w',lh:'F3:q F3:q F3:q D3:q'},{rh:'r:w',lh:'F3:q F3:q F3:q D3:q'},
  {rh:'r:w',lh:'G3:q F3:q E3:q D3:q'},{rh:'r:w',lh:'C3:w'}]),
// p28
wenceslas:()=>buildXML('Good King Wenceslas',0,[
  {rh:'F4:q F4:q F4:q G4:q',lh:'r:w'},{rh:'F4:q F4:q C4:h',lh:'r:w'},
  {rh:'D4:q C4:q D4:q E4:q',lh:'r:w'},{rh:'F4:h F4:h',lh:'r:w'},
  {rh:'r:w',lh:'F3:q F3:q F3:q G3:q'},{rh:'r:w',lh:'F3:q F3:q C3:h'},
  {rh:'r:w',lh:'D3:q C3:q D3:q E3:q'},{rh:'r:w',lh:'F3:h F3:h'}]),
// p33
brotherjohn:()=>{const C='C3+E3+G3';return buildXML('Brother John',0,[
  {rh:'C4:q D4:q E4:q C4:q',lh:`${C}:w`},{rh:'C4:q D4:q E4:q C4:q',lh:`${C}:w`},
  {rh:'E4:q F4:q G4:h',lh:`${C}:w`},{rh:'E4:q F4:q G4:h',lh:`${C}:w`},
  {rh:'G4:q F4:q E4:q C4:q',lh:`${C}:w`},{rh:'G4:q F4:q E4:q C4:q',lh:`${C}:w`},
  {rh:'C4:q r:q C4:h',lh:'r:q G3:q r:h'},{rh:'C4:q r:q C4:h',lh:'r:q G3:q r:h'}]);},
// p48 LH only; pickup + repeat written out
burden:()=>{const C='C3+E3+G3',F='C3+F3+A3',G7='B2+F3+G3';
  const body=[{rh:'r:w',lh:`${C}:q ${C}:q ${F}:q ${F}:q`},{rh:'r:w',lh:`${C}:q C3:q E3:q F3:q`},
    {rh:'r:w',lh:`${C}:q ${C}:q ${F}:q ${F}:q`},{rh:'r:w',lh:`${C}:q E3:q F3:q E3:q`},
    {rh:'r:w',lh:`${G7}:w~`},{rh:'r:w',lh:`_${G7}:q F3:q E3:q D3:q`},{rh:'r:w',lh:`C3:q ${C}:q ${F}:q ${F}:q`}];
  return buildXML("I'm Gonna Lay My Burden Down",0,[{rh:'r:w',lh:'r:q C3:q E3:q F3:q'},...body,
    {rh:'r:w',lh:`${C}:q C3:q E3:q F3:q`},...body,{rh:'r:w',lh:`${C}:q r:q r:h`}]);},
// p51 G position; repeat written out
lovesomebody:()=>{const a=[{rh:'G4:q B4:q D5:q D5:q',lh:'r:w'},{rh:'A4:q B4:q C5:h',lh:'C4+D4:q B3+D4:q A3+D4:h'},
  {rh:'G4:q B4:q D5:q D5:q',lh:'r:w'},{rh:'C5:q B4:q A4:h',lh:'A3+D4:q B3+D4:q C4+D4:h'},
  {rh:'G4:q B4:q D5:q D5:q',lh:'r:w'},{rh:'A4:q B4:q C5:h',lh:'C4+D4:q B3+D4:q A3+D4:h'},
  {rh:'B4:q B4:q A4:q A4:q',lh:'r:w'},{rh:'G4:q G4:q G4:h',lh:'B3+D4:q B3+D4:q B3+D4:h'}];return buildXML('Love Somebody!',0,[...a,...a]);},
// p54 — sharps (C#, A#) in G position
moneycant:()=>{const G='G3+D4',G2='B3+D4',D7='C4+D4';
  const A=[{rh:'D5:q D5:q C#5:q D5:q',lh:'r:w'},{rh:'B4:q B4:q B4:h',lh:`${G}:q ${G}:q ${G}:h`},
    {rh:'B4:q B4:q A#4:q B4:q',lh:'r:w'},{rh:'G4:q G4:q G4:h',lh:`${G2}:q ${G2}:q ${G2}:h`}];
  const B=(end)=>[{rh:'G4:q B4:q A4:q G4:q',lh:'r:w'},{rh:'A4:q A4:q A4:h',lh:`${D7}:q ${D7}:q ${D7}:h`},
    {rh:'A4:q C5:q B4:q A4:q',lh:'r:w'},{rh:end,lh:`${G2}:q ${G2}:q ${G2}:h`}];
  return buildXML("Money Can't Buy Ev'rything!",0,[...A,...B('D5:q B4:q G4:h'),...A,...B('G4:q B4:q G4:h')]);},
// p59 3/4; first line repeats
cuckoo:()=>{const G='G3+B3+D4',D7='F#3+C4+D4';const a=[{rh:'D5:h B4:q',lh:`${G}:h.`},{rh:'D5:h B4:q',lh:`${G}:h.`},
  {rh:'A4:q G4:q A4:q',lh:`${D7}:h.`},{rh:'G4:h.',lh:`${G}:h.`}];
  return buildXML('The Cuckoo',0,[...a,...a,
  {rh:'A4:q A4:q B4:q',lh:`${D7}:h.~`},{rh:'C5:h A4:q',lh:`_${D7}:h.`},
  {rh:'B4:q B4:q C5:q',lh:`${G}:h.~`},{rh:'D5:h B4:q',lh:`_${G}:h.`},
  {rh:'D5:h B4:q',lh:`${G}:h.`},{rh:'D5:h B4:q',lh:`${G}:h.`},
  {rh:'A4:q G4:q A4:q',lh:`${D7}:h.`},{rh:'G4:h.',lh:`${G}:h.`}],3);},
// p62
lizajane:()=>{const G='G3+B3+D4',D7='F#3+C4+D4';const l=[{rh:'r:w',lh:'B3:q G3:q A3:q G3:q'},{rh:'r:w',lh:'B3:q D4:q D4:h'},
  {rh:'B4:q B4:h A4:q',lh:`${G}:q ${G}:h ${D7}:q`},{rh:'G4:w',lh:`${G}:w`}];return buildXML('Liza Jane',0,[...l,...l,...l,...l]);},
// p65 3/4, broken chords
browneyes:()=>{const G='G3+B3+D4',D7='F#3+C4+D4',CE='C4+E4',CD='C4+D4',BD='B3+D4';return buildXML('Beautiful Brown Eyes',0,[
  {rh:'B4:q B4:q B4:q',lh:`${G}:h.~`},{rh:'G4:q A4:q B4:q',lh:`_${G}:h.`},
  {rh:'C5:q C5:h~',lh:`G3:q ${CE}:q ${CE}:q`},{rh:'_C5:h.',lh:`G3:q ${CE}:q ${CE}:q`},
  {rh:'B4:q B4:q B4:q',lh:`${G}:h.~`},{rh:'G4:q A4:q B4:q',lh:`_${G}:h.`},
  {rh:'A4:h.',lh:`F#3:q ${CD}:q ${CD}:q`},{rh:'D5:h.',lh:`F#3:q ${CD}:q ${CD}:q`},
  {rh:'B4:q B4:q B4:q',lh:`${G}:h.~`},{rh:'G4:q A4:q B4:q',lh:`_${G}:h.`},
  {rh:'C5:q C5:h~',lh:`G3:q ${CE}:q ${CE}:q`},{rh:'_C5:h.',lh:`G3:q ${CE}:q ${CE}:q`},
  {rh:'D5:q A4:q B4:q',lh:`${D7}:h.~`},{rh:'C5:q B4:q A4:q',lh:`_${D7}:h.`},
  {rh:'G4:h.~',lh:`G3:q ${BD}:q ${BD}:q`},{rh:'_G4:h.',lh:'G3:h.'}],3);},
// p74 Middle C position, 3/4, 1-beat pickup
goodmorning:()=>buildXML('Good Morning to You!',0,[
  {rh:'r:h.',lh:'r:h G3:q'},{rh:'r:h.',lh:'A3:q G3:q C4:q'},
  {rh:'r:q F4+G4:q r:q',lh:'B3:h G3:q'},{rh:'r:q r:q D4:q',lh:'A3:q G3:q r:q'},
  {rh:'r:q E4+G4:q r:q',lh:'C4:h G3:q'},{rh:'G4:q E4:q C4:q',lh:'r:h.'},
  {rh:'r:q r:q F4:q',lh:'B3:q A3:q A3:q'},{rh:'E4:q C4:q D4:q',lh:'G3:h B3:q'},
  {rh:'r:q E4+G4:q r:q',lh:'C4:h r:q'}],3),
// p75
birthday:()=>buildXML('Happy Birthday to You!',0,[
  {rh:'r:h.',lh:'r:h G3:e G3:e'},{rh:'r:h.',lh:'A3:q G3:q C4:q'},
  {rh:'r:q F4+G4:q r:q',lh:'B3:h G3:e G3:e'},{rh:'r:q r:q D4:q',lh:'A3:q G3:q r:q'},
  {rh:'r:q E4+G4:q r:q',lh:'C4:h G3:e G3:e'},{rh:'G4:q E4:q C4:q',lh:'r:h.'},
  {rh:'r:q r:q F4:e F4:e',lh:'B3:q A3:q A3:q'},{rh:'E4:q C4:q D4:q',lh:'G3:h B3:q'},
  {rh:'r:q E4+G4:q r:q',lh:'C4:h r:q'}],3),
// p76 RH only
shoofly:()=>buildXML('Shoo, Fly, Shoo!',0,[
  {rh:'E4:q E4:q C4:q C4:q',lh:'r:w'},{rh:'E4:q E4:q G4:h',lh:'r:w'},
  {rh:'D4:q D4:q B3:q B3:q',lh:'r:w'},{rh:'D4:q D4:q F4:h',lh:'r:w'},
  {rh:'E4:q E4:q C4:q C4:q',lh:'r:w'},{rh:'E4:q E4:q G4:h',lh:'r:w'},
  {rh:'D4:q F4:q E4:q D4:q',lh:'r:w'},{rh:'C4:h C4:h',lh:'r:w'}]),
skiplou:()=>buildXML('Skip to My Lou!',0,[
  {rh:'E4:q E4:q C4:q C4:q',lh:'r:w'},{rh:'E4:q E4:e E4:e G4:h',lh:'r:w'},
  {rh:'D4:q D4:q B3:q B3:q',lh:'r:w'},{rh:'D4:q D4:e D4:e F4:h',lh:'r:w'},
  {rh:'E4:q E4:q C4:q C4:q',lh:'r:w'},{rh:'E4:q E4:e E4:e G4:h',lh:'r:w'},
  {rh:'D4:q E4:e F4:e E4:q D4:q',lh:'r:w'},{rh:'C4:h C4:h',lh:'r:w'}]),
// p77 D.C. al Fine written out
needprayer:()=>{const C='C3+E3+G3',G7='B2+F3+G3',F='C3+F3+A3';
  const A=[{rh:'E4:h. E4:q',lh:`r:q ${C}:q ${C}:q r:q`},{rh:'E4:q D4:q C4:h',lh:`${C}:q ${G7}:q ${C}:h`},
    {rh:'C4:e C4:e C4:e C4:e D4:q D4:q',lh:`${C}:h ${G7}:h`},{rh:'E4:h. E4:q',lh:`${C}:h. r:q`},
    {rh:'E4:h. E4:q',lh:`r:q ${C}:q ${C}:q r:q`},{rh:'E4:q D4:q C4:h',lh:`${C}:q ${G7}:q ${C}:h`},
    {rh:'C4:e C4:e C4:e C4:e E4:q D4:q',lh:`${C}:h ${G7}:h`}];
  const B1=[{rh:'E4:e D#4:e E4:e D4:e E4:e D4:e E4:e D4:e',lh:`${C}:q r:q ${C}:q r:q`},{rh:'E4:q D4:q C4:h',lh:`${C}:q ${G7}:q ${C}:h`},
    {rh:'C4:e C4:e C4:e C4:e D4:q D4:q',lh:`${C}:h ${G7}:h`}];
  const B2=[{rh:'E4:e D#4:e E4:e D4:e E4:e D4:e E4:e D4:e',lh:`${C}:q r:q ${C}:q r:q`},{rh:'E4:q D4:q C4:h',lh:`${C}:q ${G7}:q ${C}:h`},
    {rh:'C4:e C4:e C4:e C4:e E4:q D4:q',lh:`${C}:h ${G7}:h`}];
  return buildXML('Standing in the Need of Prayer',0,[{rh:'r:h. E4:q',lh:'r:w'},...A,
    {rh:'C4:h. E4:e D#4:e',lh:`${C}:q ${F}:q ${C}:q r:q`},...B1,{rh:'E4:h. E4:e D#4:e',lh:`${C}:h. r:q`},...B2,
    {rh:'C4:h. E4:q',lh:`${C}:q ${F}:q ${C}:q r:q`},...A,{rh:'C4:h. r:q',lh:`${C}:q ${F}:q ${C}:q r:q`}]);},
// p82
alouette:()=>{const C='C3+E3+G3',G7='B2+F3+G3';return buildXML('Alouette',0,[
  {rh:'C4:q. D4:e E4:q E4:q',lh:`${C}:w`},{rh:'D4:e C4:e D4:e E4:e C4:q r:q',lh:`${G7}:h ${C}:q G3:q`},
  {rh:'C4:q. D4:e E4:q E4:q',lh:`${C}:w`},{rh:'D4:e C4:e D4:e E4:e C4:h',lh:`${G7}:h ${C}:h`},
  {rh:'r:w',lh:'C3:e D3:e E3:e F3:e G3:e G3:e G3:q'},{rh:'G4:e F4:e E4:e D4:e C4:e C4:e C4:q',lh:'r:w'},
  {rh:'G4:e G4:e G4:q r:h',lh:'r:h G3:e G3:e G3:q'},{rh:'G4:q F4:q E4:q D4:q',lh:'G3:q F3:q E3:q D3:q'},
  {rh:'C4:q. D4:e E4:q E4:q',lh:`${C}:w`},{rh:'D4:e C4:e D4:e E4:e C4:q r:q',lh:`${G7}:h ${C}:q G3:q`},
  {rh:'C4:q. D4:e E4:q G4:q',lh:`${C}:w`},{rh:'D4:e C4:e D4:e E4:e C4:h',lh:`${G7}:h ${C}:h`}]);},
// p84 3/4; first 8 bars repeat
lavender:()=>{const C='C3+E3+G3',F='C3+F3+A3';const a=[
  {rh:'C4:q G4:q G4:q',lh:`${C}:q r:q r:q`},{rh:'C4+G4:q F4:e E4:e D4:e C4:e',lh:`${C}:q r:q r:q`},
  {rh:'C4:q A4:q A4:q',lh:`${F}:q r:q r:q`},{rh:'C4+A4:h.',lh:'C3:q F3+A3:q F3+A3:q'},
  {rh:'C4:q G4:q G4:q',lh:`${C}:q r:q r:q`},{rh:'C4+G4:q F4:e E4:e D4:e C4:e',lh:`${C}:q r:q r:q`},
  {rh:'F4:q E4:q D4:q',lh:'C3+A3:q C3+G3:q C3+F3:q'},{rh:'C4:h.',lh:'C3+E3:q G3:e F3:e E3:e D3:e'}];
  return buildXML("Lavender's Blue",0,[...a,...a,
  {rh:'r:q G4:e F4:e E4:e D4:e',lh:'C3:q r:q r:q'},{rh:'C4:q r:q r:q',lh:'r:q G3:e F3:e E3:e D3:e'},
  {rh:'r:q C4+E4:q C4+E4:q',lh:'C3:q C3+G3:q C3+G3:q'},{rh:'C4+E4:h.',lh:'C3+G3:h.'}],3);},
// p85 changing 2/4 & 4/4; 2nd time both hands 8va
kumbaya:()=>{const a=[
  {b:2,rh:'C4:q E4:q',lh:'r:h'},{b:4,rh:'C4+G4:q. C4+G4:e C4+G4:h',lh:'C3+E3:q. C3+E3:e C3+E3:h'},
  {b:2,rh:'C4+A4:q C4+A4:q',lh:'C3+F3:q C3+F3:q'},{b:4,rh:'C4+G4:w',lh:'C3+E3:w'},
  {b:2,rh:'C4:q E4:q',lh:'r:h'},{b:4,rh:'C4+G4:q. C4+G4:e C4+G4:h',lh:'C3+E3:q. C3+E3:e C3+E3:h'},
  {b:2,rh:'F4:q E4:q',lh:'r:h'},{b:4,rh:'D4:w',lh:'F3+G3:w'},
  {b:2,rh:'C4:q E4:q',lh:'r:h'},{b:4,rh:'C4+G4:q. C4+G4:e C4+G4:h',lh:'C3+E3:q. C3+E3:e C3+E3:h'},
  {b:2,rh:'C4+A4:q C4+A4:q',lh:'C3+F3:q C3+F3:q'},{b:4,rh:'C4+G4:w',lh:'C3+E3:w'},
  {b:2,rh:'F4:h',lh:'C3+A3:h'},{b:4,rh:'E4:q C4:h.',lh:'C3+G3:w'},
  {b:2,rh:'D4:q D4:q',lh:'F3+G3:q F3+G3:q'},{b:4,rh:'C4:w',lh:'E3+G3:w'}];
  return buildXML('Kum-ba-yah!',0,[...a,...a.map(m=>({b:m.b,rh:up8(m.rh),lh:up8(m.lh)}))],2);},
// p88; 2nd time RH 8va
londonbridge:()=>{const C='C3+E3+G3',G7='B2+F3+G3';const a=[
  {rh:'G4:q. A4:e G4:q F4:q',lh:`${C}:w~`},{rh:'E4:q F4:q G4:h',lh:`_${C}:w`},
  {rh:'D4:q E4:q F4:h',lh:`${G7}:w`},{rh:'E4:q F4:q G4:h',lh:`${C}:w`},
  {rh:'G4:q. A4:e G4:q F4:q',lh:`${C}:w~`},{rh:'E4:q F4:q G4:h',lh:`_${C}:w`},
  {rh:'D4:h G4:h',lh:`${G7}:w`},{rh:'E4:q C4:h.',lh:`${C}:w`}];
  return buildXML('London Bridge',0,[...a,...a.map(m=>({rh:up8(m.rh),lh:m.lh}))]);},
// p88; 2-beat pickup, repeat written out
michael:()=>{const body=[
  {rh:'G4:q. E4:e G4:q A4:q',lh:'r:w'},{rh:'G4:h E4:q G4:q',lh:'r:w'},
  {rh:'A4:w',lh:'C3+F3:w'},{rh:'G4:h r:h',lh:'C3+E3:h E3:q G3:q'},
  {rh:'r:w',lh:'G3:q. E3:e F3:q E3:q'},{rh:'r:w',lh:'D3:h C3:q D3:q'},
  {rh:'G4:h F4:h',lh:'E3:h D3:h'}];
  return buildXML('Michael, Row the Boat Ashore',0,[{rh:'r:h C4:q E4:q',lh:'r:w'},...body,
    {rh:'E4:h C4:q E4:q',lh:'C3:h r:h'},...body,{rh:'E4:h r:h',lh:'C3:h r:h'}]);},
// p89 3/4, 1-beat pickup
blowman:()=>{const c='C3:q E3+G3:q E3+G3:q',g='B2:q F3+G3:q F3+G3:q';return buildXML('Blow the Man Down!',0,[
  {rh:'r:h G4:q',lh:'r:h.'},{rh:'G4:q. A4:e G4:q',lh:c},{rh:'E4:q C4:q E4:q',lh:c},{rh:'G4:q. A4:e G4:q',lh:c},
  {rh:'E4:h C4:e E4:e',lh:'C3:q E3+G3:q r:q'},{rh:'G4:h.',lh:c},{rh:'A4:h.',lh:c},
  {rh:'F4:q. E4:e F4:q',lh:g},{rh:'D4:h D4:q',lh:g},{rh:'D4:q D4:q D4:q',lh:g},{rh:'F4:q E4:q D4:q',lh:g},
  {rh:'F4:q E4:q D4:q',lh:g},{rh:'A4:h.',lh:'B2+F3+G3:h.'},{rh:'G4:q G4:q G4:q',lh:g},{rh:'G4:h F4:q',lh:g},
  {rh:'E4:q. D4:e E4:q',lh:g},{rh:'C4:h.',lh:'C3+E3+G3:h.'}],3);},
// p95 Brahms, 3/4, pickup of two eighths
lullaby:()=>{const c='C3:q E3+G3:q r:q',cc='C3:q E3+G3:q E3+G3:q',f='C3:q F3+A3:q r:q',g='B2:q F3+G3:q r:q',gg='B2:q F3+G3:q F3+G3:q';
  return buildXML('Lullaby (Brahms)',0,[
  {rh:'r:h E4:e E4:e',lh:'r:h.'},{rh:'G4:q. E4:e E4:q',lh:c},{rh:'G4:h E4:e G4:e',lh:c},
  {rh:'C5:q B4:q. A4:e',lh:cc},{rh:'A4:q G4:q D4:e E4:e',lh:'D3:q F3+G3:q r:q'},
  {rh:'F4:q D4:q D4:e E4:e',lh:g},{rh:'F4:h D4:e F4:e',lh:g},
  {rh:'B4:e A4:e G4:q B4:q',lh:'D3:q F3+G3:q F3+G3:q'},{rh:'C5:h C4:e C4:e',lh:c},
  {rh:'C5:h A4:e F4:e',lh:f},{rh:'G4:h E4:e C4:e',lh:c},{rh:'F4:q G4:q A4:q',lh:gg},
  {rh:'E4:q G4:q C4:e C4:e',lh:c},{rh:'C5:h A4:e F4:e',lh:f},{rh:'G4:h E4:e C4:e',lh:c},
  {rh:'F4:q E4:q D4:q',lh:gg},{rh:'C4:h r:q',lh:'C3+E3+G3:h r:q'}],3);},
// p103 Handel
joyworld:()=>{const C='C3+E3+G3',G7='B2+F3+G3';return buildXML('Joy to the World',0,[
  {rh:'r:w',lh:'C4:h B3:q. A3:e'},{rh:'r:w',lh:'G3:h. F3:q'},{rh:'r:w',lh:'E3:h D3:h'},
  {rh:'r:h r:q G4:q',lh:'C3:h. r:q'},{rh:'A4:h. A4:q',lh:'F3:h. F3:q'},{rh:'B4:h. B4:q',lh:'F3+G3:h. F3+G3:q'},
  {rh:'C5:h. C5:q',lh:'E3+G3:h. r:q'},{rh:'C5:q B4:q A4:q G4:q',lh:'r:w'},
  {rh:'G4:q. F4:e E4:q r:q',lh:'r:h r:q C4:q'},{rh:'r:w',lh:'C4:q B3:q A3:q G3:q'},
  {rh:'r:h r:q E4:q',lh:'G3:q. F3:e E3:q r:q'},{rh:'E4:q E4:q E4:q E4:e F4:e',lh:`${C}:h. r:q`},
  {rh:'G4:h. F4:e E4:e',lh:`${C}:q ${C}:q ${C}:q r:q`},{rh:'D4:q D4:q D4:q D4:e E4:e',lh:`${G7}:h. r:q`},
  {rh:'F4:h. E4:e D4:e',lh:`${G7}:q ${G7}:q ${G7}:q r:q`},{rh:'C4:q C5:h A4:q',lh:`${C}:h. r:q`},
  {rh:'G4:q. F4:e E4:q F4:q',lh:`${C}:h. F3:q`},{rh:'E4:h D4:h',lh:`G3:h ${G7}:h`},{rh:'C4:w',lh:`${C}:w`}]);},
// p105 3/4, LH root-position triads
cockles:()=>{const C='C3+E3+G3',G='G3+B3+D4';return buildXML('Cockles and Mussels',0,[
  {rh:'r:h r:q',lh:'r:h G3:q'},
  {rh:'C4:q. C4:e C4:q',lh:`${C}:h.~`},{rh:'C4:q E4:q C4:q',lh:`_${C}:h r:q`},
  {rh:'D4:q. D4:e D4:q',lh:`${G}:h.~`},{rh:'D4:q F4:q D4:q',lh:`_${G}:h r:q`},
  {rh:'E4:q. F4:e G4:q',lh:`${C}:h.~`},{rh:'G4:q F4:q E4:q',lh:`_${C}:h.`},
  {rh:'E4:q D4:q D4:q',lh:`${G}:h.`},{rh:'D4:h r:q',lh:'G3+B3:h G3:q'},
  {rh:'C4:q. C4:e C4:q',lh:`${C}:h.~`},{rh:'C4:q E4:q C4:q',lh:`_${C}:h r:q`},
  {rh:'D4:q. D4:e D4:q',lh:`${G}:h.~`},{rh:'D4:q F4:q E4:e D4:e',lh:`_${G}:h r:q`},
  {rh:'G4:q E4:q C4:q',lh:`${C}:h.~`},{rh:'G4:q E4:q C4:q',lh:`_${C}:h.`},
  {rh:'D4:q. C4:e D4:q',lh:'G3+B3:h B3+D4:q'},{rh:'C4:h r:q',lh:`r:q ${C}:q r:q`}],3);},
// pp110-111 3/4, broken-chord LH
oldsmoky:()=>{const I='C3:q E3:q G3:q',IV='C3:q F3:q A3:q',V='B2:q F3:q G3:q',R='r:h.';return buildXML('On Top of Old Smoky',0,[
  {rh:'r:h C4:q',lh:R},{rh:'C4:q E4:q G4:q',lh:R},{rh:'C5:h.',lh:IV},{rh:'A4:h.~',lh:IV},{rh:'_A4:h F4:q',lh:IV},
  {rh:'F4:q G4:q A4:q',lh:R},{rh:'G4:h.~',lh:I},{rh:'_G4:h.~',lh:I},{rh:'_G4:h C4:q',lh:I},
  {rh:'C4:q E4:q G4:q',lh:R},{rh:'G4:h.',lh:V},{rh:'D4:h.~',lh:V},{rh:'_D4:h D4:e E4:e',lh:V},
  {rh:'F4:q E4:q D4:q',lh:R},{rh:'C4:h.~',lh:I},{rh:'_C4:h.~',lh:I},{rh:'_C4:h C4:q',lh:I},
  {rh:'C4:q E4:q G4:q',lh:R},{rh:'C5:h.',lh:IV},{rh:'A4:h.~',lh:IV},{rh:'_A4:h F4:q',lh:IV},
  {rh:'F4:q G4:q A4:q',lh:R},{rh:'G4:h.~',lh:I},{rh:'_G4:h.~',lh:I},{rh:'_G4:h C4:q',lh:I},
  {rh:'C4:q E4:q G4:q',lh:R},{rh:'G4:h.',lh:V},{rh:'D4:h.~',lh:V},{rh:'_D4:h D4:e E4:e',lh:V},
  {rh:'F4:q E4:q D4:q',lh:R},{rh:'C4:h.~',lh:I},{rh:'_C4:h.',lh:I},{rh:'C4:q E4:q G4:q',lh:'C3:h.~'},
  {rh:'C5:h r:q',lh:'_C3:h r:q'}],3);},
// p113 Offenbach, key of G
cancan:()=>{const g='G3:q B3+D4:q B3+D4:q B3+D4:q',d='F#3:q C4+D4:q C4+D4:q C4+D4:q',G='G3+B3+D4',D7='F#3+C4+D4';
  const a=[{rh:'G4:w',lh:g},{rh:'A4:q C5:q B4:q A4:q',lh:d},{rh:'D5:h D5:h',lh:g},{rh:'D5:q E5:q B4:q C5:q',lh:g}];
  return buildXML('The Can-Can',1,[...a,{rh:'A4:h A4:h',lh:d},{rh:'A4:q C5:q B4:q A4:q',lh:d},
  {rh:'G4:q G5:q F#5:q E5:q',lh:`${G}:q r:q r:h`},{rh:'D5:q C5:q B4:q A4:q',lh:'r:w'},...a,
  {rh:'A4:h A4:h',lh:d},{rh:'A4:q C5:q B4:q A4:q',lh:d},
  {rh:'G4:q D5:q A4:q B4:q',lh:`${G}:q r:q ${D7}:q r:q`},{rh:'G4:q r:q G4:q r:q',lh:`${G}:q r:q ${G}:q r:q`}]);},
// p115 key of G; repeat + D.C. al Fine written out
marines:()=>{const G='G2+B2+D3',C='G2+C3+E3',D7='F#2+C3+D3',G3q=`${G}:q ${G}:q ${G}:q r:q`;
  const A=[{rh:'D5:q D5:q D5:q D5:q',lh:`${G}:h ${D7}:h`},{rh:'D5:q. G5:e D5:q B4:e C5:e',lh:`${G}:h. r:q`},
    {rh:'D5:q D5:q C5:e A4:q.',lh:`${G}:h ${D7}:h`}];
  const B=[{rh:'E5:q C5:q E5:q C5:q',lh:`${C}:h ${C}:h`},{rh:'B4:q. C5:e B4:q G5:e F#5:e',lh:`${G}:h. r:q`},
    {rh:'E5:q C5:q E5:e G5:q.',lh:`${C}:h ${C}:h`}];
  return buildXML("The Marines' Hymn",1,[{rh:'r:h. G4:e B4:e',lh:'r:w'},...A,{rh:'G4:h. G4:e B4:e',lh:G3q},...A,
    {rh:'G4:h. G5:e F#5:e',lh:G3q},...B,{rh:'D5:h. G4:e B4:e',lh:G3q},...A,{rh:'G4:h. r:q',lh:G3q}]);},
// p119 key of F; repeat written out
brownjug:()=>{const F='F2+C3',Bb='Bb2+D3',e='Bb4+E5',d='Bb4+D5',desc='C3:q Bb2:q A2:q G2:q';
  const s1=[{rh:'A4:q C5:q A4+C5:q. C5:e',lh:`${F}:w`},{rh:'Bb4:q D5:q Bb4+D5:q. D5:e',lh:`${Bb}:w`},
    {rh:`${e}:q ${e}:q ${d}:q ${e}:q`,lh:desc},{rh:'A4+F5:q Bb4+G5:q C5+A5:h',lh:`F2:q r:q ${F}:h`},
    {rh:'A4:q C5:q A4+C5:q. C5:e',lh:`${F}:w`},{rh:'Bb4:q D5:q Bb4+D5:q. D5:e',lh:`${Bb}:w`},
    {rh:`${e}:q ${e}:q ${d}:q ${e}:q`,lh:desc},{rh:'Bb4+G5:q A4+F5:q A4+F5:q. r:e',lh:`F2:q r:q ${F}:q. r:e`}];
  const s2=[{rh:'A5:q F5:q C5:h',lh:`${F}:w`},{rh:'Bb4:q D5:q Bb4+D5:h',lh:`${Bb}:w`},
    {rh:`${e}:e ${e}:e ${e}:q ${d}:q ${e}:q`,lh:desc},{rh:'A4+F5:q Bb4+G5:q C5+A5:h',lh:`F2:q r:q ${F}:h`},
    {rh:'A5:q F5:q C5:h',lh:`${F}:w`},{rh:'Bb4:q D5:q Bb4+D5:h',lh:`${Bb}:w`},
    {rh:`${e}:e ${e}:e ${e}:q ${d}:q ${e}:q`,lh:desc}];
  return buildXML('Little Brown Jug',-1,[{rh:'r:h. r:e C5:e',lh:'r:w'},...s1,...s2,
    {rh:'Bb4+G5:q A4+F5:q A4+F5:q. C5:e',lh:`F2:q r:q ${F}:q. r:e`},...s1,...s2,
    {rh:'Bb4+G5:q A4+F5:q A4+F5:q. r:e',lh:`F2:q r:q ${F}:q. r:e`}]);},
// p123 key of F, 1-beat pickup
auldlang:()=>{const F='F3+A3+C4',C7='C3+Bb3+C4',Bb='F3+Bb3+D4',C7b='E3+Bb3+C4';return buildXML('Auld Lang Syne',-1,[
  {rh:'r:h. C4:q',lh:'r:w'},
  {rh:'F4:q. F4:e F4:q A4:q',lh:`${F}:w`},{rh:'G4:q. F4:e G4:q A4:q',lh:`${C7}:w`},
  {rh:'F4:q. F4:e A4:q C5:q',lh:`${F}:h F3:q A3:q`},{rh:'D5:h. D5:q',lh:`${Bb}:h. r:q`},
  {rh:'C5:q. A4:e A4:q F4:q',lh:`${F}:w`},{rh:'G4:q. F4:e G4:q A4:e G4:e',lh:`${C7}:h. r:q`},
  {rh:'D4+F4:q. D4:e D4:q C4:q',lh:'F3+Bb3:h E3+Bb3:h'},{rh:'F4:h. D5:q',lh:`${F}:h. r:q`},
  {rh:'C5:q. A4:e A4:q F4:q',lh:`${F}:h ${F}:h`},{rh:'G4:q. F4:e G4:q D5:q',lh:`${C7b}:h ${C7b}:h`},
  {rh:'C5:q. A4:e A4:q C5:q',lh:`${F}:h F3:q A3:q`},{rh:'D5:h. D5:q',lh:`${Bb}:h. r:q`},
  {rh:'C5:q. A4:e A4:q F4:q',lh:`${F}:w`},{rh:'G4:q. F4:e G4:q A4:e G4:e',lh:`${C7}:w`},
  {rh:'D4+F4:q. D4:e D4:q C4:q',lh:'F3+Bb3:h E3+Bb3:h'},{rh:'F4:h. r:q',lh:`${F}:q C3:q F2:q r:q`}]);},
// pp124-125 di Capua, key of F; repeat with 1st/2nd endings written out
solemio:()=>{const f='F3:q. A3+C4:e A3+C4:q A3+C4:q',F1='F3+A3+C4:q r:q r:h',c='E3:q. Bb3+C4:e Bb3+C4:q Bb3+C4:q',C1='E3+Bb3+C4:q r:q r:h';
  const A=[{rh:'A4+C5:h A4+C5:h~',lh:f},{rh:'_A4+C5:q C5+E5:q C5+E5:q Bb4+D5:q',lh:F1},
    {rh:'G4+Bb4:w~',lh:c},{rh:'_G4+Bb4:q C5+E5:q C5+E5:q Bb4+D5:q',lh:C1},
    {rh:'E4+G4:h E4+G4:h~',lh:c},{rh:'_E4+G4:q C4+E4:q D4+F4:q E4+G4:q',lh:C1},
    {rh:'A4+C5:w~',lh:f},{rh:'_A4+C5:h. E5:q',lh:f},
    {rh:'Bb4+Db5:w~',lh:'F3:q. Bb3+Db4:e Bb3+Db4:q Bb3+Db4:q'},{rh:'_Bb4+Db5:q Bb4:q Db5+F5:q. Bb4+Db5:e',lh:'F3+Bb3+Db4:w'},
    {rh:'A4+C5:h A4+C5:h~',lh:f},{rh:'_A4+C5:q A4:q G4:q F4:q',lh:F1}];
  return buildXML('O Sole Mio!',-1,[{rh:'A4+C5+F5:q A4+C5+F5:q A4+E5:q r:q',lh:'r:w'},...A,
    {rh:'C5:w~',lh:c},{rh:'_C5:q A4:q G4:q. F4:e',lh:C1},{rh:'F4:w~',lh:f},{rh:'_F4:q r:q r:h',lh:F1},...A,
    {rh:'C5:w~',lh:c},{rh:'_C5:q C5:q Bb4+G5:q. F5:e',lh:'E3:q Bb3+C4:q E3+Bb3+C4:q. r:e'},
    {rh:'A4+C5+F5:w~',lh:'F3:q. A3+C4:e A3+C4:q C3:q'},{rh:'_A4+C5+F5:q r:q r:h',lh:'F2:q r:q r:h'}]);},
// p127 A minor; repeat with endings written out
jericho:()=>{const ce='C4+E4',bd='B3+D4',A5='A2+E3',run='A2:q E3:e F3:e E3:e D3:e C3:e B2:e',sc='A3:e G#3:e A3:e B3:e C4:e B3:e C4:e D4:e';
  const A=[{rh:sc,lh:`${A5}:w`},{rh:`${ce}:e ${ce}:e r:e ${ce}:e~ _${ce}:h`,lh:`${A5}:w`},
    {rh:`${bd}:e ${bd}:e r:e ${bd}:e~ _${bd}:h`,lh:'E2+E3:w'},{rh:`${ce}:e ${ce}:e r:e ${ce}:e~ _${ce}:e D4:e C4:e B3:e`,lh:`${A5}:h. r:q`},
    {rh:sc,lh:`${A5}:w`},{rh:`${ce}:e ${ce}:e r:e ${ce}:e~ _${ce}:q C4:e D4:e`,lh:`${A5}:h. r:q`}];
  return buildXML('Jericho',0,[...A,{rh:'E4:q D4:q C4:q B3:q',lh:'r:q E2:q F#2:q G#2:q'},{rh:'A3:h. r:q',lh:run},...A,
    {rh:'E4:h D4:h',lh:'r:q E2:q r:q E2:q'},{rh:'C4:h B3:h',lh:'r:q F#2:q r:q G#2:q'},{rh:'A3:w~',lh:run},
    {rh:'_A3:q E4:q C4+A4:q r:q',lh:'A2:q E3:q A2:q r:q'}]);},
// pp130-131 A minor, 3/4, 1-beat pickup
greensleeves:()=>{const Am='E3+A3+C4',G='D3+G3+B3',E='E3+G#3+B3',C='G3+C4+E4';
  const M=(rh,lh)=>({rh,lh});
  const pair=(r1,r2,c,end)=>[M(r1,`${c}:h.~`),M(r2,end||`_${c}:h.`)];
  const ending=[M('C5:q. B4:e A4:q',`${Am}:h.`),M('G#4:q. F#4:e G#4:q',`${E}:h.`),M('E4+A4:h.','A3+C4:h.'),M('E4+A4:h.','A3+C4:h.')];
  return buildXML('Greensleeves',0,[M('r:h A4:q','r:h.'),
    ...pair('C5:h D5:q','E5:q. F#5:e E5:q',Am),...pair('D5:h B4:q','G4:q. A4:e B4:q',G),
    ...pair('C5:h A4:q','A4:q. G#4:e A4:q',Am),...pair('B4:h G#4:q','E4:h A4:q',E,`_${E}:h r:q`),
    ...pair('C5:h D5:q','E5:q. F#5:e E5:q',Am),...pair('D5:h B4:q','G4:q. A4:e B4:q',G),...ending,
    ...pair('G5:h.','G5:q. F#5:e E5:q',C),...pair('D5:h B4:q','G4:q. A4:e B4:q',G),
    ...pair('C5:h A4:q','A4:q. G#4:e A4:q',Am),...pair('B4:h G#4:q','E4:h r:q',E,`_${E}:h r:q`),
    ...pair('G5:h.','G5:q. F#5:e E5:q',C),...pair('D5:h B4:q','G4:q. A4:e B4:q',G),...ending],3);},
// p133 A minor, 1-beat pickup
godownmoses:()=>{const Am='A3+C4+E4',X='B3+D4+E4',E7='G#3+D4+E4';
  const v=[{rh:'C5:q C5:q B4:q B4:q',lh:`${Am}:h ${X}:h`},{rh:'C5:q C5:q A4:h',lh:`${Am}:h ${X}:h`},
    {rh:'E4:q E4:q G#4:q G#4:q',lh:'E3:q D3:q C3:q B2:q'}];
  return buildXML('Go Down, Moses',0,[{rh:'r:h. E4:q',lh:'r:w'},...v,{rh:'C4+A4:h. E4:q',lh:'A2+E3:h. r:q'},
    ...v,{rh:'C4+A4:h. r:q',lh:'A2+E3:h. r:q'},
    {rh:'A4:q A4:h.',lh:`${Am}:q ${Am}:h.`},{rh:'D5:q D5:h.',lh:'F3+A3+D4:q F3+A3+D4:h.'},
    {rh:'E5:h E5:q. D5:e',lh:`${Am}:h ${E7}:h`},{rh:'E5:q D5:q C5:e A4:q.',lh:`${E7}:h ${Am}:h`},
    {rh:'C5:q A4:h.',lh:`${Am}:w`},{rh:'C5:q A4:h.',lh:'F3+A3+C4:w'},
    {rh:'E4:q E4:q G#4:q G#4:q',lh:'E3:q D3:q C3:q B2:q'},{rh:'C4+A4:h. r:q',lh:'A2+E3:h. r:q'}]);},
// p135 D minor, 3/4; 2nd time 8va
scarborough:()=>{const d='D3:q F3:q A3:q',c='C3:q E3:q G3:q';const a=[
  {rh:'D4:h D4:q',lh:d},{rh:'A4:h A4:q',lh:d},{rh:'E4:q. F4:e E4:q',lh:c},{rh:'D4:h.~',lh:d},
  {rh:'_D4:q A4:q C5:q',lh:d},{rh:'D5:h C5:q',lh:d},{rh:'A4:q B4:q G4:q',lh:'D3:q G3:q B3:q'},{rh:'A4:h.~',lh:d},
  {rh:'_A4:h D5:q',lh:d},{rh:'D5:h D5:q',lh:d},{rh:'C5:h A4:q',lh:'C3:q F3:q A3:q'},{rh:'A4:q G4:q F4:q',lh:'F3:q E3:q D3:q'},
  {rh:'E4:h.~',lh:c},{rh:'_E4:h.',lh:c},{rh:'D4:h A4:q',lh:d},{rh:'G4:h F4:q',lh:c},{rh:'E4:q D4:q C4:q',lh:c},
  {rh:'D4:h.~',lh:d},{rh:'_D4:h.',lh:d}];
  return buildXML('Scarborough Fair',-1,[{rh:'r:h.',lh:d},{rh:'r:h.',lh:d},...a,...a.map(m=>({rh:up8(m.rh),lh:m.lh})),
    {rh:'F5+D6:h.~',lh:d},{rh:'_F5+D6:h.',lh:'D3:h.'}],3);},
// pp136-137 D minor, 3/4, 2-beat pickup
raisins:()=>{const d='D3:q F3:q A3:q',g='D3:q G3:q Bb3:q',a='C#3:q G3:q A3:q';return buildXML('Raisins and Almonds',-1,[
  {rh:'r:q D4:q F4:q',lh:'r:h.'},
  {rh:'A4:q A4:q A4:q',lh:d},{rh:'A4:q. G4:e F4:e G4:e',lh:d},{rh:'A4:h.~',lh:d},{rh:'_A4:q D4:q F4:q',lh:d},
  {rh:'A4:q A4:q A4:q',lh:d},{rh:'A4:q. G4:e F4:e G4:e',lh:d},{rh:'A4:h.~',lh:d},{rh:'_A4:h A4:q',lh:d},
  {rh:'E4:h F4:q',lh:a},{rh:'G4:q F4:q E4:q',lh:a},{rh:'F4:q D4:h~',lh:d},{rh:'_D4:h.',lh:d},
  {rh:'Bb4:h Bb4:q',lh:g},{rh:'Bb4:q C#5:q D5:q',lh:g},{rh:'A4:h.~',lh:d},{rh:'_A4:h.',lh:d},
  {rh:'E4:h F4:q',lh:a},{rh:'G4:q F4:q E4:q',lh:a},{rh:'F4:q D4:h~',lh:d},{rh:'_D4:h.',lh:d},
  {rh:'A4:h A4:q',lh:a},{rh:'G4+C#5:q Bb4:q A4:q',lh:a},{rh:'F4+D5:h.~',lh:d},{rh:'_F4+D5:h.',lh:d},
  {rh:'A5:h A5:q',lh:a},{rh:'G5+C#6:q Bb5:q A5:q',lh:a},{rh:'F5+D6:h.~',lh:d},{rh:'_F5+D6:q r:h',lh:'D4:q r:h'}],3);},
// pp138-139 G -> C -> F major (written with accidentals, no key signature)
wholeworld:()=>{const x4=c=>`${c}:q ${c}:q ${c}:q ${c}:q`,syn=(a,b,c)=>`${a}:e ${b}:q ${a}:e~ _${a}:e ${a}:e ${a}:e ${c}:e`;
  const G='G2+B2+D3',D7='A2+C3+D3',C='C3+E3+G3',G7='B2+F3+G3',F='F3+A3+C4',C7='E3+Bb3+C4',Bb='F3+Bb3+D4';
  return buildXML("He's Got the Whole World in His Hands",0,[
  {rh:'r:h r:e D5:e D5:e B4:e',lh:'r:w'},
  {rh:'D5:h B4:e G4:e~ _G4:q',lh:x4(G)},{rh:syn('D5','E5','B4'),lh:x4(G)},
  {rh:'C5:q C5:q A4:e F#4:e~ _F#4:q',lh:x4(D7)},{rh:syn('D5','E5','B4'),lh:x4(D7)},
  {rh:'D5:h B4:e G4:e~ _G4:q',lh:x4(G)},{rh:syn('D5','E5','B4'),lh:x4(G)},
  {rh:'D5:q D5:q C5:e A4:e~ _A4:q',lh:x4(D7)},{rh:'G4:h r:e G4:e G4:e E4:e',lh:`${G}:e G2+C3+E3:q ${G}:e r:e r:e r:q`},
  {rh:'G4:h E4:e C4:e~ _C4:q',lh:x4(C)},{rh:syn('G4','A4','E4'),lh:x4(C)},
  {rh:'F4:q F4:q D4:e B3:e~ _B3:q',lh:x4(G7)},{rh:syn('G4','A4','E4'),lh:x4(G7)},
  {rh:'G4:h E4:e C4:e~ _C4:q',lh:x4(C)},{rh:syn('G4','A4','E4'),lh:x4(C)},
  {rh:'G4:q G4:q F4:e D4:e~ _D4:q',lh:x4(G7)},{rh:'C4:h r:e C5:e C5:e A4:e',lh:`${C}:e C3+F3+A3:q ${C}:e r:e r:e r:q`},
  {rh:'C5:h A4:e F4:e~ _F4:q',lh:x4(F)},{rh:syn('C5','D5','A4'),lh:x4(F)},
  {rh:'Bb4:q Bb4:q G4:e E4:e~ _E4:q',lh:x4(C7)},{rh:syn('C5','D5','A4'),lh:x4(C7)},
  {rh:'C5:h A4:e F4:e~ _F4:q',lh:x4(F)},{rh:syn('C5','D5','A4'),lh:x4(F)},
  {rh:'C5:q C5:q D5:e E5:e~ _E5:q',lh:x4(C7)},{rh:'A4+F5:h Bb4+F5:h',lh:`${F}:h ${Bb}:h`},{rh:'A4+F5:h r:h',lh:`${F}:h r:h`}]);},
// pp140-141 Joplin; repeat with 1st/2nd endings written out
entertainer:()=>{const C='C3+E3+G3',G7='G2+F3+G3',lA='C3:q E3+G3:q C3:q E3+Bb3:q',lB='C3:q F3+A3:q E3+G3:q r:q';
  const th='E4:e C5:q E4:e C5:q E4:e C5:e~',run='E5:e C5:e D5:e E5:e~ _E5:e B4:e D5:q';
  const body=[{rh:th,lh:lA},{rh:'_C5:h C5:e C5:e D5:e D#5:e',lh:lB},{rh:run,lh:`${C}:q r:q ${G7}:q r:q`},
    {rh:'C5:h. D4:e D#4:e',lh:'C3:q E3+G3:q E3+G3:q r:q'},{rh:th,lh:lA},{rh:'_C5:h. A4:e G4:e',lh:lB},
    {rh:'F#4:e A4:e C5:e E5:e~ _E5:e D5:e C5:e A4:e',lh:'D3:q F#3+A3:q D3:q F3+A3:q'},
    {rh:'F4+D5:h. D4:e D#4:e',lh:'G3:q G2:q A2:q B2:q'},{rh:th,lh:lA},{rh:'_C5:h C5:e C5:e D5:e D#5:e',lh:lB},
    {rh:run,lh:`${C}:q r:q ${G7}:q r:q`},{rh:'C5:h. C5:e D5:e',lh:'C3:q E3+G3:q E3+G3:q r:q'},
    {rh:'E5:e C5:e D5:e E5:e~ _E5:e C5:e D5:e C5:e',lh:'C4:h Bb3+C4:h'},{rh:'E5:e C5:e D5:e E5:e~ _E5:e C5:e D5:e C5:e',lh:'A3+C4:h Ab3+C4:h'},
    {rh:run,lh:`G3+C4:q r:q ${G7}:q r:q`}];
  return buildXML('The Entertainer',0,[
    {rh:'D6:e E6:e C6:e A5:e~ _A5:e B5:e G5:q',lh:'r:w'},{rh:'D5:e E5:e C5:e A4:e~ _A4:e B4:e G4:q',lh:'r:w'},
    {rh:'D4:e E4:e C4:e A3:e~ _A3:e B3:e r:q',lh:'r:h r:q A3:e Ab3:e'},{rh:'r:h B3+F4+G4:q D4:e D#4:e',lh:'G3:q r:q G2:q r:q'},
    ...body,{rh:'C5:h. D4:e D#4:e',lh:`${C}:q G2:q A2:q B2:q`},...body,{rh:'C5:h. r:q',lh:`${C}:q G2:q C2:q r:q`}]);},
// pp142-143 eighth-note triplets (:t); last 4 bars repeat, 2nd time RH 8vb
amazinggrace:()=>{const C='C3:q E3+G3:q r:q',C7='C3:q E3+Bb3:q r:q',F='F3:q A3+C4:q r:q',D='D3:q F#3+C4:q r:q',G='G3:q B3+D4:q E3:t D3:t B2:t',
  G7='G2:q F3+B3:q r:q',Am='A2:q C3+E3:q r:q',G7b='G2:q D3+F3:q r:q';
  const tail=[{rh:'A4+C5:h E5+G5:t D5:t C5:t',lh:Am},{rh:'E5+G5:h D5:t E5:t D5:t',lh:G7b},{rh:'C5+E5:h.~',lh:'C3:q E3+G3:q A3:t G3:t E3:t'}];
  const dn=a=>a.map(m=>({rh:dn8(m.rh),lh:m.lh}));
  return buildXML('Amazing Grace',0,[{rh:'r:h G4:e A4:e',lh:'r:h.'},
  {rh:'E4+C5:h E5:t D5:t C5:t',lh:C},{rh:'G4+E5:h D5:t E5:t D5:t',lh:C7},{rh:'A4+C5:h A4:t C5:t A4:t',lh:F},
  {rh:'E4+G4:h G4:t A4:t G4:t',lh:C},{rh:'E4+C5:h E5:t D5:t C5:t',lh:C},{rh:'F#4+E5:h D5:t E5:t F#5:t',lh:D},
  {rh:'B4+G5:h.~',lh:G},{rh:'_B4+G5:h D5:t E5:t F5:t',lh:G7},{rh:'E5+G5:h E5:t G5:t E5:t',lh:C},
  {rh:'C5:h D5:t C5:t Bb4:t',lh:C7},{rh:'F4+A4:q. F4:e A4:t C5:t A4:t',lh:F},
  {rh:'E4+G4:h G4:t A4:t G4:t',lh:C},{rh:'E4+C5:h E5:t D5:t C5:t',lh:Am},{rh:'G4+E5:h D5:t E5:t D5:t',lh:G7b},
  {rh:'E4+C5:h A4:t G4:t E4:t',lh:C},{rh:'G4:h G4:t A4:t G4:t',lh:G7b},
  {rh:'C5+E5:h E5+G5:t D5:t C5:t',lh:C},{rh:'E5+G5:h D5:t E5:t D5:t',lh:C7},{rh:'A4+C5:h A4:t C5:t A4:t',lh:F},
  {rh:'E4+G4:h G4:t A4:t G4:t',lh:C},{rh:'C5+E5:h E5+G5:t D5:t C5:t',lh:C},{rh:'E5:h D5:t E5:t F#5:t',lh:D},
  {rh:'B4+G5:h.~',lh:G},{rh:'_B4+G5:h D5:t E5:t F5:t',lh:G7},{rh:'E5+G5:h E5:t G5:t E5:t',lh:C},
  {rh:'C5:h D5:t C5:t Bb4:t',lh:C7},{rh:'F4+A4:q. F4:e A4:t C5:t A4:t',lh:F},
  {rh:'E4+G4:h G4:t A4:t G4:t',lh:'C3:q E3+G3:q r:q'},...tail,{rh:'_C5+E5:h G3:t A3:t G3:t',lh:'C3:q E3+G3:q r:q'},
  ...dn(tail),{rh:'_C4+E4:h r:q',lh:'C3:q E3+G3:q r:q'}],3);},
// p45 then p47 (the book's suggestion): melody in RH, then in LH
saintsboth:()=>{const C='C3+E3+G3',G7='B2+F3+G3',F='C3+F3+A3',c='C4+E4+G4',g='B3+F4+G4',f='C4+F4+A4';
  const rh45=[
    {rh:'G4:w~',lh:`r:q ${C}:q ${C}:q ${C}:q`},{rh:'_G4:q C4:q E4:q F4:q',lh:`${C}:q r:q r:h`},
    {rh:'G4:w~',lh:`r:q ${C}:q ${C}:q ${C}:q`},{rh:'_G4:q C4:q E4:q F4:q',lh:`${C}:q r:q r:h`},
    {rh:'G4:h E4:h',lh:`r:q ${C}:q r:q ${C}:q`},{rh:'C4:h E4:h',lh:`r:q ${C}:q r:q ${C}:q`},
    {rh:'D4:w~',lh:`r:q ${G7}:q ${G7}:q ${G7}:q`},{rh:'_D4:q r:q E4:q D4:q',lh:`${G7}:q r:q r:h`},
    {rh:'C4:h C4:h',lh:`r:q ${C}:q r:q ${C}:q`},{rh:'E4:h G4:h',lh:`r:q ${C}:q r:q ${C}:q`},
    {rh:'G4:q F4:h.~',lh:`r:h ${F}:q ${F}:q`},{rh:'_F4:h E4:q F4:q',lh:`${F}:h r:h`},
    {rh:'G4:h E4:h',lh:`r:q ${C}:q r:q ${C}:q`},{rh:'D4:h D4:h',lh:`r:q ${G7}:q r:q ${G7}:q`},
    {rh:'C4:w~',lh:`r:q ${C}:q ${C}:q ${C}:q`}];
  const lh47=[
    {rh:`r:q ${c}:q ${c}:q ${c}:q`,lh:'G3:w~'},{rh:`${c}:q r:q r:h`,lh:'_G3:q C3:q E3:q F3:q'},
    {rh:`r:q ${c}:q ${c}:q ${c}:q`,lh:'G3:w~'},{rh:`${c}:q r:q r:h`,lh:'_G3:q C3:q E3:q F3:q'},
    {rh:`r:q ${c}:q r:q ${c}:q`,lh:'G3:h E3:h'},{rh:`r:q ${c}:q r:q ${c}:q`,lh:'C3:h E3:h'},
    {rh:`r:q ${g}:q ${g}:q ${g}:q`,lh:'D3:w~'},{rh:`${g}:q r:q r:h`,lh:'_D3:q r:q E3:q D3:q'},
    {rh:`r:q ${c}:q r:q ${c}:q`,lh:'C3:h C3:h'},{rh:`r:q ${c}:q r:q ${c}:q`,lh:'E3:h G3:h'},
    {rh:`r:h ${f}:q ${f}:q`,lh:'G3:q F3:h.~'},{rh:`${f}:h r:h`,lh:'_F3:h E3:q F3:q'},
    {rh:`r:q ${c}:q r:q ${c}:q`,lh:'G3:h E3:h'},{rh:`r:q ${g}:q r:q ${g}:q`,lh:'D3:h D3:h'},
    {rh:`r:q ${c}:q ${c}:q ${c}:q`,lh:'C3:w~'}];
  return buildXML('When the Saints – RH then LH melody',0,[{rh:'r:q C4:q E4:q F4:q',lh:'r:w'},...rh45,
    {rh:'_C4:q r:q r:h',lh:`${C}:q C3:q E3:q F3:q`},...lh47,{rh:`${c}:q r:q r:h`,lh:'_C3:q r:q r:h'}]);},
  ode:()=>buildXML('Ode to Joy',0,[
    {rh:'E4:q E4:q F4:q G4:q',lh:'C3:w'},{rh:'G4:q F4:q E4:q D4:q',lh:'G2:w'},
    {rh:'C4:q C4:q D4:q E4:q',lh:'C3:w'},{rh:'E4:q. D4:e D4:h',lh:'G2:h G2:h'},
    {rh:'E4:q E4:q F4:q G4:q',lh:'C3:w'},{rh:'G4:q F4:q E4:q D4:q',lh:'G2:w'},
    {rh:'C4:q C4:q D4:q E4:q',lh:'C3:h G2:h'},{rh:'D4:q. C4:e C4:h',lh:'C3:w'}]),
  chords:()=>buildXML('Chords I–IV–V–I',0,[
    {rh:'C4+E4+G4:w',lh:'C3:w'},{rh:'C4+F4+A4:w',lh:'F2:w'},
    {rh:'B3+D4+G4:w',lh:'G2:w'},{rh:'C4+E4+G4:w',lh:'C3+G3:w'}])
};
Object.keys(DEMOS).forEach(k=>{const f=DEMOS[k];DEMOS[k]=(...a)=>{ANNK=k;try{return f(...a);}finally{ANNK=null;}};});
// book markings (tempo, dynamics, chord symbols, fingering, fermatas, lyrics) by bar number, from Alfred's pages
const ANN={
ode13:{1:{frh:'3 3 4 5'},2:{frh:'5 4 3 2'},3:{frh:'1 1 2 3'},4:{frh:'3 2 2'},5:{frh:'3 3 4 5'},6:{frh:'5 4 3 2'},7:{frh:'1 1 2 3'},8:{frh:'2 1 1'}},
aura:{1:{flh:'5 2 3 2',ly:"As the black- bird"},2:{flh:'1 4 1',ly:'in the Spring,'},3:{flh:'2 3 4 3',ly:"'neath the wil- low"},4:{flh:'2',ly:'tree'},
  5:{flh:'5 2 3 2',ly:'sat and piped, I'},6:{flh:'1 4 1',ly:'heard him sing,'},7:{flh:'2 3 4 3',ly:'sing- ing "Au- ra'},8:{flh:'2',ly:'Lee."'}},
hatdance:{1:{flh:'1 3'},3:{flh:'4 3 2 4'},4:{flh:'3 5'},5:{frh:'5 3'},7:{frh:'2 3 4 2'},8:{frh:'1'}},
lightly:{1:{frh:'5'},5:{flh:'1'}},
rhody:{1:{frh:'3'},5:{flh:'1'}},
claire:{1:{dyn:'p',frh:'1'}},
tisket:{1:{dyn:'mf',dynOn:'lh',flh:'1'},5:{flh:'2'}},
wenceslas:{1:{txt:'Moderately fast',dyn:'f',frh:'4',ly:'Good King Wen- ces-'},2:{ly:"las look'd out,"},3:{frh:'2',ly:'On the feast of'},4:{ly:'Ste- phen,'},
  5:{dyn:'f',dynOn:'lh',flh:'2',ly:'When the snow lay'},6:{ly:'round a- bout,'},7:{flh:'4',ly:'Deep and crisp and'},8:{ly:'e- ven.'}},
jingle:{1:{txt:'Merrily',dyn:'f',frh:'3',flh:'5/1',ly:'Jin- gle, bells!'},2:{ly:'Jin- gle, bells!'},3:{ly:'Jin- gle all the'},4:{ly:'way!'},
  5:{frh:'4',flh:'4/1',ly:'Oh, what fun it'},6:{ly:'is to ride a'},7:{ly:'one- horse o- pen'},8:{ly:'sleigh! _'},
  9:{frh:'3',flh:'5/1',ly:'Jin- gle, bells!'},10:{ly:'Jin- gle, bells!'},11:{ly:'Jin- gle all the'},12:{ly:'way!'},
  13:{frh:'4',flh:'4/1',ly:'Oh, what fun it'},14:{ly:'is to ride a'},15:{frh:'5 . 4 2',flh:'4/1',ly:'one- horse o- pen'},16:{ly:'sleigh!'}},
harm45:{1:{dyn:'mf'}},
brotherjohn:{1:{txt:'Moderately fast',dyn:'p',frh:'1',flh:'5/3/1',ly:'Are you sleep- ing,'},2:{ly:'Are you sleep- ing,'},3:{frh:'3',ly:'Broth- er John?'},4:{ly:'Broth- er John?'},
  5:{dyn:'f',frh:'5 4 3',ly:'Time for break- fast!'},6:{ly:'Time for break- fast!'},7:{frh:'1',flh:'. 1',ly:'Please come~on!'},8:{ly:'Please come~on!'}},
merrily:{1:{txt:'Merrily',dyn:'mf',ch:'C',frh:'3',flh:'5/3/1'},3:{ch:'G7',flh:'5/2/1'},4:{ch:'C',flh:'5/3/1'},5:{frh:'3'},7:{ch:'G7'},8:{ch:'C'}},
largo:{1:{txt:'Slow',dyn:'mf',ch:'C',frh:'3',flh:'5/3/1'},3:{ch:'G7',flh:'5/2/1'},5:{ch:'C',frh:'3'},7:{ch:'G7'},8:{ch:'C'}},
maryann:{1:{txt:'Moderately fast',dyn:'mf',dynOn:'lh',flh:'3'},4:{dyn:'p',ch:'G7',frh:'1/4/5'},5:{flh:'4'},6:{flh:'5 4'},8:{ch:'C',frh:'1/3/5'},9:{flh:'3'},12:{ch:'G7'},13:{flh:'4'},14:{flh:'5 4'},16:{ch:'C'}},
rockets:{1:{txt:'Moderately fast',dyn:'f',flh:'5'},2:{frh:'1'},3:{ch:'G7',flh:'5/2/1'},4:{ch:'C',flh:'5/3/1'},5:{dyn:'p',flh:'5'},6:{frh:'1'},7:{ch:'G7'},8:{ch:'C'}},
warmupcgf:{1:{dyn:'mf',dynOn:'lh',ch:'C',flh:'5/3/1'},2:{ch:'G7',flh:'5/2/1'},3:{ch:'C',flh:'5/3/1'},4:{ch:'F',flh:'5/2/1'},5:{ch:'C',flh:'5/3/1'}},
burden:{1:{txt:'Rhythmically',dyn:'mf',dynOn:'lh',flh:'. 5 3 2'}},
lovesomebody:{1:{txt:'Happily',dyn:'f',frh:'1'},2:{frh:'2 3 4',flh:'2/1 3/1 4/1'},4:{frh:'4 3 2',flh:'4/1 3/1 2/1'},5:{frh:'1'},7:{frh:'3'},9:{dyn:'p',txt:'2nd time p'}},
moneycant:{1:{txt:'March time',dyn:'f',frh:'5 . 4'},2:{frh:'3',flh:'5/1'},3:{frh:'. . 2'},4:{frh:'1',flh:'3/1'},5:{frh:'1'},6:{flh:'2/1'},9:{dyn:'p'},15:{dyn:'f'}},
cuckoo:{1:{txt:'Happily',dyn:'mf',ch:'G',frh:'5',flh:'5/3/1'},3:{ch:'D7',flh:'5/2/1'},4:{ch:'G'},5:{ch:'G',frh:'5'},7:{ch:'D7'},8:{ch:'G'},9:{ch:'D7',frh:'2'},11:{ch:'G'},13:{frh:'5'},15:{ch:'D7'},16:{ch:'G'}},
lizajane:{1:{txt:'Moderately fast',dyn:'mf',dynOn:'lh',flh:'3 5',ly:'Got a gal in'},2:{flh:'3 1',ly:'Bal- ti- more;'},3:{dyn:'f',frh:'3',flh:'5/3/1',ly:"Li'l Li- za"},4:{ly:'Jane!'},
  5:{dyn:'mf',dynOn:'lh',flh:'3',ly:'Four- teen kids, ex-'},6:{ly:"pec- tin' more;"},7:{dyn:'f',frh:'3',ly:"Li'l Li- za"},8:{ly:'Jane!'},
  9:{dyn:'mf',dynOn:'lh',ly:'If my Li- za'},10:{ly:'you should see;'},11:{dyn:'f',ly:"Li'l Li- za"},12:{ly:'Jane!'},
  13:{dyn:'mf',dynOn:'lh',ly:'Send her to me'},14:{ly:'C. O. D.;'},15:{dyn:'f',ly:"Li'l Li- za"},16:{ly:'Jane!'}},
browneyes:{1:{txt:'Moderately fast',dyn:'mf',ch:'G',frh:'3',flh:'5/3/1'},3:{ch:'C'},5:{ch:'G',frh:'3'},7:{ch:'D7'},9:{ch:'G',frh:'3'},11:{ch:'C'},13:{ch:'D7',frh:'5'},15:{ch:'G'}},
goodmorning:{1:{txt:'Happily',dyn:'mf',dynOn:'lh',flh:'. 4',ly:'Good'},2:{ly:'morn- ing to'},3:{frh:'. 4/5',lyOn:'both',ly:'you! _ Good'},4:{frh:'. . 2',flh:'3',lyOn:'both',ly:'morn- ing to'},
  5:{frh:'. 3/5',lyOn:'both',ly:'you! _ Good'},6:{frh:'5',ly:'morn- ing, Dear'},7:{frh:'. . 4',flh:'2 F',lyOn:'both',ly:'___! _ _ Good'},8:{ly:'morn- ing to'},9:{frh:'. F',flh:'F',lyOn:'lh',ly:'you!'}},
birthday:{1:{txt:'Happily',dyn:'mf',dynOn:'lh',flh:'. 4',ly:'Hap- py'},2:{ly:'Birth- day to'},3:{frh:'. 4/5',lyOn:'both',ly:'you! _ Hap- py'},4:{frh:'. . 2',flh:'3',lyOn:'both',ly:'Birth- day to'},
  5:{frh:'. 3/5',lyOn:'both',ly:'you! _ Hap- py'},6:{frh:'5',ly:'Birth- day, Dear'},7:{frh:'. . 4',flh:'2 F',lyOn:'both',ly:'___! _ _ Hap- py'},8:{ly:'Birth- day to'},9:{frh:'. F',flh:'F',lyOn:'lh',ly:'you!'}},
shoofly:{1:{txt:'Brightly',dyn:'mf',frh:'3 . 1'}},
skiplou:{1:{txt:'Brightly',dyn:'mf',frh:'3 . 1',ly:'Lost my part- ner,'},2:{frh:'3 . . 5',ly:'Skip to my Lou!'},3:{frh:'2 . 1',ly:'Lost my part- ner,'},4:{frh:'2 . . 4',ly:'Skip to my Lou!'},
  5:{frh:'3',ly:'Lost my part- ner,'},6:{frh:'. . . F',ly:'Skip to my Lou!'},7:{frh:'2 3 4 3',ly:'Skip to my Lou, my'},8:{ly:"dar- lin'!"}},
needprayer:{1:{txt:'Rhythmically, not too fast',dyn:'mf'}},
alouette:{1:{txt:'Brightly',dyn:'f',ch:'C',frh:'1',flh:'5/3/1'},2:{ch:'G7 C@3',frh:'2'},3:{dyn:'p',ch:'C'}},
lavender:{1:{txt:'Moderately fast',dyn:'mf',frh:'1 5'}},
kumbaya:{1:{txt:['Moderately slow','2nd time both hands 8va'],dyn:'mf',frh:'1 3'}},
londonbridge:{1:{txt:['Brightly','2nd time play RH 8va'],dyn:'f',frh:'4 5 4 3'}},
michael:{1:{txt:'Moderately slow',dyn:'mf',frh:'. 1 2',ly:'Mich- ael,'},2:{frh:'4',ly:'row the boat a-'},3:{frh:'. 2',ly:'shore, Al- le-'},4:{flh:'5/2',ly:'lu-'},5:{dyn:'mf@2',dynOn:'lh',lyOn:'both',ly:'_ ia! Mich- ael,'},
  6:{ly:'row the boat a-'},7:{ly:'shore, Al- le-'},8:{frh:'4',ly:'lu- _'},9:{ly:'ia! Sis- ter,'},10:{ly:'help to trim the'},11:{ly:'sail, Al- le-'},12:{ly:'lu-'},13:{lyOn:'both',ly:'_ ia! Sis- ter,'},
  14:{ly:'help to trim the'},15:{ly:'sail, Al- le-'},16:{ly:'lu- _'},17:{ly:'ia!'}},
blowman:{1:{txt:'Moderately fast',dyn:'f',frh:'. 4',ly:'Come'},2:{ly:'all ye young'},3:{frh:'2 1 2',ly:'fel- lows who'},4:{frh:'4',ly:'fol- low the'},5:{frh:'. 1 2',ly:'sea, Sing- ing'},6:{frh:'4',ly:'"Way!'},7:{ly:'Hey!'},
  8:{frh:'3',ly:'Blow the man'},9:{frh:'1',ly:'down!" And'},10:{ly:'please pay at-'},11:{frh:'3',ly:'ten- tion and'},12:{ly:'lis- ten to'},13:{frh:'F',flh:'F',ly:'me;'},14:{frh:'4',ly:'Give us some'},15:{ly:'time to'},16:{txt:'ritardando',ly:'blow the man'},17:{ly:'down!'}},
lullaby:{1:{txt:'Andante',dyn:'p'}},
joyworld:{1:{txt:'Joyfully',dyn:'f'}},
cockles:{1:{txt:'Moderately slow',dyn:'mf',flh:'. 1',ly:'In'},2:{dyn:'p',dynOn:'lh',frh:'1',flh:'5/3/1',ly:"Dub- lin's fair"},3:{ly:'cit- y where'},4:{ly:'girls are so'},5:{ly:'pret- ty I'},6:{ly:'first set my'},7:{ly:'eyes on sweet'},8:{ly:'Mol- ly Ma-'},
  9:{lyOn:'both',ly:'_ lone, She'},10:{frh:'1',ly:'wheeled a wheel-'},11:{ly:'bar- row through'},12:{ly:'streets broad and'},13:{ly:'nar- row, Cry- ing'},14:{ly:'"Cock- les and'},15:{ly:'mus- sels, a-'},16:{txt:'ritardando',ly:'live, a- live-'},17:{frh:'F',flh:'. F',ly:'o!"'}},
oldsmoky:{1:{txt:['Moderately slow','Extended position'],dyn:'mf',frh:'. 1'},2:{frh:'. 2 3'},3:{frh:'5'},4:{frh:'3'}},
cancan:{1:{txt:'Brightly',dyn:'f',frh:'1'}},
marines:{1:{txt:'Moderate march tempo',dyn:'f'}},
brownjug:{1:{txt:'Moderately fast',dyn:'mf'}},
auldlang:{1:{txt:'Moderately slow',dyn:'mf',frh:'. 1',ly:'Should'},2:{frh:'2',flh:'5/3/1',ly:'auld ac- quaint- ance'},3:{flh:'5/2/1',ly:'be for- got, And'},4:{frh:'1 . 2 4',ly:'nev- er brought to'},5:{ly:'mind? Should'},6:{frh:'4 2 . 1',ly:'auld ac- quaint- ance'},
  7:{frh:'3',ly:'be for- got, And _'},8:{ly:'days of auld lang'},9:{dyn:'f@3',frh:'4 5',ly:'syne? For'},10:{ly:'auld _ lang _'},11:{ly:'syne, my dear, For'},12:{ly:'auld _ lang _'},13:{dyn:'mf@3',ly:"syne; We'll"},14:{ly:'take a cup of'},15:{frh:'3',ly:'kind- ness yet, For _'},16:{ly:'auld _ lang _'},17:{frh:'F',ly:'syne.'}},
solemio:{1:{txt:'Moderately slow',dyn:'f'}},
jericho:{1:{txt:'Moderately fast',dyn:'mf'}},
greensleeves:{1:{txt:'Moderately slow',dyn:'mp'}},
godownmoses:{1:{txt:'Moderately slow',dyn:'p',frh:'. 1',ly:'When'},2:{frh:'5',ly:'Is- rael was in'},3:{ly:"E- gypt's land,"},4:{frh:'2 . 4',ly:'Let my peo- ple'},5:{dyn:'mf@3',ly:'go! Op-'},6:{ly:'pressed so hard they'},7:{ly:'could not stand,'},8:{frh:'2',ly:'Let my peo- ple'},9:{dyn:'p',ly:'go!'},
  10:{dyn:'f',frh:'1',ly:'Go down,'},11:{frh:'4',ly:'Mo- ses,'},12:{frh:'5',ly:"'Way down in"},13:{ly:"E- gypt's land, _"},14:{dyn:'mf',ly:'Tell old'},15:{ly:'Pha- raoh,'},16:{frh:'2',ly:'Let my peo- ple'},17:{dyn:'p',ly:'go.'}},
raisins:{1:{txt:'Moderately',dyn:'mf',ch:'Dm',frh:'1 3'}},
wholeworld:{1:{txt:'Moderately & rhythmically',dyn:'mf'}},
entertainer:{1:{txt:['Not fast!','8va'],dyn:'f'}},
amazinggrace:{1:{txt:['Moderately slow','legato, with feeling'],dyn:'p'}},
saintsboth:{1:{txt:'March time',dyn:'f'}},
dueling:{1:{dyn:'mf'}},
};
// Saints: pickup + 15 body bars, written-out repeat
(()=>{const ly=['Oh, when the','Saints','go march- ing','in,','Oh, when the','Saints go','march- ing','in,','How I','want to','join that','num- ber,','When the','Saints go','march- ing','in!'];
  const ch={2:'C',8:'G7',10:'C',12:'F',14:'C',15:'G7',16:'C'},A={};
  ly.forEach((l,i)=>{const b=i+1;A[b]={ly:l};if(ch[b])A[b].ch=ch[b];if(b>1){A[b+16]={ly:l};if(ch[b])A[b+16].ch=ch[b];}});
  A[17]={ly:'Oh, when the'};A[33]={ly:'_'};
  Object.assign(A[1],{txt:'March time',dyn:'f',frh:'. 1 3 4'});Object.assign(A[2],{frh:'5',flh:'. 5/3/1'});Object.assign(A[9],{frh:'. . 3'});Object.assign(A[13],{frh:'. 3'});
  ANN.saints=A;})();
// Scarborough Fair: 2 intro bars, the tune (19 bars), the tune again 8va, ending
(()=>{const ly=['Are you',"goin' to",'Scar- bor- ough','fair?','Pars- ley,','sage, Rose-','mar- y and','thyme.','Re-','mem- ber','me to','one who lives','there.','_','She was','once a','true love of','mine.','_'];
  const A={1:{txt:'Moderately slow',dyn:'p',dynOn:'lh',flh:'5 3 1'}};
  ly.forEach((l,i)=>{A[3+i]={ly:l};A[22+i]={ly:l};});
  Object.assign(A[3],{dyn:'mp',frh:'1'});Object.assign(A[11],{dyn:'mf@2'});Object.assign(A[17],{dyn:'p'});Object.assign(A[22],{dyn:'mp',txt:'2nd time 8va'});Object.assign(A[30],{dyn:'mf@2'});Object.assign(A[36],{dyn:'p'});
  A[41]={dyn:'pp',txt:'ritard.'};A[42]={frh:'F'};ANN.scarborough=A;})();



// ---------- layout & rendering ----------
const W=1000,L=20,R=20,HS=5; // half-space
let S=null; // current score state
const sharpOrder=['F','C','G','D','A','E','B'],flatOrder=['B','E','A','D','G','C','F'];
const KS={treble:{sharp:[38,35,39,36,33,37,34],flat:[34,37,33,36,32,35,31]},bass:{sharp:[24,21,25,22,19,23,20],flat:[20,23,19,22,18,21,17]}};
function keyAlters(f){const a={};if(f>0)sharpOrder.slice(0,f).forEach(s=>a[s]=1);if(f<0)flatOrder.slice(0,-f).forEach(s=>a[s]=-1);return a;}

function layoutScore(sc){
  const staves=[0,1];
  // accidentals
  sc.measures.forEach((m,mi)=>{
    const ka=keyAlters(m.fifths);
    staves.forEach(st=>{
      const state={};
      sc.notes.filter(n=>n.measure===mi&&n.staff===st&&!n.rest).sort((a,b)=>a.t-b.t).forEach(n=>{
        const k=n.step+n.octave,cur=state[k]!==undefined?state[k]:(ka[n.step]||0);
        n.showAcc=(n.alter!==cur&&!n.tieStop);state[k]=n.alter;
      });
    });
  });
  // columns per measure
  sc.measures.forEach((m,mi)=>{
    const mn=sc.notes.filter(n=>n.measure===mi);
    const ts=[...new Set(mn.map(n=>+n.t.toFixed(4)))].sort((a,b)=>a-b);
    m.cols=ts.map((t,i)=>{
      const next=i+1<ts.length?ts[i+1]:m.startQ+m.lenQ;const gap=Math.max(.125,next-t);
      const acc=mn.some(n=>+n.t.toFixed(4)===t&&n.showAcc);
      const ly=mn.filter(n=>+n.t.toFixed(4)===t&&n.lyric).reduce((a,n)=>Math.max(a,n.lyric.text.length*7.5+14),0);
      return {t,w:Math.max(ly,Math.min(90,Math.max(38,30+16*gap))+(acc?10:0))};
    });
    m.width=m.cols.reduce((s,c)=>s+c.w,0)+30;
    const pm=sc.measures[mi-1];m.tchg=!!pm&&(m.beats+'/'+m.beatType)!==(pm.beats+'/'+pm.beatType);if(m.tchg)m.width+=24;
  });
  // systems
  const systems=[];let prevTime=null,row=null;
  const prefix=(m,first)=>46+11*Math.abs(m.fifths)+(first?30:0);
  sc.measures.forEach((m,mi)=>{
    const tkey=m.beats+'/'+m.beatType;m.showTime=(mi===0||tkey!==prevTime);prevTime=tkey;
    const avail=W-L-R;
    if(!row){row={ms:[mi],first:mi};row.pre=prefix(m,m.showTime);row.w=row.pre+m.width;systems.push(row);}
    else if(row.w+m.width>avail){row={ms:[mi]};row.pre=prefix(m,m.showTime);row.w=row.pre+m.width;systems.push(row);}
    else{row.ms.push(mi);row.w+=m.width;}
  });
  const SYSH=(sc.notes.some(n=>n.lyric)||sc.dirs&&sc.dirs.length)?280:250;
  systems.forEach((s,i)=>{
    s.y=i*SYSH;s.tb=s.y+95;s.bb=s.y+SYSH-45; // bottom lines of treble & bass
    const avail=W-L-R;const sum=s.ms.reduce((t,mi)=>t+sc.measures[mi].width,0);
    let scale=(avail-s.pre)/sum;if(i===systems.length-1)scale=Math.min(scale,1.25);
    s.scale=Math.max(1,scale);s.end=L+s.pre+sum*s.scale;
  });
  return {systems,SYSH};
}

function yFor(sys,staff,pos){
  const clef=S.score.clefs[staff]||(staff===0?'G':'F');
  if(staff===0&&clef!=='F')return sys.tb-(pos-30)*HS;
  return sys.bb-(pos-18)*HS;
}
function staffBottomPos(staff){return (S.score.clefs[staff]||(staff===0?'G':'F'))==='F'||staff===1?18:30;}
// NB: staff 0 default treble, staff 1 default bass; explicit clef overrides
function posBase(staff){const c=S.score.clefs[staff]||(staff===0?'G':'F');return c==='F'?18:30;}
function yAt(sys,staff,pos){const c=S.score.clefs[staff]||(staff===0?'G':'F');return (staff===0?sys.tb:sys.bb)-(pos-(c==='F'?18:30))*HS;}

function renderScore(){
  const sc=S.score,svg=$('score');svg.innerHTML='';
  const {systems,SYSH}=layoutScore(sc);S.systems=systems;
  S.SYSH=SYSH;svg.setAttribute('viewBox',`0 0 ${W} ${systems.length*SYSH+20}`);
  S.cursor=el('rect',{x:0,y:0,width:34,height:170,fill:'#bfdbfe',opacity:.45,rx:6},svg);
  const placed=[];
  systems.forEach((s,si)=>{
    [[0,s.tb],[1,s.bb]].forEach(([st,bb])=>{
      for(let i=0;i<5;i++)el('line',{x1:L,x2:s.end,y1:bb-i*10,y2:bb-i*10,stroke:'#5b5348','stroke-width':1},svg);
      const clef=sc.clefs[st]||(st===0?'G':'F');
      const g=el('text',{x:L+4,y:clef==='F'?bb-6:bb-4,'font-size':clef==='F'?44:62,fill:'#2b2620','font-family':"'Noto Music','Bravura','Segoe UI Symbol','Apple Symbols',serif"},svg);
      g.textContent=clef==='F'?'𝄢':'𝄞';
    });
    el('line',{x1:L,x2:L,y1:s.tb-40,y2:s.bb,stroke:'#5b5348','stroke-width':1.5},svg);
    const m0=sc.measures[s.ms[0]];let kx=L+38;
    // key signature
    if(m0.fifths){const fl=m0.fifths<0;for(let i=0;i<Math.abs(m0.fifths);i++){
      [[0,s.tb],[1,s.bb]].forEach(([st,bb])=>{
        const clef=sc.clefs[st]||(st===0?'G':'F');const pos=KS[clef==='F'?'bass':'treble'][fl?'flat':'sharp'][i];
        const y=bb-(pos-(clef==='F'?18:30))*HS;
        const t=el('text',{x:kx+i*11,y,'font-size':20,'text-anchor':'middle','dominant-baseline':'central',fill:'#2b2620'},svg);t.textContent=fl?'♭':'♯';});}
      kx+=11*Math.abs(m0.fifths);}
    if(m0.showTime){s.tsX=kx+6;[[s.tb],[s.bb]].forEach(([bb])=>{
      const a=el('text',{x:kx+6,y:bb-22,'font-size':26,'font-weight':700,'text-anchor':'middle',fill:'#2b2620','font-family':'serif'},svg);a.textContent=m0.beats;
      const b=el('text',{x:kx+6,y:bb-2,'font-size':26,'font-weight':700,'text-anchor':'middle',fill:'#2b2620','font-family':'serif'},svg);b.textContent=m0.beatType;});}
    // measures
    let x=L+s.pre;
    s.ms.forEach((mi,k)=>{
      const m=sc.measures[mi];const mw=m.width*s.scale;
      const nm=el('text',{x:x+3,y:s.tb-46,'font-size':12,fill:'#94a3b8'},svg);nm.textContent=mi+1;m.nmEl=nm;
      m.x0=x;m.x1=x+mw;let cx=x+12*s.scale;
      if(m.tchg&&k>0){[s.tb,s.bb].forEach(bb=>{const a=el('text',{x:x+14,y:bb-22,'font-size':22,'font-weight':700,'text-anchor':'middle',fill:'#2b2620','font-family':'serif'},svg);a.textContent=m.beats;const b=el('text',{x:x+14,y:bb-2,'font-size':22,'font-weight':700,'text-anchor':'middle',fill:'#2b2620','font-family':'serif'},svg);b.textContent=m.beatType;});cx+=24*s.scale;}
      m.cols.forEach(c=>{c.x=cx+ (c.w*s.scale)/2-4;cx+=c.w*s.scale;});
      m.cols.forEach(c=>drawColumn(svg,s,sc,mi,c,placed));
      x+=mw;
      const last=mi===sc.measures.length-1;
      el('line',{x1:x,x2:x,y1:s.tb-40,y2:s.bb,stroke:'#5b5348','stroke-width':last?3:1},svg);
      m.endX=x;
    });
  });
  // ties
  sc.notes.filter(n=>n.tieStart&&n.sys===undefined?false:n.tieStart).forEach(n=>{
    const nx=sc.notes.find(o=>o.tieStop&&o.midi===n.midi&&o.staff===n.staff&&o.t>=n.t+n.dur-.01);
    const sys=systems[n.sys];if(!sys)return;const y=yAt(sys,n.staff,n.pos)+8;
    const x2=nx&&nx.sys===n.sys?nx.x:n.x+26;
    el('path',{d:`M${n.x} ${y} Q${(n.x+x2)/2} ${y+10} ${x2} ${y}`,stroke:'#555',fill:'none','stroke-width':1.3},svg);
  });
  drawAnnotations(svg,sc,systems);
  svg.appendChild(S.ghostG=el('g',{},svg));
  S.labelG=el('g',{},svg);drawLabels();
  markMeasures();
}

function drawAnnotations(svg,sc,systems){
  const ink='#2b2620',serif="Georgia,'Times New Roman',serif";
  // lyrics: between the staves, under the melody
  sc.notes.forEach(n=>{if(!n.lyric||n.sys===undefined)return;const sys=systems[n.sys],y=sys.tb+(sys.bb-sys.tb)*.42;
    const t=el('text',{x:n.x,y,'font-size':13,'text-anchor':'middle',fill:'#3f3a33','font-family':'Inter,system-ui,sans-serif',class:'lyr'},svg);t.textContent=n.lyric.text;
    if(n.lyric.syl==='begin'||n.lyric.syl==='middle'){const nx=sc.notes.find(o=>o.lyric&&o.t>n.t&&o.staff===n.staff);if(nx&&nx.sys===n.sys){const hx=(n.x+nx.x)/2;el('line',{x1:hx-3,x2:hx+3,y1:y-4,y2:y-4,stroke:'#78716c'},svg);}}});
  // fingering: above the treble notes, below the bass notes
  const byCol={};sc.notes.forEach(n=>{if(n.finger&&n.sys!==undefined){const k=n.staff+'|'+n.t.toFixed(4);(byCol[k]=byCol[k]||[]).push(n);}});
  Object.values(byCol).forEach(g=>{const n0=g[0],sys=systems[n0.sys],st=n0.staff;g.sort((a,b)=>b.pos-a.pos);
    if(st===0){const top=Math.min(sys.tb-48,...g.map(n=>yAt(sys,0,n.pos)-40));g.forEach((n,i)=>{const t=el('text',{x:n0.x,y:top-(g.length-1-i)*11,'font-size':11,'font-weight':700,'text-anchor':'middle',fill:ink,class:'fing'},svg);t.textContent=n.finger;});}
    else{const bot=Math.max(sys.bb+16,...g.map(n=>yAt(sys,1,n.pos)+44));g.forEach((n,i)=>{const t=el('text',{x:n0.x,y:bot+i*11,'font-size':11,'font-weight':700,'text-anchor':'middle',fill:ink,class:'fing'},svg);t.textContent=n.finger;});}});
  // fermatas, accents, staccatos
  sc.notes.forEach(n=>{if(n.sys===undefined||!(n.ferm||n.accent||n.stacc))return;const sys=systems[n.sys],y=yAt(sys,n.staff,n.pos);
    if(n.ferm){const fy=n.staff===0?Math.min(sys.tb-44,y-40):Math.max(sys.bb+14,y+40),up=n.staff===0;
      el('path',{d:up?`M${n.x-9} ${fy} a9 9 0 0 1 18 0`:`M${n.x-9} ${fy} a9 9 0 0 0 18 0`,stroke:ink,fill:'none','stroke-width':1.6},svg);el('circle',{cx:n.x,cy:fy+(up?-2:2),r:1.8,fill:ink},svg);}
    if(n.accent){const ay=n.staff===0?y+14:y-14;el('path',{d:`M${n.x-6} ${ay-3} L${n.x+6} ${ay} L${n.x-6} ${ay+3}`,stroke:ink,fill:'none','stroke-width':1.4},svg);}
    if(n.stacc){el('circle',{cx:n.x,cy:n.staff===0?y+11:y-11,r:1.8,fill:ink},svg);}
  });
  // dynamics, tempo and other words
  (sc.dirs||[]).forEach(d=>{const m=sc.measures[d.measure];if(!m||m.x0===undefined)return;
    const pn=sc.notes.filter(n=>n.measure===d.measure&&n.sys!==undefined&&n.x!==undefined&&!n.rest).sort((p,q)=>p.t-q.t);
    const at=pn.filter(n=>n.t>=d.t-.01&&(d.kind!=='dyn'||n.staff===d.staff)).slice(0,1);if(!at.length&&pn.length)at.push(pn.find(n=>n.t>=d.t-.01)||pn[pn.length-1]);
    const sys=systems[(at[0]||{}).sys];if(!sys)return;
    const x=at.length?at[0].x:m.x0+16;
    if(d.kind==='dyn'){const t=el('text',{x:x-16,y:d.staff?sys.bb-46:sys.tb+26,'font-size':19,'font-style':'italic','font-weight':700,'text-anchor':'middle',fill:ink,'font-family':serif,class:'dyn'},svg);t.textContent=d.text;}
    else if(d.kind==='chord'){const t=el('text',{x:x-4,y:sys.tb-56,'font-size':14,fill:ink,'font-family':serif},svg);t.textContent=d.text;}
    else if(d.pl==='below'||d.italic){const t=el('text',{x:x+10,y:sys.tb+26,'font-size':13,'font-style':'italic',fill:ink,'font-family':serif},svg);t.textContent=d.text;}
    else{const t=el('text',{x:(at.length?x:m.x0)+2,y:sys.tb-62,'font-size':14,'font-weight':700,fill:ink,'font-family':'Inter,system-ui,sans-serif'},svg);t.textContent=d.text;}
  });
}
function drawColumn(svg,sys,sc,mi,col,placed){
  const si=S.systems.indexOf(sys);
  const here=sc.notes.filter(n=>n.measure===mi&&+n.t.toFixed(4)===col.t);
  [0,1].forEach(st=>{
    const sn=here.filter(n=>n.staff===st);const pitched=sn.filter(n=>!n.rest);
    if(!pitched.length){ // rest
      const r=sn.find(n=>n.rest);if(r){r.sys=si;drawRest(svg,sys,sc,mi,st,col,r);}
      return;}
    const voices=[...new Set(pitched.map(n=>n.voice))];
    voices.forEach(v=>{
      const grp=pitched.filter(n=>n.voice===v).sort((a,b)=>a.pos-b.pos);
      const base=posBase(st),mid=base+4;
      const avg=grp.reduce((s,n)=>s+n.pos,0)/grp.length;
      const up=voices.length>1?(v===voices[0]):avg<mid;
      const heads=grp.map(n=>({n,y:yAt(sys,st,n.pos),dx:0}));
      // seconds displacement
      for(let i=1;i<grp.length;i++)if(grp[i].pos-grp[i-1].pos===1&&heads[i-1].dx===0)heads[up?i:i-1].dx=up?11:-11;
      let accN=0;
      [...heads].reverse().forEach(h=>{
        const n=h.n;n.x=col.x;n.sys=si;
        const gEl=el('g',{class:'nh'},svg);n.el=gEl;
        const hx=col.x+h.dx;
        // ledger lines
        for(let p=base-2;p>=n.pos;p-=2)el('line',{x1:hx-9,x2:hx+9,y1:yAt(sys,st,p),y2:yAt(sys,st,p),stroke:'currentColor'},gEl);
        for(let p=base+10;p<=n.pos;p+=2)el('line',{x1:hx-9,x2:hx+9,y1:yAt(sys,st,p),y2:yAt(sys,st,p),stroke:'currentColor'},gEl);
        const hollow=n.type==='whole'||n.type==='half'||n.type==='breve';
        el('ellipse',{cx:hx,cy:h.y,rx:6.2,ry:4.6,transform:`rotate(-20 ${hx} ${h.y})`,fill:hollow?'#fcf8ef':'currentColor',stroke:'currentColor','stroke-width':1.4},gEl);
        const lb=el('text',{x:hx,y:h.y+.5,'font-size':9,'font-weight':700,'text-anchor':'middle','dominant-baseline':'central',fill:hollow?'currentColor':'#fff',class:'nl'},gEl);lb.textContent=n.step;
        if(n.showAcc){const t=el('text',{x:col.x-16-accN*10,y:h.y,'font-size':18,'text-anchor':'middle','dominant-baseline':'central',fill:'currentColor'},gEl);t.textContent=ACC[n.alter];accN++;}
        for(let d=0;d<n.dots;d++){const dy=((n.pos-base)%2+2)%2===0?h.y-5:h.y;el('circle',{cx:hx+11+d*5,cy:dy,r:1.8,fill:'currentColor'},gEl);}
      });
      // stem
      const first=grp[0],lastN=grp[grp.length-1],type=first.type;
      if(type!=='whole'&&type!=='breve'){
        const yLow=yAt(sys,st,first.pos),yHigh=yAt(sys,st,lastN.pos);
        const sg=el('g',{class:'stem'},svg);const xs=up?col.x+5.6:col.x-5.6;
        const y1=up?yLow:yHigh,y2=up?yHigh-33:yLow+33;
        el('line',{x1:xs,x2:xs,y1,y2,'stroke-width':1.4},sg);
        const flags={eighth:1,'16th':2,'32nd':3}[type]||0;
        for(let f=0;f<flags;f++){const o=f*6*(up?1:-1);
          el('path',{d:up?`M${xs} ${y2+o} c0 8 11 10 7 24`:`M${xs} ${y2-o} c0 -8 11 -10 7 -24`,'stroke-width':1.6},sg);}
        grp.forEach(n=>n.stemEl=sg);
      }
    });
  });
}

function drawRest(svg,sys,sc,mi,st,col,r){
  const bb=st===0?sys.tb:sys.bb,m=sc.measures[mi];
  const fullBar=r.dur>=m.lenQ-.001&&m.x0!==undefined;
  const x=fullBar?(m.x0+m.x1)/2:col.x;r.rx=x;
  const g=el('g',{fill:'#2b2620',stroke:'#222'},svg);
  if(r.type==='whole'||fullBar)el('rect',{x:x-7,y:bb-30,width:14,height:5},g);       // hangs from the 4th line
  else if(r.type==='half')el('rect',{x:x-7,y:bb-25,width:14,height:5},g);             // sits on the middle line
  else if(r.type==='quarter')el('path',{d:`M${x-3} ${bb-34} l6 7 l-5 6 l6 7 c-5 -2 -8 1 -4 6 c-7 -3 -6 -9 0 -8 l-5 -5 l5 -6 z`,'stroke-width':1},g);
  else{ // eighth / 16th
    const flags=r.type==='16th'?2:1;
    el('line',{x1:x+3,y1:bb-28,x2:x-2,y2:bb-12,'stroke-width':1.5},g);
    for(let f=0;f<flags;f++){const y=bb-28+f*8;el('circle',{cx:x-3,cy:y,r:2.4,stroke:'none'},g);el('path',{d:`M${x-3} ${y+1} q3 2 6 -1`,fill:'none','stroke-width':1.4},g);}
  }
}

// ---------- keep whole systems (treble + bass) visible ----------
function fitScoreWrap(){
  if(!S||!S.systems)return;
  const wrap=$('scoreWrap'),scale=$('score').clientWidth/W,sysPx=S.SYSH*scale;
  if(!(sysPx>0))return;
  const used=document.querySelector('header').offsetHeight+$('tools').offsetHeight+$('dock').offsetHeight+$('status').offsetHeight+$('hud').offsetHeight+38;
  const avail=window.innerHeight-used,n=Math.max(1,Math.min(S.systems.length,Math.floor(avail/sysPx)));
  // fill the free space: whole lines, plus a peek at the next line to read ahead
  wrap.style.height=Math.ceil(Math.max(n*sysPx,Math.min(avail,S.systems.length*sysPx))+2)+'px';S.perPage=n;S.sysPx=sysPx;
}

// ---------- practice engine ----------
const bad=st=>st.errs>0||!!st.hadErr;
function buildSteps(ov){
  ov=ov||{};S.lastOv=ov;pbHalt();S.drillRun=ov.from!==undefined;S.loop=null;
  if(!ov.keep)S.sp={phase:'full',queue:[],streak:0,fixed:[],fullRuns:0};
  const sc=S.score,hand=$('hands').value;
  let from=Math.max(1,+$('mFrom').value||1)-1,to=Math.min(sc.measures.length,+$('mTo').value||sc.measures.length)-1;
  if(ov.from!==undefined){from=ov.from;to=ov.to;}
  sc.notes.forEach(n=>{n.stp=null;n.inRange=false;n.missed=false;n.hadMiss=false;});
  const map=new Map();
  sc.notes.forEach(n=>{
    if(n.rest||n.measure<from||n.measure>to)return;
    if(hand==='right'&&n.staff!==0)return;if(hand==='left'&&n.staff!==1)return;
    n.inRange=true;
    if(n.tieStop)return;
    const k=n.t.toFixed(4);if(!map.has(k))map.set(k,{t:n.t,notes:[],measure:n.measure,errs:0});
    const st=map.get(k);st.notes.push(n);n.stp=st;
  });
  S.steps=[...map.values()].sort((a,b)=>a.t-b.t);
  S.idx=0;S.hit=new Set();S.errTotal=0;S.finished=false;
  $('summary').style.display='none';
  refreshAll();metStart();
}
const cur=()=>S&&S.steps&&S.steps[S.idx];
function refreshAll(){refreshStyles();moveCursor();refreshNext();refreshStats();refreshKeys();}
function refreshStyles(){
  S.score.notes.forEach(n=>{
    if(!n.el)return;let c='nh';
    if(!n.inRange)c+=' dim';
    else if(n.tieStop)c+=' tied';
    else{const st=n.stp,i=S.steps.indexOf(st);
      if(st&&i<S.idx)c+=n.missed?' err':(n.hadMiss&&!(S.loop&&S.loop.measure===st.measure))?' fixed':' ok';
      else if(st===cur())c+=S.hit.has(n.midi)?' ok':(n.missed?' err':' cur');}
    n.el.setAttribute('class',c);
    if(n.stemEl)n.stemEl.setAttribute('class','stem'+(n.inRange?'':' dim'));
  });
}
function moveCursor(){
  const st=cur();if(!st){S.cursor.setAttribute('opacity',0);return;}
  const n=st.notes[0],sys=S.systems[n.sys];
  S.cursor.setAttribute('opacity',.45);S.cursor.setAttribute('x',n.x-18);S.cursor.setAttribute('y',sys.tb-45);S.cursor.setAttribute('height',sys.bb-sys.tb+55);
  if(S.perPage){const wrap=$('scoreWrap'),target=Math.floor(n.sys/S.perPage)*S.perPage*S.sysPx;
    if(Math.abs(wrap.scrollTop-target)>2)wrap.scrollTop=target;}
}
function refreshNext(){
  const st=cur(),box=$('next');
  if(!st){box.innerHTML='';return;}
  box.innerHTML=st.notes.slice().sort((a,b)=>b.staff-a.staff||a.midi-b.midi).map(n=>
    `<span class="chip ${n.staff?'lh':''} ${S.hit.has(n.midi)?'done':''}">${n.name} <small>${n.staff?'LH':'RH'}</small></span>`).join('')+
    ` <small style="color:#64748b">bar ${st.measure+1}</small>`;
}
function refreshStats(){
  const done=S.steps.slice(0,S.idx),clean=done.filter(s=>!bad(s)).length;
  $('stats').textContent=`Step ${Math.min(S.idx+1,S.steps.length)}/${S.steps.length} · clean ${clean}/${done.length} · wrong notes ${S.errTotal}`;
  $('spInfo').textContent=spInfo();
}
function say(text,cls){const f=$('feedback');f.className=cls||'';void f.offsetWidth;f.className=cls||'';$('msg').innerHTML=text;}

function nearestMissing(played,st){
  const rem=st.notes.filter(n=>!S.hit.has(n.midi));if(!rem.length)return null;
  let best=rem[0],bd=1e9;rem.forEach(n=>{const d=Math.abs(played-n.midi);if(d<bd){bd=d;best=n;}});return best;
}
function describeMiss(played,st){
  let rem=st.notes.filter(n=>!S.hit.has(n.midi));if(!rem.length)rem=st.notes;
  let best=rem[0],bd=1e9;rem.forEach(n=>{const d=Math.abs(played-n.midi);if(d<bd){bd=d;best=n;}});
  const diff=played-best.midi,pn=midiName(played);
  let why='';
  if(diff%12===0){why=`octave too ${diff>0?'high':'low'}`;}
  else{const a=Math.abs(diff);why=`${a===1?'one key':a+' keys'} too ${diff>0?'high':'low'}`;}
  const exp=rem.map(n=>n.name).join(' ');
  return `✗ <b>${pn}</b> → <b>${exp}</b> · ${why}`;
}
function noteOn(m){
  down.add(m);
  if(!S||!S.steps||PB.on)return;
  if(!coachOn()&&S.paused)frResume();
  if(coachOn()&&CO.mode==='pause'){if(Date.now()-CO.pauseAt>1200)coContinue();return;}
  if(coachOn()&&(CO.mode==='listen'||CO.mode==='paused'))return;
  keyMark.set(m,'pend');
  const st=cur();
  if(!st){keyMark.set(m,'ok');refreshKeys();return;}
  const req=new Set(st.notes.map(n=>n.midi));
  if(req.has(m)){
    keyMark.set(m,'ok');
    const had=S.hit.has(m);S.hit.add(m);if(!had)logPress(true);
    if(!st.pAt)st.pAt=performance.now();
    if(!st.firstAt&&ac)st.firstAt=ac.currentTime; // judge timing on the first note of a chord, not the last
    if(S.hit.size===req.size){advance();return;}
    if(!had)say('✓ now '+st.notes.filter(n=>!S.hit.has(n.midi)).map(n=>n.name).join(' '),'good');
  }else{
    keyMark.set(m,'bad');logPress(false);st.errs++;S.errTotal++;const tg=nearestMissing(m,st);if(tg)tg.missed=true;(st.errStaff||(st.errStaff=new Set())).add(tg?tg.staff:(m>=60?0:1));
    say(describeMiss(m,st),'bad');showGhost(m,st);
  }
  refreshAll();
}
function advance(){
  const done=S.steps[S.idx];done.doneAt=performance.now();noteMeasureProgress(done);
  S.idx++;S.hit=new Set();
  if(guidedLoop(done)){refreshAll();return;}
  const tm=timingOf(done);
  if(S.idx>=S.steps.length){finish();}
  else{ // repeated notes must be struck again (tied notes are already left out of the steps)
    const nx=cur(),held=nx.notes.filter(n=>down.has(n.midi)).map(n=>n.name);
    say('✓'+tm+(held.length?` · lift &amp; replay ${held.join(' ')}`:''),'good');
  }
  refreshAll();
}
function finish(){
  S.finished=true;metStop();
  if(WU.on&&S.songId.startsWith('wu:')){wuExerciseDone();return;}if(!S.drillRun)recordSession();
  if(coachOn()&&coAfterRun())return;
  if($('sp').checked&&spAfterRun())return;
  if($('seq').checked&&!S.drillRun){const h=$('hands').value;
    if(h==='right'||h==='left'){const nxt=h==='right'?'left':'both';setHands(nxt);
      say(h==='right'?'✓ Right hand done — now the left hand.':'✓ Left hand done — now both hands together.','good');return;}}
  const total=S.steps.length,clean=S.steps.filter(s=>!bad(s)).length;
  const byM={};S.steps.forEach(s=>{if(bad(s))byM[s.measure]=(byM[s.measure]||0)+s.errs+(s.hadErr?1:0);});
  const worst=Object.entries(byM).sort((a,b)=>b[1]-a[1]);
  const box=$('summary');box.style.display='block';
  const pct=Math.round(100*clean/Math.max(1,total)),tr=tierOf(pct);
  const ss=(songRec()&&songRec().sessions)||[];let cmp='';
  if(!S.drillRun&&ss.length>1){const prev=ss[ss.length-2].pct,best=Math.max(...ss.slice(0,-1).map(x=>x.pct));
    cmp=pct>prev?`Up from ${prev}% last time!`:pct===prev?`Same as last time (${prev}%).`:`Last time: ${prev}%.`;
    if(pct>best)cmp+=' 🏅 New personal best!';}
  if(pct>=90)chime();
  const pace=paceOf(S.steps),L=(songRec().coach?tempoLadder(songRec().coach.target):[80]),book=L[L.length-1];
  const paceTxt=pace?`<div>Tempo: about <b>${pace.bpm} BPM</b> (book speed ${book}) · ${pace.steady?'steady ✓':`a bit uneven — ${pace.ok}% of notes evenly spaced${pace.stops?`, ${pace.stops} hesitation${pace.stops>1?'s':''}`:''}`}</div>`:'';
  const missTxt=worst.length?`<div>Slips in bar${worst.length>1?'s':''} ${worst.map(([m])=>+m+1).sort((x,y)=>x-y).join(', ')} — marked in red on the music.</div>`:'';
  box.innerHTML=`<h3 style="margin:0 0 6px;font-size:22px">${tr[0]} ${tr[1]}</h3><div style="margin-bottom:6px">${clean} of ${total} notes right first time (${pct}%). ${cmp}</div>`+
    paceTxt+timingSummary()+missTxt+`<p><button class="primary" id="btnAgain">↺ Play again from the start</button></p>`;
  $('btnAgain').onclick=()=>{box.style.display='none';buildSteps();};
  say(tr[0]+' '+tr[1],'good');
}
function tierOf(p){return p>=100?['🏆','Flawless!','Every single note was right first time — superb.']:p>=95?['🌟','Outstanding!','Almost perfect.']:p>=85?['🎉','Great playing!','Really solid.']:p>=70?['👏','Nice work!','You\'re getting there.']:['💪','Good effort!','Every run gets cleaner — try the trouble spots below.'];}
function chime(){try{if(!ac)return;const t0=ac.currentTime;[72,76,79,84].forEach((m,i)=>{const o=ac.createOscillator(),g=ac.createGain(),t=t0+i*.12;o.type='triangle';o.frequency.value=440*Math.pow(2,(m-69)/12);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.2,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.6);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.65);});}catch(e){}}
// ---------- guided mode: repeat a bar with a mistake until it is solid ----------
function guidedLoop(st){ // call after S.idx++; returns true if it moved back to repeat the bar
  if(!$('seq').checked||S.drillRun||!st)return false;
  const ms=S.steps.filter(x=>x.measure===st.measure);
  if(ms[ms.length-1]!==st)return false;
  const clean=ms.every(x=>!x.errs),need=spNeed();
  const start=()=>{S.idx=S.steps.indexOf(ms[0]);S.hit=new Set();ms.forEach(x=>{x.firstAt=null;if(x.errs)x.hadErr=true;x.errs=0;x.notes.forEach(n=>{if(n.missed)n.hadMiss=true;n.missed=false;});});metStart(S.idx);};
  if(S.loop&&S.loop.measure===st.measure){
    S.loop.streak=clean?S.loop.streak+1:0;
    if(S.loop.streak>=need){S.loop=null;say(`✓ Bar ${st.measure+1} is solid — carrying on.`,'good');return false;}
    start();
    say(clean?`✓ Clean ${S.loop.streak}/${need} — again.`:`✗ Not clean — count reset to 0/${need}. Again.`,clean?'good':'bad');
    return true;
  }
  if(!clean){
    S.loop={measure:st.measure,streak:0};start();
    say(`Mistake in bar ${st.measure+1} — let's repeat it until you get ${need} clean runs in a row.`,'bad');
    return true;
  }
  return false;
}

// ---------- smart practice: drill trouble measures, then back to the full song ----------
const spNeed=()=>Math.max(1,+$('spNeed').value||2);
function spInfo(){
  if(S&&S.loop)return `🔁 Repeating bar ${S.loop.measure+1}: clean runs in a row ${S.loop.streak}/${spNeed()}. A mistake resets the count.`;
  if(!$('sp').checked||!S||!S.sp)return '';
  const sp=S.sp;
  if(sp.phase==='drill')return `🎯 Drilling measure ${sp.queue[0]+1}: clean runs in a row ${sp.streak}/${spNeed()}. Trouble measures left: ${sp.queue.map(m=>m+1).join(', ')}. Then back to the full song.`;
  return `🎼 Full pass ${sp.fullRuns+1}${sp.fixed.length?` — drilled so far: measures ${sp.fixed.join(', ')}`:''}. Any mistakes get drilled afterwards.`;
}
function spSummary(){
  if(!$('sp').checked||!S.sp||!S.sp.fixed.length)return '';
  return `<div>Smart practice: drilled measures ${S.sp.fixed.join(', ')}, then finished with a clean full pass (${S.sp.fullRuns} full pass${S.sp.fullRuns>1?'es':''}).</div>`;
}
function spAfterRun(){ // true = more practice queued, false = show the normal summary
  if(!S.sp)S.sp={phase:'full',queue:[],streak:0,fixed:[],fullRuns:0};
  const sp=S.sp,byM={};
  S.steps.forEach(st=>{if(bad(st))byM[st.measure]=1;});
  const bad=Object.keys(byM).map(Number).sort((a,b)=>a-b);
  if(sp.phase==='full'){
    sp.fullRuns++;
    if(!bad.length)return false;
    sp.queue=bad;sp.phase='drill';sp.streak=0;
    bad.forEach(m=>{if(!sp.fixed.includes(m+1))sp.fixed.push(m+1);});sp.fixed.sort((a,b)=>a-b);
    buildSteps({keep:true,from:bad[0],to:bad[0]});
    say(`Full pass done — ${bad.length} measure${bad.length>1?'s':''} had mistakes. Let's drill measure ${bad[0]+1}.`,'bad');
    return true;
  }
  const m=sp.queue[0];
  sp.streak=bad.length?0:sp.streak+1;
  let msg;
  if(sp.streak>=spNeed()){
    sp.queue.shift();sp.streak=0;
    if(!sp.queue.length){
      sp.phase='full';buildSteps({keep:true});
      say(`✓ Measure ${m+1} is solid. All trouble spots drilled — back to the full song.`,'good');return true;
    }
    msg=`✓ Measure ${m+1} is solid. Next: measure ${sp.queue[0]+1}.`;
  }else msg=bad.length?`Not clean yet — measure ${m+1} again.`:`✓ Clean! ${sp.streak}/${spNeed()} — once more.`;
  const t=sp.queue[0];buildSteps({keep:true,from:t,to:t});
  say(msg,bad.length?'bad':'good');
  return true;
}
$('sp').onchange=()=>{if(S){buildSteps();say($('sp').checked?'Smart practice on — play the song; mistakes will be drilled afterwards.':'Smart practice off.');}};
function showGhost(m,st){
  const n=st.notes[0],sys=S.systems[n.sys];const g=S.ghostG;g.innerHTML='';
  const staff=m>=60?0:1,sharp=[1,3,6,8,10].includes(m%12);
  const base=['C','C','D','D','E','F','F','G','G','A','A','B'][m%12];
  const pos=(Math.floor(m/12)-1)*7+STEP_IDX[base],y=yAt(sys,staff,pos),x=n.x+22;
  el('ellipse',{cx:x,cy:y,rx:6.2,ry:4.6,transform:`rotate(-20 ${x} ${y})`,fill:'#dc2626',opacity:.85},g);
  if(sharp){const t=el('text',{x:x-13,y,'font-size':18,fill:'#dc2626','text-anchor':'middle','dominant-baseline':'central'},g);t.textContent='♯';}
  const base0=posBase(staff);
  for(let p=base0-2;p>=pos;p-=2)el('line',{x1:x-9,x2:x+9,y1:yAt(sys,staff,p),y2:yAt(sys,staff,p),stroke:'#dc2626'},g);
  for(let p=base0+10;p<=pos;p+=2)el('line',{x1:x-9,x2:x+9,y1:yAt(sys,staff,p),y2:yAt(sys,staff,p),stroke:'#dc2626'},g);
  clearTimeout(S.ghostT);S.ghostT=setTimeout(()=>g.innerHTML='',1800);
}


// ---------- metronome (optional) ----------
const met={on:false};
const spbOf=()=>60/(+$('bpm').value||60);
const clockOf=q=>met.t0+(q-met.first)*met.spb;
// Where the clicks sound: on the piano over MIDI (drum channel 10 wood block, or a short high note), else through the app.
function metOutChoice(){try{return localStorage.getItem('pianoTutor.metOut3')||'drum';}catch(e){return 'roland';}}
// ---- Roland piano's built-in metronome over SysEx (as used by the Roland Piano App; FP-10/FP-30 family) ----
// DT1: F0 41 10 00 00 00 28 12 <addr x4> <data> <checksum> F7.  Addresses (community-documented):
// 01 00 03 06 remote control on · 01 00 03 09 tempo (2 bytes, 7-bit) · 01 00 02 1F beat (2/4=1,3/4=2,4/4=3…)
// 01 00 05 09 metronome on/off toggle · 01 00 01 0F metronome status (read)
const RM={on:false,timers:[]};
const rmSum=a=>(128-(a.reduce((x,y)=>x+y,0)%128))%128;
function rmSend(out,cmd,addr,data,ts){const body=[...addr,...data];try{out.send([0xF0,0x41,0x10,0x00,0x00,0x00,0x28,cmd,...body,rmSum(body),0xF7],ts);return true;}catch(e){console.error(e);return false;}}
const rmDT1=(out,addr,data,ts)=>rmSend(out,0x12,addr,data,ts);
function rmUsable(){return metOutChoice()==='roland'&&midiSysex&&!!pickOutput();}
function rmQuery(){const out=midiSysex&&pickOutput();if(out)rmSend(out,0x11,[1,0,1,0x0F],[0,0,0,1]);}
function rmOnSysex(d){ // reply / change notice for the metronome status
  if(d.length>=14&&d[1]===0x41&&d[7]===0x12&&d[8]===1&&d[9]===0&&d[10]===1&&d[11]===0x0F)RM.on=d[12]!==0;
}
function rmPrepare(bpm,beats){ // remote on, tempo, time signature
  const out=pickOutput();if(!out)return null;bpm=Math.max(20,Math.min(250,Math.round(bpm)));
  rmDT1(out,[1,0,3,6],[1]);rmDT1(out,[1,0,3,9],[bpm>>7,bpm&0x7F]);
  const bt={2:1,3:2,4:3,5:4,6:5}[beats];if(bt)rmDT1(out,[1,0,2,0x1F],[bt]);
  rmQuery();return out;
}
function rmStartAt(bpm,beats,ts){ // ts = performance.now() time of the first click
  const out=rmPrepare(bpm,beats);if(!out)return false;rmClear();
  RM.timers.push(setTimeout(()=>{ // if it's already running, restart it so beat 1 lands on our count-in
    if(RM.on){rmDT1(out,[1,0,5,9],[0]);setTimeout(()=>{rmDT1(out,[1,0,5,9],[0]);RM.on=true;},40);}
    else{rmDT1(out,[1,0,5,9],[0]);RM.on=true;}
  },Math.max(0,ts-performance.now())));
  return true;
}
function rmClear(){RM.timers.forEach(clearTimeout);RM.timers=[];}
function rmStop(){rmClear();if(!RM.on)return;const out=pickOutput();if(out)rmDT1(out,[1,0,5,9],[0]);RM.on=false;setTimeout(rmQuery,300);}
function sendClick(out,accent,ts){
  const mode=metOutChoice(),drum=mode==='drum';
  const st=drum?0x99:0x91,note=drum?(accent?76:77):(accent?96:91),vel=accent?110:75; // 76/77 = hi/low wood block
  try{out.send([st,note,vel],ts);out.send([st-0x10,note,0],ts+60);return true;}catch(e){console.error(e);return false;}
}
function metClick(accent,ts,out){ // ts = performance.now() time; returns true if the click went to the piano
  const ch=metOutChoice();if(ch==='app'||ch==='roland')return false;
  out=out||pickOutput();if(!out)return false;
  return sendClick(out,accent,ts);
}
function testClick(){
  const r=$('testRes'),out=pickOutput();
  if(metOutChoice()==='app'){r.textContent='Clicks are set to play on this device.';return;}
  if(!out){r.textContent='No piano output found. Tap Connect piano first.';return;}
  if(metOutChoice()==='roland'){
    if(!midiSysex){r.textContent='This browser didn\'t allow the extra MIDI access needed to control the piano\'s metronome. Tap Connect piano again and allow it, or pick another click option.';return;}
    rmStartAt(100,4,performance.now()+100);r.textContent='Your piano\'s metronome should be clicking at 100 BPM for 4 seconds…';
    setTimeout(()=>{rmStop();r.textContent=`Sent to “${out.name}”. Did the piano's metronome play (and stop by itself)? If its display showed a different tempo than 100, let Claude know.`;},4100);return;}
  const t=performance.now();[0,1,2,3].forEach(i=>sendClick(out,i===0,t+i*500));
  setTimeout(()=>{r.textContent=`Sent 4 clicks to “${out.name}”. Heard them? If not, choose a different click option above.`;},2100);
}
function metStop(){clearInterval(met.timer);if(met.rm){met.rm=false;rmStop();}met.on=false;$('beat').textContent='';}
function metStart(fromIdx){
  metStop();fromIdx=typeof fromIdx==='number'?fromIdx:0;
  if(!$('met').checked||!S||!S.steps||!S.steps.length)return;
  ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();
  const first=S.steps[fromIdx],m0=S.score.measures[first.measure];
  met.spb=spbOf();met.bpb=Math.max(1,parseInt(m0.beats)||4);met.first=first.t;met.Q0=m0.startQ;
  met.t0=ac.currentTime+.4-(met.Q0-met.bpb-met.first)*met.spb;
  met.k=-met.bpb;met.on=true;met.lastBars=undefined;
  met.rm=rmUsable()&&rmStartAt(60/met.spb,met.bpb,performance.now()+Math.max(0,(clockOf(met.Q0+met.k)-ac.currentTime)*1000));
  S.steps.slice(fromIdx).forEach(s=>s.timing=null);
  met.timer=setInterval(metTick,25);
  say(`Count-in: ${met.bpb} beats`);
}
function metTick(){
  while(met.on){
    const q=met.Q0+met.k,time=clockOf(q);
    if(time>ac.currentTime+.15)break;
    const accent=((met.k%met.bpb)+met.bpb)%met.bpb===0,num=((met.k%met.bpb)+met.bpb)%met.bpb+1,cin=met.k<0;
    if(!met.rm&&!metClick(accent,performance.now()+Math.max(0,(time-ac.currentTime)*1000)))metBeep(accent,time);
    setTimeout(()=>{const b=$('beat');b.textContent=(cin?'count-in ':'')+'● '+num;b.style.color=accent?'#dc2626':'#2563eb';},Math.max(0,(time-ac.currentTime)*1000));
    met.k++;
  }
}
function metBeep(accent,time){
    const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=accent?1500:1000;
    g.gain.setValueAtTime(.0001,Math.max(time,ac.currentTime));g.gain.exponentialRampToValueAtTime(.3,Math.max(time,ac.currentTime)+.003);
    g.gain.exponentialRampToValueAtTime(.0001,Math.max(time,ac.currentTime)+.06);
    o.connect(g).connect(ac.destination);o.start(Math.max(time,ac.currentTime));o.stop(Math.max(time,ac.currentTime)+.08);
}
function timingOffset(arr){const v=arr.slice().sort((a,b)=>a-b),md=v[Math.floor(v.length/2)];return Math.max(-200,Math.min(200,md));}
function timingOf(st){
  if(!met.on||!st)return '';
  const raw=((st.firstAt||ac.currentTime)-clockOf(st.t))*1000,barMs=met.bpb*met.spb*1000;
  // came in a bar or two late (or paused for whole bars)? that's still in time, so judge against the nearest bar line
  const bars=Math.round(raw/barMs),ms=raw-bars*barMs;st.timing=ms;st.bars=bars;
  let sync='';
  if(met.lastBars===undefined){if(bars>0)sync=` · came in ${bars} bar${bars>1?'s':''} late — fine, you're in sync`;}
  else if(bars!==met.lastBars)sync=' · re-synced, still in time';
  met.lastBars=bars;
  // Bluetooth MIDI delays both the clicks and your notes, so a steady lag is latency, not you: judge against your usual offset
  const prev=S.steps.filter(x=>x!==st&&x.timing!=null).map(x=>x.timing);
  const off=prev.length>=3?timingOffset(prev):0,dev=ms-off;
  const beats=dev/1000/met.spb,a=Math.abs(Math.round(dev));
  if(Math.abs(beats)<=.35)return ' on time'+sync;
  return ` ${beats>0?'late':'early'} ${a}ms`+sync;
}
function timingSummary(){
  const t=S.steps.filter(s=>s.timing!=null);if(!t.length)return '';
  const ok=t.filter(s=>Math.abs(s.timing/1000/met.spb)<=.25).length;
  const mean=t.reduce((a,s)=>a+s.timing,0)/t.length;
  return `<div>Timing: ${ok}/${t.length} notes on the beat; on average ${Math.abs(Math.round(mean))} ms ${mean>0?'behind':'ahead of'} the click.</div>`;
}
$('met').onchange=()=>{if($('met').checked)buildSteps();else{metStop();say('Metronome off — wait mode only.');}};
$('bpm').onchange=()=>$('met').checked&&buildSteps();

// ---------- keyboard ----------
const keyMark=new Map(),keyTimers=new Map(),down=new Set();let kbLo=48,kbHi=84;
function buildKeyboard(){
  const sc=S.score,ms=sc.notes.filter(n=>!n.rest).map(n=>n.midi);
  kbLo=Math.floor(Math.min(48,...ms)/12)*12;kbHi=Math.ceil((Math.max(83,...ms)+1)/12)*12-1;
  const svg=$('kb');svg.innerHTML='';const whites=[];
  for(let m=kbLo;m<=kbHi;m++)if(![1,3,6,8,10].includes(m%12))whites.push(m);
  const ww=800/whites.length,wx={};whites.forEach((m,i)=>wx[m]=i*ww);
  svg.setAttribute('viewBox',`0 0 800 ${ww*4.6+14}`);
  const H=ww*4.6;
  whites.forEach(m=>{const r=el('rect',{x:wx[m]+.5,y:0,width:ww-1,height:H,fill:'#fff',stroke:'#475569',rx:3,'data-m':m},svg);
    if(m%12===0){const t=el('text',{x:wx[m]+ww/2,y:H+11,'font-size':10,'text-anchor':'middle',fill:'#64748b'},svg);t.textContent='C'+(m/12-1);}});
  for(let m=kbLo;m<=kbHi;m++)if([1,3,6,8,10].includes(m%12)){
    el('rect',{x:wx[m-1]+ww*.66,y:0,width:ww*.68,height:H*.6,fill:'#111',stroke:'#000',rx:2,'data-m':m},svg);}
  svg.querySelectorAll('rect[data-m]').forEach(r=>{
    const m=+r.dataset.m;
    r.addEventListener('pointerdown',e=>{e.preventDefault();r.setPointerCapture?.(e.pointerId);vOn(m);});
    r.addEventListener('pointerup',()=>vOff(m));r.addEventListener('pointercancel',()=>vOff(m));
  });
  refreshKeys();
}
function refreshKeys(){
  const st=S&&cur(),exp=new Map();
  if(st)st.notes.forEach(n=>{if(!S.hit.has(n.midi))exp.set(n.midi,n.staff?'#c4b5fd':'#93c5fd');});
  $('kb').querySelectorAll('rect[data-m]').forEach(r=>{
    const m=+r.dataset.m,black=[1,3,6,8,10].includes(m%12),mk=keyMark.get(m);
    let f=black?'#111':'#fff';
    if(exp.has(m))f=exp.get(m);
    if(mk==='ok')f='#4ade80';else if(mk==='bad')f='#ef4444';else if(mk==='pend')f='#cbd5e1';
    r.setAttribute('fill',f);
  });
}
function noteOff(m){
  down.delete(m);
  clearTimeout(keyTimers.get(m));
  keyTimers.set(m,setTimeout(()=>{keyMark.delete(m);refreshKeys();},450));
}
// virtual input (click / computer keyboard) with a little synth
let ac=null;const voices=new Map();
function vOn(m){if(voices.has(m))return;ac=ac||new (window.AudioContext||window.webkitAudioContext)();
  const o=ac.createOscillator(),g=ac.createGain();o.type='triangle';o.frequency.value=440*Math.pow(2,(m-69)/12);
  g.gain.setValueAtTime(.0001,ac.currentTime);g.gain.exponentialRampToValueAtTime(.25,ac.currentTime+.01);
  o.connect(g).connect(ac.destination);o.start();voices.set(m,[o,g]);noteOn(m);}
function vOff(m){const v=voices.get(m);if(!v)return;const [o,g]=v;
  g.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+.25);o.stop(ac.currentTime+.3);voices.delete(m);noteOff(m);}
const KMAP={a:0,w:1,s:2,e:3,d:4,f:5,t:6,g:7,y:8,h:9,u:10,j:11,k:12,o:13,l:14,p:15,';':16};let kOct=60;
addEventListener('keydown',e=>{
  if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||e.repeat||e.metaKey||e.ctrlKey)return;
  const k=e.key.toLowerCase();
  if(k==='z'){kOct-=12;return;}if(k==='x'){kOct+=12;return;}
  if(k in KMAP)vOn(kOct+KMAP[k]);
});
addEventListener('keyup',e=>{const k=e.key.toLowerCase();if(k in KMAP)vOff(kOct+KMAP[k]);});

// ---------- Web MIDI ----------
let midiAccess=null,curInput=null,midiSysex=false;
async function connectMidi(){
  if(!navigator.requestMIDIAccess){setStatus(false,'MIDI: not supported in this browser (use Chrome/Edge)');return;}
  // SysEx lets the app drive the piano's own metronome (Roland); fall back to plain MIDI if refused.
  // only ask for SysEx (the extra permission prompt) when the Roland metronome option is chosen
  try{if(metOutChoice()!=='roland')throw 0;midiAccess=await navigator.requestMIDIAccess({sysex:true});midiSysex=true;}
  catch(e){try{midiAccess=await navigator.requestMIDIAccess();midiSysex=false;}catch(e2){setStatus(false,'MIDI: permission denied');return;}}
  setTimeout(()=>rmQuery(),800);
  midiAccess.onstatechange=refreshInputs;refreshInputs();
  try{localStorage.setItem('pianoTutor.midi','1');}catch(e){}
}
function setStatus(on,t){$('midiStatus').className='dot '+(on?'on':'off');$('midiName').textContent=on?t.replace(/^MIDI: /,''):'Connect piano';$('btnMidi').title=t;$('midiText').textContent=t.replace(/^MIDI: /,'');}
function listInputs(){const a=[];if(midiAccess.inputs.forEach)midiAccess.inputs.forEach(i=>a.push(i));else for(const i of midiAccess.inputs.values())a.push(i);return a;}
let lastKey='',attached=[];
const midiHeld=new Map(),midiLog=[];
function onMidi(e){
  const d=e.data||[];
  if(d[0]===0xF0){rmOnSysex(d);return;}const key=d.join(',')+'|'+e.timeStamp;if(key===lastKey)return;lastKey=key;
  const [st,n,v]=d,c=st&0xf0;
  const src=e.currentTarget||e.target;if(src&&src.name)lastInName=src.name;
  const hex=[...d].map(x=>x.toString(16).padStart(2,'0')).join(' ');
  const isOn=c===0x90&&v>0,isOff=c===0x80||(c===0x90&&v===0);
  let note='';
  if(isOn){
    // a key that is already down can't be struck again: ignore repeated note-ons (stuck/duplicate messages)
    if(midiHeld.has(n)&&Date.now()-midiHeld.get(n)<8000){note=' (ignored: key already down)';}
    else{midiHeld.set(n,Date.now());noteOn(n);note=' (note on '+midiName(n)+')';}
  }else if(isOff){midiHeld.delete(n);noteOff(n);note=' (note off)';}
  if(st<0xf0){midiLog.push(hex+note);if(midiLog.length>4)midiLog.shift();
    $('midiLast').textContent='last MIDI: '+midiLog.slice().reverse().join('  ‹  ');}
}
function refreshInputs(){
  const ins=listInputs(),sel=$('midiSel');
  sel.innerHTML=ins.map(i=>`<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('');
  sel.style.display=ins.length>1?'':'none';
  if(!ins.length){setStatus(false,'MIDI: no input found — pair the piano first');return;}
  attached.forEach(i=>{try{i.onmidimessage=null;i.removeEventListener&&i.removeEventListener('midimessage',onMidi);}catch(e){}});
  attached=ins;
  ins.forEach(i=>{try{i.onmidimessage=onMidi;i.addEventListener&&i.addEventListener('midimessage',onMidi);const o=i.open&&i.open();o&&o.catch&&o.catch(()=>{});}catch(e){console.error(e);}});
  setStatus(true,'MIDI: '+ins.map(i=>i.name).join(' + '));pbLabel();
  if(coachOn()&&CO.mode==='listen'&&!PB.on&&CO.last)coListenRefresh();
  refreshOutSel();const o=pickOutput();$('midiText').textContent+=o?` — Listen plays on “${o.name}”`:' — no output found, so Listen uses the app\'s sound';
}

$('btnMidi').onclick=connectMidi;
$('outSel').onchange=()=>{try{localStorage.setItem('pianoTutor.out',$('outSel').value);}catch(e){}pbLabel();};
$('btnTestSound').onclick=testSound;
$('btnTestClick').onclick=testClick;
$('metOut').value=metOutChoice();
$('metOut').onchange=()=>{try{localStorage.setItem('pianoTutor.metOut3',$('metOut').value);}catch(e){}if($('metOut').value==='roland'&&!midiSysex&&midiAccess)connectMidi();};


// ---------- saved progress (localStorage) ----------
const STORE_KEY='pianoTutor.v1';
let DB={songs:{},last:null},dbOk=true;
function dbLoad(){try{const j=localStorage.getItem(STORE_KEY);if(j){const o=JSON.parse(j);DB={songs:o.songs||{},last:o.last||null};}}catch(e){dbOk=false;}}
function dbSave(){try{localStorage.setItem(STORE_KEY,JSON.stringify({songs:DB.songs,last:DB.last}));return true;}catch(e){dbOk=false;return false;}}
function hashStr(str){let h=5381;for(let i=0;i<str.length;i++)h=((h<<5)+h+str.charCodeAt(i))|0;return (h>>>0).toString(36);}
const songRec=()=>DB.songs[S.songId];
function recordMeasure(mi,clean){
  if(clean&&coachOn()&&(CO.mode==='run'||(CO.mode==='fix'&&CO.fixStep!=='hand')))coCredit(mi);
  const r=songRec();if(!r)return;
  const m=r.measures[mi]||(r.measures[mi]={plays:0,bad:0,recent:[]});
  m.plays++;if(!clean)m.bad++;m.recent=m.recent.concat(clean?1:0).slice(-5);
  r.updated=Date.now();dbSave();markMeasures();updateProgressUI();
}
function noteMeasureProgress(st){
  if(!st)return;const ms=S.steps.filter(x=>x.measure===st.measure);
  if(ms[ms.length-1]!==st)return;recordMeasure(st.measure,ms.every(x=>!x.errs));
}
function recordSession(){
  const r=songRec();if(!r||!S.steps.length)return;
  const clean=S.steps.filter(x=>!bad(x)).length;
  const pct=Math.round(100*clean/S.steps.length);r.sessions=(r.sessions||[]).concat({ts:Date.now(),pct}).slice(-50);
  const d=dayRec();if(d){d.runs++;d.best=Math.max(d.best||0,pct);}
  r.updated=Date.now();dbSave();updateProgressUI();
}
function troubleList(){
  const r=S&&songRec();if(!r)return [];
  return Object.keys(r.measures).map(Number).filter(mi=>r.measures[mi].recent.filter(x=>x===0).length>=2).sort((a,b)=>a-b);
}
function markMeasures(){
  if(!S||!S.score)return;const ch=new Set(troubleList());
  S.score.measures.forEach((m,i)=>{if(!m.nmEl)return;const c=ch.has(i);
    m.nmEl.setAttribute('fill',c?'#ea580c':'#94a3b8');m.nmEl.setAttribute('font-weight',c?'700':'400');m.nmEl.textContent=(i+1)+(c?' ⚠':'');});
}
function updateProgressUI(){
  const box=$('progBody');if(!box||!S)return;const r=songRec();
  if(!dbOk){box.innerHTML='<p>⚠ This browser isn\'t letting the page save data, so progress won\'t be kept.</p>';return;}
  const tl=troubleList(),ss=(r&&r.sessions)||[];
  let h=`<div><b>${esc(S.score.title)}</b> — ${ss.length} full run${ss.length===1?'':'s'} saved`+
    (ss.length?`; last: ${new Date(ss[ss.length-1].ts).toLocaleDateString()}; recent scores: ${ss.slice(-5).map(x=>x.pct+'%').join(', ')}`:'')+'</div>';
  if(tl.length){
    h+='<p style="margin:8px 0 4px"><b>Trouble spots</b> (missed in 2+ of your last 5 plays):</p>';
    tl.forEach(mi=>{const m=r.measures[mi],miss=m.recent.filter(x=>x===0).length;
      h+=`<div class="tr"><span>Measure ${mi+1} — missed in ${miss} of last ${m.recent.length} plays</span><button data-act="one" data-m="${mi}">Practise</button></div>`;});
    h+='<p><button class="primary" data-act="all">Drill all trouble spots, then the full song</button></p>';
  }else h+='<p style="margin:8px 0">No trouble spots yet — they appear here once you miss the same measure more than once.</p>';
  if(r&&r.coach){const c=r.coach,hs=(c.hist||[]).slice(-7).reverse();h+=`<p style="margin:10px 0 4px"><b>Coach journey:</b> ${coPct(c)}% · ${coStageName(c)}</p>`+(hs.length?'<div class="hint">'+hs.map(x=>`${new Date(x.d).toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'})}: ${x.start}% → ${x.p}%`).join('<br>')+'</div>':'');}
  h+='<p><button data-act="reset">Reset this song\'s progress</button></p>';
  box.innerHTML=h;
}
function practiseTrouble(list){
  list=list.slice().sort((x,y)=>x-y);if(!list.length||!S)return;closeDrawer();
  if(!isCoach())setMode('coach');CO.queue=list;CO.info={};coNextBar('Drilling your trouble spots 🎯');
}
$('progBody').onclick=e=>{
  const b=e.target.closest('button');if(!b||!S)return;
  if(b.dataset.act==='one')practiseTrouble([+b.dataset.m]);
  else if(b.dataset.act==='all')practiseTrouble(troubleList());
  else if(b.dataset.act==='reset'&&confirm('Reset saved progress for this song?')){const r=songRec();r.measures={};r.sessions=[];dbSave();markMeasures();updateProgressUI();}
};
// ---------- header: one song picker, settings drawer ----------
function openPane(id){document.querySelectorAll('.pane').forEach(p=>p.classList.toggle('open',p.id===id));document.body.classList.add('drawer');}
function openDrawer(){openPane('drawer');}
function closeDrawer(){document.querySelectorAll('.pane').forEach(p=>p.classList.remove('open'));document.body.classList.remove('drawer');}
$('btnMore').onclick=openDrawer;document.querySelectorAll('.paneClose').forEach(b=>b.onclick=closeDrawer);$('drawerBg').onclick=closeDrawer;
$('btnWords').onclick=()=>openPane('wordsPane');
addEventListener('keydown',e=>{if(e.key==='Escape')closeDrawer();});
function refreshSongSel(){
  const sel=$('songSel');if(!sel)return;
  const book=[...$('demo').options].map(o=>`<option value="demo:${o.value}">${o.textContent}</option>`).join('');
  const mine=Object.entries(DB.songs).filter(([id,r])=>r.xml).map(([id,r])=>`<option value="${esc(id)}">${esc(r.title)}</option>`).join('');
  sel.innerHTML=`<optgroup label="Book songs">${book}</optgroup>`+(mine?`<optgroup label="Your songs">${mine}</optgroup>`:'')+'<option value="__load">Load a song file…</option>';
  sel.value=S?S.songId:'';
  const lt=$('libTitle');if(lt)lt.textContent=S?S.score.title:'Songs';
}
$('songSel').onchange=()=>{const v=$('songSel').value;
  if(v==='__load'){refreshSongSel();openDrawer();const f=$('file');f.closest('details').open=true;try{f.click();}catch(e){}return;}
  if(v.startsWith('demo:')){$('demo').value=v.slice(5);loadXml(DEMOS[v.slice(5)](),v);}
  else if(DB.songs[v]&&DB.songs[v].xml)loadXml(DB.songs[v].xml,v);};
function refreshSavedSelect(){refreshSongSel();
  const sel=$('saved');sel.innerHTML='<option value="">Your saved songs…</option>'+
    Object.entries(DB.songs).filter(([id,r])=>r.xml).map(([id,r])=>`<option value="${esc(id)}">${esc(r.title)}</option>`).join('');
  sel.value=S&&DB.songs[S.songId]&&DB.songs[S.songId].xml?S.songId:'';
}
$('saved').onchange=()=>{const id=$('saved').value;if(id&&DB.songs[id]&&DB.songs[id].xml)loadXml(DB.songs[id].xml,id);};
$('btnExport').onclick=()=>{const t=$('xfer');t.value=JSON.stringify({songs:DB.songs,last:DB.last});t.select();try{navigator.clipboard.writeText(t.value);}catch(e){}};
function cleanImport(o){ // only plain song records with safe ids; nothing that can touch prototypes
  const out=Object.create(null),bad=['__proto__','constructor','prototype'];
  if(!o||typeof o!=='object'||!o.songs||typeof o.songs!=='object')throw new Error('not a backup');
  const strip=v=>{if(Array.isArray(v))return v.map(strip);if(v&&typeof v==='object'){const r={};for(const k of Object.keys(v))if(!bad.includes(k))r[k]=strip(v[k]);return r;}return v;};
  for(const id of Object.keys(o.songs)){const r=o.songs[id];if(bad.includes(id)||!/^(demo|xml|wu):[A-Za-z0-9_-]{1,80}$/.test(id)||!r||typeof r!=='object'||Array.isArray(r))continue;
    const c=strip(r);c.title=String(c.title||'Untitled').slice(0,200);if(c.xml!=null&&(typeof c.xml!=='string'||c.xml.length>MAX_XML))delete c.xml;out[id]=c;}
  return out;}
$('btnImport').onclick=()=>{try{const o=JSON.parse($('xfer').value);Object.assign(DB.songs,cleanImport(o));dbSave();refreshSavedSelect();updateProgressUI();markMeasures();say('Progress imported.','good');}catch(e){say('⚠ Could not read that progress data.','bad');}};

// ---------- note names toggle ----------
function applyNames(){$('score').classList.toggle('names',$('names').checked);}
$('names').onchange=()=>{applyNames();try{localStorage.setItem('pianoTutor.names',$('names').checked?'1':'0');}catch(e){}};
try{$('names').checked=localStorage.getItem('pianoTutor.names')==='1';}catch(e){}

// ---------- keyboard visibility ----------
function applyKb(){$('kb').style.display=$('showKb').checked?'block':'none';if(S){fitScoreWrap();moveCursor();}}
$('showKb').onchange=()=>{applyKb();try{localStorage.setItem('pianoTutor.kb',$('showKb').checked?'1':'0');}catch(e){}};
try{if(localStorage.getItem('pianoTutor.kb')==='0')$('showKb').checked=false;}catch(e){}

// ---------- hand selection ----------
function syncHandBtns(){document.querySelectorAll('#handBtns button').forEach(b=>b.classList.toggle('on',b.dataset.h===$('hands').value));}
function setHands(v){$('hands').value=v;syncHandBtns();if(S)buildSteps();}
document.querySelectorAll('#handBtns button').forEach(b=>b.onclick=()=>{setHands(b.dataset.h);
  if(S)say(b.dataset.h==='both'?'Both hands.':`${b.dataset.h==='right'?'Right':'Left'} hand only — the other hand is greyed out.`);});
$('seq').onchange=()=>{if(!S)return;if($('seq').checked){setHands('right');say('Guided practice: right hand first, then left, then both. Any bar with a mistake repeats until you play it cleanly '+spNeed()+' times in a row.');}};
syncHandBtns();

// ---------- music words: glossary, quiz and score labels ----------
const MF="'Noto Music','Bravura','Segoe UI Symbol','Apple Symbols',serif";
const mini=(inner,hl)=>`<svg viewBox="0 -2 120 62" width="120" height="62">${[12,20,28,36,44].map(y=>`<line x1="4" x2="116" y1="${y}" y2="${y}" stroke="${y===hl?'#7c3aed':'#94a3b8'}" stroke-width="${y===hl?2:1}"/>`).join('')}${inner}</svg>`;
const hd=(x,y,o)=>`<ellipse cx="${x}" cy="${y}" rx="5" ry="3.7" transform="rotate(-20 ${x} ${y})" fill="${o?'#fff':'#222'}" stroke="#222" stroke-width="1.3"/>`;
const sm=(x,y,len)=>`<line x1="${x+4.6}" x2="${x+4.6}" y1="${y}" y2="${y-(len||26)}" stroke="#222" stroke-width="1.3"/>`;
const lg=(x,y)=>`<line x1="${x-9}" x2="${x+9}" y1="${y}" y2="${y}" stroke="#222"/>`;
const gl=(x,y,s,c,fs)=>`<text x="${x}" y="${y}" font-size="${fs||18}" text-anchor="middle" dominant-baseline="central" fill="#222" font-family="${MF}">${c}</text>`;
const WORDS=[
 {t:'Staff',a:'stave',d:'The 5 lines and 4 spaces that notes sit on. Higher on the lines = higher sound.',tip:'Five lines — like the five fingers on your hand.',pic:mini('')},
 {t:'Grand staff',d:'Two staves joined by a brace: treble on top, bass underneath. Piano music uses it so both hands can be read together.',tip:'Top staff = right hand, bottom staff = left hand (usually).'},
 {t:'Treble clef',a:'G clef',d:'The curly sign at the start of the top staff. Its curl wraps around the 2nd line, which is the G above middle C. Used for higher notes — usually the right hand.',tip:'The curl hugs the G line (highlighted).',pic:mini(gl(22,30,0,'𝄞',46),36)},
 {t:'Bass clef',a:'F clef',d:'The sign at the start of the bottom staff. Its two dots sit either side of the 4th line, which is the F below middle C. Used for lower notes — usually the left hand.',tip:'The two dots hug the F line (highlighted).',pic:mini(gl(22,26,0,'𝄢',34),20)},
 {t:'Middle C',d:'The C closest to the middle of the keyboard. On paper it sits on a short line just below the treble staff (or just above the bass staff).',tip:'Home base — the meeting point of both hands.',pic:mini(lg(60,52)+hd(60,52,0)+sm(60,52))},
 {t:'Ledger line',d:'A short extra line for a note that is too high or too low to fit on the staff.',tip:'A little ladder rung added above or below the staff.',pic:mini(lg(45,4)+hd(45,4,0)+lg(80,52)+hd(80,52,0))},
 {t:'Bar line',d:'A straight up-and-down line that divides the staff into measures.',tip:'Bars keep the beats in tidy boxes.',pic:mini('<line x1="60" x2="60" y1="12" y2="44" stroke="#222" stroke-width="1.5"/>')},
 {t:'Measure',a:'bar',d:'The space between two bar lines. Bar lines divide the music into measures, and the notes in each measure add up to the number of counts the time signature asks for — 4 counts in 4/4.',tip:'In 4/4, count 1-2-3-4 in every measure.'},
 {t:'Double bar line',d:'A thin line and a thick line together at the very end of the piece.',tip:'Thick line = full stop.',pic:mini('<line x1="100" x2="100" y1="12" y2="44" stroke="#222" stroke-width="1.2"/><rect x="105" y="12" width="4" height="32" fill="#222"/>')},
 {t:'Time signature',d:'The numbers at the start of the music. Top number = how many beats (counts) in each measure; bottom number = which kind of note gets one beat. 4/4 means 4 beats in each measure, and the quarter note gets 1 beat.',tip:'Top = how many; bottom = what kind.',pic:mini('<text x="60" y="27" font-size="19" font-weight="700" text-anchor="middle" font-family="serif">4</text><text x="60" y="43" font-size="19" font-weight="700" text-anchor="middle" font-family="serif">4</text>')},
 {t:'Beat',a:'count',d:'The steady pulse of the music — what you tap your foot to and count.',tip:'The metronome clicks the beat for you.'},
 {t:'Counting',d:'Saying the beat numbers out loud as you play: “1 - 2 - 3 - 4” in every measure of 4/4. Hold each note for as many numbers as it gets counts.',tip:'Count out loud — it stops long notes being cut short.'},
 {t:'Note values',d:'How long each note lasts in 4/4: quarter = 1 count, half = 2 counts, whole = 4 counts. 4 quarters = 2 halves = 1 whole = one full measure.',tip:'Each one doubles: 1 → 2 → 4.',pic:mini(hd(25,36,0)+sm(25,36)+hd(60,36,1)+sm(60,36)+hd(95,36,1)+'<text x="25" y="56" font-size="10" text-anchor="middle" fill="#5b21b6">1</text><text x="60" y="56" font-size="10" text-anchor="middle" fill="#5b21b6">2</text><text x="95" y="56" font-size="10" text-anchor="middle" fill="#5b21b6">4</text>')},
 {t:'Tempo',d:'How fast the music goes. Written in words above the music (“Moderately fast”) or as BPM — beats per minute.',tip:'Tempo = time = speed.'},
 {t:'Whole note',d:'A hollow note with no stem. Lasts 4 counts — count “1 - 2 - 3 - 4”.',tip:'Whole = a whole measure of 4/4.',pic:mini(hd(60,28,1))},
 {t:'Half note',d:'A hollow note with a stem. Lasts 2 counts — count “1 - 2”.',tip:'Half of a whole note.',pic:mini(hd(60,32,1)+sm(60,32))},
 {t:'Quarter note',d:'A filled-in note with a stem. Lasts 1 count — count “1”.',tip:'Four of them fill a 4/4 measure.',pic:mini(hd(60,32,0)+sm(60,32))},
 {t:'Eighth note',d:'A filled-in note with a stem and a flag. Lasts half a beat, so two fit in one beat.',tip:'The flag makes it fly by twice as fast.',pic:mini(hd(60,36,0)+sm(60,36)+'<path d="M64.6 10 c0 8 10 9 6 22" stroke="#222" fill="none" stroke-width="1.5"/>')},
 {t:'Dotted note',d:'A dot after a note adds half its length again. A dotted half note lasts 3 beats.',tip:'Dot = “and half as much again”.',pic:mini(hd(55,32,1)+sm(55,32)+'<circle cx="67" cy="30" r="1.8" fill="#222"/>')},
 {t:'Rest',d:'A sign for silence. Each note length has a matching rest. The whole rest hangs down from the 4th line; the half rest sits on the middle line.',tip:'Half rest looks like a hat; whole rest looks like a hole.',pic:mini('<rect x="34" y="20" width="14" height="5" fill="#222"/><rect x="74" y="23" width="14" height="5" fill="#222"/>')},
 {t:'Tie',d:'A curved line joining two notes of the same pitch. Play the first note and keep holding it for both lengths — don\'t play it again.',tip:'Tie = same note, one press, hold on.',pic:mini(hd(40,32,1)+sm(40,32)+hd(85,32,1)+sm(85,32)+'<path d="M42 38 Q62 48 83 38" stroke="#222" fill="none" stroke-width="1.3"/>')},
 {t:'Chord',d:'Three or more notes played at the same time. Mary Ann\'s right hand plays G7 and C chords.',tip:'Notes stacked like a snowman = play them together.',pic:mini(lg(60,52)+hd(60,52,0)+hd(60,44,0)+hd(60,36,0)+sm(60,52,40))},
 {t:'Chord symbol',d:'A letter written above the music (like C or G7) that names the chord to play there.',tip:'The letter is the chord\'s name tag.'},
 {t:'Melody',d:'The tune — the part you would sing or hum. In Mary Ann the left hand plays the melody (the words follow it).',tip:'Melody = the part you\'d sing.'},
 {t:'Accompaniment',d:'The supporting part played under the melody, often chords. In Mary Ann the right hand\'s chords are the accompaniment.',tip:'It accompanies (goes along with) the tune.'},
 {t:'Incomplete measure',a:'pickup',d:'A first measure with fewer counts than the time signature says. When the Saints starts with only 3 counts; the missing count is in the last measure, so the two add up to one full measure when you repeat.',tip:'Count the missing beat silently, then come in on the next count.'},
 {t:'F chord',d:'In C position the left hand plays C, F and A together (fingers 5, 2, 1). The pinky stays on C; fingers 2 and 1 move up to F and A.',tip:'Pinky stays home on C.'},
 {t:'Lyrics',d:'The words of a song, written under the notes.',tip:'Sing them as you play to feel the rhythm.'},
 {t:'Finger numbers',d:'Small numbers by the notes telling you which finger to use: 1 = thumb, 2 = pointer, 3 = middle, 4 = ring, 5 = pinky. Same on both hands.',tip:'Thumbs are always 1.'},
 {t:'Dynamics',d:'Signs for how loud or soft to play: p (piano) = soft, mf (mezzo forte) = medium loud, f (forte) = loud.',tip:'p = peaceful, f = forceful.'},
 {t:'Sharp',d:'♯ before a note means play the very next key to the right (higher) — often a black key.',tip:'Sharp goes up, like a sharp point.',pic:mini(gl(48,28,0,'♯',20)+hd(62,28,0))},
 {t:'Flat',d:'♭ before a note means play the very next key to the left (lower).',tip:'Flat goes down, like a flat tyre.',pic:mini(gl(48,26,0,'♭',22)+hd(62,28,0))},
 {t:'Natural',d:'♮ cancels a sharp or flat, so you play the plain white key.',tip:'Back to natural — no sharp, no flat.',pic:mini(gl(48,28,0,'♮',20)+hd(62,28,0))},
 {t:'Key signature',d:'Sharps or flats just after the clef. They apply to those notes for the whole piece. No sharps or flats = key of C (all white keys).',tip:'Set once at the start, works all the way through.',pic:mini(gl(40,12,0,'♯',18))},
 {t:'Octave',d:'The distance from one note to the next note with the same letter name, 8 white keys away (C to the next C).',tip:'Octo = eight.'},
];
let WS={};try{WS=JSON.parse(localStorage.getItem('pianoTutor.words')||'{}');}catch(e){}
const wSave=()=>{try{localStorage.setItem('pianoTutor.words',JSON.stringify(WS));}catch(e){}};
const learned=w=>(WS[w.t]||0)>=3;
function wordsProgress(){$('wordProg').textContent=`${WORDS.filter(learned).length}/${WORDS.length} words learned (3 right in a row each)`;}
function renderWords(){
  $('wordList').innerHTML=WORDS.map((w,i)=>`<div class="word" id="word-${i}">${w.pic?`<div class="wpic">${w.pic}</div>`:''}<div><b>${w.t}</b>${w.a?` <small>(${w.a})</small>`:''}${learned(w)?' <small style="color:#16a34a">✓ learned</small>':''}<div>${w.d}</div><div class="tip">💡 ${w.tip}</div></div></div>`).join('');
  wordsProgress();
}
function showTerm(t){const i=WORDS.findIndex(w=>w.t===t);if(i<0)return;openPane('wordsPane');const c=$('word-'+i);
  c.scrollIntoView({behavior:'smooth',block:'center'});c.classList.remove('flash');void c.offsetWidth;c.classList.add('flash');}
let Q=null;
function quizNext(){
  const pool=WORDS.filter(w=>!learned(w)),src=pool.length?pool:WORDS;let w;
  do{w=src[Math.floor(Math.random()*src.length)];}while(src.length>1&&Q&&w===Q.w);
  const opts=[w,...WORDS.filter(o=>o!==w).sort(()=>Math.random()-.5).slice(0,3)].sort(()=>Math.random()-.5);
  const hide=s=>s.replace(new RegExp(w.t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi'),'_____');
  Q={w};
  $('quiz').innerHTML=`<div style="font-size:13px;color:#64748b">What's this called?${pool.length?'':' (all learned — revision round)'}</div><div class="qcard">${w.pic?`<div class="wpic">${w.pic}</div>`:''}<div>${hide(w.d)}</div></div><div class="qopts">${opts.map(o=>`<button data-t="${o.t}">${o.t}</button>`).join('')}</div><div id="qfb"></div>`;
}
$('quiz').onclick=e=>{
  const b=e.target.closest('button[data-t]');if(!b||!Q||Q.done)return;Q.done=true;
  const ok=b.dataset.t===Q.w.t;WS[Q.w.t]=ok?(WS[Q.w.t]||0)+1:0;wSave();renderWords();
  $('quiz').querySelectorAll('button[data-t]').forEach(x=>{if(x.dataset.t===Q.w.t)x.classList.add('right');else if(x===b)x.classList.add('wrong');});
  $('qfb').innerHTML=(ok?`✓ Yes — <b>${Q.w.t}</b>! ${learned(Q.w)?'Learned 🎉':`(${WS[Q.w.t]}/3 in a row)`} `:`✗ It's <b>${Q.w.t}</b>. `)+`💡 ${Q.w.tip} <button id="qNext" class="primary">Next</button>`;
  $('qNext').onclick=quizNext;
};
$('btnQuiz').onclick=()=>{const q=$('quiz');const show=q.style.display==='none';q.style.display=show?'block':'none';$('btnQuiz').textContent=show?'Stop test':'Test me';if(show)quizNext();};
renderWords();

// ---------- count it: note values & completing 4/4 measures (Alfred's "Writing in 4/4 Time") ----------
const NV={q:{n:'Quarter note',c:1,say:'1'},h:{n:'Half note',c:2,say:'1 - 2'},w:{n:'Whole note',c:4,say:'1 - 2 - 3 - 4'}};
const noteSvg=(k,x,y)=>k==='w'?hd(x,y,1):hd(x,y,k==='h')+sm(x,y);
const btnPic=k=>`<svg viewBox="0 0 24 40" width="18" height="30">${noteSvg(k,9,k==='w'?20:32)}</svg>`;
function barPic(items){ // a 4/4 measure on G; '?' marks the missing note
  const lines=[12,20,28,36,44].map(y=>`<line x1="4" x2="236" y1="${y}" y2="${y}" stroke="#94a3b8"/>`).join('');
  let x=44,out='';const unit=180/4;
  items.forEach(k=>{const c=k==='?'?RQ.missing:NV[k].c,w=c*unit,cx=x+12;
    if(k==='?')out+=`<rect x="${x+2}" y="4" width="${w-6}" height="48" rx="6" fill="#fff" stroke="#2563eb" stroke-dasharray="4 3"/><text x="${x+w/2-1}" y="30" font-size="20" font-weight="700" text-anchor="middle" dominant-baseline="central" fill="#2563eb">?</text>`;
    else out+=noteSvg(k,cx,36);
    x+=w;});
  return `<svg viewBox="0 -2 240 60" style="width:100%;max-width:380px;height:auto">${lines}<text x="22" y="27" font-size="19" font-weight="700" text-anchor="middle" font-family="serif">4</text><text x="22" y="43" font-size="19" font-weight="700" text-anchor="middle" font-family="serif">4</text><line x1="236" x2="236" y1="12" y2="44" stroke="#222" stroke-width="1.5"/>${out}</svg>`;
}
let RQ=null,RS={streak:0,best:0};try{RS=Object.assign(RS,JSON.parse(localStorage.getItem('pianoTutor.rhythm')||'{}'));}catch(e){}
const rqSave=()=>{try{localStorage.setItem('pianoTutor.rhythm',JSON.stringify(RS));}catch(e){}};
const pick=a=>a[Math.floor(Math.random()*a.length)];
function rqNext(){
  const head=`<div style="font-size:13px;color:#64748b">🔥 ${RS.streak} in a row · best ${RS.best}</div>`;
  if(Math.random()<.35){ // how many counts?
    const k=pick(['q','h','w']);RQ={kind:'count',ans:String(NV[k].c),k};
    $('rq').innerHTML=head+`<div class="qcard"><div class="wpic">${mini(noteSvg(k,60,k==='w'?28:36))}</div><div>In 4/4 time, how many counts does this note get?</div></div><div class="qopts">${[1,2,3,4].map(n=>`<button data-a="${n}">${n}</button>`).join('')}</div><div id="rqfb"></div>`;
  }else{ // complete the measure with one note
    const m=pick([1,1,2,2,4]);let rest=4-m;const items=[];
    while(rest>0){const k=rest>=2&&Math.random()<.5?'h':'q';items.push(k);rest-=NV[k].c;}
    items.splice(Math.floor(Math.random()*(items.length+1)),0,'?');
    RQ={kind:'fill',missing:m,ans:{1:'q',2:'h',4:'w'}[m],items};
    $('rq').innerHTML=head+`<div style="margin:6px 0">Add just <b>one</b> note so the measure adds up to <b>4 counts</b>:</div><div class="wpic" style="background:none">${barPic(items)}</div><div class="qopts" style="margin-top:8px">${['q','h','w'].map(k=>`<button data-a="${k}">${btnPic(k)} ${NV[k].n}</button>`).join('')}</div><div id="rqfb"></div>`;
  }
}
$('rq').onclick=e=>{
  const b=e.target.closest('button[data-a]');if(!b||!RQ||RQ.done)return;RQ.done=true;
  const ok=b.dataset.a===RQ.ans;RS.streak=ok?RS.streak+1:0;RS.best=Math.max(RS.best,RS.streak);rqSave();
  $('rq').querySelectorAll('button[data-a]').forEach(x=>{if(x.dataset.a===RQ.ans)x.classList.add('right');else if(x===b)x.classList.add('wrong');});
  let why;
  if(RQ.kind==='count'){const v=NV[RQ.k];why=`A ${v.n.toLowerCase()} gets <b>${v.c}</b> count${v.c>1?'s':''} — count “${v.say}”.`;}
  else{const v=NV[RQ.ans],have=RQ.items.filter(k=>k!=='?').map(k=>NV[k].c);
    why=have.length?`You have ${have.join(' + ')}${have.length>1?` = ${4-v.c}`:''} count${4-v.c>1?'s':''}, so you need <b>${v.c}</b> more: a <b>${v.n.toLowerCase()}</b>.`:`The measure is empty, so one note must last all 4 counts: a <b>whole note</b>.`;}
  $('rqfb').innerHTML=(ok?'✓ Yes! ':'✗ Not quite. ')+why+` <button id="rqNextBtn" class="primary">Next</button>`;
  $('rqNextBtn').onclick=rqNext;
};
$('btnRq').onclick=()=>{const q=$('rq');const show=q.style.display==='none';q.style.display=show?'block':'none';$('btnRq').textContent=show?'Stop counting':'🥁 Count it';if(show)rqNext();};

// labels drawn on the score (first place each thing appears); tap one to read about it
function drawLabels(){
  const g=S&&S.labelG;if(!g)return;g.innerHTML='';if(!$('labels').checked)return;
  const sc=S.score,sys=S.systems,s0=sys[0],items=[];
  const add=(t,si,row,x,y)=>{if(sys[si]&&isFinite(x)&&isFinite(y))items.push({t,si,row,x,y});};
  const m0=sc.measures[s0.ms[0]],mL=sc.measures[sc.measures.length-1];
  add('Treble clef',0,'top',L+20,s0.tb-30);add('Bass clef',0,'bot',L+18,s0.bb-22);
  if(m0.fifths)add('Key signature',0,'top',L+44,s0.tb-20);
  if(s0.tsX)add('Time signature',0,'top',s0.tsX,s0.tb-30);
  const mM=sc.measures[s0.ms[1]!=null?s0.ms[1]:s0.ms[0]];add('Measure',0,'top',(mM.x0+mM.x1)/2+20,s0.tb-40);add('Bar line',0,'bot',m0.endX,s0.bb-6);
  add('Staff',0,'top',s0.end-30,s0.tb-30);
  const lastSi=sys.findIndex(s=>s.ms.includes(sc.measures.length-1));add('Double bar line',lastSi,'bot',mL.endX,sys[lastSi]?sys[lastSi].bb-6:NaN);
  const pitched=sc.notes.filter(n=>!n.rest&&n.sys!=null).sort((a,b)=>a.t-b.t),row=n=>n.staff?'bot':'top',ny=n=>yAt(sys[n.sys],n.staff,n.pos);
  const ch=pitched.find(n=>pitched.some(o=>o!==n&&o.staff===n.staff&&Math.abs(o.t-n.t)<.001));
  if(ch)add('Chord',ch.sys,row(ch),ch.x,ny(ch));
  const rs=sc.notes.find(n=>n.rest&&n.rx!=null);if(rs)add('Rest',rs.sys,row(rs),rs.rx,(rs.staff?sys[rs.sys].bb:sys[rs.sys].tb)-28);
  const ti=pitched.find(n=>n.tieStart);if(ti)add('Tie',ti.sys,row(ti),ti.x+14,ny(ti)+12);
  const ld=pitched.find(n=>{const b=posBase(n.staff);return n.pos<=b-2||n.pos>=b+10;});if(ld)add('Ledger line',ld.sys,row(ld),ld.x+9,ny(ld)-(ld.pos%2?5:0));
  const mc=pitched.find(n=>n.midi===60);if(mc)add('Middle C',mc.sys,row(mc),mc.x,ny(mc));
  const groups={};items.forEach(it=>(groups[it.si+it.row]=groups[it.si+it.row]||[]).push(it));
  Object.values(groups).forEach(list=>{
    list.sort((a,b)=>a.x-b.x);let right=-1e9;
    list.forEach(it=>{
      const s=sys[it.si],w=it.t.length*6.4+16,ry=it.row==='top'?s.y+12:s.bb+30;
      const cx=Math.min(Math.max(it.x,right+w/2+4,L+w/2),W-R-w/2);right=cx+w/2;
      const a=el('g',{},g);a.style.cursor='pointer';
      el('line',{x1:cx,y1:ry+(it.row==='top'?8:-8),x2:it.x,y2:it.y,stroke:'#7c3aed','stroke-width':1,'stroke-dasharray':'3 2'},a);
      el('circle',{cx:it.x,cy:it.y,r:2.6,fill:'#7c3aed'},a);
      el('rect',{x:cx-w/2,y:ry-8,width:w,height:16,rx:8,fill:'#ede9fe',stroke:'#7c3aed'},a);
      const tx=el('text',{x:cx,y:ry+.5,'font-size':11,'font-weight':600,'text-anchor':'middle','dominant-baseline':'central',fill:'#5b21b6'},a);tx.textContent=it.t;
      a.addEventListener('click',()=>showTerm(it.t));
    });
  });
}
$('labels').onchange=()=>{drawLabels();try{localStorage.setItem('pianoTutor.labels',$('labels').checked?'1':'0');}catch(e){}};
try{$('labels').checked=localStorage.getItem('pianoTutor.labels')==='1';}catch(e){}

// ---------- playback: play the score on the piano (MIDI out) or through the app ----------
const PB={on:false,timers:[],active:new Set(),voices:new Set()};
function listOutputs(){const a=[],o=midiAccess&&midiAccess.outputs;if(!o)return a;try{if(o.forEach)o.forEach(x=>a.push(x));else for(const x of o.values())a.push(x);}catch(e){}return a;}
// Choosing where Listen plays. iPads also list virtual ports such as "Network Session 1", which make no sound,
// so prefer the port named like the piano that is sending notes; if unsure, send to every real port.
let lastInName='';
const isVirtual=o=>/network|session|iac|through|virtual|loopback/i.test(o.name||'');
function outChoice(){try{return localStorage.getItem('pianoTutor.out')||'auto';}catch(e){return 'auto';}}
function openOut(o){try{const r=o.open&&o.open();r&&r.catch&&r.catch(()=>{});}catch(e){}return o;}
function pickOutput(){
  const outs=listOutputs();if(!outs.length)return null;
  const ch=outChoice(),real=outs.filter(o=>!isVirtual(o));
  const byName=n=>n&&outs.find(o=>o.name===n);
  if(ch!=='auto'&&ch!=='all'&&byName(ch))return openOut(byName(ch));
  if(ch==='auto'){const inNames=[lastInName,...attached.map(i=>i.name)].filter(Boolean);
    for(const n of inNames){const o=real.find(x=>x.name===n);if(o)return openOut(o);}
    if(real.length===1)return openOut(real[0]);}
  const targets=real.length?real:outs;targets.forEach(openOut);
  return {name:targets.map(o=>o.name).join(' + '),send:d=>targets.forEach(o=>{try{o.send(d);}catch(e){console.error(e);}})};
}
function refreshOutSel(){
  const sel=$('outSel');if(!sel)return;const outs=listOutputs(),ch=outChoice();
  sel.innerHTML='<option value="auto">Automatic (recommended)</option><option value="all">Every output</option>'+outs.map(o=>`<option value="${esc(o.name)}">${esc(o.name)}${isVirtual(o)?' (virtual)':''}</option>`).join('');
  sel.value=[...sel.options].some(x=>x.value===ch)?ch:'auto';
  $('outInfo').textContent=outs.length?'Found: '+outs.map(o=>o.name).join(', '):'No MIDI outputs found yet — tap Connect piano first.';
}
function testSound(){
  const out=pickOutput(),r=$('testRes');
  if(!out){r.textContent='No piano output found. Tap Connect piano first.';return;}
  let n=0,err=null;[60,64,67,72].forEach((m,i)=>{setTimeout(()=>{try{out.send([0x90,m,90]);n++;}catch(e){err=e;}},i*250);setTimeout(()=>{try{out.send([0x80,m,0]);}catch(e){}},i*250+220);});
  setTimeout(()=>{r.textContent=err?`Couldn't send to ${out.name}: ${err.message||err}`:`Sent 4 notes to “${out.name}”. Did your piano play them? If not, pick a different output above and test again.`;},1100);
}
function pbLabel(){const b=$('btnPlay');if(!b)return;b.innerHTML=PB.on?'<svg class="ic" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" fill="currentColor"/></svg>':'<svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 5l11 7-11 7z" fill="currentColor"/></svg>';b.classList.toggle('playing',PB.on);b.setAttribute('aria-label',PB.on?'Stop':'Listen');b.title=pickOutput()?'Play the song on your piano':'Play the song through the app (connect your piano to hear it there)';}
function pbEvents(){ // one sounding note per tie chain, for the current hands and measures
  const ns=S.score.notes,ev=[];
  ns.forEach(n=>{
    if(!n.inRange||n.rest||n.tieStop)return;
    let dur=n.dur,c=n;
    while(c.tieStart){const nx=ns.find(o=>o.tieStop&&o.midi===c.midi&&o.staff===c.staff&&Math.abs(o.t-(c.t+c.dur))<.01);if(!nx)break;dur+=nx.dur;c=nx;}
    ev.push({t:n.t,dur,midi:n.midi,st:n.stp});
  });
  return ev.sort((a,b)=>a.t-b.t);
}
function pbSynth(m,t1,t2){
  const o=ac.createOscillator(),g=ac.createGain();o.type='triangle';o.frequency.value=440*Math.pow(2,(m-69)/12);
  g.gain.setValueAtTime(.0001,t1);g.gain.exponentialRampToValueAtTime(.15,t1+.01);
  g.gain.setValueAtTime(.15,Math.max(t1+.01,t2-.05));g.gain.exponentialRampToValueAtTime(.0001,t2);
  o.connect(g).connect(ac.destination);o.start(t1);o.stop(t2+.02);PB.voices.add(o);o.onended=()=>PB.voices.delete(o);
}
function pbStart(opts){ // opts.clicks: play the metronome along (one bar count-in first)
  if(!S||!S.steps||!S.steps.length)return;
  const ev=pbEvents();if(!ev.length)return;
  const clicks=opts&&opts.clicks!=null?opts.clicks:$('met').checked;
  metStop();try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();}catch(e){}
  const out=pickOutput(),spb=spbOf(),start=performance.now()+300,acStart=ac?ac.currentTime+.3:0;
  const m0=S.score.measures[S.steps[0].measure]||{},bpb=Math.max(1,parseInt(m0.beats)||4),Q0=m0.startQ!=null?m0.startQ:ev[0].t;
  const t0=clicks?Q0-bpb:ev[0].t,lastQ=Math.max(...ev.map(e=>e.t+e.dur));
  PB.on=true;PB.out=out;PB.clicks=clicks;S.idx=0;S.hit=new Set();$('summary').style.display='none';
  let i=0,k=-bpb;
  PB.rm=clicks&&rmUsable()&&rmStartAt(60/spb,bpb,start);
  const tick=()=>{
    const now=performance.now();
    while(clicks&&ac){ // metronome beats, on the piano if possible
      const q=Q0+k,at=start+(q-t0)*spb*1000;if(at>now+150||q>=lastQ-.01)break;
      const beat=((k%bpb)+bpb)%bpb,accent=beat===0,cin=k<0;
      if(!PB.on)break;if(!PB.rm&&!metClick(accent,at,out))metBeep(accent,acStart+(at-start)/1000);
      PB.timers.push(setTimeout(()=>{if(!PB.on)return;const b=$('beat');b.textContent=(cin?'count-in ':'')+'● '+(beat+1);b.style.color=accent?'#dc2626':'#2563eb';},Math.max(0,at-now)));
      k++;
    }
    while(i<ev.length){
      const e=ev[i],on=start+(e.t-t0)*spb*1000;if(on>now+150)break;
      const off=on+Math.max(.05,e.dur*spb-.04)*1000;
      if(out){const snd=d=>{try{out.send(d);}catch(err){console.error(err);PB.err=err;}};
        PB.timers.push(setTimeout(()=>{if(PB.on)snd([0x90,e.midi,80]);},Math.max(0,on-now)));
        PB.timers.push(setTimeout(()=>snd([0x80,e.midi,0]),Math.max(0,off-now)));}
      else if(ac){try{pbSynth(e.midi,acStart+(on-start)/1000,acStart+(off-start)/1000);}catch(err){console.error(err);}}
      PB.active.add(e.midi);
      PB.timers.push(setTimeout(()=>{const k=S.steps.indexOf(e.st);if(PB.on&&k>=0&&k!==S.idx){S.idx=k;S.hit=new Set();refreshAll();}},Math.max(0,on-now)));
      i++;
    }
    if(i>=ev.length){clearInterval(PB.iv);const last=ev[ev.length-1];
      PB.timers.push(setTimeout(()=>pbStop('done'),Math.max(0,start+(last.t+last.dur-t0)*spb*1000-now)+300));}
  };
  PB.iv=setInterval(tick,25);tick();pbLabel();refreshAll();
  say(out?`▶ Playing on ${out.name} at ${$('bpm').value} BPM${clicks?' with the metronome':''} — listen and follow the highlighted notes.`:`▶ Playing through the app at ${$('bpm').value} BPM (connect your piano to hear it there).`);
}
function pbHalt(){
  if(!PB.on)return;PB.on=false;clearInterval(PB.iv);PB.timers.forEach(clearTimeout);PB.timers=[];if(PB.rm){PB.rm=false;rmStop();}
  const out=PB.out;
  if(out){try{PB.active.forEach(m=>out.send([0x80,m,0]));out.send([0xB0,123,0]);if(PB.clicks)out.send([0xB9,123,0]);}catch(e){}}
  $('beat').textContent='';
  PB.voices.forEach(o=>{try{o.stop();}catch(e){}});PB.voices.clear();PB.active.clear();pbLabel();
}
function pbStop(why){pbHalt();buildSteps(S.lastOv);if(coachOn()&&CO.mode==='listen'){coOnListened();return;}say(why==='done'?'Your turn.':'Playback stopped.');}
$('btnPlay').onclick=()=>PB.on?pbStop():pbStart();

// ---------- coach: a beginner-friendly plan for learning a song ----------
// right hand -> left hand -> both hands -> with the beat (slow -> steady -> book speed).
// Each full run is watched; bars with problems are listened to, practised on their own,
// then joined to the bars around them, before going back to the whole song.
const PHS=['Right','Left','Both','Tempo'];
const PH=[{name:'Right hand',hands:'right',staff:0},{name:'Left hand',hands:'left',staff:1},{name:'Both hands',hands:'both'},{name:'With the beat',hands:'both',met:true}];
const NEED={hand:2,bar:2,connect:1};
let CO={},coSession=0;
const isCoach=()=>document.body.classList.contains('coach');
const coachOn=()=>isCoach()&&!!S&&CO.song===S.songId;
function coRec(){const r=songRec();if(!r.coach)r.coach={phase:0,level:0,target:80,tomorrow:[],cleanDays:[],heard:false,learned:false};return r.coach;}
// start near 3/4 of book speed (slow playing of a song you know tends to add mistakes), then 10 BPM steps
function tempoLadder(target){const t=Math.max(40,+target||80),st=Math.max(40,Math.round(t*.75/5)*5),a=[];for(let b=st;b<t;b+=10)a.push(b);a.push(t);return a;}
function coLevels(){return tempoLadder(coRec().target);}
function coSpeedName(i){const L=coLevels();return i>=L.length-1?'book speed':i===0?'comfortable':'quicker';}
const coHasStaff=st=>S.score.notes.some(n=>!n.rest&&n.staff===st);
function coSkipEmpty(c){while(c.phase<2&&!coHasStaff(PH[c.phase].staff))c.phase++;}
function coSetup(hands,from,to){ // from/to: 0-based measures; undefined = whole song
  const ph=PH[coRec().phase];
  $('hands').value=hands||ph.hands;syncHandBtns();
  $('met').checked=!!ph.met&&CO.mode!=='listen';$('bpm').value=ph.met?coLevels()[CO.level]:60;
  $('mFrom').value=1;$('mTo').value=S.score.measures.length;
  buildSteps(from===undefined?{keep:true}:{keep:true,from,to});
}
function coShow(sayTxt,sub,btns,note,chip){
  CO.last=[sayTxt,sub,btns,note,chip];
  const c=coRec(),L=coLevels(),box=$('coach');
  const phases=PH.map((p,i)=>`<span data-ph="${i}" title="Go to this step" class="${i<c.phase?'done':i===c.phase?'now':''}">${i<c.phase?'✓ ':''}${PHS[i]}</span>`).join('<b>›</b>');
  const ladder=c.phase===3?`<div class="cfoot">BPM ${L.map((b,i)=>`<span class="${i===CO.level?'cur':''}">${b}${i===L.length-1?'🏁':''}</span>`).join(' › ')} ${CO.level>0?'<button class="link" id="coSlower" title="Slower">◀</button>':''}${CO.level<L.length-1?'<button class="link" id="coFaster" title="Faster">▶</button>':''} <span>· goal <input type="number" id="coTarget" min="40" max="200" value="${c.target}" title="Book speed (BPM)"></span></div>`:'';
  const testing=CO.mode==='test'||CO.mode==='stest';
  box.innerHTML=`<div class="cphase">${CO.mode==='test'?'<span class="now">🎯 Test</span>':CO.mode==='stest'?'<span class="now">✅ Step test</span>':phases}${coProgHTML()}</div><div class="cline">${note?`<span class="cnote">${note}</span>`:''}<span class="csay">${sayTxt}${chip?` <span class="cchip">${chip}</span>`:''}</span>${sub?`<span class="csub">${sub}</span>`:''}</div><div class="cbtns"></div>${ladder}`;
  $('stStep').innerHTML=testing?'':coStepLine();ctlSig='';
  const bb=box.querySelector('.cbtns');(btns||[]).forEach((b,i)=>{const e=document.createElement('button');e.textContent=b.t;if(!i)e.className='primary';e.onclick=b.f;bb.appendChild(e);});
  {const tb=$('coTestBtn');if(tb)tb.onclick=coTestStart;}
  const to=$('coTestOut'),sk=$('coSkip');if(to)to.onclick=()=>coStepTest(c.phase);if(sk)sk.onclick=coSkipStep;
  if(!testing)box.querySelectorAll('.cphase span[data-ph]').forEach(e=>e.onclick=()=>coGoto(+e.dataset.ph));const pz=$('coPauseBtn');if(pz)pz.onclick=coPause;
  const cs=$('coSlower'),cf=$('coFaster');const jump=d=>{pbHalt();metStop();CO.level=Math.max(0,Math.min(coLevels().length-1,CO.level+d));CO.runFails=0;c.level=CO.level;dbSave();CO.heardLvl=CO.level;coRun(d>0?'Faster it is 💪':'A bit slower.');};
  if(cs)cs.onclick=()=>jump(-1);if(cf)cf.onclick=()=>jump(1);
  const tg=$('coTarget');if(tg)tg.onchange=()=>{c.target=Math.max(40,Math.min(200,+tg.value||80));CO.level=Math.min(CO.level,coLevels().length-1);dbSave();coRun('Book speed changed.');};
  fitScoreWrap();
}
function coStart(){
  if(!S)return;$('sp').checked=false;$('seq').checked=false;
  if(!coSession)coSession=Date.now();
  const c=coRec();coSkipEmpty(c);
  CO={song:S.songId,mode:'',queue:[],improved:[],runFails:0,level:Math.max(0,Math.min(c.level||0,coLevels().length-1))};
  if(c.session){const sn=c.session;CO.mode='paused';
    coShow('Welcome back 👋',`Resume ${coDescribe(sn)}?`,[{t:'▶ Resume',f:()=>coResume(sn)},{t:'Whole song',f:()=>{c.session=null;dbSave();coRun('');}}]);return;}
  if(c.tomorrow.length){CO.queue=c.tomorrow.slice();c.tomorrow=[];dbSave();coNextBar('Saved bars first.');return;}
  if(!c.heard){coListen(undefined,undefined,()=>{c.heard=true;dbSave();coRun('Now your turn.');},'Listen first 👂','Follow along. Know it already? Take the test.','both',false,[{t:'🎯 Test me',f:()=>coTestStart()}]);return;}
  coRun('');
}
function coListen(from,to,next,title,sub,hands,auto,extra){
  CO.mode='listen';CO.afterListen=next;
  coSetup(hands,from,to);
  const play=()=>{pbStart({clicks:!!PH[coRec().phase].met});if(!PB.on){coOnListened();return;}
    coShow(title,sub||'',[{t:'■ Stop',f:()=>pbStop()}]);};
  if(auto&&pickOutput()){play();return;}
  coShow(title,(sub?sub+' ':'')+(pickOutput()?'':' <small class="hint">· connect piano to hear it on the Roland</small>'),[{t:'▶ Play it',f:play},{t:'Skip',f:()=>coOnListened()}].concat(extra||[]));
}
function coListenRefresh(){const l=CO.last;coShow(l[0],(l[1]||'').replace(/ <small class="hint">.*<\/small>/,''),l[2],l[3],l[4]);}
function coOnListened(){const f=CO.afterListen;CO.afterListen=null;CO.mode='';if(f)f();}
function coRun(note){
  const c=coRec(),ph=PH[c.phase];
  if(c.phase===3&&CO.heardLvl!==CO.level){ // new speed: hear the timing to aim for first
    const bpm=coLevels()[CO.level];
    coListen(undefined,undefined,()=>{CO.heardLvl=CO.level;coRun(note);},`Hear it at ${bpm} BPM 👂`,
      'The timing to aim for.','both',false);return;}
  CO.mode='run';coSetup();
  coSaveRaw('run');
  coShow('Play the whole song',c.phase===3?`${coLevels()[CO.level]} BPM · on the clicks`:
    `${c.phase===2?'Both hands':ph.name} · slowly`,
    c.phase===3?[{t:'👂 Hear it',f:()=>{metStop();CO.heardLvl=-1;coRun(note);}}]:[],note);
}
function coAnalyse(pauses){
  const bars={},get=m=>bars[m]||(bars[m]={wrong:0,pause:0,timing:0,staffs:new Set()});
  S.steps.forEach(st=>{
    if(st.errs||st.hadErr){const b=get(st.measure);b.wrong++;(st.errStaff||new Set()).forEach(s=>b.staffs.add(s));}
  });
  // timing: relative to your usual offset (latency); a bar is flagged only for 2+ clearly off notes or one very off note
  const timed=S.steps.filter(st=>st.timing!=null);
  if(timed.length&&met.spb){const off=timed.length>=3?timingOffset(timed.map(x=>x.timing)):0,per={};
    timed.forEach(st=>{const b=Math.abs((st.timing-off)/1000/met.spb);if(b>.45)(per[st.measure]=per[st.measure]||[]).push(b);});
    Object.entries(per).forEach(([m,a])=>{if(a.length>=2||Math.max(...a)>.75)get(+m).timing=a.length;});}
  if(pauses){ // long pauses to find a note (only without the metronome)
    const g=[];for(let i=1;i<S.steps.length;i++){const a=S.steps[i-1],b=S.steps[i];if(a.doneAt&&b.doneAt){const gap=b.doneAt-a.doneAt;g.push({i,gap,per:gap/Math.max(.5,b.t-a.t)});}}
    const med=g.map(x=>x.per).sort((a,b)=>a-b)[Math.floor(g.length/2)]||0;
    g.forEach(x=>{if(x.gap>3000&&x.per>3*med)get(S.steps[x.i].measure).pause++;});
  }
  return bars;
}
function coAfterRun(){
  if(CO.mode==='test'){coTestResult();return true;}
  if(CO.mode==='stest'){coStepTestResult();return true;}
  const c=coRec(),bars=coAnalyse(CO.mode==='run'&&c.phase<3),bad=Object.keys(bars).map(Number);
  if(CO.mode==='fix'){coFixResult(!bad.length,bad,bars);return true;}
  if(CO.mode!=='run')return true;
  const go=()=>{
    if(!bad.length){coRunClean();return;}
    const score=m=>bars[m].wrong*2+bars[m].timing+bars[m].pause;
    CO.queue=bad.slice().sort((a,b)=>score(b)-score(a)||a-b);CO.info=bars;
    let note=`Next: bar${bad.length>1?'s':''} ${bad.slice().sort((a,b)=>a-b).map(m=>m+1).join(', ')}`;
    if(c.phase===3){CO.runFails++;if(CO.runFails>=3&&CO.level>0){CO.level--;CO.runFails=0;note+=' (a bit slower)';}}
    const tot=new Set(S.steps.map(x=>x.measure)).size;
    coCelebrate(`👏 ${tot-bad.length}/${tot} bars clean`,note,()=>coNextBar(''));
  };
  if(!CO.breakShown&&Date.now()-coSession>15*60e3){
    CO.breakShown=true;
    coShow('Break? ☕','15 minutes in — a short rest helps it stick.',[{t:'Take a break',f:()=>{go();coPause();}},{t:'Keep going',f:go}]);
    return true;
  }
  go();return true;
}
function coImproved(){
  const seen=new Set(),list=CO.improved.filter(x=>!seen.has(x.bar)&&seen.add(x.bar));
  return list.length?`Today: bar${list.length>1?'s':''} ${list.map(x=>x.bar+1).join(', ')} now clean ✓`:'';
}
function coSummary(resume){
  pbHalt();metStop();CO.mode='done';
  coShow('Nice practice! 👏',coImproved()||'Saved — pick up anytime.',[{t:'Keep practising',f:resume||(()=>coRun(''))}]);
}
function coTestSetup(metOn,bpm){$('hands').value='both';syncHandBtns();$('met').checked=metOn;$('bpm').value=bpm;$('mFrom').value=1;$('mTo').value=S.score.measures.length;buildSteps({keep:true});}
function coTestStart(){
  if(!S)return;pbHalt();metStop();coRec().session=null;CO.afterListen=null;CO.mode='test';CO.tres={};
  coTestSetup(false,60);S.steps.forEach(x=>x.pAt=null);
  const L=coLevels();
  coShow('🎯 Test: whole song',`Both hands, no clicks — play at your own steady pace. Steady at ${L[L.length-1]} BPM (book speed) or faster passes.`,[{t:'Cancel',f:()=>coStart()}]);
}
// your pace from the gaps between notes: each gap ÷ its written length (in beats) = seconds per beat
function paceOf(steps){
  const g=[];for(let i=1;i<steps.length;i++){const a=steps[i-1],b=steps[i],beats=b.t-a.t;
    if(a.pAt&&b.pAt&&beats>0)g.push({spb:(b.pAt-a.pAt)/1000/beats,w:beats});}
  if(g.length<6)return null;
  const v=g.map(x=>x.spb).sort((x,y)=>x-y),med=v[Math.floor(v.length/2)];
  const bpm=Math.round(60/med),ok=g.filter(x=>Math.abs(x.spb/med-1)<=.25).length/g.length;
  const stops=g.filter(x=>x.spb>med*2.2).length; // hesitations
  return {bpm,steady:ok>=.8&&stops<=1,ok:Math.round(ok*100),stops};
}
function coTestResult(){
  const c=coRec(),L=coLevels(),book=L.length-1,R=CO.tres;
  const bars=coAnalyse(false),bad=Object.keys(bars).map(Number).sort((a,b)=>a-b);
  const nBars=new Set(S.steps.map(x=>x.measure)).size,pace=paceOf(S.steps);
  R.notes=!bad.length;R.pace=pace;
  if(bad.length){
    c.phase=bad.length>nBars/3?0:2;coSkipEmpty(c);c.level=0;
    coTestDone(bars,bad,c.phase<2?'Start: right hand.':`Mostly there — first, bar${bad.length>1?'s':''} ${bad.map(m=>m+1).join(', ')}.`);return;
  }
  c.phase=3;
  if(pace&&pace.steady){
    R.steady=true;
    if(pace.bpm>=Math.round(L[book]*.95)){
      R.book=true;c.level=book;
      const day=new Date().toDateString();if(!c.cleanDays.includes(day))c.cleanDays.push(day);c.learned=c.cleanDays.length>=2;chime();
      coTestDone({},[],c.learned?'🏆 Song learned! Clean, steady and at book speed.':'🏆 You can already play it at book speed! Do it once more on another day and it\'s learned.');return;
    }
    // already steady at your pace: start on the first ladder speed above it
    const i=L.findIndex(b=>b>pace.bpm+3);c.level=i<0?book:i;
    coTestDone({},[],`Notes ✓ and steady at ~${pace.bpm} BPM — so you skip the slower speeds. Next: ${L[c.level]} BPM${c.level===book?' (book speed 🏁)':''}.`);return;
  }
  const near=pace?Math.max(0,L.findIndex(b=>b>=pace.bpm-5)):0;c.level=near<0?0:near;
  coTestDone({},[],`Notes ✓ — the pace wobbled${pace?` (around ${pace.bpm} BPM, ${pace.ok}% of notes even${pace.stops?`, ${pace.stops} hesitation${pace.stops>1?'s':''}`:''})`:''}. Let's lock it in with clicks from ${L[c.level]} BPM.`);
}
function coTestDone(bars,bad,plan){
  const c=coRec(),R=CO.tres;c.heard=true;dbSave();CO.level=c.level;CO.mode='done';
  const line=(ok,t)=>`<div>${ok?'✅':'⬜'} ${t}</div>`;
  const sum=line(R.notes,'Notes')+line(R.steady,'Steady pace'+(R.pace?` · ~${R.pace.bpm} BPM`:''))+line(R.book,`Book speed (${coLevels()[coLevels().length-1]} BPM)`);
  coShow('Test result',sum+`<div style="margin-top:6px"><b>${plan}</b></div>`,[{t:'Start practising',f:()=>{
    if(R.book){coRun('');return;}
    if(bad.length&&c.phase>=2){CO.queue=bad.slice();CO.info=bars;coNextBar('');}else coRun('');}}]);
}
// ---- practice time: minutes actually playing today, daily goal, streak ----
const ptGoal=()=>{let g=15;try{g=+localStorage.getItem('pianoTutor.goal')||15;}catch(e){}return Math.max(5,Math.min(120,g));};
function dayMsAll(k){let t=((typeof wuLog==='function'?wuLog()[k]:null)||{}).ms||0;Object.values(DB.songs).forEach(r=>{const d=r.days&&r.days[k];if(d)t+=d.ms||0;});return t;}
function todayMsLive(){let t=dayMsAll(dayKey());const gap=Date.now()-lastPress;if(lastPress&&gap<10000)t+=gap;return t;}
const fmtMin=ms=>{const m=Math.floor(ms/60000),s=Math.floor(ms/1000)%60;return m?`${m} min ${String(s).padStart(2,'0')} s`:`${s} s`;};
function ptStreak(){const g=ptGoal()*60000,d=new Date();let n=0;
  if(dayMsAll(dayKey(d))<g)d.setDate(d.getDate()-1); // today not done yet: streak runs to yesterday
  while(dayMsAll(dayKey(d))>=g){n++;d.setDate(d.getDate()-1);}return n;}
function toast(t){let e=$('toast');if(!e){e=document.createElement('div');e.id='toast';document.body.appendChild(e);}e.textContent=t;e.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('show'),5000);}
function ptMsg(min,goal){
  if(min<1)return 'Every minute counts — let\'s get those fingers moving 🎹';
  if(min<goal/2)return `Nice start! ${Math.ceil(goal-min)} more minutes to today's goal.`;
  if(min<goal)return `Over halfway — just ${Math.ceil(goal-min)} more minute${Math.ceil(goal-min)>1?'s':''} 💪`;
  if(min<goal*2)return `🎉 Goal reached! Anything more is a bonus (stretch goal: ${goal*2} min).`;
  return '🌟 Stretch goal smashed — brilliant consistency!';
}
function ptRender(){
  const goal=ptGoal(),ms=todayMsLive(),min=ms/60000,met=min>=goal;
  $('timeTxt').textContent=`Today ${Math.floor(min)} / ${goal} min${met?' ✓':''}`;$('btnTime').classList.toggle('met',met);$('timeBar').style.width=Math.min(100,100*min/goal)+'%';
  const nt=$('navToday');if(nt&&$('navPane').classList.contains('open')){const st=ptStreak();nt.innerHTML=`<small>Today</small><b>${Math.floor(min)} <span>of ${goal} min</span></b><span class="tmini"><i style="width:${Math.min(100,100*min/goal)}%"></i></span><em>${st?st+'-day streak':'Start a streak today'}</em><em>${wuDoneToday()?'Warm-up done today ✓':'Warm-up not done yet'}${wuStreak()>1?` · ${wuStreak()}-day warm-up streak`:''}</em>`;
    $('navMidi').innerHTML=`<span class="dot ${$('midiStatus').classList.contains('on')?'on':'off'}"></span>${$('midiName').textContent==='Connect piano'?'Piano not connected':esc($('midiName').textContent)+' connected'}`;}
  const k=dayKey();
  if(met){try{if(localStorage.getItem('pianoTutor.goalHit')!==k){localStorage.setItem('pianoTutor.goalHit',k);chime();toast(`🎉 ${goal} minutes today — goal reached!`);}}catch(e){}}
  if(min>=goal*2){try{if(localStorage.getItem('pianoTutor.stretchHit')!==k){localStorage.setItem('pianoTutor.stretchHit',k);toast(`🌟 ${goal*2} minutes — stretch goal!`);}}catch(e){}}
  if(!$('timePane').classList.contains('open'))return;
  const days=[];for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);days.push({k:dayKey(d),lbl:i?d.toLocaleDateString(undefined,{weekday:'short'}):'Today',m:(i?dayMsAll(dayKey(d)):ms)/60000});}
  const top=Math.max(goal*2,...days.map(d=>d.m)),H=90,W=300,bw=W/7;
  const bars=days.map((d,i)=>{const h=Math.max(2,H*d.m/top);return `<rect x="${i*bw+6}" y="${H-h}" width="${bw-12}" height="${h}" rx="4" fill="${d.m>=goal?'#16a34a':d.m>0?'#a78bfa':'#e2e8f0'}"/><text x="${i*bw+bw/2}" y="${H+14}" font-size="10" text-anchor="middle" fill="#64748b">${d.lbl}</text><text x="${i*bw+bw/2}" y="${H-h-3}" font-size="10" text-anchor="middle" fill="#334155">${d.m>=1?Math.round(d.m):''}</text>`;}).join('');
  const gy=H-H*goal/top,week=days.filter(d=>d.m>=goal).length,st=ptStreak();
  if(document.activeElement&&document.activeElement.id==='ptGoalIn')return;
  $('timeBody').innerHTML=`<div style="font-size:28px;font-weight:700">${fmtMin(ms)}</div><div style="color:#64748b">played today · goal ${goal} min</div>
    <div class="tbar"><i class="${met?'met':''}" style="width:${Math.min(100,100*min/goal)}%"></i></div>
    <p style="font-size:16px;margin:8px 0 12px">${ptMsg(min,goal)}</p>
    <div style="display:flex;gap:18px;margin-bottom:10px"><div><b style="font-size:20px">🔥 ${st}</b><br><small>day streak at ${goal}+ min</small></div><div><b style="font-size:20px">${week}/7</b><br><small>goal days this week</small></div></div>
    <svg viewBox="0 0 ${W} ${H+20}" style="width:100%;max-width:420px">${bars}<line x1="0" x2="${W}" y1="${gy}" y2="${gy}" stroke="#16a34a" stroke-dasharray="4 3"/><text x="${W-2}" y="${gy-3}" font-size="9" text-anchor="end" fill="#16a34a">${goal} min</text></svg>
    <p style="font-size:13px;color:#64748b">Time spent playing or listening to the song counts — any pause longer than a minute is left out.</p>
    <label style="font-size:14px">Daily goal <input type="number" id="ptGoalIn" min="5" max="120" value="${goal}" style="width:64px"> minutes</label>`;
  $('ptGoalIn').onchange=e=>{try{localStorage.setItem('pianoTutor.goal',Math.max(5,Math.min(120,+e.target.value||15)));}catch(x){}ptRender();};
}
$('btnTime').onclick=()=>{const tp=$('timePane');if(tp.classList.contains('open')){closeDrawer();return;}openPane('timePane');ptRender();};
let ptLast=Date.now();
setInterval(()=>{const now=Date.now(),dt=now-ptLast;ptLast=now; // listening to the song counts as practice too
  if(PB.on&&dt<5000){const d=dayRec();if(d){d.ms+=dt;clearTimeout(logPress.t);logPress.t=setTimeout(dbSave,1500);}}
  ptRender();},1000);
// ---- Home Screen widget sync: seconds played per day (last 5 weeks) go to ntfy.sh under the code typed in settings ----
const SYNC={sent:'',at:0,busy:false};
const syncCode=()=>{try{return localStorage.getItem('pianoTutor.sync')||'';}catch(e){return '';}};
function syncDays(){const o={};for(let i=0;i<35;i++){const d=new Date();d.setDate(d.getDate()-i);const k=dayKey(d),s=Math.round((i?dayMsAll(k):todayMsLive())/1000);if(s>0)o[k]=s;}return o;}
const syncSay=t=>{const e=$('syncMsg');if(e)e.textContent=t;};
async function syncSend(leaving){const code=syncCode();if(!code||SYNC.busy)return;
  const days=syncDays(),key=JSON.stringify(days);if(key===SYNC.sent)return;
  SYNC.busy=true;SYNC.at=Date.now();
  try{const r=await fetch('https://ntfy.sh/'+encodeURIComponent(code),{method:'POST',body:JSON.stringify({v:1,days}),keepalive:!!leaving});
    if(!r.ok)throw new Error('HTTP '+r.status);SYNC.sent=key;
    syncSay('Synced at '+new Date().toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})+'. Only your minutes per day are sent, through ntfy.sh.');
  }catch(e){syncSay('Could not sync. It tries again while this page is open.');}
  SYNC.busy=false;}
$('syncCode').value=syncCode();
$('btnSync').onclick=()=>{const c=$('syncCode').value.trim().toLowerCase();
  if(c&&!/^[a-z0-9_-]{12,64}$/.test(c)){syncSay('That code does not look right. Check it and try again.');return;}
  try{localStorage.setItem('pianoTutor.sync',c);}catch(e){syncSay('This browser cannot save the code.');return;}
  SYNC.sent='';if(c){syncSay('Syncing…');syncSend();}else syncSay('Off. Nothing is sent.');};
setInterval(()=>{if(Date.now()-SYNC.at>120000)syncSend();},5000); // at most every 2 minutes, and only when the minutes changed
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')syncSend(true);});
window.addEventListener('pagehide',()=>syncSend(true));
// ---- new layout: menu, toolbar toggles, status-bar progress ----
$('btnMenu').onclick=()=>{openPane('navPane');ptRender();};
$('navPractice').onclick=closeDrawer;
$('navLib').onclick=()=>{closeDrawer();$('btnLib').click();};
$('navTest').onclick=()=>{closeDrawer();if(!isCoach())setMode('coach');coTestStart();};
$('navTime').onclick=()=>{openPane('timePane');ptRender();};
function syncToggles(){
  document.querySelectorAll('#tools .tog').forEach(l=>{const i=l.querySelector('input');l.classList.toggle('on',i.checked);});
  const m=$('met').checked;$('tools').classList.toggle('met-on',m);const st=document.querySelector('#metTog .state');if(st)st.textContent=m?$('bpm').value:'off';
  const mi=$('btnMidi');if(mi)mi.classList.toggle('on',$('midiStatus').classList.contains('on'));
}
document.querySelectorAll('#tools .tog input').forEach(i=>i.addEventListener('change',syncToggles));
let stLast='';
function stRender(){
  syncToggles();
  // heads-up when you reach a bar you've often missed
  let h='';
  if(S&&S.steps&&S.steps.length&&!S.loop&&!(coachOn()&&CO.mode==='fix')&&typeof troubleList==='function'){
    const st=S.steps[Math.min(S.idx,S.steps.length-1)],r=songRec(),tl=troubleList();
    if(st&&tl.includes(st.measure)&&r&&r.measures[st.measure]){const m=r.measures[st.measure],k=m.recent.filter(x=>x===0).length;
      h=`<b>Watch bar ${st.measure+1}</b> — slipped in ${k} of your last ${m.recent.length} plays. Take it steady.`;}
  }
  if(!coachOn()&&!WU.on&&S&&S.steps){$('stStep').innerHTML=freeTempoLine();}
  ctlRender();
  if(WU.on)h='';
  const tk=$('navWarmTick');if(tk)tk.textContent=wuDoneToday()?'✓ today':'';
  if(h!==stLast){$('hudWarn').innerHTML=h;stLast=h;}
}
setInterval(stRender,300);

// ---- steps: where you are, what's next, skip ahead or test out ----
function coNextPhase(p){for(let i=p+1;i<PH.length;i++)if(i>=2||coHasStaff(PH[i].staff))return i;return -1;}
function coStepLine(){
  const c=coRec(),L=coLevels(),avail=PH.map((p,i)=>i).filter(i=>i>=2||coHasStaff(PH[i].staff));
  const n=avail.indexOf(c.phase)+1;let now=PH[c.phase].name,next;
  if(c.phase<3){const np=coNextPhase(c.phase);next=np===3?`With the beat`:PH[np].name;}
  else{const lv=Math.min(CO.level,L.length-1);now+=` · ${L[lv]} BPM`;
    next=lv<L.length-1?`${L[lv+1]} BPM${lv+1===L.length-1?' (book speed 🏁)':''}`:c.learned?'Learned 🏆 — keep it fresh':'clean at book speed on another day → learned 🏆';}
  return `<div class="cstep">Step <b>${n} of ${avail.length}</b> · ${now} <span style="color:#a8a29e">→</span> Next: ${next}</div>`;
}
function coGoto(i){
  const c=coRec();if(i===c.phase||i<0)return;
  if(i<2&&!coHasStaff(PH[i].staff))return;
  pbHalt();metStop();
  if(i<c.phase){c.phase=i;CO.queue=[];c.session=null;dbSave();coRun(`Back to ${PH[i].name}.`);return;}
  CO.mode='done';
  coShow(`Skip ahead to ${PH[i].name}?`,'Feeling confident? Prove it with one clean run, or just skip.',[
    {t:'✅ Test me',f:()=>coStepTest(i)},
    {t:'⏭ Just skip',f:()=>{c.phase=i;CO.queue=[];c.session=null;dbSave();CO.heardLvl=CO.level;coRun('Skipped ahead.');}},
    {t:'Cancel',f:()=>coRun('')}]);
}
function coSkipStep(){
  const c=coRec(),L=coLevels();
  if(c.phase<3){coGoto(coNextPhase(c.phase));return;}
  pbHalt();metStop();
  if(CO.level>=L.length-1){coRun('This is the last step — one clean run here finishes the song.');return;}
  CO.mode='done';
  coShow(`Skip to ${L[CO.level+1]} BPM?`,'Or test yourself at book speed to skip the rest of the ladder.',[
    {t:`✅ Test at book speed (${L[L.length-1]})`,f:()=>coStepTest(3,L.length-1)},
    {t:`⏭ Skip to ${L[CO.level+1]} BPM`,f:()=>{CO.level++;c.level=Math.max(c.level,CO.level);CO.runFails=0;dbSave();CO.heardLvl=CO.level;coRun('Faster it is 💪');}},
    {t:'Cancel',f:()=>coRun('')}]);
}
function coStepTest(ph,lvl){ // one clean whole-song run under that step's conditions = step done
  const c=coRec(),L=coLevels(),p=PH[ph];pbHalt();metStop();c.session=null;CO.afterListen=null;CO.queue=[];
  CO.st={ph,lvl:ph===3?(lvl===undefined?CO.level:lvl):0};CO.mode='stest';
  $('hands').value=p.hands;syncHandBtns();$('met').checked=!!p.met;$('bpm').value=p.met?L[CO.st.lvl]:60;
  $('mFrom').value=1;$('mTo').value=S.score.measures.length;buildSteps({keep:true});
  coShow(`✅ Test: ${p.name}${ph===3?` at ${L[CO.st.lvl]} BPM`:''}`,'Play the whole song once. Clean = this step is done.',[{t:'Cancel',f:()=>{pbHalt();metStop();CO.mode='';coRun('');}}]);
}
function coStepTestResult(){
  const c=coRec(),L=coLevels(),T=CO.st,bars=coAnalyse(T.ph<3),bad=Object.keys(bars).map(Number).sort((a,b)=>a-b);
  CO.mode='';
  if(!bad.length){c.phase=T.ph;if(T.ph===3)CO.level=T.lvl;coRunClean();return;} // passed: same as finishing the step
  CO.queue=bad.slice();CO.info=bars;
  coCelebrate(`Not quite — ${bad.length} bar${bad.length>1?'s':''} to polish`,`Staying on ${PH[c.phase].name}. Bar${bad.length>1?'s':''} ${bad.map(m=>m+1).join(', ')} first.`,()=>coNextBar(''));
}

// ---- pause / resume, breathers, journey progress ----
function coSaveRaw(kind){
  const c=coRec();
  c.session={kind,queue:CO.queue.slice(),bar:CO.bar,fixStep:CO.fixStep,oneHand:CO.oneHand,level:CO.level,runFails:CO.runFails||0,improved:(CO.improved||[]).slice(-20),
    info:Object.fromEntries(Object.entries(CO.info||{}).map(([k,v])=>[k,{...v,staffs:[...(v.staffs||[])]}])),at:Date.now()};
  dbSave();
}
function coDescribe(sn){
  const c=coRec(),when=new Date(sn.at).toDateString()===new Date().toDateString()?'earlier today':new Date(sn.at).toLocaleDateString(undefined,{weekday:'long'});
  const what=sn.kind==='fix'?`bar ${sn.bar+1}${sn.fixStep==='connect'?' (joining it up)':''}`:sn.kind==='queue'?`practising bar ${sn.queue[0]+1}`:`${PH[c.phase].name.toLowerCase()}, the whole song`;
  return `${what} (${when})`;
}
function coResume(sn){
  const c=coRec();if(!sn){coStart();return;}
  CO.queue=[...c.tomorrow.filter(b=>!sn.queue.includes(b)),...sn.queue];c.tomorrow=[];
  CO.info=Object.fromEntries(Object.entries(sn.info||{}).map(([k,v])=>[k,{...v,staffs:new Set(v.staffs)}]));
  CO.improved=sn.improved||[];CO.level=Math.min(sn.level||0,coLevels().length-1);CO.runFails=sn.runFails||0;
  if(sn.kind==='fix'&&sn.bar!=null){Object.assign(CO,{bar:sn.bar,fixStep:sn.fixStep,oneHand:sn.oneHand,streak:0,barFails:0,tries:0,offered:false});coTry('Welcome back! 👋');}
  else if(CO.queue.length)coNextBar('Welcome back! 👋');else coRun('Welcome back! 👋');
}
function coPause(){
  if(!['run','fix','listen','pause'].includes(CO.mode))return;
  pbHalt();metStop();CO.mode='paused';
  coShow('Paused ⏸','Your place is saved.',[{t:'▶ Resume',f:()=>coResume(coRec().session)}]);
}
function coCelebrate(title,sub,next){
  pbHalt();metStop();coSaveRaw(CO.queue.length?'queue':'run');
  CO.mode='pause';CO.next=next;CO.pauseAt=Date.now();
  coShow(title,sub+' <small>· any key to continue</small>',[{t:'Continue ▶',f:coContinue}]);
}
function coContinue(){if(CO.mode!=='pause')return;const f=CO.next;CO.next=null;CO.mode='';if(f)f();}
// Journey %: each stage has a band, and every bar you play cleanly in the
// current stage moves you through it, so progress climbs as you go rather than in jumps.
// Bands: listen 0–5, right hand 5–25, left hand 25–45, both hands 45–60, tempo steps 60–90,
// clean at book speed 95, learned 100. A stage's band tops out just below the next one until
// the clean full run that completes it.
function pbKey(c,lv){return c.phase<3?String(c.phase):'3:'+lv;}
function journeyPct(c,nBars){
  if(!c)return 0;if(c.learned)return 100;if((c.cleanDays||[]).length)return 95;
  const pb=c.pb||{},pn=c.pbn||{};
  const fr=k=>{const b=pb[k];if(!b)return 0;const n=pn[k]||nBars||Object.keys(b).length||1;let s=0;for(const m in b)s+=Math.min(1,b[m]);return Math.min(1,s/n);};
  if(c.phase<3){const base=[c.heard?5:0,25,45][c.phase],span=[c.heard?20:25,20,15][c.phase];return Math.round(base+span*.95*fr(String(c.phase)));}
  const L=tempoLadder(c.target).length,lv=Math.min(c.level||0,L-1);
  return Math.round(60+30*(lv+.95*fr('3:'+lv))/L);
}
function coPct(c){c=c||coRec();return journeyPct(c,S&&S.score?S.score.measures.length:0);}
function coCredit(mi){ // a bar played cleanly in the current coach stage
  const c=coRec(),k=pbKey(c,CO.level);c.pb=c.pb||{};const b=c.pb[k]||(c.pb[k]={});
  if(b[mi])return;b[mi]=1;
  const st=c.phase<2?PH[c.phase].staff:null;c.pbn=c.pbn||{};
  c.pbn[k]=new Set(S.score.notes.filter(n=>!n.rest&&(st==null||n.staff===st)).map(n=>n.measure)).size;
  const el=$('coProg');if(el)el.outerHTML=coProgHTML();
}
function coStageName(c){c=c||coRec();return c.learned?'Learned 🏆':c.phase<3?PH[c.phase].name:'With the beat · '+coSpeedName(Math.min(c.level,coLevels().length-1)).replace(/( speed)?$/,' speed');}
function coTrack(){ // one entry per day: where you started and where you are now
  const c=coRec(),p=coPct(c),day=new Date().toDateString();c.hist=c.hist||[];
  let last=c.hist[c.hist.length-1];
  if(!last||last.d!==day){last={d:day,start:p,p};c.hist.push(last);if(c.hist.length>60)c.hist.shift();dbSave();}
  else if(last.p!==p){last.p=p;dbSave();}
  return {p,last,prev:c.hist.length>1?c.hist[c.hist.length-2]:null};
}
function coProgHTML(){
  const {p,last,prev}=coTrack(),ref=prev?prev.p:last.start,d=p-ref,when=prev?'since last time':'today';
  const tr=d>0?`<span class="up" title="Up from ${ref}% ${when}">▲ ${d}% ${when}</span>`:d<0?`<span class="down" title="Down from ${ref}% — slowing down to get it right is normal">▼ ${-d}%</span>`:'';
  return `<div class="cprog" id="coProg" title="${coStageName()}"><div class="cbar"><i style="width:${p}%"></i></div><b>${p}%</b> ${tr}</div>`;
}
function coRunClean(){
  const c=coRec();CO.runFails=0;chime();
  if(c.phase<2){const done=PH[c.phase].name;c.phase++;coSkipEmpty(c);dbSave();coCelebrate('🎉 Clean run!',`${done} ✓ Next: ${c.phase===1?'left hand':'both hands'}`,()=>coRun(''));return;}
  if(c.phase===2){c.phase=3;c.level=0;CO.level=0;dbSave();coCelebrate('🎉 All the notes!','Next: add the beat',()=>coRun(''));return;}
  const L=coLevels();
  if(CO.level<L.length-1){CO.level++;c.level=Math.max(c.level,CO.level);dbSave();coCelebrate('🎉 Clean and in time!',`Next: ${L[CO.level]} BPM`,()=>coRun(''));return;}
  const day=new Date().toDateString();if(!c.cleanDays.includes(day))c.cleanDays.push(day);
  c.learned=c.cleanDays.length>=2;c.level=L.length-1;c.session=null;dbSave();CO.mode='done';
  coShow(c.learned?'🏆 Song learned!':'🌟 Clean at book speed!',c.learned?'Clean at book speed on two days.':'Repeat on another day to finish.',[{t:'Play again',f:()=>coRun('')},{t:'Done for today',f:()=>coSummary()}]);
}
function coNextBar(note){
  if(!CO.queue.length){coRun(note||'Bars done — whole song again.');return;}
  const c=coRec(),bar=CO.queue.shift(),info=(CO.info&&CO.info[bar])||{staffs:new Set()};
  CO.bar=bar;CO.barFails=0;CO.tries=0;CO.offered=false;
  CO.queue.unshift(bar);coSaveRaw('queue');CO.queue.shift();
  CO.oneHand=c.phase>=2&&info.staffs&&info.staffs.size===1?([...info.staffs][0]?'left':'right'):null;
  const what=info.wrong?'notes':info.timing?'timing':info.pause?'finding notes':'';
  coListen(bar,bar,()=>coFixStep(CO.oneHand?'hand':'bar'),`Bar ${bar+1} 👂`,what?`Tricky: ${what}`:'',PH[c.phase].hands,true);
  if(note&&CO.mode==='listen'){CO.last[3]=note;coShow(...CO.last);}
}
function coFixStep(step,note){CO.fixStep=step;CO.streak=0;coTry(note);}
function coRange(){const n=S.score.measures.length,b=CO.bar;return CO.fixStep==='connect'?[Math.max(0,b-1),Math.min(n-1,b+1)]:[b,b];}
function coTry(note){
  CO.mode='fix';const c=coRec(),[f,t]=coRange(),ph=PH[c.phase];
  coSetup(CO.fixStep==='hand'?CO.oneHand:ph.hands,f,t);
  if(!S.steps.length){coBarDone();return;}
  coSaveRaw('fix');
  const need=NEED[CO.fixStep];
  const who=CO.fixStep==='hand'?`just your ${CO.oneHand} hand`:ph.hands==='both'?'both hands':`${ph.hands} hand`;
  const head=CO.fixStep==='connect'?`Bars ${f+1}–${t+1} · join up`:`Bar ${CO.bar+1} · ${who}`;
  const sub=CO.fixStep==='connect'?'Play through smoothly':'';
  coShow(head,sub,[],note,need>1?`${CO.streak}/${need} ✓`:'');
}
function coFixResult(clean,badBars,bars){
  CO.tries++;
  if(clean){
    CO.streak++;
    if(CO.streak<NEED[CO.fixStep]){coTry('✓ Nice — once more.');return;}
    if(CO.fixStep==='hand'){coFixStep('bar','✓ Now both hands.');return;}
    if(CO.fixStep==='bar'){CO.fixStep='connect';const [f,t]=coRange();if(f!==t){coFixStep('connect','✓ Clean twice!');return;}}
    coBarDone();return;
  }
  CO.streak=0;CO.barFails++;
  let note='Again, slowly.';
  if(CO.fixStep==='connect'&&badBars&&badBars.length&&!badBars.includes(CO.bar)){ // the slip was in a neighbouring bar, not this one
    const nb=badBars[0];CO.improved.push({bar:CO.bar,tries:CO.tries});
    CO.queue=CO.queue.filter(b=>b!==nb);CO.queue.unshift(nb);CO.info=CO.info||{};CO.info[nb]=bars[nb];
    coNextBar(`Slip was in bar ${nb+1} — let's fix that.`);return;}
  if(CO.fixStep==='connect'){CO.fixStep='bar';note=`Back to bar ${CO.bar+1} alone.`;}
  if(CO.barFails>=5&&!CO.offered){
    CO.offered=true;coTry();
    coShow(`Bar ${CO.bar+1} is tricky`,'Totally normal. Keep going, or save it for tomorrow.',
      [{t:'Keep trying',f:()=>coTry('OK — slowly does it.')},{t:'Save for tomorrow',f:()=>{const c=coRec();if(!c.tomorrow.includes(CO.bar))c.tomorrow.push(CO.bar);dbSave();coNextBar('Saved for tomorrow 👍');}}]);
    return;
  }
  coTry(note);
}
function coBarDone(){CO.improved.push({bar:CO.bar,tries:CO.tries});chime();coCelebrate(`✓ Bar ${CO.bar+1} sorted`,CO.queue.length?`Next: bar ${CO.queue[0]+1}`:'Next: whole song',()=>coNextBar(''));}
function setMode(m){
  document.body.classList.toggle('coach',m==='coach');
  document.querySelectorAll('#modeBtns button').forEach(b=>b.classList.toggle('on',b.dataset.mode===m));
  try{localStorage.setItem('pianoTutor.mode',m);}catch(e){}
  if(!S)return;
  if(m==='coach')coStart();
  else{CO={};pbHalt();$('met').checked=false;$('mFrom').value=1;$('mTo').value=S.score.measures.length;setHands('both');$('sp').checked=false;$('seq').checked=false;buildSteps();say('Free play — play the whole song through. Mistakes are noted, never drilled.');}
  fitScoreWrap();
}
document.querySelectorAll('#modeBtns button').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
(()=>{let m='coach';try{m=localStorage.getItem('pianoTutor.mode')||'coach';}catch(e){}
  document.body.classList.toggle('coach',m==='coach');document.querySelectorAll('#modeBtns button').forEach(b=>b.classList.toggle('on',b.dataset.mode===m));})();


// ---------- progress dashboard: per-day log + metrics for every song ----------
const dayKey=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const keyDate=k=>{const [y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d);};
function dayRec(){const r=S&&songRec();if(!r)return null;r.days=r.days||{};const k=dayKey();return r.days[k]||(r.days[k]={n:0,w:0,ms:0,runs:0,best:null});}
let lastPress=0;
function logPress(ok){const d=dayRec();if(!d)return;const now=Date.now();
  if(lastPress&&now-lastPress<60000)d.ms+=now-lastPress; // count time between key presses, ignoring breaks over a minute
  lastPress=now;if(ok)d.n++;else d.w++;clearTimeout(logPress.t);logPress.t=setTimeout(dbSave,1500);}
const PHN=['Right hand','Left hand','Both hands','With the beat'];
function levelsOf(c){return tempoLadder(c.target);}
function songDays(r){
  const s=new Set();
  Object.entries(r.days||{}).forEach(([k,d])=>{if(d.n+d.w+d.runs>0)s.add(k);});
  (r.sessions||[]).forEach(x=>s.add(dayKey(new Date(x.ts))));
  const c=r.coach;if(c){(c.hist||[]).forEach(h=>{if(h.p!==h.start)s.add(dayKey(new Date(h.d)));});(c.cleanDays||[]).forEach(d=>s.add(dayKey(new Date(d))));}
  return [...s].sort();
}
const barCache={};
function nBarsOf(id,r){
  if(r&&r.nBars)return r.nBars;
  if(id.startsWith('demo:')&&DEMOS[id.slice(5)]){if(!barCache[id])try{barCache[id]=parseScore(DEMOS[id.slice(5)]()).measures.length;}catch(e){barCache[id]=0;}return barCache[id];}
  const ks=Object.keys((r&&r.measures)||{}).map(Number);return ks.length?Math.max(...ks)+1:0;
}
function barStates(id,r){
  const n=nBarsOf(id,r),out=[];
  for(let i=0;i<n;i++){const m=r&&r.measures&&r.measures[i];
    if(!m||!m.plays){out.push({i,st:'new'});continue;}
    const miss=m.recent.filter(x=>x===0).length;
    out.push({i,m,miss,st:miss>=2?'weak':(m.recent.length>=2&&miss===0)?'strong':'shaky'});}
  return out;
}
function songMetrics(id){
  const r=DB.songs[id],title=r?r.title:(id.startsWith('demo:')?[...$('demo').options].find(o=>'demo:'+o.value===id)?.textContent.replace(/\s*\(.*\)$/,'')||id:id);
  const days=r?songDays(r):[],ss=(r&&r.sessions)||[],c=r&&r.coach,bars=barStates(id,r);
  let pct=0,stage='Not started';
  if(c){const L=levelsOf(c),lv=Math.min(c.level||0,L.length-1);
    pct=journeyPct(c,nBarsOf(id,r));
    stage=c.learned?'Learned 🏆':c.phase<3?PHN[c.phase]:'With the beat · '+(lv>=L.length-1?'book speed':L[lv]+' BPM');
    if(!days.length&&pct===0)stage='Not started';}
  else if(ss.length||days.length){pct=Math.min(45,Math.round(Math.max(0,...ss.map(x=>x.pct))*.45));stage='Free practice';}
  const dl=Object.values((r&&r.days)||{}),n=dl.reduce((a,d)=>a+d.n,0),w=dl.reduce((a,d)=>a+d.w,0),ms=dl.reduce((a,d)=>a+d.ms,0);
  const mp=Object.values((r&&r.measures)||{}),plays=mp.reduce((a,m)=>a+m.plays,0),badP=mp.reduce((a,m)=>a+m.bad,0);
  return {id,r,title,days,ss,c,bars,pct,stage,notes:n,wrong:w,acc:n+w?Math.round(100*n/(n+w)):null,ms,
    barClean:plays?Math.round(100*(plays-badP)/plays):null,barPlays:plays,
    best:ss.length?Math.max(...ss.map(x=>x.pct)):null,latest:ss.length?ss[ss.length-1].pct:null,
    weak:bars.filter(b=>b.st==='weak'),strong:bars.filter(b=>b.st==='strong'),shaky:bars.filter(b=>b.st==='shaky'),fresh:bars.filter(b=>b.st==='new'),
    last:days.length?days[days.length-1]:null,first:days.length?days[0]:null};
}
function allSongIds(){
  const ids=[...$('demo').options].map(o=>'demo:'+o.value);
  Object.keys(DB.songs).forEach(id=>{if(!ids.includes(id)&&(DB.songs[id].xml||id.startsWith('demo:')))ids.push(id);});
  return ids;
}
const fmtDur=ms=>{const m=Math.round(ms/60000);return m<60?m+' min':Math.floor(m/60)+' h '+(m%60)+' min';};
const fmtDay=k=>{if(!k)return '—';const d=keyDate(k),t=dayKey(),y=dayKey(new Date(Date.now()-864e5));return k===t?'Today':k===y?'Yesterday':d.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'});};
function streakOf(set){let d=new Date(),k=dayKey(d);if(!set.has(k)){d=new Date(Date.now()-864e5);k=dayKey(d);if(!set.has(k))return 0;}
  let n=0;while(set.has(dayKey(d))){n++;d=new Date(d.getFullYear(),d.getMonth(),d.getDate()-1);}return n;}
const tile=(v,label,sub)=>`<div class="tile"><span>${label}</span><b>${v}</b>${sub?`<small>${sub}</small>`:''}</div>`;
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// calendar: last 12 weeks, Monday-first columns; value per day -> blue ramp
function calSvg(valOf,tipOf,weeks=12){
  const ramp=['#f1efe9','#b7d3f6','#6da7ec','#2a78d6','#184f95'],cs=14,g=3,today=new Date();
  const dow=(today.getDay()+6)%7,start=new Date(today.getFullYear(),today.getMonth(),today.getDate()-dow-(weeks-1)*7);
  let o='',vals=[];
  for(let w=0;w<weeks;w++)for(let d=0;d<7;d++){const dt=new Date(start.getFullYear(),start.getMonth(),start.getDate()+w*7+d);if(dt>today)continue;vals.push(valOf(dayKey(dt)));}
  const max=Math.max(1,...vals);
  for(let w=0;w<weeks;w++){
    const wd=new Date(start.getFullYear(),start.getMonth(),start.getDate()+w*7);
    if(wd.getDate()<=7)o+=`<text x="${28+w*(cs+g)}" y="9" font-size="9" fill="#78716c">${wd.toLocaleDateString(undefined,{month:'short'})}</text>`;
    for(let d=0;d<7;d++){const dt=new Date(start.getFullYear(),start.getMonth(),start.getDate()+w*7+d);if(dt>today)continue;
      const k=dayKey(dt),v=valOf(k),lv=v?Math.min(4,1+Math.floor(3*v/max-.0001)):0;
      o+=`<rect x="${28+w*(cs+g)}" y="${14+d*(cs+g)}" width="${cs}" height="${cs}" rx="3" fill="${ramp[lv]}" ${k===dayKey()?'stroke="#0b0b0b" stroke-width="1.2"':''} data-tip="${esc(fmtDay(k)+': '+tipOf(k,v))}"><title>${esc(fmtDay(k)+': '+tipOf(k,v))}</title></rect>`;}}
  ['Mon','','Wed','','Fri','','Sun'].forEach((t,d)=>{if(t)o+=`<text x="0" y="${25+d*(cs+g)}" font-size="9" fill="#78716c">${t}</text>`;});
  return `<svg class="cal" viewBox="0 0 ${28+weeks*(cs+g)} ${14+7*(cs+g)}" style="width:100%;max-width:${(28+weeks*(cs+g))*1.6}px;height:auto">${o}</svg>`;
}
// single-series line chart (0-100%), hover/tap points for values
function lineSvg(pts,label){ // pts: [{x:label,y:0-100}]
  if(pts.length<2)return `<p class="hint">${pts.length?`One ${label} so far (${pts[0].y}%). The chart appears after the next one.`:`No ${label}s yet.`}</p>`;
  const W2=420,H=150,l=34,rr=10,t=10,b=24,X=i=>l+i*(W2-l-rr)/(pts.length-1),Y=v=>t+(100-v)*(H-t-b)/100;
  let o='';[0,50,100].forEach(v=>o+=`<line x1="${l}" x2="${W2-rr}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v?'#e1e0d9':'#c3c2b7'}"/><text x="${l-6}" y="${Y(v)+3}" font-size="10" text-anchor="end" fill="#78716c">${v}%</text>`);
  o+=`<polyline points="${pts.map((p,i)=>X(i)+','+Y(p.y)).join(' ')}" fill="none" stroke="#2a78d6" stroke-width="2" stroke-linejoin="round"/>`;
  pts.forEach((p,i)=>{o+=`<circle cx="${X(i)}" cy="${Y(p.y)}" r="4" fill="#2a78d6" stroke="#fff" stroke-width="2"/><circle cx="${X(i)}" cy="${Y(p.y)}" r="12" fill="transparent" data-tip="${esc(p.x+': '+p.y+'%')}"><title>${esc(p.x+': '+p.y+'%')}</title></circle>`;});
  [0,pts.length-1].forEach(i=>o+=`<text x="${X(i)}" y="${H-6}" font-size="10" text-anchor="${i?'end':'start'}" fill="#78716c">${esc(pts[i].x)}</text>`);
  const lp=pts[pts.length-1];o+=`<text x="${X(pts.length-1)-6}" y="${Y(lp.y)-8}" font-size="11" font-weight="700" text-anchor="end" fill="#0b0b0b">${lp.y}%</text>`;
  return `<svg viewBox="0 0 ${W2} ${H}" style="width:100%;height:auto">${o}</svg>`;
}
const jbar=(p,lbl)=>`<div class="jwrap"><div class="jbar"><i style="width:${p}%"></i></div><em>${p}%${lbl?' · '+lbl:''}</em></div>`;
let dashSong=null;
function openDash(id){dashSong=id||null;renderDash();openPane('dashPane');}
function renderDash(){dashSong?renderSongDash(dashSong):renderAllDash();$('dashBody').scrollTop=0;}
function renderAllDash(){
  $('dashBack').style.display='none';$('dashTitle').textContent='📊 My progress';
  const ms=allSongIds().map(songMetrics),started=ms.filter(m=>m.days.length||m.pct>0);
  const daySongs={};ms.forEach(m=>m.days.forEach(k=>(daySongs[k]=daySongs[k]||[]).push(m.title)));
  const set=new Set(Object.keys(daySongs)),wk=[...Array(7)].map((_,i)=>dayKey(new Date(Date.now()-i*864e5))).filter(k=>set.has(k)).length;
  const tot=ms.reduce((a,m)=>a+m.ms,0),runs=ms.reduce((a,m)=>a+m.ss.length,0),avg=started.length?Math.round(started.reduce((a,m)=>a+m.pct,0)/started.length):0;
  const plays=ms.reduce((a,m)=>a+m.barPlays,0),cleanAll=plays?Math.round(ms.reduce((a,m)=>a+(m.barClean||0)*m.barPlays,0)/plays):null;
  const weakAll=ms.reduce((a,m)=>a+m.weak.length,0),learned=ms.filter(m=>m.c&&m.c.learned).length;
  const wl=WORDS.filter(learned_=>(WS[learned_.t]||0)>=3).length;
  let h=`<div class="tiles">${tile(started.length+' / '+ms.length,'Songs started')}${tile(learned,'Songs learned 🏆')}${tile(set.size,'Days practised',set.size?'since '+fmtDay([...set].sort()[0]):'')}${tile(streakOf(set)+' day'+(streakOf(set)===1?'':'s'),'Current streak')}${tile(wk+' / 7','Days this week')}${tile(avg+'%','Average song progress','songs you\'ve started')}${tile(cleanAll==null?'—':cleanAll+'%','Bars clean first time','all songs')}${tile(runs,'Full run-throughs')}${tile(tot?fmtDur(tot):'—','Practice time','tracked from 20 Nov')}${tile(weakAll,'Weak bars to fix')}${tile(wl+' / '+WORDS.length,'Music words learned')}${tile(RS.best,'Best “Count it” streak')}</div>`;
  h+=`<div class="dsec"><h3>Practice calendar <span class="hint">(last 12 weeks · darker = more songs that day)</span></h3>${calSvg(k=>(daySongs[k]||[]).length,(k,v)=>v?daySongs[k].join(', '):'no practice')}<div class="dtip"></div></div>`;
  h+=`<div class="dsec"><h3>All songs <span class="hint">(tap a song for its details)</span></h3><div class="srow hdr"><span>Song</span><span>Progress</span><span class="num">Days</span><span class="num opt">Last played</span><span class="num opt">Best run</span><span class="num">Weak bars</span></div>`+
    ms.map(m=>`<div class="srow" data-id="${esc(m.id)}"><span><b>${esc(m.title)}</b><br><span class="stage">${esc(m.stage)}</span></span>${jbar(m.pct)}<span class="num">${m.days.length}</span><span class="num opt">${fmtDay(m.last)}</span><span class="num opt">${m.best==null?'—':m.best+'%'}</span><span class="num">${m.weak.length?'⚠ '+m.weak.length:m.days.length?'✓ 0':'—'}</span></div>`).join('')+'</div>';
  h+=`<p class="hint">Days, practice time and note accuracy are fully tracked from 20 Nov 2026; earlier days come from your saved run-throughs and coach progress. Progress is saved on this device (widget sync sends only minutes per day) — use Settings › My progress › Export to move it.</p>`;
  $('dashBody').innerHTML=h;
}
function renderSongDash(id){
  const m=songMetrics(id);$('dashBack').style.display='';$('dashTitle').textContent='📊 '+m.title;
  const r=m.r||{},dset=new Set(m.days);
  let h=`<div class="dsec" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center"><span class="stage" style="font-size:14px">${esc(m.stage)}</span><div style="flex:1;min-width:200px">${jbar(m.pct,'song journey')}</div><button class="primary" data-act="play">▶ Practise this song</button></div>`;
  h+=`<div class="tiles">${tile(m.days.length,'Days played',m.first?'first: '+fmtDay(m.first):'')}${tile(fmtDay(m.last),'Last played')}${tile(m.ss.length,'Full run-throughs')}${tile(m.best==null?'—':m.best+'%','Best run',m.latest==null?'':'latest '+m.latest+'%')}${tile(m.barClean==null?'—':m.barClean+'%','Bars clean first time',m.barPlays?m.barPlays+' bar plays':'')}${tile(m.acc==null?'—':m.acc+'%','Note accuracy',m.notes+m.wrong?`${m.wrong} wrong of ${m.notes+m.wrong}`:'tracked from 20 Nov')}${tile(m.ms?fmtDur(m.ms):'—','Practice time')}${tile(m.strong.length+' / '+m.bars.length,'Solid bars')}</div>`;
  h+=`<div class="dsec"><h3>Bars <span class="hint">(based on your last 5 plays of each bar)</span></h3><div class="barmap">${m.bars.map(b=>`<div class="bm ${b.st}" data-tip="${esc(`Bar ${b.i+1}: `+(b.st==='new'?'not played yet':`${b.m.plays} plays, missed in ${b.miss} of the last ${b.m.recent.length}`))}" title="Bar ${b.i+1}">${b.i+1}<span>${{strong:'✓',shaky:'~',weak:'⚠',new:'·'}[b.st]}</span></div>`).join('')}</div>
    <div class="legend"><span><i style="background:#0ca30c"></i>✓ Solid (${m.strong.length})</span><span><i style="background:#fab219"></i>~ Getting there (${m.shaky.length})</span><span><i style="background:#d03b3b"></i>⚠ Weak — missed 2+ of last 5 (${m.weak.length})</span><span><i style="background:#f1efe9;border:1px dashed #c3c2b7"></i>· Not played yet (${m.fresh.length})</span></div><div class="dtip"></div>
    <div class="cols2" style="margin-top:10px"><div class="blist"><b>Needs work:</b> ${m.weak.length?m.weak.map(b=>`<button data-act="bar" data-m="${b.i}">⚠ Bar ${b.i+1}</button>`).join('')+(m.weak.length>1?` <button class="primary" data-act="weak">Drill all weak bars</button>`:''):m.shaky.length?'no weak bars — bars '+m.shaky.map(b=>b.i+1).join(', ')+' are nearly there':'nothing yet 👍'}</div>
    <div class="blist"><b>Going well:</b> ${m.strong.length?(m.strong.length===m.bars.length?'every bar ✓':'bars '+m.strong.map(b=>b.i+1).join(', ')):'play the song a couple of times to see your solid bars'}</div></div></div>`;
  const hist=((m.c&&m.c.hist)||[]).filter(x=>dset.has(dayKey(new Date(x.d))));
  h+=`<div class="cols2"><div class="dsec"><h3>Song journey by day</h3>${lineSvg(hist.map(x=>({x:fmtDay(dayKey(new Date(x.d))),y:x.p})),'day of coach progress')}<div class="dtip"></div></div>
    <div class="dsec"><h3>Run-through scores <span class="hint">(% of notes right first time)</span></h3>${lineSvg(m.ss.slice(-12).map(x=>({x:fmtDay(dayKey(new Date(x.ts))),y:x.pct})),'full run-through')}<div class="dtip"></div></div></div>`;
  h+=`<div class="dsec"><h3>Days played <span class="hint">(last 12 weeks · darker = more notes played)</span></h3>${calSvg(k=>dset.has(k)?1+((r.days&&r.days[k])?r.days[k].n+r.days[k].w:0):0,(k,v)=>{if(!v)return 'not played';const d=r.days&&r.days[k];return d&&d.n+d.w?`${d.n+d.w} notes, ${d.w} wrong${d.ms?', '+fmtDur(d.ms):''}${d.runs?', '+d.runs+' run'+(d.runs>1?'s':''):''}`:'played';})}
    <div class="dtip"></div><div class="calnote">${m.days.length?'Played on: '+m.days.slice(-14).map(fmtDay).join(' · ')+(m.days.length>14?' …':''):'Not played yet.'}</div></div>`;
  $('dashBody').innerHTML=h;
}
function dashLoad(id){
  if(id.startsWith('demo:')&&DEMOS[id.slice(5)]){$('demo').value=id.slice(5);loadXml(DEMOS[id.slice(5)](),id);}
  else if(DB.songs[id]&&DB.songs[id].xml)loadXml(DB.songs[id].xml,id);
}
$('dashBody').onclick=e=>{
  showTip(e);
  const row=e.target.closest('.srow[data-id]');if(row){openDash(row.dataset.id);return;}
  const b=e.target.closest('button[data-act]');if(!b||!dashSong)return;const id=dashSong;
  if(S.songId!==id)dashLoad(id);closeDrawer();
  if(b.dataset.act==='bar'||b.dataset.act==='weak'){setMode('free');practiseTrouble(b.dataset.act==='bar'?[+b.dataset.m]:troubleList());}
};
function showTip(e){const t=e.target.closest('[data-tip]'),sec=t&&t.closest('.dsec'),o=sec&&sec.querySelector('.dtip');if(o)o.textContent=t.dataset.tip;}
$('dashBody').addEventListener('mouseover',showTip);
$('btnDash').onclick=()=>openDash(null);$('dashBack').onclick=()=>{dashSong=null;renderDash();};

// ---------- song library: a catalogue with a peek at each score and your progress ----------
const SCORECACHE={},THUMBSVG={};let LIB={f:'all',q:''},thObs=null;
function songScore(id){
  if(id in SCORECACHE)return SCORECACHE[id];let sc=null;
  try{const x=id.startsWith('demo:')?(DEMOS[id.slice(5)]&&DEMOS[id.slice(5)]()):DB.songs[id]&&DB.songs[id].xml;if(x)sc=parseScore(x);}catch(e){}
  return SCORECACHE[id]=sc;
}
function miniScore(sc){ // the first couple of bars, drawn small
  if(!sc||!sc.measures.length)return '';
  const W=260,H=112,x0=30,x1=W-6,tb=44,bb=92,sp=6,ms=[];let q=0;
  for(const m of sc.measures){ms.push(m);q+=m.lenQ;if(ms.length>=2&&q>=6||ms.length>=3)break;}
  const t0=ms[0].startQ,span=q||4,X=t=>x0+10+(t-t0)/span*(x1-x0-18);
  const yT=p=>tb-(p-30)*3,yB=p=>bb-(p-18)*3;
  let L='',N='';
  for(let i=0;i<5;i++)L+=`<line x1="4" x2="${x1}" y1="${tb-i*sp}" y2="${tb-i*sp}"/><line x1="4" x2="${x1}" y1="${bb-i*sp}" y2="${bb-i*sp}"/>`;
  L+=`<line x1="4" x2="4" y1="${tb-24}" y2="${bb}"/>`;
  ms.forEach((m,i)=>{const x=i===ms.length-1?x1:X(ms[i+1].startQ)-5;L+=`<line x1="${x}" x2="${x}" y1="${tb-24}" y2="${tb}"/><line x1="${x}" x2="${x}" y1="${bb-24}" y2="${bb}"/>`;});
  sc.notes.filter(n=>!n.rest&&n.t>=t0-1e-6&&n.t<t0+span-1e-6).forEach(n=>{
    const tr=n.staff===0,y=(tr?yT:yB)(n.pos),x=X(n.t),base=tr?30:18,mid=base+4,hollow=n.type==='whole'||n.type==='half';
    for(let p=base-2;p>=n.pos;p-=2){const yy=(tr?yT:yB)(p);N+=`<line x1="${x-6}" x2="${x+6}" y1="${yy}" y2="${yy}" stroke="#2b2620" stroke-width=".8"/>`;}
    for(let p=base+10;p<=n.pos;p+=2){const yy=(tr?yT:yB)(p);N+=`<line x1="${x-6}" x2="${x+6}" y1="${yy}" y2="${yy}" stroke="#2b2620" stroke-width=".8"/>`;}
    N+=`<ellipse cx="${x}" cy="${y}" rx="3.4" ry="2.5" transform="rotate(-20 ${x} ${y})" fill="${hollow?'#fcf8ef':'#2b2620'}" stroke="#2b2620" stroke-width="1"/>`;
    if(n.type!=='whole'){const up=n.pos<mid;N+=`<line x1="${up?x+3.2:x-3.2}" x2="${up?x+3.2:x-3.2}" y1="${y}" y2="${up?y-16:y+16}" stroke="#2b2620" stroke-width=".9"/>`;
      if(n.type==='eighth'||n.type==='16th')N+=`<path d="M${up?x+3.2:x-3.2} ${up?y-16:y+16} q4 ${up?5:-5} 3 ${up?11:-11}" stroke="#2b2620" fill="none" stroke-width="1"/>`;}
  });
  const g=(t,x,y,fs)=>`<text x="${x}" y="${y}" font-size="${fs}" fill="#2b2620" font-family="'Noto Music','Bravura','Segoe UI Symbol','Apple Symbols',serif">${t}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><g stroke="#a39a8a" stroke-width=".8">${L}</g>${g('𝄞',7,tb+4,34)}${g('𝄢',8,bb-8,22)}${N}</svg>`;
}
function libItems(){
  const book=[...$('demo').options].map(o=>{const m=/\((?:Alfred's )?(pp?\.[^)]*)\)/.exec(o.textContent);
    return {id:'demo:'+o.value,title:o.textContent.replace(/\s*\(.*\)$/,''),page:m?m[1]:'',sec:m?'book':'extra'};});
  const mine=Object.entries(DB.songs).filter(([id,r])=>r.xml).map(([id,r])=>({id,title:r.title,page:'',sec:'mine'}));
  return [...book,...mine];
}
const libState=i=>i.m.c&&i.m.c.learned?'learned':(i.m.days.length||i.m.pct>0)?'prog':'new';
function libCard(i){
  const m=i.m,s=libState(i),cur=S&&S.songId===i.id;
  return `<div class="lcard${cur?' cur':''}" data-id="${esc(i.id)}"><div class="lthumb" data-th="${esc(i.id)}">${THUMBSVG[i.id]||''}${i.page?`<span class="lpage">${esc(i.page)}</span>`:''}${s==='learned'?'<span class="lrib">🏆 Learned</span>':''}</div>
    <div class="linfo"><div class="ltitle">${esc(i.title)}</div>
    <div class="lmeta">${s==='new'?'<span class="lnew">Not started</span>':`<span class="stage">${esc(m.stage)}</span>`}${m.bars.length?` · ${m.bars.length} bars`:''}</div>
    <div class="lprog"><div class="jbar"><i style="width:${m.pct}%"></i></div><b>${m.pct}%</b></div>
    <div class="lfoot">${m.last?`<span>🕘 ${fmtDay(m.last)}</span>`:''}${m.best!=null?`<span>Best run ${m.best}%</span>`:''}${m.weak.length?`<span class="lwarn">⚠ ${m.weak.length} bar${m.weak.length>1?'s':''}</span>`:''}</div></div></div>`;
}
function renderLib(){
  const items=libItems().map(i=>({...i,m:songMetrics(i.id)}));
  const counts={all:items.length,prog:0,new:0,learned:0};items.forEach(i=>counts[libState(i)]++);
  const q=LIB.q.trim().toLowerCase(),show=items.filter(i=>(LIB.f==='all'||libState(i)===LIB.f)&&(!q||i.title.toLowerCase().includes(q)));
  $('libFilters').innerHTML=[['all','All'],['prog','In progress'],['new','Not started'],['learned','Learned']].map(([k,t])=>`<button data-f="${k}" class="${LIB.f===k?'on':''}">${t}<small>${counts[k]}</small></button>`).join('');
  const sec=(name,list)=>list.length?`<h3 class="lsec">${name}</h3><div class="lgrid">${list.map(libCard).join('')}</div>`:'';
  $('libBody').innerHTML=(show.length?'':'<p class="hint">No songs match.</p>')+sec("Alfred's Adult All-in-One · Book 1",show.filter(i=>i.sec==='book'))+
    sec('Extras',show.filter(i=>i.sec==='extra'))+sec('Your songs',show.filter(i=>i.sec==='mine'))+
    `<h3 class="lsec">Add a song</h3><div class="lgrid"><div class="lcard ladd" data-act="load"><div class="lthumb">＋</div><div class="linfo"><div class="ltitle">Load a song file</div><div class="lmeta">MusicXML (.musicxml / .mxl)</div></div></div></div>`;
  fillThumbs();
}
function fillThumb(el){const id=el.dataset.th;if(el.querySelector('svg'))return;if(!(id in THUMBSVG))THUMBSVG[id]=miniScore(songScore(id));el.insertAdjacentHTML('afterbegin',THUMBSVG[id]);}
function fillThumbs(){
  const els=[...$('libBody').querySelectorAll('[data-th]')].filter(e=>!e.querySelector('svg'));
  if(!('IntersectionObserver' in window)){els.forEach(fillThumb);return;}
  if(thObs)thObs.disconnect();
  thObs=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){fillThumb(e.target);thObs.unobserve(e.target);}}),{root:$('libPane'),rootMargin:'300px'});
  els.forEach(e=>thObs.observe(e));
}
function openLib(){renderLib();openPane('libPane');const c=$('libBody').querySelector('.lcard.cur');if(c)setTimeout(()=>c.scrollIntoView({block:'center'}),60);}
$('btnLib').onclick=openLib;
$('libSearch').oninput=e=>{LIB.q=e.target.value;renderLib();};
$('libFilters').onclick=e=>{const b=e.target.closest('button[data-f]');if(b){LIB.f=b.dataset.f;renderLib();}};
$('libBody').onclick=e=>{
  const c=e.target.closest('.lcard');if(!c)return;
  if(c.dataset.act==='load'){openDrawer();const f=$('file');f.closest('details').open=true;try{f.click();}catch(x){}return;}
  const id=c.dataset.id;closeDrawer();if(!S||S.songId!==id)dashLoad(id);
};

// ---------- loading ----------
function loadXml(text,id){
  try{
    const sc=parseScore(text);id=id||('xml:'+hashStr(text));S={score:sc,songId:id};
    const rec=DB.songs[id]||(DB.songs[id]={title:sc.title,measures:{},sessions:[],updated:Date.now()});
    const isWu=id.startsWith('wu:');rec.title=sc.title;rec.nBars=sc.measures.length;lastPress=0;if(!id.startsWith('demo:')&&!isWu)rec.xml=text;if(!isWu)DB.last=id;dbSave();
    $('mFrom').value=1;$('mTo').value=sc.measures.length;$('mTo').max=sc.measures.length;
    renderScore();buildKeyboard();applyKb();applyNames();buildSteps();refreshSavedSelect();updateProgressUI();if(isCoach()&&!isWu)coStart();
    say(`“${esc(sc.title)}” · ${sc.measures.length} bars`);
  }catch(e){say('⚠ '+e.message,'bad');console.error(e);}
}
$('file').onchange=async e=>{const f=e.target.files[0];if(!f)return;if(f.size>MAX_FILE){say('⚠ That file is too big (over 5 MB).','bad');return;}
  try{loadXml(/\.mxl$/i.test(f.name)?await unzipMxl(await f.arrayBuffer()):await f.text());}catch(err){say('⚠ '+err.message,'bad');}};
$('demo').onchange=()=>{loadXml(DEMOS[$('demo').value](),'demo:'+$('demo').value);closeDrawer();};
$('btnXml').onclick=()=>loadXml($('xmlText').value);
$('btnRestart').onclick=()=>S&&buildSteps();
$('btnBack').onclick=()=>{if(S&&S.idx>0){S.loop=null;S.idx--;S.hit=new Set();$('summary').style.display='none';refreshAll();}};
$('btnSkip').onclick=()=>{if(S&&cur()){cur().errs++;noteMeasureProgress(cur());const sk=cur();S.idx++;S.hit=new Set();if(guidedLoop(sk)){refreshAll();return;}if(S.idx>=S.steps.length)finish();refreshAll();}};
['hands','mFrom','mTo'].forEach(id=>$(id).onchange=()=>S&&buildSteps());
// reference image
function showImg(blob){const i=$('refimg');i.src=URL.createObjectURL(blob);i.style.display='block';}
$('imgFile').onchange=e=>e.target.files[0]&&showImg(e.target.files[0]);
addEventListener('paste',e=>{const it=[...(e.clipboardData?.items||[])].find(i=>i.type.startsWith('image/'));if(it){showImg(it.getAsFile());$('refimg').closest('details').open=true;}});
addEventListener('pointerdown',()=>{try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();}catch(e){}},{once:true});
addEventListener('resize',()=>{if(S){fitScoreWrap();moveCursor();}});
dbLoad();
// ---------- daily warm-up: stretches, then five-finger patterns checked on the piano ----------
const WU_CORE=[
  {k:'s',a:'snap',t:'Fists & snap (palms down)',sec:20,d:'Arms in playing position, palms down.',cues:['Clench both hands tight… “one – two”','Snap the fingers open wide… “three – four”','Dangle from the wrists and shake out… “one – two – three – four”']},
  {k:'s',a:'snapUp',t:'Fists & snap (palms up)',sec:20,d:'Same again with palms up, then turn over and shake out.',cues:['Palms up — clench… “one – two”','Snap open… “three – four”','Turn palms down, shake out… “one – two – three – four”']},
  {k:'s',a:'breath',t:'Add a deep breath',sec:20,d:'Twice only, so you don’t get dizzy.',cues:['Breathe IN as you clench…','Breathe OUT as you snap open…','Shake out, breathing normally']},
  {k:'s',a:'press',t:'Fingertip press',sec:30,d:'Palms together, then part them so only the curved fingertips touch.',cues:['Press the 3rd fingers firmly together — count four','Now the 2nd fingers','Now the 4th fingers','Now the thumbs','Now the 5th fingers','Shake out your hands']},
  {k:'s',a:'massage',t:'Hand massage',sec:40,d:'Gentle pressure only.',cues:['Left hand resting in the right palm: rub along the finger ridge and base of the thumb with your right thumb','Now swap — massage the right hand with the left thumb','Shake out both hands']},
  {k:'p',t:'Right hand warm-up',d:'Thumb on middle C, fingers curved. Say each note name as you play.',hands:'right',
    m:[{rh:'C4:q D4:q E4:q F4:q',lh:'r:w'},{rh:'G4:q C4:q D4:q E4:q',lh:'r:w'},{rh:'F4:q G4:q G4:q F4:q',lh:'r:w'},{rh:'E4:q D4:q C4:q D4:q',lh:'r:w'},{rh:'E4:q F4:q G4:q F4:q',lh:'r:w'},{rh:'E4:q D4:q C4:h',lh:'r:w'}]},
  {k:'p',t:'Left hand warm-up',d:'Little finger on the C below middle C. Say each note name as you play.',hands:'left',
    m:[{rh:'r:w',lh:'G3:q F3:q E3:q D3:q'},{rh:'r:w',lh:'C3:q G3:q F3:q E3:q'},{rh:'r:w',lh:'D3:q C3:q C3:q D3:q'},{rh:'r:w',lh:'E3:q F3:q G3:q F3:q'},{rh:'r:w',lh:'E3:q D3:q C3:q D3:q'},{rh:'r:w',lh:'E3:q F3:q G3:h'}]}
];
const WU_EXTRA=[
  {k:'p',t:'Chord warm-up: C, G7, F',d:'Left hand chords — slowly at first, fingers stay on the keys.',hands:'left',
    m:[{rh:'r:w',lh:'C3+E3+G3:q C3+E3+G3:q C3+E3+G3:q C3+E3+G3:q'},{rh:'r:w',lh:'B2+F3+G3:q B2+F3+G3:q B2+F3+G3:q B2+F3+G3:q'},{rh:'r:w',lh:'C3+E3+G3:q C3+E3+G3:q C3+E3+G3:q C3+E3+G3:q'},{rh:'r:w',lh:'C3+F3+A3:q C3+F3+A3:q C3+F3+A3:q C3+F3+A3:q'},{rh:'r:w',lh:'C3+E3+G3:w'}]},
  {k:'p',t:'Finger independence (Leschetizky)',d:'Hold the other keys down while one finger repeats. Lift the 4th and 5th fingers as high as you can.',hands:'right',
    m:[{rh:'C4+D4+E4+F4+G4:q C4:q C4:q C4:q',lh:'r:w'},{rh:'C4+D4+E4+F4+G4:q D4:q D4:q D4:q',lh:'r:w'},{rh:'C4+D4+E4+F4+G4:q E4:q E4:q E4:q',lh:'r:w'},{rh:'C4+D4+E4+F4+G4:q F4:q F4:q F4:q',lh:'r:w'},{rh:'C4+D4+E4+F4+G4:q G4:q G4:q G4:q',lh:'r:w'}]},
  {k:'p',t:'Hanon No. 1 (start)',d:'Both hands, an octave apart. Lift each finger and play evenly — slow is fine.',hands:'both',
    m:[{rh:'C4:e E4:e F4:e G4:e A4:e G4:e F4:e E4:e',lh:'C3:e E3:e F3:e G3:e A3:e G3:e F3:e E3:e'},{rh:'D4:e F4:e G4:e A4:e B4:e A4:e G4:e F4:e',lh:'D3:e F3:e G3:e A3:e B3:e A3:e G3:e F3:e'},{rh:'E4:e G4:e A4:e B4:e C5:e B4:e A4:e G4:e',lh:'E3:e G3:e A3:e B3:e C4:e B3:e A3:e G3:e'},{rh:'C4:w',lh:'C3:w'}]}
];
function wuPlan(){const n=Math.floor(Date.now()/864e5);return WU_CORE.concat([WU_EXTRA[n%WU_EXTRA.length]]);}
let WU_STEPS=wuPlan();
const WU={on:false};
// ---- warm-up pop-up: a big card over the music, with an animation for each exercise ----
// clean line illustrations for the warm-up (hand icons after Lucide, ISC licence)
const HAND_OPEN='<path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2"/><path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>';
const HAND_FIST='<path d="M18 11.5V9a2 2 0 0 0-2-2a2 2 0 0 0-2 2v1.4"/><path d="M14 10V8a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2"/><path d="M10 9.9V9a2 2 0 0 0-2-2a2 2 0 0 0-2 2v5"/><path d="M6 14a2 2 0 0 0-2-2a2 2 0 0 0-2 2"/><path d="M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-4a8 8 0 0 1-8-8 2 2 0 1 1 4 0"/>';
const hIcon=(x,y,sz,flip,body,cls)=>`<g transform="translate(${x} ${y}) scale(${flip?-sz/24:sz/24} ${sz/24}) translate(${flip?-24:0} 0)"><g class="${cls||''}" fill="none" stroke="#3f3a33" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</g></g>`;
function wuArt(st){
  const a=st.a,W=456,H=200;
  const pair=(body,cls)=>hIcon(108,30,130,true,body,cls)+hIcon(218,30,130,false,body,cls);
  if(a==='press'){
    const chips=['Thumb','2','3','4','5'].map((l,i)=>`<g class="fchip" data-f="${i}"><circle cx="${108+i*60}" cy="176" r="17"/><text x="${108+i*60}" y="181" text-anchor="middle" font-size="${i?15:10}">${l}</text></g>`).join('');
    return {svg:`<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${hIcon(118,10,120,true,HAND_OPEN)}${hIcon(218,10,120,false,HAND_OPEN)}<circle class="pdot" cx="228" cy="52" r="6"/>${chips}</svg>`};}
  if(a==='massage')return {svg:`<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${hIcon(163,25,130,false,HAND_OPEN)}<g class="spin" style="transform-origin:236px 128px"><circle cx="236" cy="128" r="30" fill="none" stroke="#ea580c" stroke-width="3" stroke-dasharray="120 70" stroke-linecap="round"/><path d="M262 112 l6 -10 l4 12" fill="none" stroke="#ea580c" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`};
  const breath=a==='breath'?`<circle class="breath" cx="228" cy="100" r="92" fill="#fde7d4"/>`:'';
  return {svg:`<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${breath}<g class="cyc">${pair(HAND_FIST,'st-fist')}${pair(HAND_OPEN,'st-open')}</g>${a==='snapUp'?'<text x="228" y="194" font-size="13" text-anchor="middle" fill="#78716c">palms facing up</text>':''}</svg>`};
}
function wuRing(left,total){const r=26,c=2*Math.PI*r,o=c*(1-left/total);
  return `<svg width="70" height="70" viewBox="0 0 70 70" aria-label="${left} seconds left"><circle cx="35" cy="35" r="${r}" fill="none" stroke="#e7e0d2" stroke-width="6"/><circle cx="35" cy="35" r="${r}" fill="none" stroke="#9a3412" stroke-width="6" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${o}" transform="rotate(-90 35 35)" style="transition:stroke-dashoffset .9s linear"/><text x="35" y="41" font-size="18" font-weight="700" text-anchor="middle" fill="#1c1917">${left}</text></svg>`;}
function wuModal(o){ // {step,title,cue,sub,art,btns,timer}
  clearInterval(WU.animT);$('wuMini').hidden=true;wuCard('');
  const m=$('wuModal');m.hidden=false;
  $('wumStep').textContent=o.step||'Warm-up';
  $('wumDots').innerHTML=WU.on?WU_STEPS.map((s,i)=>`<i class="${i<WU.i?'done':i===WU.i?'now':''}"></i>`).join(''):'';
  $('wumStage').innerHTML=o.art?o.art.svg:'';$('wumStage').style.display=o.art?'':'none';
  $('wumTitle').textContent=o.title||'';$('wumCue').textContent=o.cue||'';$('wumSub').textContent=o.sub||'';
  $('wumTimer').innerHTML=o.timer||'';
  const bb=$('wumBtns');bb.innerHTML='';(o.btns||[]).forEach((b,i)=>{const e=document.createElement('button');e.textContent=b.t;if(!i)e.className='primary';e.onclick=b.f;bb.appendChild(e);});
  if(o.art&&o.art.seq){let i=0;const keys=[...$('wumStage').querySelectorAll('.key')];
    WU.animT=setInterval(()=>{keys.forEach(k=>k.classList.remove('on'));const n=o.art.seq[i%(o.art.seq.length+2)];const k=keys.find(k=>k.dataset.n===n);if(k)k.classList.add('on');i++;},420);}
}
function wuHideModal(){clearInterval(WU.animT);$('wuModal').hidden=true;}
function wuMiniShow(title,sub){wuCard(title,sub||'',[{t:'Skip',f:()=>{wuCard('');wuNext();}},{t:'End warm-up',f:()=>{wuCard('');wuFinish(false);}}]);}
$('wumX').onclick=()=>{if(WU.on)wuFinish(false);else wuHideModal();};
$('wuMiniShow').onclick=()=>wuFinish(false);
$('wuMiniSkip').onclick=()=>{$('wuMini').hidden=true;wuNext();};
function wuPianoIntro(st){
  wuHideModal();
  wuMiniShow(`Warm-up ${WU.i+1}/${WU_STEPS.length} · ${st.t}`,`${st.d} Play it through once.`);
}

function wuLog(){try{return JSON.parse(localStorage.getItem('pianoTutor.wu')||'{}');}catch(e){return {};}}
function wuSave(l){try{localStorage.setItem('pianoTutor.wu',JSON.stringify(l));}catch(e){}}
const wuDoneToday=()=>!!(wuLog()[dayKey()]||{}).done;
function wuStreak(){const l=wuLog(),d=new Date();let n=0;if(!(l[dayKey(d)]||{}).done)d.setDate(d.getDate()-1);while((l[dayKey(d)]||{}).done){n++;d.setDate(d.getDate()-1);}return n;}
function wuCard(title,sub,btns){
  const c=$('wuCard');c.innerHTML=`<b>${title}</b>${sub?`<span>${sub}</span>`:''}<div class="wubtns"></div>`;
  const bb=c.querySelector('.wubtns');(btns||[]).forEach((b,i)=>{const e=document.createElement('button');e.textContent=b.t;if(!i)e.className='primary';e.onclick=b.f;bb.appendChild(e);});
  c.style.display=title?'flex':'none';document.body.classList.toggle('wucard',!!title&&!WU.on);if(typeof fitScoreWrap==='function')fitScoreWrap();
}
function wuOffer(){
  if(WU.on)return;
  if(wuDoneToday()){recapShow();return;}
  try{const k=dayKey();if(localStorage.getItem('pianoTutor.wuSkip')===k||localStorage.getItem('pianoTutor.wuOffered')===k){recapShow();return;}localStorage.setItem('pianoTutor.wuOffered',k);}catch(e){}
  wuModal({step:'Daily warm-up',title:'Warm up first?',cue:'About 5 minutes',sub:'Hand exercises from the start of your Alfred book, then the C-position warm-ups and one technique exercise.',art:wuArt(WU_CORE[0]),
    btns:[{t:'Start warm-up',f:wuStart},{t:'Not today',f:()=>{try{localStorage.setItem('pianoTutor.wuSkip',dayKey());}catch(e){}wuHideModal();recapShow();}}]});
}
function wuStart(){
  if(WU.on)return;closeDrawer();pbHalt&&pbHalt();metStop();
  WU_STEPS=wuPlan();WU.on=true;WU.i=-1;WU.prev=S&&S.songId;WU.mode=isCoach()?'coach':'free';WU.t0=Date.now();WU.stretchMs=0;
  document.body.classList.add('wu');document.body.classList.remove('coach');
  wuNext();
}
function wuStatus(){
  const st=WU_STEPS[WU.i];
  $('stStep').innerHTML=`<div class="cstep">Warm-up <b>${WU.i+1} of ${WU_STEPS.length}</b> · ${st.t}${WU.i<WU_STEPS.length-1?` <span style="color:#a8a29e">→</span> Next: ${WU_STEPS[WU.i+1].t}`:''}</div>`;
  $('stActions').innerHTML=`<div class="cact"><button id="wuEnd">End warm-up</button><button id="wuSkip">Skip</button></div>`;
  $('wuEnd').onclick=()=>wuFinish(false);$('wuSkip').onclick=()=>{clearInterval(WU.timer);wuNext();};
}
function wuNext(){
  clearInterval(WU.timer);WU.i++;
  if(WU.i>=WU_STEPS.length){wuFinish(true);return;}
  const st=WU_STEPS[WU.i];wuStatus();
  if(st.k==='s'){
    let left=st.sec;const t0=Date.now();
    const cueAt=()=>st.cues?Math.min(st.cues.length-1,Math.floor((st.sec-left)/(st.sec/st.cues.length))):-1;
    wuModal({step:`Warm-up · ${WU.i+1} of ${WU_STEPS.length}`,title:st.t,cue:st.cues?st.cues[0]:'',sub:st.d,art:wuArt(st),timer:wuRing(left,st.sec),
      btns:[{t:'Done',f:()=>{WU.stretchMs+=Date.now()-t0;clearInterval(WU.timer);wuNext();}},{t:'Skip',f:()=>{clearInterval(WU.timer);wuNext();}},{t:'End warm-up',f:()=>wuFinish(false)}]});
    const tick=()=>{const ci=cueAt();if(st.cues)$('wumCue').textContent=st.cues[ci];$('wumTimer').innerHTML=wuRing(left,st.sec);
      if(st.a==='press'){const map=[2,1,3,0,4,-1];document.querySelectorAll('#wumStage .fchip').forEach(t=>t.classList.toggle('on',+t.dataset.f===map[ci]));}};
    tick();
    WU.timer=setInterval(()=>{left--;if(left<=0){WU.stretchMs+=Date.now()-t0;clearInterval(WU.timer);try{chime();}catch(e){}wuNext();return;}tick();},1000);
    return;
  }
  loadXml(buildXML('Warm-up: '+st.t,0,st.m),'wu:'+WU.i);
  $('hands').value=st.hands;syncHandBtns();$('met').checked=false;buildSteps();
  wuPianoIntro(st);
}
function wuExerciseDone(){ // called when a warm-up pattern is played through
  const clean=S.steps.every(x=>!x.errs&&!x.hadErr);
  if(!clean&&!WU.retried){WU.retried=true;buildSteps();wuMiniShow(`Warm-up ${WU.i+1}/${WU_STEPS.length} · Nearly!`,'Once more, slow and even.');return;}
  WU.retried=false;wuNext();
}
function wuFinish(done){
  clearInterval(WU.timer);wuHideModal();$('wuMini').hidden=true;wuCard('');
  const l=wuLog(),k=dayKey(),rec=l[k]||{done:false,ms:0};
  if(done){rec.done=true;try{chime();}catch(e){}}
  try{localStorage.setItem('pianoTutor.wuSkip',k);}catch(e){}
  rec.ms=(rec.ms||0)+WU.stretchMs;l[k]=rec;wuSave(l);
  WU.on=false;document.body.classList.remove('wu');
  const p=WU.prev;if(WU.mode==='coach')document.body.classList.add('coach');
  if(p&&p.startsWith('demo:')&&DEMOS[p.slice(5)])loadXml(DEMOS[p.slice(5)](),p);
  else if(p&&DB.songs[p]&&DB.songs[p].xml)loadXml(DB.songs[p].xml,p);
  else loadXml(DEMOS.jingle(),'demo:jingle');
  if(done){const n=wuStreak();wuModal({step:'Daily warm-up',title:'Warm-up done ✓',cue:n>1?n+'-day warm-up streak!':'Nice start to a streak.',sub:'Hands are ready — time to play.',btns:[{t:'Start practising',f:()=>{wuHideModal();recapShow();}}]});}
  else setTimeout(()=>recapShow(),300);
  ptRender();
}
$('navWarm').onclick=wuStart;
// ---- journey pill in the header: which coach stage this song is at, at a glance ----
function journeyStages(c){
  const L=c?tempoLadder(c.target):[60,70,80],ph=c?c.phase:-1,lv=c?Math.min(c.level||0,L.length-1):0,learned=c&&c.learned,clean=c?(c.cleanDays||[]).length:0;
  const st=(done,now)=>done?'done':now?'now':'todo';
  const out=[{t:'Listen to it',s:st(c&&c.heard||ph>0,c&&!c.heard&&ph===0)}];
  ['Right hand','Left hand','Both hands'].forEach((n,i)=>out.push({t:n,s:st(learned||ph>i,ph===i&&(i>0||c.heard))}));
  L.forEach((b,i)=>out.push({t:i===L.length-1?`With the beat · ${b} BPM (book speed)`:`With the beat · ${b} BPM`,s:st(learned||clean>0||(ph===3&&lv>i),ph===3&&lv===i&&!clean)}));
  out.push({t:'Clean at book speed (day 1)',s:st(learned||clean>0,false)});
  out.push({t:'Clean again on another day → learned 🏆',s:st(learned,clean>0&&!learned)});
  return out;
}
function jrRender(){
  const b=$('jrny');if(!b)return;if(!S||!S.songId||S.songId.startsWith('wu:')){b.hidden=true;return;}
  const m=songMetrics(S.songId);b.hidden=false;
  const sig=m.stage+m.pct;if(b.dataset.sig===sig)return;b.dataset.sig=sig;
  b.innerHTML=`<span class="jl">${m.c&&m.c.learned?'Learned 🏆':esc(m.stage)}</span><span class="jbar"><i style="width:${m.pct}%"></i></span><span class="jp">${m.pct}%</span>`;
  b.title=`Coach journey: ${m.stage} (${m.pct}%) — tap for all stages`;
}
function jrShow(){
  if(!S)return;const m=songMetrics(S.songId),c=m.c,sts=journeyStages(c);
  wuModal({step:'Coach journey',title:S.score.title.replace(/ \(.*\)$/,''),cue:c&&c.learned?'All stages complete — learned 🏆':`${m.stage} · ${m.pct}%`,sub:'',btns:[]});
  $('wumSub').innerHTML=`<ol class="jlist">${sts.map(x=>`<li class="${x.s}"><span>${x.s==='done'?'✓':x.s==='now'?'●':''}</span>${esc(x.t)}</li>`).join('')}</ol>`+
    (m.last?`<p style="font-size:13px;color:#78716c;margin:10px 0 0">Last practised ${esc(new Date(String(m.last)+'T12:00').toLocaleDateString(undefined,{day:'numeric',month:'short'}))}</p>`:'');
  const bb=$('wumBtns');bb.innerHTML='';const add=(t,f,p)=>{const e=document.createElement('button');e.textContent=t;if(p)e.className='primary';e.onclick=f;bb.appendChild(e);};
  if(!isCoach())add('Continue in Coach',()=>{wuHideModal();setMode('coach');},true);
  add('Close',wuHideModal,isCoach());
}
$('jrny').onclick=jrShow;
setInterval(jrRender,700);

// ---- one set of controls in the bottom bar: Pause · Restart step · Skip step · Test this step ----
function ctlPaused(){return coachOn()?CO.mode==='paused':!!(S&&S.paused);}
function frPause(){if(!S)return;S.paused=true;pbHalt();metStop();say('⏸ Paused — your place is kept. Tap Resume (or play a note) to carry on.');}
function frResume(){if(!S||!S.paused)return;S.paused=false;if($('met').checked)metStart(S.idx);say('▶ Carry on from the highlighted note.','good');}
function ctlPause(){if(coachOn()){if(CO.mode==='paused')coResume(coRec().session);else coPause();}else{S.paused?frResume():frPause();}}
function ctlRestartStep(){
  if(coachOn()){pbHalt();metStop();if(CO.mode==='paused'||CO.mode==='pause'){const sn=coRec().session;if(sn){coResume(sn);return;}}
    if(CO.mode==='fix'&&CO.bar!=null){CO.streak=0;coTry(`Bar ${CO.bar+1} again, from the top.`);}else coRun('From the top of this step.');return;}
  if(S){S.paused=false;$('summary').style.display='none';buildSteps();say('↺ Back to the start — off you go.');}
}
function ctlSkipStep(){
  if(coachOn()){coSkipStep();return;}
  if(!S||!cur())return;const m=cur().measure,j=S.steps.findIndex((x,i)=>i>S.idx&&x.measure>m);
  S.paused=false;S.hit=new Set();if(j<0){S.idx=S.steps.length;finish();}else{S.idx=j;if($('met').checked)metStart(S.idx);say(`Skipped to bar ${S.steps[j].measure+1}.`);}refreshAll();
}
// free mode: live tempo from your last few notes, and how steady it is
function freeTempoLine(){
  const done=S.steps.slice(0,S.idx).filter(x=>x.pAt),recent=done.slice(-10);
  const bar=S.steps[Math.min(S.idx,S.steps.length-1)],where=S.idx>=S.steps.length?'Finished':`Bar ${bar.measure+1} of ${S.score.measures.length}`;
  if(Date.now()-((recent[recent.length-1]||{}).pAt?performance.timeOrigin+recent[recent.length-1].pAt:0)>4000||recent.length<5)
    return `<div class="cstep">${where}${$('met').checked?` · metronome ${$('bpm').value} BPM`:''}</div>`;
  const p=paceOf(recent);if(!p)return `<div class="cstep">${where}</div>`;
  const tgt=$('met').checked?+$('bpm').value:0,off=tgt?p.bpm-tgt:0;
  const vs=tgt?(Math.abs(off)<=4?' · with the click ✓':off>0?` · ${off} faster than the click`:` · ${-off} slower than the click`):'';
  return `<div class="cstep">${where} · <b>♩ ≈ ${p.bpm} BPM</b> · ${p.steady?'<span style="color:#166534">steady</span>':'<span style="color:#b45309">uneven</span>'}${vs}</div>`;
}
let ctlSig='';
function ctlRender(){
  const box=$('stActions');if(!box||WU.on)return;
  const coach=coachOn(),testing=coach&&(CO.mode==='test'||CO.mode==='stest'),paused=ctlPaused();
  const canPause=coach?['run','fix','listen','paused'].includes(CO.mode):true;
  const sig=[coach,testing,paused,canPause].join('|');if(sig===ctlSig&&box.firstChild)return;ctlSig=sig;
  let h='<div class="cact">';
  if(canPause)h+=`<button id="ctPause">${paused?'▶ Resume':'❚❚ Pause'}</button>`;
  if(coach&&!testing)h+='<button id="ctRestart" title="Start this step again from the beginning">Restart step</button><button id="ctSkip" title="Move on to the next step">Skip step</button>';
  if(!coach)h+='<button id="ctRestart" class="pri" title="Back to the first note">↺ Restart song</button>';
  if(coach&&!testing)h+='<button id="coTestOut" title="One clean run finishes this step">Test this step</button>';
  box.innerHTML=h+'</div>';
  const b=(id,f)=>{const e=$(id);if(e)e.onclick=f;};
  b('ctPause',ctlPause);b('ctRestart',ctlRestartStep);b('ctSkip',ctlSkipStep);b('coTestOut',()=>coStepTest(coRec().phase));
}
function resetSongProgress(){
  if(!S)return;closeDrawer();
  wuModal({step:'Reset progress',title:`Start “${S.score.title}” from scratch?`,cue:'',sub:'This clears the coach steps, trouble bars and scores for this song. Your practice minutes are kept.',
    btns:[{t:'Reset this song',f:()=>{const r=songRec();delete r.coach;r.measures={};r.sessions=[];dbSave();wuHideModal();markMeasures();updateProgressUI&&updateProgressUI();if(isCoach())coStart();else buildSteps();say('Progress reset — fresh start.');}},{t:'Cancel',f:wuHideModal}]});
}
$('navReset').onclick=resetSongProgress;

// ---- keep the iPad awake while the app is open ----
const AWAKE={lock:null,vid:null};
async function keepAwake(){
  if(document.visibilityState!=='visible')return;
  try{if('wakeLock' in navigator){if(!AWAKE.lock||AWAKE.lock.released){AWAKE.lock=await navigator.wakeLock.request('screen');}return;}}catch(e){}
  // fallback for browsers without the Wake Lock API (older iOS web views): a tiny silent looping video
  try{if(!AWAKE.vid){const v=document.createElement('video');v.setAttribute('playsinline','');v.setAttribute('muted','');v.muted=true;v.loop=true;v.setAttribute('aria-hidden','true');
    v.style.cssText='position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;left:0;bottom:0';v.src='data:video/mp4;base64,AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAMvbW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAB9AAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAll0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAB9AAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAABAAAAAQAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAfQAAAAAAABAAAAAAHRbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAABAAAAAgABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAABfG1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAATxzdGJsAAAAvHN0c2QAAAAAAAAAAQAAAKxhdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAABAAEABIAAAASAAAAAAAAAABFUxhdmM2MC4zMS4xMDIgbGlieDI2NAAAAAAAAAAAAAAAGP//AAAAMmF2Y0MBZAAK/+EAF2dkAAqs2V7ARAAAAwAEAAADAAg8SJZYAQAEaO+8sP34+AAAAAAQcGFzcAAAAAEAAAABAAAAFGJ0cnQAAAAAAAALdAAAC3QAAAAYc3R0cwAAAAAAAAABAAAAAgAAQAAAAAAUc3RzcwAAAAAAAAABAAAAAQAAABxzdHNjAAAAAAAAAAEAAAABAAAAAgAAAAEAAAAcc3RzegAAAAAAAAAAAAAAAgAAAtEAAAAMAAAAFHN0Y28AAAAAAAAAAQAAA18AAABidWR0YQAAAFptZXRhAAAAAAAAACFoZGxyAAAAAAAAAABtZGlyYXBwbAAAAAAAAAAAAAAAAC1pbHN0AAAAJal0b28AAAAdZGF0YQAAAAEAAAAATGF2ZjYwLjE2LjEwMAAAAAhmcmVlAAAC5W1kYXQAAAK3BgX//7PcRem95tlIt5Ys2CDZI+7veDI2NCAtIGNvcmUgMTY0IHIzMTA4IDMxZTE5ZjkgLSBILjI2NC9NUEVHLTQgQVZDIGNvZGVjIC0gQ29weWxlZnQgMjAwMy0yMDIzIC0gaHR0cDovL3d3dy52aWRlb2xhbi5vcmcveDI2NC5odG1sIC0gb3B0aW9uczogY2FiYWM9MSByZWY9MSBkZWJsb2NrPTE6MDowIGFuYWx5c2U9MHgzOjB4MyBtZT1oZXggc3VibWU9MiBwc3k9MSBwc3lfcmQ9MS4wMDowLjAwIG1peGVkX3JlZj0wIG1lX3JhbmdlPTE2IGNocm9tYV9tZT0xIHRyZWxsaXM9MCA4eDhkY3Q9MSBjcW09MCBkZWFkem9uZT0yMSwxMSBmYXN0X3Bza2lwPTEgY2hyb21hX3FwX29mZnNldD0wIHRocmVhZHM9MSBsb29rYWhlYWRfdGhyZWFkcz0xIHNsaWNlZF90aHJlYWRzPTAgbnI9MCBkZWNpbWF0ZT0xIGludGVybGFjZWQ9MCBibHVyYXlfY29tcGF0PTAgc3RpdGNoYWJsZT0xIGNvbnN0cmFpbmVkX2ludHJhPTAgYmZyYW1lcz0zIGJfcHlyYW1pZD0yIGJfYWRhcHQ9MSBiX2JpYXM9MCBkaXJlY3Q9MSB3ZWlnaHRiPTEgb3Blbl9nb3A9MCB3ZWlnaHRwPTEga2V5aW50PTI1MCBrZXlpbnRfbWluPTEgc2NlbmVjdXQ9NDAgaW50cmFfcmVmcmVzaD0wIHJjX2xvb2thaGVhZD0xMCByYz1jcmYgbWJ0cmVlPTEgY3JmPTIzLjAgcWNvbXA9MC42MCBxcG1pbj0wIHFwbWF4PTY5IHFwc3RlcD00IGlwX3JhdGlvPTEuNDAgYXE9MToxLjAwAIAAAAASZYiEABn/7H/CVX/RApEebX/xAAAACEGaIRiDH/7w';document.body.appendChild(v);AWAKE.vid=v;}
    const pr=AWAKE.vid.play();if(pr&&pr.catch)pr.catch(()=>{});}catch(e){}
}
['pointerdown','keydown','touchend'].forEach(ev=>addEventListener(ev,keepAwake,{passive:true}));
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')keepAwake();});
keepAwake();

// ---- welcome back: recap of the last session or two, and what to work on next ----
function songTitleOf(id){const o=[...$('demo').options].find(o=>'demo:'+o.value===id);return o?o.textContent:(DB.songs[id]&&DB.songs[id].title)||id;}
function openSongId(id){if(id.startsWith('demo:')&&DEMOS[id.slice(5)])loadXml(DEMOS[id.slice(5)](),id);else if(DB.songs[id]&&DB.songs[id].xml)loadXml(DB.songs[id].xml,id);}
function recapData(){
  const today=dayKey(),days={};
  Object.entries(DB.songs).forEach(([id,r])=>{if(id.startsWith('wu:')||!r.days)return;Object.entries(r.days).forEach(([k,d])=>{if(k>=today||!(d.ms>30000||d.runs))return;(days[k]=days[k]||[]).push({id,ms:d.ms||0,runs:d.runs||0,best:d.best});});});
  const keys=Object.keys(days).sort().reverse().slice(0,2);
  return keys.map(k=>({k,songs:days[k].sort((a,b)=>b.ms-a.ms),ms:days[k].reduce((a,s)=>a+s.ms,0)}));
}
function recapSuggest(){
  const last=DB.last&&DB.songs[DB.last]?DB.last:null;if(!last)return null;
  const r=DB.songs[last],c=r.coach||{};
  if(c.learned){const ids=[...$('demo').options].map(o=>'demo:'+o.value),i=ids.indexOf(last);
    const nx=ids.slice(i+1).find(id=>!(DB.songs[id]&&DB.songs[id].coach&&DB.songs[id].coach.learned));
    return nx?{id:nx,why:`You've learned ${songTitleOf(last)} 🏆 — next in your book is ${songTitleOf(nx)}.`,btn:`Start ${songTitleOf(nx).replace(/ \([^)]*p\.\d+\)$/,'')}`}:null;}
  const tb=Object.keys(r.measures||{}).map(Number).filter(m=>(r.measures[m].recent||[]).filter(x=>x===0).length>=2).sort((a,b)=>a-b);
  const ph=PH[c.phase||0]||PH[0];let step=ph.name;
  if((c.phase||0)>=3){const L=tempoLadder(c.target);step=`With the beat at ${L[Math.min(c.level||0,L.length-1)]} BPM`;}
  let why=`Pick up ${songTitleOf(last)} where you left off: ${step}.`;
  if(tb.length)why+=` Watch bar${tb.length>1?'s':''} ${tb.slice(0,4).map(m=>m+1).join(', ')} — ${tb.length>1?'they’ve':'it’s'} tripped you up lately.`;
  if((c.cleanDays||[]).length===1)why+=' One more clean run at book speed on a new day and it’s learned.';
  return {id:last,why,btn:`Continue ${songTitleOf(last).replace(/ \([^)]*p\.\d+\)$/,'')}`};
}
function recapShow(force){
  try{if(!force&&localStorage.getItem('pianoTutor.recap')===dayKey())return;localStorage.setItem('pianoTutor.recap',dayKey());}catch(e){}
  const D=recapData(),sg=recapSuggest();if(!D.length&&!sg)return;
  const wl=wuLog(),fmt=k=>{const d=new Date(k+'T12:00');const diff=Math.round((new Date(dayKey()+'T12:00')-d)/864e5);return diff===1?'Yesterday':d.toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'short'});};
  const html=D.map(d=>`<div class="rc-day"><b>${fmt(d.k)}</b> · ${Math.max(1,Math.round(d.ms/60000))} min${(wl[d.k]||{}).done?' · warm-up ✓':''}<ul>${d.songs.slice(0,4).map(s=>`<li>${esc(songTitleOf(s.id))} — ${Math.max(1,Math.round(s.ms/60000))} min${s.runs?`, ${s.runs} run${s.runs>1?'s':''}`:''}${s.best!=null?`, best ${s.best}%`:''}</li>`).join('')}</ul></div>`).join('');
  wuModal({step:'Welcome back',title:'Last time at the piano',cue:sg?'':'',sub:'',btns:[]});
  $('wumSub').innerHTML=`<div class="rc">${html||'<p>No recent sessions recorded yet.</p>'}${sg?`<div class="rc-next"><small>Suggested next</small><p>${esc(sg.why)}</p></div>`:''}</div>`;
  const bb=$('wumBtns');bb.innerHTML='';
  const add=(t,f,p)=>{const e=document.createElement('button');e.textContent=t;if(p)e.className='primary';e.onclick=f;bb.appendChild(e);};
  if(sg)add(sg.btn,()=>{wuHideModal();if(S.songId!==sg.id)openSongId(sg.id);if(!isCoach())setMode('coach');},true);
  add('Choose a song',()=>{wuHideModal();$('btnLib').click();},!sg);add('Close',wuHideModal);
}


try{if(localStorage.getItem('pianoTutor.midi')==='1')connectMidi();}catch(e){}
(()=>{const l=DB.last;
  if(l&&l.startsWith('demo:')&&DEMOS[l.slice(5)]){$('demo').value=l.slice(5);loadXml(DEMOS[l.slice(5)](),l);}
  else if(l&&DB.songs[l]&&DB.songs[l].xml)loadXml(DB.songs[l].xml,l);
  else loadXml(DEMOS.jingle(),'demo:jingle');})();
setTimeout(wuOffer,600);
