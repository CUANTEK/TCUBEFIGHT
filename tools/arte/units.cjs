const { chromium } = require('playwright'); const fs=require('fs');
const guns=['Revolver','Revolver_Small','Sniper','Pistol','SMG','GrenadeLauncher','ShortCannon','Shotgun','RocketLauncher','AK','Shovel','Knife'];
const only=(...k)=>guns.filter(g=>!k.includes(g));
const red={Main_Light:0xff8a6b,Main_Dark:0x8f2338,Main:0xd63c4a,Main_Details:0x5a2138,Wheels:0x3a2a3a};
const grn={Main_Light:0xb9e26a,Main_Dark:0x4d8f3a,Main:0x7cc04a,Main_Details:0x3d6b3a,Wheels:0x3a4a3a};
const robo=(m,e)=>({'Material.002':0x93a4c8,'Material.004':0xb4c2e0,Main2:0x93a4c8,Edge:0xb4c2e0,'Material.001':m,'Material':e,Main:m,Eye:e});
const FLY='Flying_Idle', M='Punch';
const U={
 piedra:{ infantry_p:['dino','Walk',M], archer_p:['yeti','Walk',M], flyer_p:['armored_bee','Fast_Flying',M,{pitch:5}], heavy_p:['triceratops','Walk','Attack',{tint:{LightBrown:0xffd9a0,Purple:0x7a5cff,Brown:0xe8873c}}],
  infantry_e:['raptor','Run','Attack',{tint:{LightBrown:0xb6e06a,Brown:0x3fae6a}}], archer_e:['mushroom_king','Walk',M], flyer_e:['pebble_flyer','Fast_Flying','Headbutt'], heavy_e:['trex','Walk','Attack',{tint:{LightYellow:0xffd58a,LightGreen:0xff8a5c,Green:0xc93c4a,Red:0xff5a7a}}] },
 castillos:{ infantry_p:['pirate','Walk','Sword'], archer_p:['blob_wizard','Walk','Bite_Front',{lift:2.1}], flyer_p:['dragon_whelp','Fast_Flying','Headbutt'], heavy_p:['ninja_brute','Walk','Weapon',{lift:2.4,tint:{map:0xa0b8ff}}],
  infantry_e:['skeleton_crew','Walk','Sword'], archer_e:['demon','Walk','Weapon',{tint:{Demon_Main:0xd42a3c,Black:0x3a3450}}], flyer_e:['ghost_skull','Fast_Flying',M,{lift:2.6}], heavy_e:['orc_brute','Walk','Weapon'] },
 actualidad:{ infantry_p:['soldier','Run',M,{hide:only('Shovel')}], archer_p:['soldier','Walk','Idle_Shoot',{hide:only('AK'),tint:{Character_Main:0x3f7fd6,Pants:0x2f4f8f}}], flyer_p:['robot_flyer','Run','Shoot',{tint:robo(0x6fbf4a,0x5ff0ff)}], heavy_p:['tank','Tank_Forward','Tank_Forward',{tint:grn}],
  infantry_e:['zombie','Walk',M], archer_e:['soldier','Walk','Idle_Shoot',{hide:only('RocketLauncher'),tint:{Character_Main:0xb8324a,Pants:0x4a2a3a,Skin:0x8fc46a}}], flyer_e:['bat','Bat_Flying','Bat_Attack',{tint:{Main:0x5a3aa0,Nose:0xd05aa0}}], heavy_e:['tank_heavy','Tank_Forward','Tank_Forward',{tint:red}] },
 futuro:{ infantry_p:['astronaut','Walk',M], archer_p:['robot_gunner','Walk','Shoot',{tint:robo(0x3fa9ff,0x5ff0ff)}], flyer_p:['robot_flyer_gun','Run','Shoot',{tint:robo(0x35d6a0,0x5ff0ff)}], heavy_p:['mech','Walk','Shoot'],
  infantry_e:['alien_big','Walk',M,{lift:2.1}], archer_e:['robot_walker','Walk','Shoot',{tint:robo(0xd63c9a,0xffe05a)}], flyer_e:['jelly_flyer','Fast_Flying','Headbutt',{lift:3,tint:{map:0xff9ad8}}], heavy_e:['mech_heavy','Walk','Shoot'] } };
(async()=>{ const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}); const p=await b.newPage(); p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://localhost:4300/'); await p.waitForFunction('window.ready'); fs.mkdirSync('raw',{recursive:true});
const f=process.argv[2]; for(const e in U) for(const k in U[e]){ const id=`${e}_${k}`; if(f&&!id.match(f)) continue; const [m,w,a,o={}]=U[e][k];
 // archivo separado por clip pero con el mismo encuadre: 8 cuadros de caminar + 8 de atacar
 const r=await p.evaluate(x=>shot(x),{model:m,clips:[[w,'walk','flying'],[a,'punch','attack','sword','shoot']],frames:8,size:320,yaw:62,pitch:o.pitch??10,tint:o.tint,hide:o.hide||[],lift:o.lift??1.35});
 fs.writeFileSync(`raw/${id}.png`,Buffer.from(r.url.split(',')[1],'base64')); fs.writeFileSync(`raw/${id}.json`,JSON.stringify({ox:r.originX})); console.log(id,m,r.clips.map(c=>c&&c.split('|').pop()).join(' / '),r.originX.toFixed(2)); }
await b.close(); })();
