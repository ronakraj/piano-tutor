// Copies the web app into the native iPad app and builds ios/PianoTutor.swiftpm.zip. Run: node tests/sync-ios.mjs
import fs from 'node:fs';import path from 'node:path';import {execFileSync} from 'node:child_process';
const root=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
export const WEB_FILES=['index.html','core.js','songs.js','app.js'];
const dest=path.join(root,'ios/PianoTutor.swiftpm/Resources/web');
if(process.argv[1]&&process.argv[1].endsWith('sync-ios.mjs')){
  fs.mkdirSync(dest,{recursive:true});
  for(const f of WEB_FILES)fs.copyFileSync(path.join(root,f),path.join(dest,f));
  try{fs.rmSync(path.join(root,'ios/PianoTutor.swiftpm.zip'),{force:true});
    execFileSync('zip',['-qr','-X','PianoTutor.swiftpm.zip','PianoTutor.swiftpm','-x','*.DS_Store'],{cwd:path.join(root,'ios')});
    console.log('Copied',WEB_FILES.join(', '),'and built ios/PianoTutor.swiftpm.zip');}catch(e){console.log('Copied the web files (zip not built: '+e.message+')');}
}
