// Piano Tutor — songs: the Alfred book songs (DEMOS) and their printed markings (ANN)
// Classic script: loaded by index.html in this order: core.js, songs.js, app.js. They share one global scope.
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
    {rh:'B3+D4+G4:w',lh:'G2:w'},{rh:'C4+E4+G4:w',lh:'C3+G3:w'}]),
// ---- Pop songs: original pieces written for this app (not covers), in a simple pop style ----
// Sunday Drive: C position, 4/4, the I–V–vi–IV chord pattern used in countless pop songs
pop_drive:()=>{const C='C3+E3+G3',G7='B2+F3+G3',Am='C3+E3+A3',F='C3+F3+A3';return buildXML('Sunday Drive',0,[
  {rh:'E4:q E4:q G4:h',lh:`${C}:w`},{rh:'F4:q E4:q D4:h',lh:`${G7}:w`},
  {rh:'C4:q D4:q E4:h',lh:`${Am}:w`},{rh:'F4:q E4:q D4:q C4:q',lh:`${F}:w`},
  {rh:'E4:q E4:q G4:h',lh:`${C}:w`},{rh:'F4:q E4:q D4:h',lh:`${G7}:w`},
  {rh:'F4:h E4:q D4:q',lh:`${F}:w`},{rh:'C4:w',lh:`${C}:w`},
  {rh:'F4:q G4:q F4:h',lh:`${F}:h ${F}:h`},{rh:'E4:q F4:q E4:h',lh:`${C}:h ${C}:h`},
  {rh:'D4:q E4:q F4:q D4:q',lh:`${G7}:h ${G7}:h`},{rh:'E4:h G4:h',lh:`${C}:h ${C}:h`},
  {rh:'F4:q G4:q F4:q E4:q',lh:`${F}:h ${F}:h`},{rh:'E4:q D4:q C4:h',lh:`${C}:h ${C}:h`},
  {rh:'G4:h F4:q D4:q',lh:`${G7}:h ${G7}:h`},{rh:'C4:w',lh:`${C}:w`}]);},
// Backyard Lights: G position, 3/4 ballad, broken chords like Beautiful Brown Eyes, with the E minor chord
pop_lights:()=>{const G='B3+D4',Em='B3+E4',Cc='C4+E4',D7='C4+D4';
  const b=(r,x,y)=>({rh:r,lh:`${x}:q ${y}:q ${y}:q`});return buildXML('Backyard Lights',0,[
  b('D5:q B4:q G4:q','G3',G),b('A4:q B4:h','G3',G),b('B4:q G4:q B4:q','G3',Em),b('B4:h.','G3',Em),
  b('C5:q B4:q A4:q','G3',Cc),b('G4:h.','G3',Cc),b('A4:q B4:q C5:q','F#3',D7),b('D5:h.','F#3',D7),
  b('D5:q B4:q G4:q','G3',G),b('A4:q B4:h','G3',G),b('B4:q A4:q G4:q','G3',Em),b('B4:h.','G3',Em),
  b('C5:q B4:q C5:q','G3',Cc),b('C5:h B4:q','G3',Cc),b('A4:q B4:q A4:q','F#3',D7),{rh:'G4:h.',lh:'G3+B3+D4:h.'}],3);},
// Keep It Simple: C position, 4/4, a steady "oom-pah" left hand on every beat
pop_simple:()=>{const C='C3:q E3+G3:q C3:q E3+G3:q',F='C3:q F3+A3:q C3:q F3+A3:q',G7='B2:q F3+G3:q B2:q F3+G3:q';
  return buildXML('Keep It Simple',0,[
  {rh:'G4:q G4:q E4:h',lh:C},{rh:'F4:q F4:q C4:h',lh:F},{rh:'E4:q E4:q G4:q E4:q',lh:C},{rh:'D4:h. r:q',lh:G7},
  {rh:'G4:q G4:q E4:h',lh:C},{rh:'F4:q F4:q C4:h',lh:F},{rh:'D4:q E4:q F4:q D4:q',lh:G7},{rh:'C4:h. r:q',lh:C},
  {rh:'F4:q G4:q A4:h',lh:F},{rh:'G4:q E4:q C4:h',lh:C},{rh:'F4:q G4:q A4:h',lh:F},{rh:'G4:h. r:q',lh:G7},
  {rh:'G4:q G4:q E4:h',lh:C},{rh:'F4:q F4:q C4:h',lh:F},{rh:'D4:q E4:q F4:q D4:q',lh:G7},{rh:'C4:w',lh:'C3+E3+G3:w'}]);},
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
pop_drive:{1:{txt:'Relaxed, steady',dyn:'mp',ch:'C',frh:'3',flh:'5/3/1'},2:{ch:'G7'},3:{ch:'Am'},4:{ch:'F'},5:{ch:'C'},6:{ch:'G7'},7:{ch:'F'},8:{ch:'C'},
  9:{ch:'F',dyn:'mf'},10:{ch:'C'},11:{ch:'G7'},12:{ch:'C'},13:{ch:'F'},14:{ch:'C'},15:{ch:'G7',txt:'rit.'},16:{ch:'C'}},
pop_lights:{1:{txt:'Gently',dyn:'p',ch:'G',frh:'5',flh:'1'},3:{ch:'Em'},5:{ch:'C'},7:{ch:'D7'},9:{ch:'G',dyn:'mp'},11:{ch:'Em'},13:{ch:'C'},15:{ch:'D7',txt:'rit.'},16:{ch:'G'}},
pop_simple:{1:{txt:'With a bounce',dyn:'mf',ch:'C',frh:'5',flh:'5'},2:{ch:'F'},3:{ch:'C'},4:{ch:'G7'},5:{ch:'C'},6:{ch:'F'},7:{ch:'G7'},8:{ch:'C'},
  9:{ch:'F',dyn:'f',frh:'3'},10:{ch:'C'},11:{ch:'F',frh:'3'},12:{ch:'G7'},13:{ch:'C',dyn:'mf',frh:'5'},14:{ch:'F'},15:{ch:'G7'},16:{ch:'C'}},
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



// Original pop-style songs, shown under "Pop songs" in the song list (easiest first)
const POP_SONGS=[['pop_drive','Sunday Drive'],['pop_simple','Keep It Simple'],['pop_lights','Backyard Lights']];
