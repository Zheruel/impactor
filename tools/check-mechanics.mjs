// Asserts the core combat rules in a real browser with placeholder art. Runs in parallel pages, about 20 s. Needs the dev server.
import { chromium } from 'playwright-core';
const URL = 'http://localhost:5199/index.html?stub=ui,audio,world,raptor,spitter,anky,ptero,rex,vm,hero&noaudio&zone=crater';
const PRE = `const g=GAME,P=g.player,I=g.input,V=THREE_V; g.director.update=()=>{}; g.enemies.clear(); g.projectiles.clear(); const wait=(s)=>new Promise(r=>{const t=g.E.time+s;const k=()=>g.E.time>=t?r():requestAnimationFrame(k);k();}); const press=(a)=>{I.now=performance.now()/1000;I.down[a]=true;I.pressed[a]=I.now;}, rel=(a)=>{I.down[a]=false;}; P.spawn(new V(0,0,0),0); const foe=(k,z,x=0)=>{const e=g.spawnEnemy(k,new V(x,0,z),0); e.brain=()=>{}; e.state='move'; e.action=null; e.active=true; return e;}; await wait(.1);`;
const T = {
  'parry reflects a cyan shot and kills or hurts the shooter': `const e=foe('spitter',-14); const h=e.hp; g.projectiles.spawn({pos:new V(0,1.5,-13),dir:new V(0,-.02,1),speed:20,dmg:20,parryable:true,owner:e}); const k=setInterval(()=>{const p=g.projectiles.list[0]; if(p&&!p.back&&p.pos.z>-4.2){press('block');clearInterval(k)}},4); await wait(1.4); return P.stats.parries===1&&e.hp<h&&P.hp===100;`,
  'orange shot is blocked, not parried': `g.projectiles.spawn({pos:new V(0,1.4,-9),dir:new V(0,0,1),speed:18,dmg:20}); press('block'); await wait(.9); return P.stats.parries===0&&P.hp===100&&P.shield<1.0;`,
  'holding block does not parry': `press('block'); await wait(.5); g.projectiles.spawn({pos:new V(0,1.4,-9),dir:new V(0,0,1),speed:20,dmg:20,parryable:true}); await wait(.7); return P.stats.parries===0&&P.hp===100;`,
  'unblocked shot hurts': `g.projectiles.spawn({pos:new V(0,1.4,-9),dir:new V(0,0,1),speed:20,dmg:20}); await wait(.8); return P.hp<100;`,
  'shots from behind ignore the shield': `press('block'); g.projectiles.spawn({pos:new V(0,1.4,9),dir:new V(0,0,-1),speed:20,dmg:20}); await wait(.8); return P.hp<100;`,
  'melee parry staggers the attacker': `const e=foe('raptor',-2); press('block'); await wait(.05); const r=P.struck(15,e.pos,{parryable:true,source:e}); return r==='parry'&&e.stun>1;`,
  'shotgun kills a raptor up close': `const e=foe('raptor',-4); press('fire'); await wait(.3); return e.dead;`,
  'thrown shield cuts through two raptors and returns': `const a=foe('raptor',-7),b=foe('raptor',-13); press('throw'); await wait(2.6); return a.dead&&b.dead&&!P.shieldOut;`,
  'shield throw shatters a hot shell': `const e=foe('anky',-9); e.damage(2000/ .22*0,{}); e.shellHp=1; e.damage(5,{part:'shell',type:'shot'}); const hot=e.heat===1&&e.shell; press('throw'); await wait(1); return hot&&!e.shell;`,
  'shield charge closes distance and hits': `const e=foe('raptor',-15); press('block'); await wait(.12); press('fire'); await wait(.9); return e.dead&&P.pos.z<-9;`,
  'meteor kills a pack': `const l=[-24,-26,-28].map((z,i)=>foe('raptor',z+4,i*2-2)); g.world.gates.crater.set(true); g.weapons.owned.extinction=true; P.meteor=1; g.weapons.id='extinction'; g.weapons.busy=0; P.pitch=-.08; await wait(.05); press('fire'); await wait(2.4); return l.every(e=>e.dead)&&P.meteor<.3;`,
  'melee refunds shells': `const e=foe('anky',-4.2); e.shell=false; g.weapons.ammo.shells=5; press('melee'); await wait(.4); return g.weapons.ammo.shells>5&&P.melee<3;`,
  'jump clears an enemy shockwave': `press('jump'); g.enemyWave(new V(0,0,-5),20,14,30); await wait(1.1); return P.hp===100;`,
  'standing still in a shockwave hurts': `g.enemyWave(new V(0,0,-5),20,14,30); await wait(1.1); return P.hp<100;`,
  'closed gate blocks movement': `P.spawn(new V(0,0,-18),0); press('fwd'); await wait(1.4); return P.pos.z>-24&&P.pos.z<-22;`,
  'death then retry restores the player': `P.hurt(9999,null); await wait(.2); const d=P.dead; await new Promise(r=>setTimeout(r,2400)); document.getElementById('ui').click(); await wait(.2); return d&&!P.dead&&P.hp>=60&&g.state==='play';`,
};
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }); const names = Object.keys(T).filter((n) => !process.argv[2] || n.includes(process.argv[2])); let bad = 0, i = 0;
const work = async () => { while (i < names.length) { const n = names[i++], p = await b.newPage({ viewport: { width: 480, height: 270 } }); const errs = []; p.on('pageerror', (e) => errs.push(String(e))); let r; try { await p.goto(URL); await p.waitForFunction('window.READY===true', null, { timeout: 30000 }); r = await p.evaluate(`(async()=>{const THREE_V=GAME.player.pos.constructor;${PRE}${T[n]}})()`); const e = await p.evaluate('window.ERR'); if (e) errs.push(e); } catch (e) { r = String(e); } const ok = r === true && !errs.length; if (!ok) bad++; console.log(ok ? 'PASS' : 'FAIL', n, ok ? '' : `${r} ${errs.join(' | ').slice(0, 300)}`); await p.close(); } };
await Promise.all([1, 2, 3, 4].map(work)); await b.close(); console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
