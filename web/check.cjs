const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = (file) => fs.readFileSync(path.join(__dirname, file), 'utf8');
let game = load('assets.js') + '\n' + load('game.js');
const startup = game.lastIndexOf('loadSprites()');
assert(startup >= 0, 'Expected game startup at end of inline script');
game = game.slice(0, startup);
const elements = new Map();
function element(id) {
  if (!elements.has(id))
    elements.set(id, {
      getContext: () => ({ setTransform() {} }),
      children: [],
      style: {},
      classList: { toggle() {} },
      addEventListener() {},
      setAttribute() {},
      getBoundingClientRect: () => ({ top: 500 }),
    });
  return elements.get(id);
}
const math = Object.create(Math);
Object.defineProperty(math, 'random', { value: () => 0.5 });
const sandbox = vm.createContext({
  assert,
  report: console.log,
  performance,
  Math: math,
  document: { getElementById: element, addEventListener() {} },
  window: { addEventListener() {} },
  matchMedia: () => ({ matches: false }),
  innerWidth: 1200,
  innerHeight: 800,
  onresize: null,
  onpointerup: null,
  onpointercancel: null,
  onkeydown: null,
  onkeyup: null,
  onwheel: null,
  onblur: null,
});
vm.runInContext(
  game +
    '\n' +
    String.raw`
let failures=0;
function test(name,scenario){
 try{scenario();report('PASS '+name)}catch(e){failures++;report('FAIL '+name+' — '+e.message)}
}
function qaBoat(id,x,y,parts=[tile(0,0,0)]){
 return {id,x,y,parts,a:0,v:0,vx:0,vy:0,omega:0,steer:0,bump:-1,cool:0,score:0,wallet:325,alive:true};
}
function qaReset(a,b){
 resetCrew();ships=[a,b];me=a;cash=325;clock=30;endAt=0;mode='battle';armed=true;bits=[];shots=[];
 remains=[];blood=[];foam=[];wrecks=[];rings=[];sparks=[];fx=[];keys.clear();
 world={w:2000,h:2000,cells:new Uint8Array(10000),mini:{width:100},stations:[],trees:[],treasure:[]};
 for(const s of ships)layout(s);
}
function qaShot(x,y,vx,vy,owner,kind){return {x,y,vx,vy,a:atan2(vx,-vy),owner,life:5,born:800,seen:[],[kind]:true}}
function close(value,expected){assert(Math.abs(value-expected)<1e-8, 'expected '+expected+', received '+value)}

function setup(parts){
 const a=qaBoat(0,200,200,parts),b=qaBoat(1,800,800);
 qaReset(a,b);explosions.length=0;return a
}
test('The Nexus damages a propeller that spins into it',()=>{
 const p=tile(0,-1,3),s=setup([tile(0,0,0),p]);p.h=.2;
 biteMotor(s,p,1.05);assert.equal(s.parts.length,1);close(s.parts[0].h,hp[0]);assert(!s.critical);assert(!sparks.length);assert(!explosions.length)
});
test('Normal blocks break without blasting nearby parts',()=>{
 for(const k of [1,2,3,7,15,19]){
 const p=tile(1,0,k),s=setup([tile(0,0,0),p]);damage(s,p,999);
 assert(!sparks.length&&!explosions.length);close(s.parts[0].h,hp[0])
 }
});
test('A propeller disarms a bomb on a lethal hit',()=>{
 const p=tile(0,1,3),t=tile(0,2,10),s=setup([tile(0,0,0),p,t]);t.h=.1;
 biteMotor(s,p,1.05);assert(t.disabled);assert(!s.parts.includes(t));assert(!explosions.length)
});
test('A destroyed bomb starts a two-second fuse on its neighbor',()=>{
 const p=tile(2,0,10),t=tile(1,0,10),s=setup([tile(0,0,0),t,p]);
 damage(s,p,999);assert.equal(explosions.length,1);resolveBlasts();close(t.fuse,32);assert(sparks.length);
 clock=31.99;resolveBlasts();assert(s.parts.includes(t));clock=32;resolveBlasts();assert(!s.parts.includes(t))
});
test('A launched propeller does not detonate on the Nexus',()=>{
 const s=setup([tile(0,0,0)]),b={x:800,y:821,vx:0,vy:-360,a:0,age:1,id:0,spin:0,parts:[tile(0,0,3)]};
 launchModule(b,s);wrecks.push(b);moduleStep(b,1/hz);close(ships[1].parts[0].h,hp[0]);assert(!explosions.length&&!sparks.length)
});
test('Only the nose bomb detonates on impact',()=>{
 const s=setup([tile(0,0,0)]),p=tile(0,-1,10),t=tile(0,0,10),b={x:800,y:841,vx:0,vy:-100,a:0,age:1,id:0,spin:0,parts:[p,t,tile(0,1,3)]};
 launchModule(b,s);wrecks.push(b);moduleStep(b,1/hz);assert.equal(explosions.length,1);resolveBlasts();close(t.fuse,32);assert(!b.parts.includes(p));clock=32;resolveBlasts();assert(!b.parts.includes(t))
});
test('The secondary core waits eight seconds',()=>{
 const p=tile(1,0,20),s=setup([tile(0,0,0),p]);damage(s,p,999);close(p.critical,38);clock=37;auxiliary(s);assert(s.parts.includes(p));clock=38;auxiliary(s);assert(!s.parts.includes(p));assert(s.parts[0].h<hp[0])
});
function enemy(){
 const a=qaBoat(0,200,200,[tile(0,0,0),tile(0,-1,8)]),b=qaBoat(1,500,500,[tile(0,0,0),tile(-1,0,1),tile(-2,0,2),tile(1,0,1)]);
 qaReset(a,b);return b
}
test('Swim aboard, rotate with the deck, then lose the floor',()=>{
 const b=enemy();enterWater({x:530.5,y:500});keys.add('a');swim(away,1/hz);assert.equal(away.type,'deck');
 const old=away.local.x;travel(1/hz);assert(away.local.x<old);
 b.a=PI/2;b.x=550;syncBoarder();close(away.x,550);close(away.y,500+away.local.x);
 damage(b,b.parts.find(p=>p.x===1),999);syncBoarder();assert.equal(away.type,'swim')
});
test('The hull blocks swimming until a climb, then jump back',()=>{
 const b=enemy();enterWater({x:443.7,y:500});keys.add('d');swim(away,1/hz);assert.equal(away.type,'swim');
 interact();assert.equal(away.type,'deck');assert.equal(away.target,b);dive();assert.equal(away.type,'swim')
});
test('Cross the harpoon line and return',()=>{
 const b=enemy(),hook={source:me.parts[1]};me.harpoon=hook;latchHarpoon(hook,b,b.parts[2]);away.t=.999;travel(1/hz);
 assert.equal(away.type,'deck');grapple();assert.equal(away.type,'line');away.t=.001;travel(1/hz);assert.equal(away,null)
});
function crewTrial(){
 blueprint();
 const s=qaBoat(0,1000,1000,plan.slice(0,25));
 qaReset(s,qaBoat(1,1800,1800));
 clock=0;armed=false;world.warmup=world.classic=true;manDeck(s);
 advanceCrew(s,600);
 return s
}
function advanceCrew(s,n){
 for(let i=0;i<n;i++){clock+=1/hz;handsTick(s,1/hz)}
}
test('Auto-built helm is reachable and turns both ways without straight-line drift',()=>{
 for(const key of ['a','w','d']){
  const s=crewTrial();
  keys.add('s');for(let i=0;i<23;i++)walk(1/hz);keys.clear();
  assert.equal(nearbyStation(),s.seat);interact();assert(helm);
  keys.add(key);
  for(let i=0;i<90;i++){clock+=1/hz;drive(s,1/hz)}
  if(key==='w'){close(s.a,0);assert(s.y<780)}
  else assert(s.a/deg*(key==='a'?-1:1)>50)
 }
});
test('A repair takes time, is interrupted by damage and spends nothing on cancellation',()=>{
 const s=crewTrial(),p=s.parts.find(p=>p.k===1);
 s.botBuildAt=Infinity;
 const balance=s.wallet;
 damage(s,p,2);advanceCrew(s,165);assert.equal(s.repairJob?.part,p);close(p.h,2);
 damage(s,p,.1);advanceCrew(s,1);assert(!s.repairJob);close(s.wallet,balance);
 advanceCrew(s,145);close(p.h,1.9);advanceCrew(s,80);
 assert(p.h>1.9&&p.h<=2.38);assert(s.wallet<balance);
});
test('Sustained fire holds off repair and rebuilding',()=>{
 const s=crewTrial(),p=s.parts.find(p=>p.k===2),gun=s.parts.find(p=>p.k===4);
 damage(s,gun,999);
 for(let i=0;i<12;i++){damage(s,p,.1);advanceCrew(s,hz)}
 close(p.h,2.8);
 assert(!s.parts.some(q=>q.x===gun.x&&q.y===gun.y))
});
test('Only one engineer repairs and the Nexus takes priority over an equally damaged floor',()=>{
 const s=crewTrial(),core=s.parts.find(p=>!p.k),floor=s.parts.find(p=>p.k===1);
 damage(s,core,4);damage(s,floor,2);clock+=9;
 coordinate(s,round(clock*hz));
 assert.equal(s.repairJob.part,core);
 assert.equal(s.hands.filter(h=>h.repair&&h.busy>clock).length,1)
});
globalThis.failureCount=failures;
`,
  sandbox,
  { filename: 'Shiprekt integrated QA' },
);
process.exitCode = Number(sandbox.failureCount > 0);
