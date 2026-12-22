const { chromium } = require('playwright'); const fs=require('fs'); const E=['piedra','castillos','actualidad','futuro']; const only=process.argv[2]; fs.mkdirSync('rawbg',{recursive:true});
(async()=>{ const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}); const sv=(n,u)=>fs.writeFileSync(`rawbg/${n}.png`,Buffer.from(u.split(',')[1],'base64'));
await Promise.all(E.filter(e=>!only||only===e).map(async id=>{ const p=await b.newPage(); p.on('pageerror',e=>console.log('ERR',e.message)); await p.goto('http://localhost:4300/'); await p.waitForFunction('window.ready');
 let r=await p.evaluate(x=>diorama(x),{id,W:1080,H:678,fov:33,y:6.2,ty:3.5,z:19}); sv('battle_'+id,r.url); console.log(id,'battle feet',r.feet.toFixed(3));
 r=await p.evaluate(x=>diorama(x),{id,W:1080,H:1920,fov:52,y:5.6,ty:3.4,z:15}); sv('menu_'+id,r.url); console.log(id,'menu feet',r.feet.toFixed(3));
 sv('base_'+id,await p.evaluate(x=>solo(x),{what:'base',id,W:440,H:480})); sv('portal_'+id,await p.evaluate(x=>solo(x),{what:'portal',id,W:320,H:440})); }));
await b.close(); })();
