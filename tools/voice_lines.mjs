// Stampa in JSON {impronta: testo} i testi letti dalla voce del narratore (introduzioni degli atti),
// calcolati con le stesse funzioni di js/game.js.
import fs from 'fs';
const src=fs.readFileSync('js/game.js','utf8');
const grab=(start,end)=>{const i=src.indexOf(start);if(i<0)throw new Error('manca '+start);const j=src.indexOf(end,i);return src.slice(i,j);};
const code=[grab('const ACTS=','\n'),grab('const BRIEF=','\nfunction briefing'),grab('function briefSpeech','\n'),grab('const ORD=','\n'),grab('function spoken','\n'),grab('function voiceKey','\n')].join('\n');
const out=new Function(code+'\nconst o={};for(const k of Object.keys(BRIEF)){const t=spoken(briefSpeech(k));o[voiceKey(t)]=t;}return o;')();
process.stdout.write(JSON.stringify(out,null,1));
