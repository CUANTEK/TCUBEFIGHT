import fs from 'fs'; import {BasicMIDI,SoundBankLoader,SpessaSynthProcessor,SpessaSynthSequencer,audioToWav} from 'spessasynth_core';
const [,,name,L]=process.argv; const ab=f=>{const b=fs.readFileSync(f);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};
const midi=BasicMIDI.fromArrayBuffer(ab(`mid/${name}.mid`)); const sf=SoundBankLoader.fromArrayBuffer(ab('node_modules/generaluser/GeneralUser.sf2'));
const sr=44100; const s=new SpessaSynthProcessor(sr,{eventsEnabled:false}); s.soundBankManager.addSoundBank(sf,'main'); await s.ready; s.setSystemParameter('autoAllocateVoices',true);
const q=new SpessaSynthSequencer(s); q.loadNewSongList([midi]); q.play(); const n=Math.ceil(sr*(L*2+.6)); const l=new Float32Array(n),r=new Float32Array(n);
for(let f=0;f<n;){ q.processTick(); const b=Math.min(128,n-f); s.process(l,r,f,b); f+=b; }
const a=Math.round(sr*L); let pk=0; for(let i=a;i<n;i++) pk=Math.max(pk,Math.abs(l[i]),Math.abs(r[i])); fs.writeFileSync(`mid/${name}.wav`,new Uint8Array(audioToWav([l.slice(a),r.slice(a)],sr))); console.log(name,'pico',pk.toFixed(2)); process.exit(0);
