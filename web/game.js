'use strict';
const $ = (id) => document.getElementById(id),
  ctx = $('sea').getContext('2d');
const { sin, cos, hypot, random, atan2, round, min, max, PI } = Math;
const weights = [
    12.0, 0.2, 0.75, 1.0, 2.0, 0, 3.25, 0.5, 2.0, 0.7, 2.0, 2.0, 0.1, 3.0, 1.0, 1.25, 2.0, 3.0, 0.25, 6.0,
    12.0, 3.5, 2.5, 4.5,
  ],
  hp = [
    8.0, 4.0, 4.0, 4.0, 4.0, 0, 6.0, 4.0, 4.0, 2.5, 4.0, 4.0, 1.5, 5.0, 4.0, 4.0, 4.0, 4.0, 2.0, 4.0, 4.0,
    4.0, 4.0, 6.0,
  ],
  cost = [
    0, 15, 35, 45, 125, 0, 250, 25, 65, 40, 70, 50, 4, 250, 60, 50, 75, 200, 15, 150, 600, 160, 200, 400,
  ];
const atlas = {},
  teamImages = {},
  seaBlue = '#2964b0';
let world,
  showMap = false,
  rotation = 0,
  heavy = false,
  acc = 0,
  loot = 0,
  fx = [],
  roundTime = 0;
const partName = [
  'Mothership',
  'Platform',
  'Solid',
  'Propeller',
  'Machinegun',
  '',
  'Cannon',
  'Seat',
  'Harpoon',
  'Plank',
  'Bomb',
  'Ram',
  'Coupling',
  'HeavyMachinegun',
  'Door',
  'RamEngine',
  'Harvester',
  'Patcher',
  'Repulsor',
  'Mothership',
  'SecondaryCore',
  'PointDefense',
  'Flak',
  'Launcher',
];
const canvas = (w, h) => {
  const a = document.createElement('canvas');
  a.width = w;
  a.height = h;
  return a;
};
async function loadSprites() {
  await Promise.all(
    Object.entries(data).map(async ([key, value]) => {
      const img = new Image();
      img.src = 'data:image/png;base64,' + value;
      await img.decode();
      atlas[key] = img;
    }),
  );
  $('sea').style.cursor = 'url(data:image/png;base64,' + data.AimCursor + ') 16 16,crosshair';
}
function teamArt(name, id) {
  if (!id) return atlas[name];
  const key = name + id;
  if (teamImages[key]) return teamImages[key];
  const img = atlas[name],
    a = canvas(img.width, img.height),
    g = a.getContext('2d');
  g.drawImage(img, 0, 0);
  const src = g.getImageData(0, 0, a.width, a.height),
    p = src.data;
  const tint = [
    [0, 0, 0],
    [1, 0.25, 0.18],
    [1, 0.69, 0.08],
    [0.82, 0.3, 1],
  ][id];
  for (let i = 0; i < p.length; i += 4)
    if (p[i + 2] > p[i] * 1.45 && p[i + 2] > p[i + 1] * 1.08) {
      const b = p[i + 2];
      for (let j = 0; j < 3; j++) p[i + j] = b * tint[j];
    }
  g.putImageData(src, 0, 0);
  teamImages[key] = a;
  return a;
}
function stamp(name, frame, w, h, x, y, size, id = 0, g = ctx) {
  const img = teamArt(name, id),
    cols = img.width / w;
  g.drawImage(
    img,
    (frame % cols) * w,
    Math.floor(frame / cols) * h,
    w,
    h,
    x - size / 2,
    y - (size * h) / w / 2,
    size,
    (size * h) / w,
  );
}
function sprite(k, color, life = 1, p = {}, id = 0) {
  if (k === 24) return sprite(1, color, life, { ...p, outer: true }, id);
  if (k === 25) return sprite(12, color, life, p, id);
  const hurt = max(0, min(2, Math.floor((1 - life) * 3)));
  const angle = ((p.rot || 0) * PI) / 2;
  ctx.save();
  ctx.rotate(angle);
  if ([16, 17, 21, 22, 23].includes(k)) {
    ctx.rotate((p.turretAngle ?? angle) - angle - PI / 2);
    stamp(
      partName[k],
      (k === 21 || k === 22) && clock < (p.fired ?? -2) + 0.087 ? 1 : 0,
      16,
      16,
      0,
      0,
      40,
      id,
    );
  } else if (k === 13) {
    ctx.rotate((p.turretAngle ?? angle) - angle - PI / 2);
    stamp('HeavyMachinegun', clock < (p.fired ?? -2) + 0.087 ? 1 + p.barrel : 0, 21, 13, 0, 0, 52.5, id);
  } else if (k === 8) {
    ctx.rotate(-PI / 2 + harpoonBarrelAngle(p));
    stamp('HarpoonBlock', p === me?.harpoon?.source ? 1 : 0, 16, 16, 0, 0, 40, id);
  } else if (k === 4 || k === 6) {
    ctx.rotate(-PI / 2);
    stamp(
      partName[k],
      k === 6 ? Number(p.fired !== undefined) : clock < (p.fired ?? -2) + 0.087 ? 1 + p.barrel : 0,
      16,
      16,
      0,
      0,
      40,
      id,
    );
  } else if (k === 3 || k === 15) {
    stamp(partName[k], hurt, 8, 8, 0, 0, 20, id);
    stamp(partName[k], 3 + (p.power ? Math.floor(clock * 30) % 2 : 0), 8, 8, 0, 20, 20, id);
  } else {
    if (k === 7 || k === 8) ctx.rotate(-PI / 2);
    const frame =
      k === 18
        ? p.pulseAt
          ? min(3, max(0, 3 - Math.floor((p.pulseAt - clock * hz) / 13)))
          : 0
        : k === 12
          ? 0
          : k === 14
            ? Number(!!p.open)
            : k === 10
              ? p.fuse
                ? 1 + (Math.floor(clock * 8) % 2)
                : 0
              : k === 0
                ? min(3, Math.floor((1 - life) * 4))
                : k === 1 && p.outer
                  ? 3
                  : k === 7 || k === 8
                    ? 0
                    : hurt;
    stamp(partName[k], frame, 8, 8, 0, 0, 20.06, id);
    if (!k || k === 19)
      for (let i = 0; i < 4; i++) {
        stamp('CoreSide', i % 3, 8, 3, 0, -13.75, 20);
        ctx.rotate(PI / 2);
      }
  }
  ctx.restore();
}
function drawShip(parts, id) {
  for (const layer of [0, 1, 2])
    for (const p of parts) {
      if (layer !== (p.k === 0 ? 1 : [4, 6, 13, 16, 17, 21, 22, 23].includes(p.k) ? 2 : 0)) continue;
      ctx.save();
      ctx.translate(p.x * 20, p.y * 20);
      sprite(p.k, colors[id], p.h / hp[p.k], p, id);
      if (
        id === me.id &&
        p === me.seat &&
        mode === 'battle' &&
        !helm &&
        !away &&
        !inventory &&
        (world.warmup || nearbyStation() === p)
      ) {
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#ffdc70';
        ctx.strokeRect(-9, -9, 18, 18);
      }
      if (p.flash > clock) rect(-10, -10, 20, 20, '#fff6b04d');
      ctx.restore();
    }
  if (mode !== 'dock') drawHands(ships[id]);
  if (id && parts.length && crewAlive(ships[id])) {
    const seat = crewSeat(ships[id]);
    ctx.save();
    ctx.translate(seat ? seat.x * 20 : 0, seat ? seat.y * 20 : 0);
    ctx.rotate(-PI / 2);
    stamp('Worker', 0, 16, 16, 0, 0, 40, id);
    ctx.restore();
  }
}
function character() {
  const p = sailor,
    phase = Math.floor(clock * 10);
  let frame = helm ? 0 : p.walking ? [0, 1, 0, 2][phase % 4] : 0;
  if (away?.type === 'swim' && !away.ashore)
    frame = p.walking ? [4, 4, 5, 6, 6, 7][phase % 6] : [8, 8, 10, 10, 5, 7, 5, 7][phase % 8];
  if (!helm && !p.mount && deckToolUsesSecondary() && (heavy || keys.has(' ')) && deckWork.mode !== 'place')
    frame = (deckWork.mode === 'repair' ? 26 : 24) + (Math.floor(clock * 7.5) % 2);
  if (clock - p.punch < 0.2) frame = (p.punchVariant ? 19 : 15) + Math.floor((clock - p.punch) * 15);
  if (p.fired !== undefined && clock - p.fired < 16 / 30)
    frame = [22, 23, 23, 22][Math.floor((clock - p.fired) * 7.5)] ?? 0;
  ctx.save();
  if (!away) ctx.translate(p.x, p.y);
  if ((!away || away.type === 'deck') && mode === 'battle') {
    rect(-5, -17, 10, 3, '#102133');
    rect(-3, -14, 6, 2, '#102133');
    rect(-1, -12, 2, 1, '#102133');
    rect(-4, -17, 8, 2, '#ffec8c');
    rect(-2, -15, 4, 2, '#ffec8c');
  }
  ctx.rotate((helm ? me.seatAngle || 0 : p.a) - PI / 2);
  stamp('Worker', frame, 16, 16, 0, 0, 40);
  ctx.restore();
}
function spawnHunter(p) {
  p.nextShark = clock + 90 / hz;
  if (p.pack.length >= 5 || world.vortex) return;
  const start = random() * 2 * PI;
  for (let i = 0; i < 8; i++) {
    const a = start + (i * PI) / 4,
      dx = 126 * unit * cos(a),
      dy = 126 * unit * sin(a);
    const x = p.x + dx,
      y = p.y + dy;
    if (x < 0 || y < 0 || x >= world.w || y >= world.h || terrainAt(x, y) !== 0) continue;
    if (crewPunchBlocked(p, dx, dy)) continue;
    if (ships.some((s) => s.alive && hypot(x - s.x, y - s.y) < s.radius + 20)) continue;
    p.pack.push({ x, y, a: a + PI, health: 1, born: clock, turnAt: clock + 40 / hz });
    shark = p.pack[0];
    return;
  }
}
function hunt(p, dt) {
  if (!p.pack) return;
  if (clock >= p.nextShark) spawnHunter(p);
  for (const fish of p.pack) {
    const dx = p.x - fish.x,
      dy = p.y - fish.y;
    if (clock >= fish.turnAt) {
      fish.a = atan2(dy, dx);
      fish.turnAt = clock + 40 / hz;
      if (hypot(dx, dy) > 150 * unit) fish.retreat = clock + 0.5;
    }
    if (terrainAt(fish.x, fish.y) && !fish.retreat) fish.retreat = clock + 0.5;
    const step = dt * V * 0.75 * (fish.retreat ? -1 : clock - fish.born < 40 / hz ? 0.5 : 1);
    fish.x += step * cos(fish.a);
    fish.y += step * sin(fish.a);
    if (round(clock * hz) % 9 === 0) effect('water_wave', fish, 16, 34, 16, 7, fish.a);
    if (!fish.retreat && hypot(dx, dy) < 11 * unit) {
      shark = fish;
      bite(p);
      return;
    }
  }
  p.pack = p.pack.filter((f) => !f.retreat || clock < f.retreat);
  shark = p.pack[0] || null;
}
function sharkRay(q, dt, hit) {
  if (!shark || !away?.pack || away.ashore) return hit;
  for (const fish of away.pack) {
    const f = crewCircleEntry(q.x - fish.x, q.y - fish.y, q.vx * dt, q.vy * dt, 8.5 * unit);
    if (f < (hit?.f ?? Infinity)) hit = { fish, f };
  }
  return hit;
}
function strikeShark(q, fish) {
  fish.health = max(
    0,
    fish.health - (q.pistol ? 0.4 : q.cannon ? 0.9 : q.rocket || q.flak ? 1 : q.mounted ? 0.2 : 0.15),
  );
  fish.hitAt = clock;
  for (let i = 0; i < (fish.health ? 6 : 34); i++) dropBlood(q, fish.health ? 45 : 130);
  sound('flesh', q, 0.65);
  spray(q, 12);
  q.life = 0;
  if (fish.health > 0) return;
  away.pack = away.pack.filter((f) => f !== fish);
  shark = away.pack[0] || null;
  spray(fish, 48);
  if (q.owner) {
    pay(q.owner, 10);
    if (q.owner === me) {
      sound('coin', q, 0.7);
      message('Shark down · +10 coins');
    }
  }
}
function drawHunter(fish) {
  ctx.save();
  ctx.translate(fish.x, fish.y);
  ctx.rotate(fish.a);
  const elapsed = clock - fish.swallow;
  const frame = fish.swallow
    ? max(0, 1 - Math.floor(elapsed * 3))
    : clock - fish.born < 0.67
      ? Math.floor((clock - fish.born) * 3)
      : 2 + (Math.floor(time * 10) % 4);
  if (!fish.swallow || elapsed < 0.66) stamp('Shark', frame, 32, 16, 0, 0, 80);
  ctx.restore();
  if (clock - fish.hitAt < 2 && !fish.swallow) {
    rect(fish.x - 14, fish.y - 24, 28, 4, '#102133');
    rect(fish.x - 13, fish.y - 23, 26 * fish.health, 2, '#ff7461');
  }
}
function drawAway() {
  if (shark && !away.ashore) for (const fish of away.pack || [shark]) drawHunter(fish);
  if (away.dead) return;
  ctx.save();
  ctx.translate(away.x, away.y);
  ctx.rotate(me.a);
  if (away.type === 'swim' && !away.ashore)
    stamp('water_splash', Math.floor(clock * 9) % 5, 16, 16, 0, 3, 33);
  character();
  ctx.restore();
}
function effect(name, q, w, size, frames, rate, angle = 0) {
  fx.push({ name, x: q.x, y: q.y, w, size, frames, rate, angle, born: clock });
}
function visuals() {
  for (const e of fx) {
    const frame = Math.floor((clock - e.born) * e.rate);
    if (frame < e.frames) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle);
      stamp(e.name, frame, e.w, e.w, 0, 0, e.size);
      ctx.restore();
    }
  }
  fx = fx.filter((e) => (clock - e.born) * e.rate < e.frames);
}

const names = [
  'Core',
  'Deck',
  'Hull',
  'Propeller',
  'Machine gun',
  'Remove',
  'Cannon',
  'Helm',
  'Harpoon',
  'Plank',
  'Bomb',
  'Ram',
  'Coupling',
  'Heavy MG',
  'Door',
  'Ram engine',
  'Harvester',
  'Patcher',
  'Repulsor',
  'Decoy',
  'Secondary core',
  'Defense',
  'Flak',
  'Launcher',
];
const colors = ['#45bdff', '#ff6454', '#ffb43f', '#d18fff'],
  fleet = ['Blue Team', 'Red Team', 'Orange Team', 'Purple Team'];
const startingGold = 10000;
let cash = startingGold;
document.addEventListener('click', (e) => {
  if (e.target instanceof HTMLElement) e.target.closest('button')?.blur();
});
const keys = new Set(),
  touch = matchMedia('(pointer:coarse)').matches;
let W,
  H,
  scale,
  cy,
  selected = 2,
  hover = null,
  mode = 'dock',
  ships = [],
  me,
  shots = [],
  bits = [],
  time = 0,
  clock = 0,
  fire = false,
  muted = false,
  audio;
let plan = [],
  notice = '',
  until = 0;
function tile(x, y, k, rot = 0) {
  if (k === 24) return { ...tile(x, y, 1, rot), outer: true };
  if (k === 25) return tile(x, y, 12, rot);
  return {
    x,
    y,
    k,
    h: hp[k],
    rot,
    ready: 0,
    delay: 2.85,
    barrel: 0,
    ammo: k === 4 ? 250 : k === 6 ? 10 : k === 13 ? 125 : k === 21 || k === 22 ? 15 : k === 23 ? 8 : 0,
  };
}
function blueprint() {
  plan = [];
  for (let y = -2; y <= 2; y++)
    for (let x = -2; x <= 2; x++) {
      const edge = max(Math.abs(x), Math.abs(y)) === 2,
        outer = edge && x * y === 0;
      plan.push({ ...tile(x, y, !x && !y ? 0 : edge && !outer ? 2 : 1), outer });
    }
  for (const [x, y, k, r] of [
    [-1, -3, 4],
    [0, -3, 6],
    [1, -3, 4],
    [-3, 0, 3],
    [3, 0, 3],
    [-1, 3, 3],
    [1, 3, 3],
    [0, 3, 7],
    [3, -1, 8, 1],
  ])
    plan.push(tile(x, y, k, r));
}
function budget() {
  return cash;
}
function connected(parts) {
  const core = parts.find((p) => !p.k);
  if (!core) return [];
  const byCell = new Map(parts.map((p) => [p.x + ',' + p.y, p]));
  const found = [core];
  byCell.delete(core.x + ',' + core.y);
  for (const { x, y } of found) {
    for (const key of [x + 1 + ',' + y, x - 1 + ',' + y, x + ',' + (y + 1), x + ',' + (y - 1)]) {
      const b = byCell.get(key);
      if (!b) continue;
      found.push(b);
      byCell.delete(key);
    }
  }
  return found;
}
const samples = {},
  loops = new Map();
let master, noise;
function unlock() {
  if (audio) {
    if (audio.state === 'suspended') audio.resume();
    return;
  }
  if (!window.AudioContext) return;
  audio = new AudioContext();
  master = audio.createGain();
  master.gain.value = muted ? 0 : 0.75;
  const limiter = audio.createDynamicsCompressor();
  master.connect(limiter).connect(audio.destination);
  noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
  const wave = noise.getChannelData(0);
  for (let i = 0; i < wave.length; i++) wave[i] = random() * 2 - 1;
  for (const [k, v] of Object.entries(clips))
    audio
      .decodeAudioData(Uint8Array.from(atob(v), (c) => c.charCodeAt(0)).buffer)
      .then((b) => (samples[k] = b));
}
for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, unlock, true);
function sound(kind, loc = me, gain = 1, rate = 1) {
  if (!audio || muted) return;
  const t = audio.currentTime,
    src = audio.createBufferSource(),
    g = audio.createGain(),
    pan = audio.createStereoPanner();
  const dx = loc.x - me.x,
    dy = loc.y - me.y,
    d = hypot(dx, dy);
  const level = gain / (1 + (d / 295) ** 2);
  if (level < 0.006) return;
  pan.pan.value = max(-0.9, min(0.9, (dx * cos(me.a) + dy * sin(me.a)) / 345));
  src.buffer = samples[kind] || noise;
  src.playbackRate.value = rate * (0.94 + 0.12 * random());
  if (src.buffer === noise) {
    const filter = audio.createBiquadFilter();
    filter.frequency.value = { metal: 5600, wood: 1260, splash: 2400, step: 490 }[kind] || 890;
    filter.type = 'bandpass';
    src.connect(filter).connect(g);
    g.gain.value = level;
    const length = kind === 'splash' ? 0.32 : 0.11;
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  } else {
    src.connect(g);
    g.gain.value = level;
  }
  g.connect(pan).connect(master);
  src.start();
  if (src.buffer === noise) src.stop(t + (kind === 'splash' ? 0.33 : 0.12));
  if (['metal', 'wood', 'boom', 'burst', 'pistol'].includes(kind)) {
    const osc = audio.createOscillator(),
      env = audio.createGain(),
      metal = kind === 'metal',
      big = kind === 'boom';
    osc.frequency.value = metal ? 1450 : big ? 105 : kind === 'wood' ? 310 : 195;
    osc.frequency.exponentialRampToValueAtTime(metal ? 1230 : big ? 28 : 61, t + (big ? 0.36 : 0.085));
    env.gain.value = level * (metal ? 0.11 : 0.32);
    env.gain.exponentialRampToValueAtTime(0.0001, t + (big ? 0.68 : 0.16));
    osc.connect(env).connect(pan);
    osc.start();
    osc.stop(t + 0.7);
  }
}
function mix() {
  if (!audio) return;
  const t = audio.currentTime,
    on = !muted && !$('modal').open && mode === 'battle';
  master.gain.setTargetAtTime(muted ? 0 : 0.76, t, 0.02);
  if (!samples.motor) return;
  for (const s of ships) {
    const speed = s.activeMotors ? min(1, 0.32 + Math.abs(s.v) / 145) : 0,
      d = hypot(s.x - me.x, s.y - me.y);
    if (!loops.has(s.id)) {
      if (!on || speed < 0.025 || d > 850) continue;
      const src = audio.createBufferSource(),
        g = audio.createGain(),
        pan = audio.createStereoPanner();
      src.loop = true;
      src.buffer = samples.motor;
      g.gain.value = 0;
      src.connect(g).connect(pan).connect(master);
      src.start(0, s.id * 0.7);
      loops.set(s.id, { src, g, pan });
    }
    const { src, g, pan } = loops.get(s.id);
    g.gain.setTargetAtTime(on && s.alive ? (0.45 * speed) / (1 + (d / 200) ** 2) : 0, t, 0.08);
    pan.pan.setTargetAtTime(
      max(-0.8, min(0.8, ((s.x - me.x) * cos(me.a) + (s.y - me.y) * sin(me.a)) / 400)),
      t,
      0.05,
    );
    src.playbackRate.setTargetAtTime(0.63 + 0.58 * speed, t, 0.07);
  }
}
function rectangle(c, x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
const buildParts = [
  [7, 'Helm', 'Steer the ship'],
  [3, 'Propeller', 'Propel the ship'],
  [25, 'Coupling', 'Iron coupling · C releases the powered module'],
  [12, 'Coupling pair', 'Two iron couplings'],
  [24, 'Deck grating', 'Open decking for the Nexus'],
  [2, 'Hull', 'Wooden wall · blocks movement and gunfire'],
  [1, 'Deck', 'Extend the deck'],
  [14, 'Door', 'Control access'],
  [9, 'Plank', 'Extend the deck'],
  [8, 'Harpoon', 'Tether the ship to a target'],
  [10, 'Bomb', 'Explodes when destroyed · X arms a 2-second fuse · propellers disarm it'],
  [11, 'Ram', 'Reinforce the bow for ramming'],
  [4, 'Machine gun', 'Machine gun · 250 rounds'],
  [13, 'Heavy machine gun', 'Heavy machine gun · 125 rounds'],
  [6, 'Cannon', 'Armor-piercing cannon · 10 shots'],
  [15, 'Ram engine', 'Double-power engine that deals impact damage'],
  [16, 'Harvester', 'Dismantles blocks in its line of fire'],
  [17, 'Patcher', 'Repairs up to five blocks in a line'],
  [18, 'Repulsor', 'V triggers a repulsion wave'],
  [19, 'Decoy', 'Looks like the core'],
  [20, 'Secondary core', 'Explodes after eight seconds in critical condition'],
  [21, 'Defense', 'Intercepts nearby projectiles'],
  [22, 'Flak', 'Automatic turret · T to take manual control'],
  [23, 'Launcher', 'Hold fire to guide the missile'],
];
cost.push(cost[1], 2);
hp.push(hp[1], hp[12]);
weights.push(weights[1], weights[12]);
partName.push('Platform', 'Coupling');
const removePart = 5,
  repairPart = -1;
let dockZoom = 1,
  panX = 0,
  panY = 0,
  dragView = null;
let buildPreview;
let inventory = false,
  chatChannel = '',
  emoteOpen = false,
  lastBuy = 1,
  chatUntil = 0,
  held = 0;
const signals = [
  'Propeller',
  'Wood',
  'Coupling',
  'Treasure',
  'Stop',
  '👍',
  '❤️',
  '😂',
  '💀',
  '❓',
  '🔥',
  '☝️',
];
function clearActions() {
  keys.clear();
  fire = heavy = false;
}
function closeShop() {
  if (!inventory) return;
  inventory = false;
  $('tools').hidden = true;
  $('tools').classList.toggle('inventory', false);
  $('shopHead').hidden = true;
  for (const b of $('parts').children) b.disabled = false;
  clearActions();
}
function teamFlakCount(ship, parts = ship.parts) {
  const active = (p) => p.k === 22 && !p.spent && p.h > 0;
  let count = parts.filter(active).length;
  for (const chunk of wrecks)
    if (chunk.id === ship.id) {
      count += chunk.parts.filter(active).length;
    }
  return count;
}
function buyPiece(k) {
  if (!deckToolOrigin() || away || me.critical) {
    closeShop();
    return;
  }
  if (k === 22 && teamFlakCount(me) >= 40) return message('Each team can have up to 40 flak guns.');
  if (cash < cost[k]) return message('Not enough gold');
  closeShop();
  selectDeckTool('place', k);
  $('turnHand').hidden = false;
  lastBuy = k;
  cash -= cost[k];
  held = cost[k];
  if (aimX === null) {
    aimX = W / 2;
    aimY = cy - 40 * scale;
  }
  message(names[k] || buildParts.find((b) => b[0] === k)[1]);
  sound('place', me, 0.45);
}
function inventoryKey() {
  if (inventory) return buyPiece(lastBuy);
  if (deckWork.mode === 'place') {
    const refund = held;
    selectDeckTool('pistol');
    message(refund ? 'Part returned · +$' + refund : 'On deck');
    return;
  }
  if (away || !crewAlive(me) || me.critical || endAt || mode !== 'battle') return;
  if (chatChannel) chat('');
  emotes(false);
  if (helm) toggleHelm();
  if (sailor.mount) dismount();
  clearActions();
  selectDeckTool('pistol');
  showMap = false;
  inventory = true;
  $('tools').classList.toggle('inventory', true);
  $('tools').hidden = false;
  $('shopHead').hidden = false;
  label('shopCash', '$' + cash);
  for (const b of $('parts').children) b.disabled = cost[b.dataset.part] > cash;
  choose(lastBuy);
  label(
    'buildStatus',
    'Click to buy · B buys the same part again · Esc closes · Shift + B opens the shipyard',
  );
}
function chatLine(name, value, bot = false) {
  const box = $('log'),
    row = document.createElement('div'),
    nick = document.createElement('b');
  nick.textContent = name + '  ';
  if (bot) row.className = 'bot';
  row.append(nick, value);
  box.append(row);
  if (box.children.length > 60) box.firstElementChild.remove();
  chatUntil = time + 8;
  box.hidden = false;
  box.scrollTop = box.scrollHeight;
}
function chat(channel) {
  clearActions();
  closeShop();
  emotes(false);
  chatChannel = channel;
  $('radio').classList.toggle('open', !!channel);
  $('compose').hidden = !channel;
  if (channel) {
    $('log').hidden = false;
    $('log').scrollTop = $('log').scrollHeight;
    label('channel', channel);
    $('say').placeholder = channel === 'Team' ? '/build  /defend  /attack' : 'Local message…';
    $('say').focus();
  } else {
    $('say').value = '';
    $('say').blur();
  }
}
function sendChat() {
  const value = $('say').value.trim(),
    channel = chatChannel;
  chat('');
  if (!value) return;
  chatLine('[' + channel + '] You', value);
  if (channel !== 'Team') return;
  const order = value.toLowerCase().replace(/^\//, '');
  if (order === 'build' || order === 'repair') {
    me.manualCrew = false;
    me.maintenanceAt = me.botBuildAt = 0;
    chatLine('Engineer', 'Building and repairs underway. Team funds $' + me.wallet + '.', true);
  } else if (order === 'defend') {
    me.manualCrew = true;
    chatLine('Guard', 'Construction paused. We’ll defend the Nexus.', true);
  } else if (order === 'attack') {
    if (world.warmup) finishPrep();
    else armed = true;
    chatLine('Gunner', 'Weapons ready. I’ll fire when a target is in range.', true);
  }
}
function emotes(open) {
  emoteOpen = open;
  $('emotes').hidden = !open;
  if (open) {
    clearActions();
    closeShop();
    label('emoteLabel', 'Emojis');
  }
}
function react(i) {
  if (!crewAlive(me)) return;
  emotes(false);
  sailor.signal = i;
  sailor.signalUntil = clock + 2.6;
}
function bubble() {
  if (!crewAlive(me) || showMap || mode !== 'battle') return;
  const i = chatChannel ? -1 : clock < sailor.signalUntil ? sailor.signal : null;
  if (i === null) return;
  const x = W / 2,
    y = cy - 22 * scale - 19;
  ctx.save();
  if (i < 5) stamp('ShiprektEmoticons', i < 0 ? 5 : i, 32, 32, x, y, 48);
  else {
    rect(x - 18, y - 18, 36, 36, '#fff');
    ctx.font = '23px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(signals[i], x, y);
  }
  ctx.restore();
}
function setupSocial() {
  $('globalChat').onclick = () => chat('Global');
  $('teamChat').onclick = () => chat('Team');
  $('channel').onclick = () => chat(chatChannel === 'Team' ? 'Global' : 'Team');
  $('sendChat').onclick = sendChat;
  $('emoteKey').onclick = () => {
    if (chatChannel) chat('');
    emotes(!emoteOpen);
  };
  $('closeShop').onclick = closeShop;
  signals.forEach((name, i) => {
    const b = document.createElement('button'),
      a = (2 * PI * i) / signals.length;
    b.style.left = 50 + 40 * sin(a) + '%';
    b.style.top = 50 - 40 * cos(a) + '%';
    b.title = (i < 9 ? i + 1 + ' · ' : '') + name;
    b.setAttribute('aria-label', b.title);
    if (i < 5) {
      const icon = canvas(32, 32);
      stamp('ShiprektEmoticons', i, 32, 32, 16, 16, 32, 0, icon.getContext('2d'));
      b.append(icon);
    } else b.textContent = name;
    b.onmouseenter = () => label('emoteLabel', b.title);
    b.onclick = () => react(i);
    $('emotes').append(b);
  });
}
function socialKey(e, key) {
  if (chatChannel) {
    if (e.isComposing) return true;
    if (key === 'enter' || key === 'escape' || key === 'tab') {
      e.preventDefault();
      if (key === 'enter') sendChat();
      else if (key === 'escape') chat('');
      else chat(chatChannel === 'Global' ? 'Team' : 'Global');
    }
    return true;
  }
  if (mode !== 'battle' || e.metaKey || e.ctrlKey || e.altKey) return false;
  if (inventory) {
    e.preventDefault();
    if (!e.repeat) {
      if (key === 'escape') closeShop();
      if (key === 'b') {
        if (e.shiftKey) {
          closeShop();
          build();
        } else inventoryKey();
      }
      if (/^[1-9]$/.test(key)) buyPiece(buildParts[Number(key) - 1][0]);
    }
    return true;
  }
  if (['t', 'y', 'h'].includes(key)) {
    e.preventDefault();
    if (!e.repeat) {
      if (key === 'h') emotes(!emoteOpen);
      else chat(key === 't' ? 'Global' : 'Team');
    }
    return true;
  }
  if (/^[1-9]$/.test(key) && !e.shiftKey) {
    if (!e.repeat) react((Number(key) - 1 + (e.code?.startsWith('Numpad') ? 9 : 0)) % signals.length);
    return true;
  }
  if (emoteOpen) {
    if (key === 'escape') emotes(false);
    return true;
  }
  if (key === 'escape' && deckWork.mode !== 'pistol') {
    selectDeckTool('pistol');
    return true;
  }
  if (key === 'b' && !e.repeat) {
    if (e.shiftKey) {
      selectDeckTool('pistol');
      build();
    } else inventoryKey();
    return true;
  }
  return false;
}

function createUI() {
  for (const n of maps) $('maps').add(new Option(n, n));
  $('maps').value = 'Tribute';
  for (const [id, index, size] of [
    ['core', 30, 32],
    ['star', 11, 28],
    ['cash', 26, 30],
  ]) {
    const c = $(id).getContext('2d');
    c.imageSmoothingEnabled = false;
    stamp('InteractionIconsBig', index, 32, 32, size / 2, size / 2, size, 0, c);
  }
  for (const [k, name, description] of buildParts) {
    const b = document.createElement('button'),
      icon = canvas(36, 36),
      c = icon.getContext('2d');
    c.imageSmoothingEnabled = false;
    icon.setAttribute('aria-hidden', 'true');
    const w = k === 13 ? 21 : [4, 6, 8, 16, 17, 21, 22, 23].includes(k) ? 16 : 8,
      h = k === 13 ? 13 : w;
    c.translate(18, 18);
    if ([4, 6, 7, 8, 13].includes(k)) c.rotate(-PI / 2);
    stamp(k === 8 ? 'HarpoonBlock' : partName[k], k === 24 ? 3 : 0, w, h, 0, 0, w > 8 ? 34 : 20, 0, c);
    if (k === 3) stamp('Propeller', 3, 8, 8, 0, 13, 16, 0, c);
    const price = document.createElement('span');
    price.className = 'price';
    price.textContent = '$' + cost[k];
    b.dataset.part = k;
    b.append(icon, name, price);
    b.onclick = () => (inventory ? buyPiece(k) : choose(k));
    b.title = description;
    b.setAttribute('aria-label', name + ', ' + description + ', ' + cost[k] + ' gold');
    if (k < 10) b.setAttribute('aria-keyshortcuts', String(k));
    $('parts').append(b);
  }
  choose(1);
  $('parts').addEventListener(
    'wheel',
    (e) => {
      const parts = e.currentTarget;
      if (!e.deltaX && parts.scrollWidth > parts.clientWidth) {
        e.preventDefault();
        parts.scrollLeft += e.deltaY;
      }
    },
    { passive: false },
  );
  $('removePart').onclick = () => choose(removePart);
  $('repairPart').onclick = () => choose(repairPart);
  $('rotate').onclick = rotatePart;

  $('mapKey').onclick = () => {
    showMap = !showMap;
    hover = null;
  };
  $('restart').onclick = () => {
    $('modal').close();
    launch();
  };
}
function hud() {
  if (inventory && (away || me.critical || !crewAlive(me))) closeShop();
  if (!crewAlive(me) && held) selectDeckTool('pistol');
  const carrying = deckWork.mode === 'place';
  if ($('build').dataset.carry !== String(carrying)) {
    $('build').dataset.carry = String(carrying);
    $('build').innerHTML = (carrying ? 'Return part' : 'Build') + ' <kbd>B</kbd>';
  }
  if (!chatChannel && time >= chatUntil) $('log').hidden = true;
  if (inventory) label('shopCash', '$' + cash);
  const core = me.parts.find((p) => p.k === 0),
    n = ships.filter((s) => s.alive && s !== me).length;
  label('hp', round((100 * (core?.h || 0)) / hp[0]) + '%');
  label('coins', String(mode === 'dock' ? budget() : cash));
  label('hearts', !crewAlive(me) ? '♡♡' : sailor.health <= 0.5 ? '♥♡' : '♥♥');
  const count = (k) => me.parts.reduce((v, p) => v + (p.k === k ? p.ammo : 0), 0);
  label('ammo', mode === 'dock' ? plan.length + ' parts' : count(4) + ' / ' + count(6));
  label(
    'title',
    world.name +
      '  ·  5 bots per team  ·  ' +
      (me.manualCrew
        ? 'Defense'
        : (me.repairJob ? 'Repairing' : me.inCombat ? 'Fighting' : 'Crew') + ' $' + me.wallet) +
      ' [J]  ·  ' +
      (world.warmup
        ? 'Build phase · ' + Math.ceil(151 - clock) + ' s'
        : armed
          ? 'Blue vs Red'
          : 'Fire to start'),
  );
  label(
    'helmHint',
    away?.dead
      ? (away.cause === 'ram'
          ? 'Run over'
          : away.cause === 'shark'
            ? 'The shark got you'
            : 'Crew member down') +
          ' · Respawn in ' +
          Math.ceil(away.dead - clock) +
          ' s'
      : me.critical && me.alive
        ? 'Core critical · ' + Math.ceil(me.critical - clock) + ' s'
        : time < until
          ? notice
          : world.warmup && !showMap
            ? me.seat && !helm && !away && !inventory
              ? 'Gold outline: helm · Walk to it and press E to steer'
              : helm
                ? 'W/S thrust · A/D steer · E leave helm'
                : 'B to build · Your crew responds to nearby enemies'
            : me.alive && me.alertUntil > clock
              ? 'Nexus under attack!'
              : '',
  );
  const target = interactionLabel();
  const hint =
    world.warmup && !away && !helm && !showMap
      ? 'WASD  Move    ·    G  Tools    ·    B  Build    ·    M  Map    ·    Enter  Start combat'
      : away?.dead
        ? ''
        : away?.ashore
          ? 'WASD  Walk on the island'
          : showMap
            ? 'M  Close map'
            : away?.type === 'swim'
              ? 'WASD  Swim · E  Board · Right click  Shoot'
              : away?.type === 'deck'
                ? 'WASD  Move on deck · Left click  Punch · Right click  Pistol · Q  Jump'
                : away?.t === 1
                  ? 'Click to attack the core · F to return'
                  : away
                    ? 'W to advance · S to return · Q to jump'
                    : mode === 'dock'
                      ? 'R  Rotate    ·    Click  Place    ·    Right click  Remove    ·    B  Finish'
                      : touch
                        ? ''
                        : helm
                          ? 'WASD  Sail    ·    Left click  Machine guns    ·    Right click  Cannon    ·    M  Map'
                          : 'WASD  Move    ·    Left click  Punch / break    ·    Right click  Pistol    ·    Scroll  Zoom';
  const seatHint = sailor.mount
    ? sailor.mount.k === 8
      ? 'Harpoon · Click to launch · E to exit'
      : stationsByKind[sailor.mount.k] + ' · ' + sailor.mount.ammo + ' rounds · Click to fire · E to exit'
    : '';
  const hot = helm ? me.parts.find((p) => p.hot) : sailor.mount?.hot ? sailor.mount : null;
  label(
    'hint',
    hot
      ? 'Weapon overheated · ' + (hot.heat / (0.08 * hz)).toFixed(1) + ' s'
      : seatHint ||
          deckToolHint() ||
          (target ? 'E  ' + stationsByKind[target.k] + '    ·    WASD  Move    ·    B  Build' : hint),
  );
  label(
    'meter',
    Math.floor(me.v / unit) +
      ' kilorekts/h' +
      (helm
        ? '\nMass ' +
          me.mass.toFixed(2) +
          ' · ' +
          me.activeMotors +
          ' / ' +
          me.motors.length +
          ' engines · ' +
          round(me.steer / deg) +
          '°/s'
        : ''),
  );
  for (const s of ships) {
    const life = s.parts.find((p) => !p.k);
    const pct = round((100 * (life?.h || 0)) / hp[0]);
    label('points' + s.id, s.alive ? String(s.score) : '×');
    const bar = $('life' + s.id),
      width = pct + '%';
    if (bar && bar.style.width !== width) {
      bar.style.width = width;
      bar.title = 'Nexus ' + width;
    }
  }
}
function classicStart() {
  acc = 0;
  showMap = false;
  heavy = false;
  fx = [];
  roundTime = 0;
  loadMap($('maps').value);
  blueprint();
  resetCrew();
  const start = [...world.spawns];
  if ($('kit').value === 'base') {
    for (let i = start.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [start[i], start[j]] = [start[j], start[i]];
    }
  } else start.sort((a, b) => b.y - a.y || a.x - b.x);
  const spawn = start.shift(),
    botCount = 1;
  if ($('kit').value !== 'base')
    start.sort((a, b) => hypot(a.x - spawn.x, a.y - spawn.y) - hypot(b.x - spawn.x, b.y - spawn.y));
  const pair =
    world.name === 'Lagoon2' && $('kit').value !== 'base'
      ? [
          { x: world.w / 2 - 780, y: world.h / 2 + 465 },
          { x: world.w / 2 - 780, y: world.h / 2 - 405 },
        ]
      : [spawn, ...start.slice(0, botCount)];
  ships = pair.map(({ x, y }, id) => ({
    x,
    y,
    a: id ? atan2(pair[0].x - x, y - pair[0].y) : 0,
    id,
    v: 0,
    vx: 0,
    vy: 0,
    omega: 0,
    steer: 0,
    bump: -1,
    cool: 0,
    score: 0,
    wallet: id ? 325 : startingGold,
    parts: plan.map((p) => ({ ...p })),
    alive: true,
  }));
  bootyMedian = 1;
  explosions.length = 0;
  me = ships[0];
  cash = startingGold;
  remains = [];
  blood = [];
  world.fast = $('propulsion').value === 'fast';
  world.classic = world.warmup = $('kit').value === 'base';
  if (world.warmup)
    for (const ship of ships) {
      ship.parts = ship.parts.filter((p) => Math.abs(p.x) <= 2 && Math.abs(p.y) <= 2);
    }
  for (const s of ships) {
    layout(s);
    manDeck(s);
  }
  $('score').innerHTML =
    '<strong>Nexus · Gold earned</strong>' +
    ships
      .map(
        (s) =>
          '<div><span style="color:' +
          colors[s.id] +
          '">' +
          fleet[s.id] +
          '</span><span id="points' +
          s.id +
          '"></span></div><div class="nexusBar"><i id="life' +
          s.id +
          '" style="background:' +
          colors[s.id] +
          '"></i></div>',
      )
      .join('');
}
function choose(k) {
  selected = k;
  if (mode === 'dock' && weaponHelp(k)) message(weaponHelp(k));
  document.querySelectorAll('[data-part]').forEach((b) => {
    const active = +b.dataset.part === k;
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', String(active));
  });
  $('rotate').disabled = k === removePart || k === repairPart;
}
function rotatePart() {
  if ($('rotate').disabled) return;
  rotation = (rotation + 1) % 4;
  $('rotate').firstChild.nodeValue = 'Rotate ' + rotation * 90 + '° ';
}
function resize() {
  W = innerWidth;
  H = innerHeight;
  const d = 1;
  $('sea').width = W * d;
  $('sea').height = H * d;
  $('sea').style.width = W + 'px';
  $('sea').style.height = H + 'px';
  ctx.setTransform(d, 0, 0, d, 0, 0);
  cy = H * 0.5;
  scale = min(1.65, W / 520, H / 400);
  if (mode === 'dock') {
    const bottom = $('tools').getBoundingClientRect().top;
    const top = min(108, bottom * 0.22);
    cy = (top + bottom) / 2;
    scale = max(0.12, min(2.4, (W - 16) / 280, (bottom - top - 12) / 280) * dockZoom);
  }
}
onresize = resize;
resize();
function message(s) {
  notice = s;
  until = time + 2.3;
}
function cell(e) {
  return {
    x: round(((e.clientX - W / 2) / scale + panX) / 20),
    y: round(((e.clientY - cy) / scale + panY) / 20),
  };
}
function inBuildGrid({ x, y }) {
  return Number.isInteger(x) && Number.isInteger(y);
}
function buildCheck(cell, k) {
  const reject = (error) => ({ error });
  if (!inBuildGrid(cell)) return reject('Use the build grid.');
  const { x, y } = cell,
    part = plan.find((p) => p.x === x && p.y === y);
  if (part?.critical || part?.fuse || part?.pulseAt) return reject('Detonation in progress.');

  if (k === 22 && teamFlakCount(me, plan) >= 40) return reject('Each team can have up to 40 flak guns.');
  if (k === removePart) {
    if (!part) return reject('Choose a part to remove.');
    if (!part.k) return reject('The core is fixed in place.');
    const rest = plan.filter((p) => p !== part),
      next = connected(rest),
      keep = new Set(next);
    const loose = rest.filter((p) => !keep.has(p));
    const price = part.k === 12 ? 1 : cost[part.k];
    return { next, loose, delta: Math.floor(price * min(1, max(0, part.h / hp[part.k]))), cells: [cell] };
  }
  if (k === repairPart) {
    if (!part) return reject('Choose a part to repair.');
    if (part.h >= hp[part.k] - 1e-6) return reject('This part is already in good condition.');
    const price = part.k === 12 ? 1 : max(1, cost[part.k]);
    const heal = hp[part.k] * (part.k ? (5 + price * 0.04) / price : 0.01);
    const fee = part.k ? Math.floor((5 + price * 0.04) * 0.5) : 10;
    if (fee > budget()) return reject('Not enough gold.');
    const next = plan.map((p) => {
      if (p !== part) return p;
      const h = min(hp[p.k], p.h + heal);
      return { ...p, h, toolReclaim: p.toolReclaim === undefined ? undefined : min(h, p.toolReclaim + heal) };
    });
    return { next, delta: -fee, cells: [cell] };
  }
  if (!buildParts.some(([id]) => id === k)) return reject('Choose a part from the shipyard.');
  const offset = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ][rotation];
  const cells = k === 12 ? [cell, { x: x + offset[0], y: y + offset[1] }] : [cell];
  if (cells.some((pos) => !inBuildGrid(pos)))
    return { ...reject('The part extends beyond the grid.'), cells };
  for (const pos of cells) {
    if (plan.some((p) => p.x === pos.x && p.y === pos.y))
      return { ...reject('That space is occupied.'), cells };
    if (blocksCrewPlacement(k, pos)) return { ...reject('Step back to build this wall.'), cells };
    const q = point(me, pos.x * 20, pos.y * 20);
    if (q.x < 0 || q.y < 0 || q.x >= world.w || q.y >= world.h || terrainAt(q.x, q.y) === 4)
      return { ...reject('Parts cannot overlap rock or extend beyond the map.'), cells };
    const occupied = ships.some(
      (ship) =>
        ship !== me &&
        ship.alive &&
        ship.parts.some((p) => {
          const other = point(ship, p.x * 20, p.y * 20);
          return hypot(q.x - other.x, q.y - other.y) < 18;
        }),
    );
    if (occupied || overlapsFloat(q) || world.stations.some((p) => hypot(q.x - p.x, q.y - p.y) < 18))
      return { ...reject('This spot overlaps another ship or station.'), cells };
  }
  const attaches = cells.some((pos) => plan.some((p) => Math.abs(p.x - pos.x) + Math.abs(p.y - pos.y) === 1));
  if (!attaches) return { ...reject('Attach the part to the side of another part.'), cells };
  if (cost[k] > budget()) return { ...reject('Not enough gold.'), cells };

  const next = [...plan, ...cells.map((pos) => tile(pos.x, pos.y, k, rotation))];
  return { next, delta: -cost[k], cells };
}
function previewPlacement(k) {
  if (!hover || !inBuildGrid(hover) || showMap) return null;
  const { x, y } = hover;
  if (
    buildPreview?.plan !== plan ||
    buildPreview.x !== x ||
    buildPreview.y !== y ||
    buildPreview.k !== k ||
    buildPreview.rotation !== rotation
  ) {
    buildPreview = { plan, x, y, k, rotation, check: buildCheck(hover, k) };
  }
  return buildPreview.check;
}
function edit(pos, k) {
  if (mode !== 'dock' || showMap) return;
  const result = buildCheck(pos, k);
  if (result.error) return message(result.error);
  if (k === removePart) rememberRemoval(pos);
  else if (k !== repairPart) me.noBuild?.delete(pos.x + ':' + pos.y);
  if (result.loose?.length) fracture(me, result.loose, false);
  plan = result.next;
  cash += result.delta;
  me.parts = plan;
  layout(me);
  if (!underfoot(sailor.x, sailor.y)) {
    sailor.x = sailor.prevX = 0;
    sailor.y = sailor.prevY = 0;
    sailor.walking = false;
  }
  // Follow an expanding hull while keeping a free row beyond the last block.
  if (k > 0 && k !== removePart) {
    const limitX = max(0, W / (2 * scale) - 40),
      limitY = max(0, ($('tools').getBoundingClientRect().top - cy) / scale - 40);
    if (Math.abs(pos.x * 20 - panX) > limitX) panX += Math.sign(pos.x * 20 - panX) * 20;
    if (Math.abs(pos.y * 20 - panY) > limitY) panY += Math.sign(pos.y * 20 - panY) * 20;
  }
  const sign = result.delta > 0 ? '+' : '−';
  message(
    result.loose?.length
      ? 'Detached parts: ' + result.loose.length + ' · + $' + result.delta
      : result.delta
        ? sign + ' $' + Math.abs(result.delta)
        : 'Part removed',
  );
  sound('place', me, 0.8);
}
$('sea').onpointermove = (e) => {
  if (dragView && mode === 'dock') {
    panX += (dragView.x - e.clientX) / scale;
    panY += (dragView.y - e.clientY) / scale;
    dragView = { x: e.clientX, y: e.clientY };
  }
  if (mode === 'dock') hover = { ...cell(e), tool: e.buttons & 2 ? removePart : selected };
  aimX = e.clientX;
  aimY = e.clientY;
};
$('sea').onpointerleave = () => {
  hover = null;
};
$('sea').oncontextmenu = (e) => e.preventDefault();
$('sea').onpointerdown = (e) => {
  if (chatChannel) {
    chat('');
    return;
  }
  if (inventory) {
    closeShop();
    return;
  }
  if (emoteOpen) {
    emotes(false);
    return;
  }
  if (mode === 'battle' && e.button === 1) {
    e.preventDefault();
    react(11);
    return;
  }
  if (mode === 'battle' && e.button === 2 && deckToolUsesPrimary()) {
    e.preventDefault();
    turnPiece();
    return;
  }
  if (showMap) {
    showMap = false;
    return;
  }
  if (mode === 'dock') {
    if (e.button === 1 || e.shiftKey) {
      dragView = { x: e.clientX, y: e.clientY };
      e.preventDefault();
      return;
    }
    if (e.button !== 0 && e.button !== 2) return;
    const pos = cell(e),
      tool = e.button === 2 ? removePart : selected;
    edit(pos, tool);
    hover = { ...cell(e), tool: selected };
    return;
  }
  if (mode !== 'battle' || !crewAlive(me) || endAt) return;
  aimX = e.clientX;
  aimY = e.clientY;
  heavy = e.button === 2;
  fire = !heavy;
  if (helm && heavy && keys.has(' ')) {
    fire = heavy = false;
    keys.delete(' ');
    equipment('c');
    return;
  }
  if (helm) shoot(me, heavy);
  else if (crewAlive(me)) {
    walk(0);
    deckToolsTick();
  }
};
onpointerup = onpointercancel = () => {
  dragView = null;
  fire = heavy = false;
};
for (const b of $('touch').children) {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    keys.add(b.dataset.key);
  };
  b.onlostpointercapture = () => keys.delete(b.dataset.key);
}
onkeydown = (e) => {
  if ($('modal').open) return;
  const key = e.key.toLowerCase();
  if (socialKey(e, key)) return;
  if (mode === 'battle' && !e.metaKey && !e.ctrlKey && ['+', '=', '-'].includes(key)) {
    if (!e.repeat) zoomStep(key === '-' ? 1 : -1);
    return;
  }
  if (key === 'j' && !e.repeat && me && mode !== 'end') {
    me.manualCrew = !me.manualCrew;
    message(me.manualCrew ? 'Crew defending · manual construction' : 'Crew building and repairing');
    return;
  }
  if (key === 'm' && !e.repeat) {
    showMap = !showMap;
    hover = null;
    return;
  }
  if (showMap && key === 'escape') {
    showMap = false;
    return;
  }
  if (mode === 'dock') {
    if (e.repeat || showMap) return;
    if (key === 'r' || (key === ' ' && e.target.tagName !== 'BUTTON')) {
      e.preventDefault();
      rotatePart();
      return;
    }
    if (key === 'b' || key === 'escape') {
      leaveDock();
      return;
    }
    if (key === 'c') {
      leaveDock();
      equipment('c');
      return;
    }
    if (key === 'e') {
      interact();
      return;
    }
    if (['w', 'a', 's', 'd'].includes(key)) {
      leaveDock();
      keys.add(key);
      return;
    }
    if (key === 'delete' || key === 'backspace') {
      e.preventDefault();
      choose(removePart);
      return;
    }
    if (key === 't') {
      choose(repairPart);
      return;
    }
    if (/^[1-9]$/.test(key)) {
      choose(+key);
      return;
    }
    if (key === 'p') pause();
    return;
  }
  if (!crewAlive(me) && !['p', 'escape'].includes(key)) return;
  if (key === 'enter' && world.warmup && !e.repeat && e.target?.tagName !== 'SELECT') {
    e.preventDefault();
    finishPrep();
    return;
  }
  if (deckToolKey(e, key)) return;
  if (!e.repeat && ['c', 'x', 'v'].includes(key)) return equipment(key);
  if (!e.repeat && key === 'q') return dive();
  if (!e.repeat && key === 'f') return grapple();
  if (!e.repeat && key === 'e') return interact();

  if (key === 'escape' || key === 'p') return pause();
  if (key === ' ' && mode === 'battle') e.preventDefault();
  keys.add(key);
};
onkeyup = (e) => keys.delete(e.key.toLowerCase());
onwheel = (e) => {
  if (mode === 'dock' && e.target === $('sea')) {
    const old = scale;
    dockZoom = min(3, max(0.08, dockZoom * Math.exp(-e.deltaY * 0.0013)));
    resize();
    panX += (e.clientX - W / 2) * (1 / old - 1 / scale);
    panY += (e.clientY - cy) * (1 / old - 1 / scale);
    hover = { ...cell(e), tool: selected };
    return;
  }
  if (mode !== 'battle' || $('modal').open) return;
  if (e.target === $('sea') && e.deltaY && !inventory && !chatChannel && !emoteOpen) {
    if (time >= (zoomStep.next || 0)) zoomStep(e.deltaY);
    zoomStep.next = time + 0.09;
  }
};
function dialog(title, body, end = false) {
  if (chatChannel) chat('');
  closeShop();
  emotes(false);
  $('skip').hidden = end || !world.warmup || mode !== 'battle';
  keys.clear();
  fire = heavy = false;
  $('heading').textContent = title;
  $('details').textContent = body;
  $('again').textContent = end ? 'Play again' : 'Resume';
  $('modal').showModal();
}
function finishPrep() {
  if (!world.warmup || mode !== 'battle') return;
  world.warmup = false;
  armed = true;

  message('Combat · Destroy the red Nexus');
}
$('skip').onclick = () => {
  $('modal').close();
  finishPrep();
};

function pause() {
  if (!$('modal').open)
    dialog(
      'Shiprekt · Paused',
      'Defend the blue Nexus and destroy the red one. You start with 10,000 coins. Each side has five bots. Each bot contributes 325 coins to construction, for a total of 1,625 per team. J switches between defense and automatic construction. Allied bots use their own funds. Crew members patrol and shoot independently. Your crew installs the helm at the stern and pairs the turning engines. Walk aft and press E to steer. Incoming fire interrupts repairs. Weapons are available from the start. Combat starts when someone fires or an enemy draws near.\n\nUse WASD to move. Hold left click on a nearby part to break it, or aim at an opponent to punch. Right-click to fire the pistol, even in water. Three shots kill a shark. Press E near a helm, heavy machine gun, flak turret or harpoon to use it. Press E again to exit.\n\nAt the helm, W/S controls power and A/D turns. Shift + A/D moves the ship sideways if it has side propellers. Aim ahead of the weapon, then left-click for machine guns or right-click for the cannon. Space fires straight ahead.\n\nG cycles through deck tools. T opens local chat, Y opens team chat, and H opens emojis. Keys 1–9 send reactions. E operates turrets. V activates the repulsor, X arms a bomb, and C releases couplings. To launch a torpedo, attach a coupling to the hull, an engine to the coupling, and a bomb in front of the engine. The coupling must be the module’s only connection to the ship. B opens the shop. Choose a part and left-click to place it. R or right-click rotates it. A new part is purchased automatically. B returns the part you’re holding. Shift + B opens the expanded shipyard. Place propellers away from the center to turn. F launches the harpoon. Q jumps into the water. Swim to an open deck or press E near the edge to climb aboard. M shows the map. Scroll to zoom.\n\nTo change the map or ship, select your options and choose New match to restart.',
    );
}
$('propulsion').onchange = () => {
  world.fast = $('propulsion').value === 'fast';
};
$('help').onclick = pause;
onblur = () => {
  keys.clear();
  fire = heavy = false;
  if (mode === 'battle' && (armed || helm || away)) pause();
};
$('modal').oncancel = (e) => {
  if (mode === 'end') e.preventDefault();
};
$('again').onclick = () => {
  $('modal').close();
  if (mode === 'end') launch();
};
function screen(m) {
  mode = m;
  document.body.classList.toggle('building', m === 'dock');
  showMap = false;
  heavy = false;
  keys.clear();
  fire = false;
  until = 0;
  hover = null;
  $('controls').hidden = m !== 'battle';
  $('tools').hidden = m !== 'dock';
  $('touch').hidden = m !== 'battle' || !touch;
  resize();
}
function launch() {
  closeShop();
  if (chatChannel) chat('');
  if (emoteOpen) emotes(false);
  $('log').textContent = '';
  chatUntil = 0;
  lastBuy = 1;
  held = 0;
  camAngle = 0;
  camZoom = 1;
  classicStart();
  clock = 0;
  endAt = 0;
  bits = [];
  shots = [];
  foam = [];
  wrecks = [];
  rings = [];
  sparks = [];
  screen('battle');
  icons();
  scale = min(1.65, W / 520, H / 400);
  $('go').blur();
}
$('go').onclick = build;
let sailor,
  helm,
  armed,
  aimX,
  aimY,
  kick = 0;
function loadMap(name) {
  const img = atlas[name],
    w = img.width,
    h = img.height,
    mini = canvas(w, h),
    g = mini.getContext('2d');
  g.drawImage(img, 0, 0);
  const raw = g.getImageData(0, 0, w, h).data,
    cells = new Uint8Array(w * h),
    spawns = [],
    stations = [],
    trees = [];
  const tiles = new Map([
    [0xecd590, 1],
    [0x649b0d, 2],
    [0x64aab4, 3],
    [0xa1a1a1, 4],
    [0xff0000, 5],
    [0x009600, 2],
  ]);
  for (let i = 0; i < cells.length; i++) {
    const c = raw[4 * i] * 65536 + raw[4 * i + 1] * 256 + raw[4 * i + 2];
    cells[i] = tiles.get(c) || 0;
    if (c === 65535 || c === 0xff0000 || c === 0x009600) {
      const q = { x: (i % w) * 20 + 10, y: Math.floor(i / w) * 20 + 10 };
      if (c === 65535) spawns.push(q);
      else if (c === 0xff0000) stations.push(q);
      else trees.push(q);
    }
  }
  world = {
    name,
    treasure: [],
    w: w * 20,
    h: h * 20,
    cells,
    spawns,
    stations,
    trees,
    mini,
    chunks: new Map(),
  };
}
function terrainAt(x, y) {
  if (x < 0 || y < 0 || x >= world.w || y >= world.h) return 0;
  return world.cells[Math.floor(x / 20) + Math.floor(y / 20) * world.mini.width];
}
function chunk(i, j) {
  const key = i + ':' + j;
  if (world.chunks.has(key)) return world.chunks.get(key);
  let a, g;
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const X = (i * 32 + x) * 20,
        Y = (j * 32 + y) * 20,
        k = terrainAt(X, Y);
      if (!k) continue;
      if (!a) {
        a = canvas(256, 256);
        g = a.getContext('2d');
      }
      const pick = Math.abs(((X * 723) ^ (Y * 741)) >>> 2) % 4;
      let tile = [0, 384, 389, 1184, 592, 384][k] + pick;
      if (k === 1 || k === 3) {
        const shore = (u, v) => {
          const t = terrainAt(X + u * 20, Y + v * 20);
          return !t || (k === 1 && t === 3);
        };
        const side = [shore(1, 0), shore(0, -1), shore(-1, 0), shore(0, 1)];
        const count = side.filter(Boolean).length;
        if (count === 1) tile = (k === 3 ? 1216 : 416) + side.indexOf(true) * (k === 3 ? 4 : 2) + (pick % 2);
        if (count === 2)
          for (let l = 0; l < 4; l++)
            if (side[l] && side[(l + 1) % 4])
              tile = (k === 3 ? 1200 : 400) + l * (k === 3 ? 4 : 2) + (pick % 2);
      }
      stamp('LandTiles', tile, 8, 8, x * 8 + 4, y * 8 + 4, 8, 0, g);
    }
  if (world.chunks.size >= 90) world.chunks.delete(world.chunks.keys().next().value);
  world.chunks.set(key, a);
  return a;
}
function sea() {
  const focus = viewOrigin();
  rect(0, 0, W, H, seaBlue);
  ctx.save();
  ctx.translate(W / 2, cy);
  ctx.scale(scale, scale);
  if (mode === 'dock') ctx.translate(-panX, -panY);
  ctx.rotate(-heading());
  ctx.translate(-focus.x, -focus.y);
  ctx.strokeStyle = '#94c4eb88';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 12]);
  ctx.strokeRect(70, 70, world.w - 140, world.h - 140);
  ctx.setLineDash([]);
  const reach = (hypot(W, H) * 0.68) / scale + (mode === 'dock' ? hypot(panX, panY) : 0);
  for (
    let j = max(0, Math.floor((focus.y - reach) / 640));
    j <= min(Math.floor(world.h / 640), (focus.y + reach) / 640);
    j++
  )
    for (
      let i = max(0, Math.floor((focus.x - reach) / 640));
      i <= min(Math.floor(world.w / 640), (focus.x + reach) / 640);
      i++
    ) {
      const ch = chunk(i, j);
      if (ch) ctx.drawImage(ch, i * 640, j * 640, 640.1, 640.1);
    }
  for (const p of world.trees)
    if (Math.abs(p.x - focus.x) < reach && Math.abs(p.y - focus.y) < reach)
      stamp('Trees', 0, 32, 32, p.x, p.y, 80);
  for (const p of world.treasure)
    if (p.amount) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      stamp('SunkShip', min(3, Math.floor((clock * hz - p.born) / 20)), 17, 17, 0, 0, p.size);
      ctx.restore();
    }
  for (const p of world.stations) station(p);
  const gap = scale < 0.6 ? 340 : 170;
  for (let i = max(0, Math.floor((focus.x - reach) / gap)); i < min(world.w, focus.x + reach) / gap; i++)
    for (let j = max(0, Math.floor((focus.y - reach) / gap)); j < min(world.h, focus.y + reach) / gap; j++) {
      const z = i * 352 + j * 72.3,
        t = (time * 4.3 + Math.abs(z)) % 48,
        x = (i + 0.5 + 0.42 * sin(z)) * gap,
        y = (j + 0.5 + 0.35 * cos(z)) * gap;
      if (t < 16 && x < world.w && y < world.h && !terrainAt(x, y))
        stamp('water_wave', Math.floor(t), 16, 16, x, y, 39);
    }
}
function radar() {
  const focus = viewOrigin(),
    size = W < 580 ? 86 : 124,
    x = size / 2 + 2,
    y = size / 2 + 12;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-heading());
  stamp('compass', 0, 64, 64, 0, 0, size);
  for (const s of [...world.stations, ...ships])
    if (s.alive !== false) {
      const dx = s.x - focus.x,
        dy = s.y - focus.y,
        g = min(size / 2900, (size * 0.292) / (hypot(dx, dy) || 1));
      disc(dx * g, dy * g, 3.8, '#25151a');
      disc(dx * g, dy * g, 2.4, colors[s.id ?? s.owner] || '#fff3bd');
    }
  ctx.restore();
  if (!showMap) return;
  const f = min((W * 0.88) / world.w, (H * 0.8) / world.h),
    w = world.w * f,
    h = world.h * f;
  ctx.save();
  ctx.translate((W - w) / 2, (H - h) / 2);
  rect(-6, -6, w + 12, h + 12, '#231609');
  rect(-3, -3, w + 6, h + 6, '#ebc48e');
  ctx.drawImage(world.mini, 0, 0, w, h);
  for (const p of world.treasure) if (p.amount) stamp('SunkShip', 3, 17, 17, p.x * f, p.y * f, 17);
  for (const p of world.stations) disc(p.x * f, p.y * f, 4, colors[p.owner] || '#fff3bd');
  for (const s of ships)
    if (s.alive) {
      disc(s.x * f, s.y * f, 9, '#261412');
      disc(s.x * f, s.y * f, 7, colors[s.id]);
      stamp('Mothership', 0, 8, 8, s.x * f, s.y * f, 13, s.id);
      if (s === me) ring(s.x * f, s.y * f, 9, 'white', 1);
    }
  ctx.restore();
}
let away = null,
  shark = null;
function board() {
  sailor.x = (away?.landing?.x || 0) * 20;
  sailor.y = (away?.landing?.y || 0) * 20;
  away = null;
  shark = null;
  fire = false;
  icons();
  message('Back on deck');
}
let remains = [],
  blood = [];
function enterWater(pos) {
  closeShop();
  if (held) selectDeckTool('pistol');
  sailor.mount = null;
  away = { type: 'swim', x: pos.x, y: pos.y, local: deckLocal(pos), stroke: 0, entered: clock };
  away.pack = [];
  shark = null;
  spawnHunter(away);
  sailor.walking = true;
  fire = heavy = false;
  spray(away, 36);
  sound('swim', away, 1.1);
  icons();
  message(shark ? 'Shark! Aim and hold the right mouse button' : 'Swim back to the ship');
}
function dive() {
  if (mode !== 'battle' || !crewAlive(me) || endAt || away?.type === 'swim') return;
  if (helm) toggleHelm();
  releaseHarpoon();
  const side = sailor.x < 0 ? -1 : 1;
  const edge = me.parts.reduce((best, p) => (p.x * side > best.x * side ? p : best), me.parts[0]);
  enterWater(away || point(me, edge.x * 20 + side * 24, edge.y * 20));
}
function bite(p) {
  return hurtCrew(me, 1, null, p.rammed ? 'ram' : 'shark', p);
}
function dropBlood(p, speed) {
  blood.push({
    x: p.x,
    y: p.y,
    vx: (random() - 0.5) * speed,
    vy: (random() - 0.5) * speed,
    ttl: 0.52 + random() * 1.36,
    color: 'rgb(' + Math.floor(86 + random() * 80) + ',0,0)',
  });
}
function bloodTick(dt) {
  for (const group of [remains, blood])
    for (let i = group.length - 1; i >= 0; i--) {
      const p = group[i];
      p.ttl -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.95;
      p.vy *= 0.95;
      if (p.ttl <= 0) {
        group.splice(i, 1);
        if (group === remains) spray(p, 14);
      } else if (group === remains && random() < 0.58) dropBlood(p, 14);
    }
}
function drawBlood() {
  for (const p of blood) {
    ctx.globalAlpha = min(1, p.ttl * 3);
    rect(p.x, p.y, 2.5, 2.5, p.color);
  }
  ctx.globalAlpha = 1;
  for (const p of remains) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.a);
    stamp('worker_gibs', p.frame, 8, 8, 0, 0, 20, p.id ?? 0);
    ctx.restore();
  }
}
function passable(ship, part) {
  return !!part && (!isHull(part) || part.k === 9) && (ship === me || !doorClosed(part));
}
function embark(ship, part, local) {
  if (!passable(ship, part)) return false;
  if (ship === me) {
    away.landing = part;
    board();
    return true;
  }
  const pos = point(ship, local.x, local.y);
  away = { type: 'deck', target: ship, local, x: pos.x, y: pos.y };
  shark = null;
  sailor.walking = false;
  fire = heavy = false;
  armed = true;
  sound('step', pos, 0.5);
  icons();
  message('Aboard the enemy ship · WASD to move · Q to jump');
  return true;
}
function climb(ship, at) {
  let best = null,
    dist = 39;
  for (const p of ship.parts) {
    if (!passable(ship, p)) continue;
    const x = p.x * 20,
      y = p.y * 20,
      d = hypot(x - at.x, y - at.y);
    if (d >= dist) continue;
    const between = underfoot((x + at.x) / 2, (y + at.y) / 2, ship);
    if (between && ([3, 11, 15].includes(between.k) || (ship !== me && doorClosed(between)))) continue;
    best = p;
    dist = d;
  }
  return best && embark(ship, best, { x: best.x * 20, y: best.y * 20 });
}
function syncBoarder() {
  const p = away;
  if (p?.type !== 'deck') return;
  const s = p.target,
    { x, y } = p.local;
  Object.assign(p, point(s, x, y));
  if (!s.alive || !passable(s, underfoot(x, y, s))) enterWater(p);
}
function walkEnemy(p, dt) {
  const s = p.target;
  syncBoarder();
  if (away !== p) return;
  const x = +keys.has('d') - keys.has('a'),
    y = +keys.has('s') - keys.has('w');
  const v = dt * V * 1.35,
    motion = point({ x: 0, y: 0, a: heading() - s.a }, x * v, y * v);
  moveCrew(p.local, motion.x, motion.y, s);
  sailor.walking = !!(x || y);
  if (sailor.walking) {
    sailor.a = heading() - me.a + atan2(x, -y);
    sailor.step += dt * 16;
  }
  syncBoarder();
}
function swim(p, dt) {
  if (p.dead) {
    if (clock >= p.dead) {
      keys.clear();
      board();
      sound('respawn', me);
    }
    return;
  }
  const x = +keys.has('d') - keys.has('a'),
    y = +keys.has('s') - keys.has('w');
  const tile = terrainAt(p.x, p.y),
    speed = dt * V * (tile === 3 ? 0.8 : tile ? 1 : 0.4);
  const local = deckLocal(p),
    prev = p.local || local;
  const motion = point({ x: 0, y: 0, a: heading() - me.a }, x * speed, y * speed);
  moveCrew(prev, local.x - prev.x + motion.x, local.y - prev.y + motion.y);
  p.local = prev;
  const next = point(me, prev.x, prev.y);
  p.x = min(world.w - 5, max(5, next.x));
  p.y = min(world.h - 5, max(5, next.y));
  p.walking = sailor.walking = !!(x || y);
  p.ashore = [1, 2, 4, 5].includes(terrainAt(p.x, p.y));
  if (x || y) sailor.a = heading() - me.a + atan2(x, -y);
  const dx = p.x - me.x,
    dy = p.y - me.y,
    u = dx * cos(me.a) + dy * sin(me.a),
    v = dy * cos(me.a) - dx * sin(me.a);
  const landing = underfoot(u, v);
  if (embark(me, landing, prev)) return;
  for (const s of ships) {
    if (s === me || !s.alive || hypot(p.x - s.x, p.y - s.y) > s.radius + 20) continue;
    const at = deckLocal(p, s),
      from = deckLocal({ x: p.prevX ?? p.x, y: p.prevY ?? p.y }, priorPose(s));
    moveCrew(from, at.x - from.x, at.y - from.y, s);
    Object.assign(p, point(s, from.x, from.y));
    p.local = deckLocal(p);
    if (embark(s, underfoot(from.x, from.y, s), from)) return;
  }
  if (p.ashore) {
    p.pack = [];
    shark = null;
    return;
  }
  p.stroke -= dt;
  if (p.stroke <= 0) {
    p.stroke = p.walking ? 5 / 30 : 0.5;
    foam.push({ x: p.x, y: p.y, vx: -x * 19, vy: -y * 19, age: 0, ttl: 1.32, w: 28 });
    if (p.walking && round(clock * 30) % 2 === 0) sound('splash', p, 0.13);
  }
  hunt(p, dt);
}

function resetCrew() {
  resetDeckTools();
  away = null;
  shark = null;
  sailor = { x: 0, y: -20, step: 0, cool: 0, a: 0 };
  helm = false;
  armed = false;
  aimX = null;
  aimY = 0;
  kick = 0;
}
const stationsByKind = {
  7: 'Take the helm',
  8: 'Harpoon',
  13: 'Heavy MG',
  22: 'Flak',
  12: 'Uncouple',
  0: 'Shipyard',
};
function nearbyStation() {
  if (away || helm || sailor.mount || !me.alive) return null;
  let best = null,
    score = Infinity;
  for (const p of me.parts) {
    const action = stationsByKind[p.k];
    if (!action) continue;
    const dx = p.x * 20 - sailor.x,
      dy = p.y * 20 - sailor.y,
      d = hypot(dx, dy);
    if (d > 6 * unit) continue;
    const priority = d + (p.k === 0 ? 20 : 0);
    if (priority < score) {
      score = priority;
      best = p;
    }
  }
  return best;
}
let lastAction = '';
function interactionLabel() {
  const target = nearbyStation();
  const title =
    away?.type === 'swim'
      ? 'Board'
      : helm
        ? 'Deck'
        : sailor.mount
          ? 'Leave'
          : target
            ? stationsByKind[target.k]
            : deckWork.mode !== 'pistol'
              ? 'Pistol'
              : 'Interact';
  const button = $('helm');
  if (lastAction !== title) {
    lastAction = title;
    button.innerHTML = (helm || target?.k === 7 ? wheel : '') + title + ' <kbd>E</kbd>';
    button.classList.toggle('active', !!target && !helm);
  }
  return target;
}
function mountStation(part) {
  fire = heavy = false;
  keys.clear();
  selectDeckTool('pistol');
  sailor.mount = part;
  sailor.walking = false;
  sailor.x = sailor.prevX = part.x * 20;
  sailor.y = sailor.prevY = part.y * 20;
  sound('place', me, 0.45, 1.36);
  message(stationsByKind[part.k] + ' · E to leave');
  icons();
}
function dismount() {
  sailor.mount = null;
  fire = heavy = false;
  keys.clear();
  icons();
  message('On deck');
}
function interact() {
  if (away?.type === 'swim' && !away.dead && !showMap && !endAt) {
    for (const s of ships)
      if (s.alive && hypot(away.x - s.x, away.y - s.y) < s.radius + 40 && climb(s, deckLocal(away, s)))
        return;
    return message('Move closer to a clear edge');
  }
  const wasDock = mode === 'dock';
  if (wasDock) leaveDock();
  if (mode !== 'battle' || endAt || !crewAlive(me) || showMap || away) return;
  if (helm) return toggleHelm();
  if (sailor.mount) return dismount();
  const part = nearbyStation();
  if (part) {
    if (part.k === 7) return toggleHelm(part);
    if (part.k === 12) return decouple(part);
    if (!part.k) {
      if (!wasDock) inventoryKey();
      return;
    }
    return mountStation(part);
  }
  if (deckWork.mode !== 'pistol') {
    selectDeckTool('pistol');
    return message('Pistol · Right-click to fire');
  }
  const tile = underfoot(sailor.x, sailor.y);
  if (tile && [4, 6, 16, 17, 23].includes(tile.k)) return message('Fixed weapon · Fire from the helm');
  message('Move closer to the helm, a turret, the harpoon, or the Nexus');
}
function weaponHelp(k) {
  if ([12, 25, 15, 3].includes(k))
    return 'Coupling → engine → bomb at the tip. R rotates the engine. C releases and launches the module.';
  if (k === 13 || k === 22)
    return 'Turret · Move closer and press E. Aim with the mouse and left-click to fire.';
  if (k === 8) return 'Harpoon · E to operate, click to fire, and F to reel in.';
  if (k === 6)
    return 'Fixed cannon · Press E to take the helm, aim along the barrel, and right-click to fire.';
  if ([4, 16, 17, 23].includes(k))
    return 'Fixed weapon · Press E to take the helm, aim along the barrel, and left-click to fire.';
  if (k === 21) return 'Automatic defense · Keep its line of fire clear.';
  return '';
}
function toggleHelm(chosen = null) {
  if (mode !== 'battle' || !crewAlive(me) || endAt) return;
  if (away) return message('Return to your deck');
  const seat = chosen || me.seat;
  if (!helm && !seat) return message('Press B to install a helm');
  if (!helm) {
    if (me.seat !== seat) {
      me.selectedSeat = seat;
      me.geometry = null;
      layout(me);
    }
    selectDeckTool('pistol');
    keys.clear();
  }
  sailor.mount = null;
  helm = !helm;
  fire = heavy = false;
  icons();
  sound('place', me, 0.45, 1.36);
  if (helm) {
    sailor.x = sailor.prevX = seat.x * 20;
    sailor.y = sailor.prevY = seat.y * 20;
    sailor.walking = false;
  }
  message(
    helm
      ? 'At the helm · W/S for thrust · A/D to turn · Space to fire'
      : 'On deck · WASD to move · Right-click to fire',
  );
}
function build() {
  if (mode === 'dock') {
    leaveDock();
    return;
  }
  if (mode !== 'battle' || away || endAt || !crewAlive(me)) return;
  if (me.parts.some((p) => p.critical || p.pulseAt)) return message('Wait for the blast to finish');
  if (me.parts.some((p) => p.fuse)) return message('Bomb armed · Wait for it to explode');
  if (me.critical) return message('The core is critically damaged.');
  if (helm) toggleHelm();
  sailor.mount = null;
  buildPreview = null;
  plan = me.parts;
  panX = panY = 0;
  dockZoom = 1;
  screen('dock');
  if (!me.seat) choose(7);
  else if (!me.motors?.length) choose(3);
}
function leaveDock() {
  if (mode !== 'dock') return;
  screen('battle');
  icons();
}
$('build').onclick = inventoryKey;
$('helm').onclick = interact;
// Human.cfg: circle of radius 2.5 KAG units in the ship's local frame.
function deckLocal(q, ship = me) {
  const x = q.x - ship.x,
    y = q.y - ship.y,
    c = cos(ship.a),
    s = sin(ship.a);
  return { x: x * c + y * s, y: y * c - x * s };
}
function underfoot(x, y, ship = me) {
  const i = round(x / 20),
    j = round(y / 20);
  return ship.parts.find((t) => t.x === i && t.y === j);
}
function wallOverlap(x, y, i, j) {
  const dx = max(0, Math.abs(x - i * 20) - 10),
    dy = max(0, Math.abs(y - j * 20) - 10);
  return dx * dx + dy * dy < crewRadius * crewRadius - 1e-7;
}
function blocksCrewPlacement(k, cell) {
  return isHull({ k }) && !away && wallOverlap(sailor.x, sailor.y, cell.x, cell.y);
}
function slideAxis(pos, delta, axis, ship) {
  if (!delta) return;
  const cross = axis === 'x' ? 'y' : 'x',
    dir = Math.sign(delta);
  let end = pos[axis] + delta;
  for (const t of ship.parts) {
    if (!isHull(t) && !(ship !== me && doorClosed(t))) continue;
    const offset = max(0, Math.abs(pos[cross] - t[cross] * 20) - 10);
    if (offset >= crewRadius) continue;
    const center = t[axis] * 20;
    if ((center - pos[axis]) * dir <= 0) continue;
    const edge = center - dir * (10 + Math.sqrt(crewRadius ** 2 - offset ** 2));
    if ((end - edge) * dir <= 0) continue;
    if (t.k === 9) {
      // A plank permits passage along its arrow. Do not trap a crossing player.
      if (
        wallOverlap(pos.x, pos.y, t.x, t.y) ||
        !plankStops(t, axis === 'x' ? delta : 0, axis === 'y' ? delta : 0)
      )
        continue;
    }
    end = dir > 0 ? min(end, max(pos[axis], edge)) : max(end, min(pos[axis], edge));
  }
  pos[axis] = end;
}
function moveCrew(pos, dx, dy, ship = me) {
  const steps = max(1, Math.ceil(max(Math.abs(dx), Math.abs(dy)) / crewRadius));
  for (let i = 0; i < steps; i++) {
    slideAxis(pos, dx / steps, 'x', ship);
    slideAxis(pos, dy / steps, 'y', ship);
  }
}
function walk(dt) {
  const p = sailor;
  for (const s of ships)
    for (const door of s.parts)
      if (door.k === 14) {
        const pos = point(s, door.x * 20, door.y * 20),
          crew = crewPoint(s);
        door.open =
          (crewAlive(s) && hypot(pos.x - crew.x, pos.y - crew.y) < 21) ||
          !!s.hands?.some((h) => h.health && hypot(h.x - door.x * 20, h.y - door.y * 20) < 21);
      }
  if (away) {
    p.cool -= dt;
    kick = max(0, kick - dt * 9);
    travel(dt);
    awayCrewActions();
    return;
  }
  if (!underfoot(p.x, p.y) && !helm) {
    enterWater(point(me, p.x, p.y));
    return;
  }
  p.cool -= dt;
  kick = max(0, kick - dt * 9);
  if (helm) return;
  const x = +keys.has('d') - keys.has('a'),
    y = +keys.has('s') - keys.has('w'),
    v = dt * V * 1.35;
  p.walking = !!(x || y);
  if (p.mount) {
    const mount = p.mount;
    if (!me.parts.includes(mount)) {
      p.mount = null;
      fire = heavy = false;
    } else {
      p.a = mount.turretAngle = aimX === null ? (mount.rot * PI) / 2 : localAim();
      if (mount.k === 13 && (fire || keys.has(' '))) shoot(me, false, mount);
      if (!dt && mount.k === 22 && fire) auxiliary(me, mount);
      if (mount.k === 8) {
        if (heavy) {
          releaseHarpoon();
          heavy = false;
        } else if (fire || keys.has(' ')) {
          fire = false;
          keys.delete(' ');
          grapple();
        }
      }
      return;
    }
  }
  const beforeX = p.x,
    beforeY = p.y;
  const motion = point({ x: 0, y: 0, a: heading() - me.a }, x * v, y * v);
  moveCrew(p, motion.x, motion.y);
  p.walking = p.x !== beforeX || p.y !== beforeY;
  if (!underfoot(p.x, p.y)) {
    enterWater(point(me, p.x, p.y));
    return;
  }
  if (p.walking) {
    const prev = Math.floor(p.step / PI);
    p.step += dt * 16;
    if (prev !== Math.floor(p.step / PI)) sound('step', me, 0.24);
  } else p.step *= Math.exp(-dt * 17);
  p.a = p.walking && !heavy && !fire ? heading() - me.a + atan2(x, -y) : aimX === null ? 0 : localAim();
  crewActions(
    me,
    me.a + p.a,
    fire && !touch && !deckToolUsesPrimary(),
    !deckToolUsesSecondary() && (heavy || keys.has(' ') || (touch && fire)),
  );
}
const ink = '#201a29',
  brass = '#ffbd49',
  cream = '#fff0a3';
function rect(x, y, w, h, c) {
  rectangle(ctx, x, y, w, h, c);
}
function disc(x, y, r, c) {
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, PI * 2);
  ctx.fill();
}
function ring(x, y, r, c, w = 1) {
  ctx.strokeStyle = c;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, PI * 2);
  ctx.stroke();
}
function line(x, y, a, b, c, w = 1) {
  ctx.strokeStyle = c;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(a, b);
  ctx.stroke();
}
let endAt = 0,
  enginePhase = 0,
  foam = [],
  wrecks = [],
  rings = [],
  sparks = [];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
function spray(p, r = 17) {
  rings.push({ x: p.x, y: p.y, r, t: 0 });
  scatter(p, 10, '#b3f6ff', 90);
}
function blast(p, big = false) {
  effect('GenericBlast1', p, 48, big ? 195 : 56, 27, 42);
  const count = big ? 55 : 13;
  for (let i = 0; i < count; i++) {
    const a = random() * PI * 2,
      v = (65 + random() * 125) * (big ? 1.65 : 1);
    sparks.push({
      x: p.x,
      y: p.y,
      vx: cos(a) * v,
      vy: sin(a) * v,
      age: 0,
      ttl: 0.13 + random() * (big ? 0.5 : 0.2),
      w: 1 + random() * 3,
    });
  }
  spray(p, big ? 83 : 27);
}
function decouple(single) {
  const removed = me.parts.filter((p) => (single ? p === single : p.k === 12));
  if (!removed.length) return;
  const remaining = me.parts.filter((p) => !removed.includes(p));
  const kept = connected(remaining),
    attached = new Set(kept);
  const off = remaining.filter((p) => !attached.has(p));
  me.parts = kept;
  layout(me);
  if (sailor.mount && !attached.has(sailor.mount)) dismount();
  if (helm && !me.seat) toggleHelm();
  fracture(me, off, false, true);
  sound('metal', me, 0.7);
  message(off.length ? 'Module released · ' + off.length + ' parts' : 'Coupling removed');
}
function launchModule(b, s) {
  b.owner = s;
  b.omega = s.omega;
  b.alive = true;
  b.ttl = 25;
  layout(b);
  for (const p of b.motors) {
    p.power = -1.05 * motorScale(p);
  }
  armed = true;
}
function moduleStep(b, dt) {
  const pivot = point(b, b.pivot.x * 20, b.pivot.y * 20);
  for (const p of b.motors) {
    const { factor, torque } = p.motor,
      a = b.a + (p.rot * PI) / 2;
    const force = (0.9 * p.power * factor * V * thrustGain()) / (b.mass + 0.01);
    b.vx -= sin(a) * force;
    b.vy += cos(a) * force;
    b.omega += (p.power * torque) / (b.mass + 0.01);
    if (round(clock * hz) % 3 === 0)
      foam.push({ ...point(b, p.x * 20, p.y * 20), vx: 0, vy: 0, age: 0, ttl: 0.55, w: 20 });
  }
  const steps = max(1, Math.ceil((hypot(b.vx, b.vy) * dt + b.radius * Math.abs(b.omega * deg)) / 7));
  for (let i = 0; i < steps; i++) {
    remember(b);
    b.a += (b.omega * deg) / steps;
    const q = point(b, b.pivot.x * 20, b.pivot.y * 20);
    pivot.x += (b.vx * dt) / steps;
    pivot.y += (b.vy * dt) / steps;
    b.x += pivot.x - q.x;
    b.y += pivot.y - q.y;
    // The actual contact block determines the result, including bomb and ram hits.
    for (const p of b.parts) {
      const at = point(b, p.x * 20, p.y * 20);
      if (at.x >= 0 && at.y >= 0 && at.x < world.w && at.y < world.h && terrainAt(at.x, at.y) !== 4) continue;
      damageDebris(b, p, p.k === 10 ? 999 : 1);
      if (!b.parts.length) return false;
      b.x = b.prevX;
      b.y = b.prevY;
      b.a = b.prevA;
      b.vx *= -0.4;
      b.vy *= -0.4;
      if (!b.motors.length) b.owner = null;
      return true;
    }
    b.steer = b.omega * deg * hz;
    for (const s of ships) {
      if (!s.alive || s === b.owner) continue;
      const before = b.parts,
        bx = b.x,
        by = b.y;
      collide(s, b, true);
      if (!b.parts.length) return false;
      if (!b.motors.length) {
        b.owner = null;
        b.spin = b.steer;
        return true;
      }
      if (before !== b.parts || b.x !== bx || b.y !== by) return true;
    }
  }
  b.vx *= 0.96;
  b.vy *= 0.96;
  b.omega *= 0.96;
  return true;
}
function fracture(s, loose, dead, launch = false) {
  const pending = new Set(loose);
  while (pending.size) {
    const chunk = [pending.values().next().value];
    pending.delete(chunk[0]);
    for (const p of chunk)
      for (const b of pending)
        if (Math.abs(p.x - b.x) + Math.abs(p.y - b.y) === 1 && (!dead || chunk.length < 4)) {
          chunk.push(b);
          pending.delete(b);
        }
    const x = chunk.reduce((n, b) => n + b.x, 0) / chunk.length,
      y = chunk.reduce((n, b) => n + b.y, 0) / chunk.length;
    const q = point(s, x * 20, y * 20),
      a = atan2(q.y - s.y, q.x - s.x),
      speed = dead ? 80 : launch ? 0 : 38;
    const debris = {
      ...q,
      a: s.a,
      vx: s.vx + cos(a) * speed,
      vy: s.vy + sin(a) * speed,
      spin: s.steer + (dead ? random() * 2 - 1 : 0),
      id: s.id,
      age: 0,
      parts: chunk.map((p) => ({ ...p, x: p.x - x, y: p.y - y })),
    };
    if (!dead && (!launch || !chunk.some((p) => p.k === 3 || p.k === 15))) {
      const center = point(s, (s.pivot?.x || 0) * 20, (s.pivot?.y || 0) * 20);
      debris.vx -= (q.y - center.y) * s.steer;
      debris.vy += (q.x - center.x) * s.steer;
      debris.spin += (random() - 0.5) * 1.8;
      debris.ttl = 45;
      layout(debris);
    }
    if (launch && chunk.some((p) => p.k === 3 || p.k === 15)) launchModule(debris, s);
    wrecks.push(debris);
  }
}
function effectsStep(dt) {
  enginePhase += dt * (2 + Math.abs(me.v) * 0.32);
  for (const group of [foam, wrecks, sparks]) {
    for (let i = group.length - 1; i >= 0; i--) {
      const b = group[i];
      b.age += dt;
      if (b.age > (b.ttl || 14)) {
        group.splice(i, 1);
        continue;
      }
      if (b.geometry && !b.owner) remember(b);
      if (b.owner) {
        if (!b.parts.length || !moduleStep(b, dt)) group.splice(i, 1);
        continue;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const drag = Math.exp(-dt * (b.spin === undefined ? 1.7 : 1.04));
      b.vx *= drag;
      b.vy *= drag;
      if (b.spin !== undefined) {
        b.a += b.spin * dt;
        b.spin *= drag;
        if (b.geometry) driftContact(b);
      }
    }
  }
  for (let i = rings.length - 1; i >= 0; i--) if ((rings[i].t += dt * 1.7) > 1) rings.splice(i, 1);
}
function surfaceFX() {
  for (const b of foam) {
    const f = b.age / b.ttl;
    stamp('water_splash', min(7, Math.floor(f * 8)), 16, 16, b.x, b.y, b.w);
  }
  for (const b of rings) stamp('water_whirl', min(7, Math.floor(b.t * 8)), 16, 16, b.x, b.y, b.r * 2);
  for (const b of wrecks) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.a);
    ctx.globalAlpha = b.owner ? 1 : 0.87 * min(1, ((b.ttl || 14) - b.age) / 4);
    for (const p of b.parts) {
      if (p.spent) continue;
      ctx.save();
      ctx.translate(p.x * 20, p.y * 20);
      sprite(p.k, colors[b.id], b.built ? p.h / hp[p.k] : 0.43, p, b.id);
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
function fireFX() {
  for (const s of ships)
    for (const p of s.parts)
      if (p.beam?.until > clock) {
        const q = point(s, p.x * 20, p.y * 20),
          b = p.beam.q;
        line(q.x, q.y, b.x, b.y, p.k === 16 ? '#ff8b38' : '#4fffee', 4);
        line(q.x, q.y, b.x, b.y, 'white', 1);
      }
  for (const b of sparks) {
    const f = b.age / b.ttl;
    ctx.globalAlpha = 1 - f;
    line(b.x, b.y, b.x - b.vx * 0.038, b.y - b.vy * 0.038, f < 0.25 ? '#fffbd1' : '#ff942c', b.w);
  }
  ctx.globalAlpha = 1;
  for (const q of shots) {
    if (q.rocket || q.flak) {
      ctx.save();
      ctx.translate(q.x, q.y);
      ctx.rotate(q.a);
      if (q.rocket) stamp('Rocket', Math.floor(clock * 15) % 6, 16, 16, 0, 0, 40);
      else stamp('FlakBullet', 0, 5, 3, 0, 0, 12.5);
      ctx.restore();
      continue;
    }
    const len = q.pistol ? 0.026 : q.cannon ? 0.024 : 0.073;
    const x = q.x - q.vx * len,
      y = q.y - q.vy * len,
      g = ctx.createLinearGradient(x, y, q.x, q.y);
    g.addColorStop(0, '#fff8cd00');
    g.addColorStop(1, '#fffae5');
    line(x, y, q.x, q.y, g, q.pistol ? 1.3 : 2);
    if (q.cannon) stamp('Cannonball', 0, 4, 4, q.x, q.y, 10);
    else rect(q.x - 1.6, q.y - 1.6, 3.2, 3.2, ink);
  }
}
// KAG ticks at 30 Hz. Its 8-unit tile occupies 20 world units here.
const hz = 30,
  unit = 20 / 8,
  V = hz * unit,
  deg = PI / 180,
  crewRadius = 2.5 * unit;
function layout(s) {
  if (s.geometry === s.parts) return;
  s.geometry = s.parts;
  s.mass = 0;
  s.radius = 0;
  const n = s.parts.length;
  if (!n) return;
  let x = 0,
    y = 0;
  for (const p of s.parts) {
    s.mass += weights[p.k];
    x += p.x;
    y += p.y;
    s.radius = max(s.radius, hypot(p.x, p.y) * 20 + Math.SQRT2 * 10);
  }
  x /= n;
  y /= n;
  const distance = (p) => (x - p.x) ** 2 + (y - p.y) ** 2;
  s.pivot =
    (n === 2 ? s.parts.find((p) => p.k === 3 || p.k === 15) : null) ||
    s.parts.reduce((a, b) => (distance(a) <= distance(b) ? a : b));
  s.inertia = s.parts.reduce(
    (sum, p) => sum + weights[p.k] * (400 * ((p.x - s.pivot.x) ** 2 + (p.y - s.pivot.y) ** 2) + 400 / 6),
    0,
  );
  s.seat =
    s.selectedSeat && s.parts.includes(s.selectedSeat) ? s.selectedSeat : s.parts.find((p) => p.k === 7);
  s.seatAngle = ((s.seat?.rot || 0) * PI) / 2;
  s.activeMotors = 0;
  s.motors = s.parts.filter((p) => p.k === 3 || p.k === 15);
  const seatC = round(cos(s.seatAngle)),
    seatS = round(sin(s.seatAngle)),
    drag = max(0.2, 1.1 - 0.005 * n);
  for (const [index, p] of s.motors.entries()) {
    const dx = (p.x - s.pivot.x) * 8,
      dy = (p.y - s.pivot.y) * 8,
      d = hypot(dx, dy),
      nx = dx / (d || 1),
      ny = dy / (d || 1);
    const a = (p.rot * PI) / 2,
      mx = -round(sin(a)),
      my = round(cos(a));
    const alignment = n > 2 ? Math.abs(nx * mx + ny * my) : 1;
    const factor = (alignment + (35 - min(35, d)) * 0.0285) / 2;
    const torque = 0.9 * (1 - factor) * (1 - alignment) * drag * (my * nx - mx * ny);
    const side = mx * seatC + my * seatS,
      back = my * seatC - mx * seatS;
    const turn =
      torque < -0.05 || (side < -0.2 && torque < 0.05)
        ? 1
        : torque > 0.05 || (side > 0.2 && torque > -0.05)
          ? -1
          : 0;
    p.motor = { mx, my, factor, torque, side, back, turn, index };
  }
}
function stallMotor(s, p, ticks) {
  p.stallUntil = round(clock * hz) + min(255, Math.floor(ticks)) + 1;
  sound('stall', point(s, p.x * 20, p.y * 20), 1.25);
}
function hitMotor(s, p, amount) {
  const health = p.h / hp[p.k];
  if (round(clock * hz) < (p.stallUntil || 0) || health <= 0 || health >= 0.75) return;
  const factor = 1 / health + Math.sqrt(amount);
  if (factor * Math.floor(random() * 9) > 15) stallMotor(s, p, factor * 30);
}
function biteMotor(s, p, power) {
  const { mx, my } = p.motor,
    q = point(s, (p.x + mx) * 20, (p.y + my) * 20);
  for (const other of ships) {
    if (!other.alive || hypot(q.x - other.x, q.y - other.y) > other.radius + 8) continue;
    const dx = q.x - other.x,
      dy = q.y - other.y,
      c = cos(other.a),
      n = sin(other.a);
    const x = dx * c + dy * n,
      y = dy * c - dx * n;
    let hit = null,
      best = Infinity;
    for (const t of other.parts) {
      if (t === p) continue;
      const u = Math.abs(x - t.x * 20),
        v = Math.abs(y - t.y * 20);
      if (hypot(max(0, u - 10), max(0, v - 10)) > 7) continue;
      if (u * u + v * v < best) {
        best = u * u + v * v;
        hit = t;
      }
    }
    if (!hit) continue;

    const amount = max(0.5, Math.abs(power));
    hit.cutUntil = clock + 0.65;
    scatter(q, 7, '#ffc471', 85);
    spray(q, 9);
    if (hit.k === 10 && amount >= hit.h) hit.disabled = true;
    if (!hit.k || hit.k === 19 || hit.k === 20) damage(s, p, amount);
    else damage(other, hit, amount, s);
    sound('propellerHit', q, 0.8);
    return;
  }
}
// The classic preset keeps the mod's 30 Hz forces and damping.
// Fast propulsion changes thrust for both teams, not the simulation clock.
function thrustGain() {
  return world.fast ? 2.4 : 1;
}
const helmBothDirections = 2;
function helmAxis(forward, backward) {
  return forward ? (backward ? helmBothDirections : 1) : backward ? -1 : 0;
}
function throttlePower(back, throttle) {
  return !back || !throttle ? 0 : throttle === helmBothDirections || back * throttle > 0 ? -1.05 : 0.15;
}
function motorScale(p) {
  return p.k === 15 ? 2 : 1;
}
let previewHull;
function turnPower(group, input) {
  return group && input ? (input === helmBothDirections || input === group ? -1.05 : 0.15) : 0;
}
function buildPerformance() {
  if (!previewHull || previewHull.source !== plan) {
    previewHull = { parts: plan.map((p) => ({ ...p })) };
    layout(previewHull);
    previewHull.source = plan;
  }
  const s = previewHull;
  let forward = 0,
    left = 0,
    right = 0;
  for (const p of s.motors) {
    const gain = (p.motor.torque * motorScale(p) * 24 * hz) / (s.mass + 0.01);
    left += gain * turnPower(p.motor.turn, -1);
    right += gain * turnPower(p.motor.turn, 1);
    const { back, factor } = p.motor;
    forward -= back * throttlePower(back, 1) * factor * motorScale(p);
  }
  const cruise = (0.9 * forward * thrustGain() * hz * 24) / (s.mass + 0.01);
  return (
    'Mass ' +
    s.mass.toFixed(2) +
    '  ·  Engines ' +
    s.motors.length +
    '  ·  ' +
    (!s.seat ? 'No helm' : forward <= 0 ? 'No forward thrust' : '≈ ' + round(cruise) + ' kilorekts/h') +
    (s.seat ? ' · A ' + round(-left) + '°/s · D ' + round(right) + '°/s' : '')
  );
}
function propel(s, turn, throttle, strafe, occupied = true) {
  layout(s);
  const mass = s.mass + (s.carryMass || 0) + 0.01,
    tick = round(clock * hz),
    c = cos(s.a),
    n = sin(s.a);
  const pivot = point(s, s.pivot.x * 20, s.pivot.y * 20);
  const overdrive = round(Math.sqrt(s.mass) / 3);
  const strafers = { left: 0, right: 0 };
  s.activeMotors = 0;
  for (const p of s.motors) {
    if (!s.alive) return;
    if (s.motors[p.motor.index] !== p && !s.parts.includes(p)) continue;
    const { mx, my, torque, factor, side, back, turn: turnGroup, index } = p.motor;
    if (occupied) {
      let power = throttlePower(back, throttle);
      if (turn && turnGroup && !strafe) power = turnPower(turnGroup, turn);
      if (turn && strafe && !back) {
        const group = side < 0 ? 'right' : 'left';
        const active = turn === helmBothDirections || side * turn < 0;
        power = active ? -1.05 * (strafers[group]++ < overdrive ? 2 : 1) : 0.15;
      }
      p.commandPower = power;
      if (power) p.motorAt = tick;
    }
    const stalled = tick < (p.stallUntil || 0);
    const power = (p.power =
      stalled || tick - (p.motorAt ?? -751) > 750 ? 0 : (p.commandPower || 0) * motorScale(p));
    const phase = tick + index;
    if (stalled && phase % 3 === 0) effect('GenericSmoke1', point(s, p.x * 20, p.y * 20), 32, 24, 8, 24);
    if (!power) continue;
    s.activeMotors++;
    const push = (0.9 * power * factor * V * thrustGain()) / mass;
    const dx = mx * c - my * n,
      dy = my * c + mx * n;
    s.vx += push * dx;
    s.vy += push * dy;
    s.omega += (power * torque) / mass;
    if (phase % 15 === 0 && p.h / hp[p.k] < 0.25 && random() < 1 / 25)
      stallMotor(s, p, 30 + Math.floor(random() * 50));
    if (phase % 15 === 0) biteMotor(s, p, power);
    if (!s.alive) return;
    if (Math.abs(power) >= 1 && phase % 4 === 0) {
      const b = point(s, p.x * 20, p.y * 20),
        terrain = terrainAt(b.x, b.y);
      if (terrain === 0 || terrain === 3) {
        const vel = V * (0.8 + random() * 0.3),
          wake = Math.sign(-power);
        foam.push({
          x: b.x + dx * 15 * wake + random() * 10,
          y: b.y + dy * 15 * wake + random() * 10,
          vx: dx * vel * wake,
          vy: dy * vel * wake,
          age: 0,
          ttl: 1.33,
          w: 18 + random() * 20,
        });
      }
    }
  }
  if (!s.alive) return;
  s.a += s.omega * deg;
  const q = point(s, s.pivot.x * 20, s.pivot.y * 20);
  s.x += pivot.x - q.x + s.vx / hz;
  s.y += pivot.y - q.y + s.vy / hz;
  s.vx *= 0.96;
  s.vy *= 0.96;
  s.omega *= 0.96;
  ground(s);
  s.v = hypot(s.vx, s.vy);
  s.steer = s.omega * deg * hz;
}
function ground(s) {
  let sand = 0,
    shoal = 0,
    left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  const pivot = point(s, s.pivot.x * 20, s.pivot.y * 20),
    parts = s.parts;
  for (const p of parts) {
    if (!s.alive) break;
    if (s.parts !== parts && !s.parts.includes(p)) continue;
    const q = point(s, p.x * 20, p.y * 20),
      type = terrainAt(q.x, q.y);
    left = min(left, q.x);
    right = max(right, q.x);
    top = min(top, q.y);
    bottom = max(bottom, q.y);
    if (type === 4) {
      const dx = pivot.x - q.x,
        dy = pivot.y - q.y,
        d = hypot(dx, dy) || 1;
      s.vx = (V * dx) / d;
      s.vy = (V * dy) / d;
      if (p.k || world.vortex) damage(s, p, p.k === 10 ? 999 : 1);
    } else if (type === 1 || type === 2 || type === 5) sand++;
    else if (type === 3) shoal++;
  }
  const damping = 1 - (sand ? min(0.4, sand / s.mass) : min(0.08, shoal / (s.mass * 2)));
  s.vx *= damping;
  s.vy *= damping;
  s.omega *= damping;
  const margin = 10 * unit;
  const dx = left < margin ? margin - left : right > world.w - margin ? world.w - margin - right : 0;
  const dy = top < margin ? margin - top : bottom > world.h - margin ? world.h - margin - bottom : 0;
  if (dx) {
    s.x += dx;
    s.vx = Math.sign(dx) * 3 * V;
  }
  if (dy) {
    s.y += dy;
    s.vy = Math.sign(dy) * 3 * V;
  }
  if (dx || dy) for (const p of s.motors) p.power = p.commandPower = 0;
}
function priorPose(s) {
  return { x: s.prevX ?? s.x, y: s.prevY ?? s.y, a: s.prevA ?? s.a };
}
function collisionTiles(s, c, n, prior) {
  return s.parts.map((p) => ({
    p,
    x: s.x + 20 * (p.x * c - p.y * n),
    y: s.y + 20 * (p.x * n + p.y * c),
    start: prior ? point(prior, p.x * 20, p.y * 20) : null,
  }));
}
function enteringAxes(axes, x, y, dx, dy, limit) {
  let enter = 0,
    exit = 1,
    normal = null;
  for (const [nx, ny] of axes) {
    const pos = x * nx + y * ny,
      vel = dx * nx + dy * ny;
    if (Math.abs(vel) < 1e-8) {
      if (Math.abs(pos) >= limit - 1e-8) return null;
      continue;
    }
    const first = (-limit - pos) / vel,
      last = (limit - pos) / vel;
    const near = min(first, last),
      far = max(first, last);
    if (near >= enter) {
      enter = near;
      normal = { x: -Math.sign(vel) * nx, y: -Math.sign(vel) * ny };
    }
    exit = min(exit, far);
    if (enter > exit) return null;
  }
  return normal ? { ...normal, enter } : null;
}
function swimmerEntry(x, y, dx, dy) {
  const radius = 2.5 * unit,
    half = 10;
  if (hypot(max(0, Math.abs(x) - half), max(0, Math.abs(y) - half)) <= radius) return 0;
  let first = Infinity;
  for (const [u, v, du, dv] of [
    [x, y, dx, dy],
    [y, x, dy, dx],
  ]) {
    if (!du) continue;
    const f = (-Math.sign(du) * (half + radius) - u) / du;
    if (f >= 0 && f <= 1 && Math.abs(v + dv * f) <= half) first = min(first, f);
  }
  const speed2 = dx * dx + dy * dy;
  if (!speed2) return first;
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const cx = x - sx * half,
        cy = y - sy * half,
        along = cx * dx + cy * dy;
      const delta = along * along - speed2 * (cx * cx + cy * cy - radius * radius);
      if (delta < 0) continue;
      const f = (-along - Math.sqrt(delta)) / speed2;
      if (f >= 0 && f <= 1) first = min(first, f);
    }
  return first;
}
function runOver(s) {
  if (s === me || away?.type !== 'swim' || away.dead || away.ashore || clock - away.entered <= 4 / hz) return;
  const before = priorPose(s),
    dx = s.x - before.x,
    dy = s.y - before.y;
  const swimmerX = away.prevX ?? away.x,
    swimmerY = away.prevY ?? away.y;
  const speed = hypot(s.vx, s.vy),
    strokeX = away.x - swimmerX,
    strokeY = away.y - swimmerY;
  if (
    speed * speed <= 5 * V * V &&
    Math.abs(s.omega) <= 1.75 &&
    strokeX * strokeX + strokeY * strokeY <= 9 * unit * unit
  )
    return;
  if (
    Math.abs(away.x - s.x) > s.radius + Math.abs(dx) + Math.abs(strokeX) + 10 ||
    Math.abs(away.y - s.y) > s.radius + Math.abs(dy) + Math.abs(strokeY) + 10
  )
    return;
  const c = cos(s.a),
    n = sin(s.a);
  for (const p of s.parts) {
    if (p.k !== 2 && p.k !== 3 && p.k !== 9 && p.k !== 11 && p.k !== 15) continue;
    const start = point(before, p.x * 20, p.y * 20),
      end = point(s, p.x * 20, p.y * 20);
    const x = swimmerX - start.x,
      y = swimmerY - start.y;
    const relX = strokeX - (end.x - start.x),
      relY = strokeY - (end.y - start.y);
    const f = swimmerEntry(x * c + y * n, y * c - x * n, relX * c + relY * n, relY * c - relX * n);
    if (f > 1) continue;
    const hx = x + relX * f,
      hy = y + relY * f;
    if (!blocksPlank(p, s, hx, hy)) continue;
    const u = max(-10, min(10, hx * c + hy * n)),
      v = max(-10, min(10, hy * c - hx * n));
    const lead = speed ? (5 * unit) / speed : 0;
    if (hypot(u * c - v * n - s.vx * lead, u * n + v * c - s.vy * lead) >= 4.15 * unit) continue;
    away.rammed = true;
    if (!bite(away)) delete away.rammed;
    return;
  }
}
function blocksPlank(p, s, dx, dy) {
  const a = s.a + (p.rot * PI) / 2;
  return p.k !== 9 || dx * sin(a) - dy * cos(a) >= 0;
}
function applyRam(s, p, b, t) {
  if ((p.k !== 11 && p.k !== 15) || !s.alive || !b.alive || !s.parts.includes(p) || !b.parts.includes(t))
    return;
  if (p.k === 15) {
    damage(
      b,
      t,
      !t.k || t.k === 19 || t.k === 20 ? 0.5 : t.k === 3 ? 2.1 : t.k === 1 || t.k === 15 ? 999 : 1,
      s,
    );
    damage(s, p, 999);
    return;
  }
  if (t.k === 3 || t.k === 9) {
    damage(s, p, 2.2);
    damage(b, t, 999);
  } else if (t.k === 2 || t.k === 11) {
    damage(s, p, 999);
    damage(b, t, 999);
  } else if (t.k === 0 || t.k === 19 || t.k === 20 || isWeapon(t)) {
    damage(b, t, t.k === 0 || t.k === 19 || t.k === 20 ? 1 : p.h / 2, s);
    damage(s, p, 999);
  } else {
    damage(s, p, 1.1);
    damage(b, t, 999);
  }
}
// Block.as CollisionResponse. Both pushes use the pre-contact speeds.
function impactImpulse(s, b, hit, speed, sp, bp) {
  const { x, y, q, p, t } = hit,
    total = s.mass + b.mass + 0.01;
  const sv = hypot(s.vx, s.vy),
    bv = hypot(b.vx, b.vy);
  function push(ship, pivot, sign, magnitude) {
    const dx = pivot.x - q.x,
      dy = pivot.y - q.y,
      d = hypot(dx, dy);
    const clamp = (v) => max(-20 * V, min(20 * V, v));
    ship.vx = clamp(ship.vx + (d ? dx / d : sign * x) * magnitude);
    ship.vy = clamp(ship.vy + (d ? dy / d : sign * y) * magnitude);
    ship.v = hypot(ship.vx, ship.vy);
  }
  push(s, sp, 1, (2 * bv * b.mass) / total + 0.2 * V);
  push(b, bp, -1, (2 * sv * s.mass) / total + 0.2 * V);
  if (speed < 0.8 * V || clock < max(s.bump ?? -1, b.bump ?? -1)) return;
  s.bump = b.bump = clock + 0.24;
  sound('crack', q, 0.82);
  spray(q, 32);
  scatter(q, 14, '#dc9b58', speed * 0.6);
  // A glancing scrape carries less energy than a head-on strike.
  const stress = max(0, speed / V - 0.8) ** 2 * 0.56;
  for (const [ship, other, part] of [
    [s, b, p],
    [b, s, t],
  ]) {
    if (!ship.alive || !ship.parts.includes(part)) continue;
    const opposing = ship === s ? t : p;
    if (opposing.k === 3 && (!part.k || part.k === 19 || part.k === 20)) continue;
    const amount = (stress * 2 * other.mass) / (ship.mass + other.mass);
    if (amount > 0.05) damage(ship, part, part.k ? amount : min(0.8, 0.2 * amount), other);
  }
}
function driftContact(b) {
  if (!b.parts.length || b.age < 0.25) return;
  b.alive = true;
  b.steer = b.spin;
  for (const s of ships) if (s.alive && b.alive) collide(s, b, true);
}
function damageDebris(b, p, amount) {
  p.h -= amount;
  if (p.h > 0) return;
  const q = point(b, p.x * 20, p.y * 20);
  if (p.k === 10 && !p.disabled && !p.spent) {
    p.spent = true;
    explosions.push({ ...q, owner: ships[b.id] });
  }
  b.parts = b.parts.filter((t) => t !== p);
  if (b.parts.length) {
    layout(b);
    if (b.owner && !b.motors.length) {
      b.owner = null;
      b.spin = b.steer || 0;
    }
  } else {
    b.alive = false;
    b.ttl = -1;
  }
  scatter(q, 10, '#dc9b58', 100);
}
function collide(s, b, loose = false) {
  layout(s);
  layout(b);
  const range = s.radius + b.radius,
    centerX = s.x - b.x,
    centerY = s.y - b.y;
  const prevS = loose ? s : priorPose(s),
    prevB = priorPose(b);
  const moveSX = s.x - prevS.x,
    moveSY = s.y - prevS.y,
    moveBX = b.x - prevB.x,
    moveBY = b.y - prevB.y;
  const sweep =
    hypot(moveSX - moveBX, moveSY - moveBY) +
      Math.abs(s.a - prevS.a) * s.radius +
      Math.abs(b.a - prevB.a) * b.radius >
    10;
  const travel = sweep ? hypot(moveSX - moveBX, moveSY - moveBY) : 0;
  if (centerX * centerX + centerY * centerY > (range + travel) ** 2) return;
  const c = cos(s.a),
    n = sin(s.a),
    bc = cos(b.a),
    bn = sin(b.a);
  const axes = [
    [c, n],
    [-n, c],
    [bc, bn],
    [-bn, bc],
  ];
  const limit = 10 * (1 + Math.abs(c * bc + n * bn) + Math.abs(n * bc - c * bn));
  const left = collisionTiles(s, c, n, sweep && prevS),
    right = collisionTiles(b, bc, bn, sweep && prevB);
  let depth = 0,
    hit,
    first,
    count = 0;
  const impacts = [],
    swept = [];
  for (const u of left)
    for (const v of right) {
      const dx = u.x - v.x,
        dy = u.y - v.y;
      if (sweep) {
        const oldX = u.start.x - v.start.x,
          oldY = u.start.y - v.start.y;
        const enter = enteringAxes(axes, oldX, oldY, dx - oldX, dy - oldY, limit);
        if (enter && (!first || enter.enter <= first.enter + 1e-7)) {
          const f = enter.enter,
            hx = oldX + (dx - oldX) * f,
            hy = oldY + (dy - oldY) * f;
          if (blocksPlank(u.p, s, -hx, -hy) && blocksPlank(v.p, b, hx, hy)) {
            const q = {
              x: (u.start.x + v.start.x + (u.x + v.x - u.start.x - v.start.x) * f) / 2,
              y: (u.start.y + v.start.y + (u.y + v.y - u.start.y - v.start.y) * f) / 2,
            };
            if (!first || f < first.enter - 1e-7) {
              first = null;
              swept.length = 0;
            }
            const candidate = { ...enter, p: u.p, t: v.p, q };
            swept.push(candidate);
            if (!first) first = candidate;
          }
        }
      }
      if (Math.abs(dx) >= 29 || Math.abs(dy) >= 29) continue;
      if (!blocksPlank(u.p, s, -dx, -dy) || !blocksPlank(v.p, b, dx, dy)) continue;
      const a = dx * c + dy * n,
        h = dy * c - dx * n,
        k = dx * bc + dy * bn,
        l = dy * bc - dx * bn;
      const axis = max(Math.abs(a), Math.abs(h), Math.abs(k), Math.abs(l)),
        d = limit - axis;
      if (d <= 0) continue;
      const p = u.p,
        t = v.p;
      if (
        p.k === 12 ||
        t.k === 12 ||
        p.k === 18 ||
        t.k === 18 ||
        p.k === 7 ||
        p.k === 10 ||
        p.k === 11 ||
        p.k === 15 ||
        t.k === 7 ||
        t.k === 10 ||
        t.k === 11 ||
        t.k === 15
      )
        impacts.push({ p, t, depth: d });
      if (p.k === 11 || p.k === 15 || t.k === 11 || t.k === 15 || d < depth - 1e-6) continue;
      depth = d;
      const [x, y] =
        axis === Math.abs(a)
          ? [c * Math.sign(a || 1), n * Math.sign(a || 1)]
          : axis === Math.abs(h)
            ? [-n * Math.sign(h || 1), c * Math.sign(h || 1)]
            : axis === Math.abs(k)
              ? [bc * Math.sign(k || 1), bn * Math.sign(k || 1)]
              : [-bn * Math.sign(l || 1), bc * Math.sign(l || 1)];
      const q = { x: (u.x + v.x) / 2, y: (u.y + v.y) / 2 };
      if (hit && Math.abs(d - hit.depth) < 1e-6) {
        if (x * hit.x + y * hit.y > 0.999) {
          count++;
          hit.q.x += (q.x - hit.q.x) / count;
          hit.q.y += (q.y - hit.q.y) / count;
          if (hypot(q.x - hit.q.x, q.y - hit.q.y) < hypot(hit.anchor.x - hit.q.x, hit.anchor.y - hit.q.y)) {
            hit.p = p;
            hit.t = t;
            hit.anchor = q;
          }
        }
        continue;
      }
      count = 1;
      hit = { x, y, p, t, q, depth: d, anchor: { ...q } };
    }
  if (first) {
    const fraction = max(0, first.enter - 1e-6);
    s.x = prevS.x + moveSX * fraction;
    s.y = prevS.y + moveSY * fraction;
    b.x = prevB.x + moveBX * fraction;
    b.y = prevB.y + moveBY * fraction;
    s.a = prevS.a + (s.a - prevS.a) * fraction;
    b.a = prevB.a + (b.a - prevB.a) * fraction;
    depth = 0;
    impacts.length = 0;
    let face = 0;
    hit = null;
    for (const entry of swept) {
      impacts.push(entry);
      if ([11, 15].includes(entry.p.k) || [11, 15].includes(entry.t.k)) continue;
      if (!hit) hit = { ...entry, q: { ...entry.q } };
      if (entry.x * hit.x + entry.y * hit.y > 0.999) {
        face++;
        hit.q.x += (entry.q.x - hit.q.x) / face;
        hit.q.y += (entry.q.y - hit.q.y) / face;
      }
    }
  }
  const impacted = new Set();
  for (const { p, t } of impacts.sort((a, b) => b.depth - a.depth)) {
    if (!s.alive || !b.alive) break;
    if (!s.parts.includes(p) || !b.parts.includes(t)) continue;
    if (p.k === 12 || t.k === 12 || p.k === 18 || t.k === 18) {
      if (p.k === 12 || p.k === 18) damage(s, p, 999);
      if (t.k === 12 || t.k === 18) damage(b, t, 999);
      continue;
    }
    if (p.k === 11 || p.k === 15 || t.k === 11 || t.k === 15) {
      if ((p.k === 11 || p.k === 15) && !impacted.has(p)) {
        applyRam(s, p, b, t);
        impacted.add(p);
      } else if ((t.k === 11 || t.k === 15) && !impacted.has(t)) {
        applyRam(b, t, s, p);
        impacted.add(t);
      }
    }
    if (s.alive && s.parts.includes(p) && (p.k === 7 || p.k === 10)) damage(s, p, 999);
    if (b.alive && b.parts.includes(t) && (t.k === 7 || t.k === 10)) damage(b, t, 999);
  }
  if (!hit || !s.alive || !b.alive || !s.parts.includes(hit.p) || !b.parts.includes(hit.t)) return;
  const { x, y, q } = hit,
    total = s.mass + b.mass + 0.01;

  const sp = point(s, s.pivot.x * 20, s.pivot.y * 20),
    bp = point(b, b.pivot.x * 20, b.pivot.y * 20);
  const contact = (ship, pivot) =>
    ship.vx * x + ship.vy * y + ship.steer * ((q.x - pivot.x) * y - (q.y - pivot.y) * x);
  const speed = contact(b, bp) - contact(s, sp);
  s.x += (x * depth * b.mass) / total;
  s.y += (y * depth * b.mass) / total;
  b.x -= (x * depth * s.mass) / total;
  b.y -= (y * depth * s.mass) / total;
  if (speed < 0) return;
  impactImpulse(s, b, hit, speed, sp, bp);
}
function point(s, x, y) {
  return { x: s.x + x * cos(s.a) - y * sin(s.a), y: s.y + x * sin(s.a) + y * cos(s.a) };
}
function splinters(ship, part, pos) {
  if (reduced || bits.length > 650) return;
  const metal = part.k === 3 || part.k === 15 || isWeapon(part);
  const colors = metal ? ['#c4cbd0', '#667883', '#344050'] : ['#e3a15c', '#985026', '#542f20'];
  for (let i = 0; i < 7; i++) {
    const a = random() * 2 * PI,
      speed = 35 + random() * 100;
    bits.push({
      x: pos.x,
      y: pos.y,
      vx: ship.vx * 0.6 + cos(a) * speed,
      vy: ship.vy * 0.6 + sin(a) * speed,
      size: 4 + random() * 7,
      color: colors[i % 3],
      life: 0.55 + random() * 0.42,
      angle: a,
      spin: random() * 16 - 8,
    });
  }
}
function scatter(p, n, color, speed = 95) {
  for (let i = 0; i < n; i++)
    bits.push({
      ...p,
      vx: (random() - 0.5) * speed,
      vy: (random() - 0.5) * speed,
      life: 0.25 + random() * 0.65,
      color,
      size: 1 + random() * 5,
    });
}
// Weapon timing and projectile speeds follow the 30 Hz Shiprekt scripts.
const weapons = {
  4: { ammo: 250, refill: 30, refillTicks: 360, speed: 25, life: 13, reach: 100, muzzle: 9 },
  6: { ammo: 10, refill: 1, refillTicks: 300, speed: 15, reach: 60, muzzle: 4, cooldown: 170 },
  21: { reach: 100 },
  22: { reach: 460 },
  23: { reach: 60 },
  13: { ammo: 125, refill: 30, refillTicks: 300, speed: 20, life: 19, reach: 80, muzzle: 14, cooldown: 4 },
};
function isWeapon(p) {
  return p.k === 4 || p.k === 6 || p.k === 8 || p.k === 13 || p.k === 16 || p.k === 17 || p.k >= 21;
}
function isHull(p) {
  return p.k === 2 || p.k === 3 || p.k === 9 || p.k === 11 || p.k === 15 || p.k === 21;
}
function plankStops(p, x, y) {
  const a = (p.rot * PI) / 2;
  return x * sin(a) - y * cos(a) <= 1e-10;
}
function doorClosed(p) {
  return p.k === 14 && !p.open;
}
function gunReady(p, tick) {
  if (p.hot || !p.ammo) return false;
  const pause = weapons[p.k].cooldown || 2.85;
  return p.lastShot === undefined || tick > p.lastShot + pause;
}
function guns(s) {
  const tick = round(clock * hz);
  for (const p of s.parts) {
    const spec = weapons[p.k];
    if (!spec || p.k >= 21) continue;
    if (p.k === 4 || p.k === 13) {
      p.heat = max(0, (p.heat || 0) - 0.08);
      if (p.hot && !p.heat) p.hot = false;
    }
    if (p.k === 6 && p.lastShot !== undefined && tick === p.lastShot + 155) {
      p.fired = undefined;
      sound('charge', point(s, p.x * 20, p.y * 20), 0.55);
    }
    if (tick % spec.refillTicks === 0 && (!p.ammo || gunReady(p, tick)))
      p.ammo = min(spec.ammo, p.ammo + spec.refill);
  }
}
function segmentBox(x, y, dx, dy) {
  let enter = 0,
    exit = 1;
  if (Math.abs(x) > 10 + Math.abs(dx) || Math.abs(y) > 10 + Math.abs(dy)) return Infinity;
  if (Math.abs(dx) > 1e-10) {
    const a = (x - 10) / dx,
      b = (x + 10) / dx;
    enter = max(enter, min(a, b));
    exit = min(exit, max(a, b));
  } else if (Math.abs(x) > 10) return Infinity;
  if (Math.abs(dy) > 1e-10) {
    const a = (y - 10) / dy,
      b = (y + 10) / dy;
    enter = max(enter, min(a, b));
    exit = min(exit, max(a, b));
  } else if (Math.abs(y) > 10) return Infinity;
  return enter <= exit ? enter : Infinity;
}
function gunBlocked(s, p, a, side) {
  const spec = weapons[p.k],
    dx = sin(a),
    dy = -cos(a),
    x = p.x * 20,
    y = p.y * 20;
  const start = (p.k >= 21 ? 5 : p.k === 6 ? 5 : p.k === 13 ? 11.8 : 9) * unit;
  const obstructs = (b, offset) =>
    Number.isFinite(
      segmentBox(
        b.x * 20 - x - dx * start - offset * cos(a),
        b.y * 20 - y - dy * start - offset * sin(a),
        dx * spec.reach * unit,
        dy * spec.reach * unit,
      ),
    );
  return s.parts.some((b) => {
    if (b === p) return false;
    const collides =
      (p.k === 23 && b.k === 14) ||
      isWeapon(b) ||
      (isHull(b) && (b.k !== 9 || (p.k === 4 && plankStops(b, dx, dy)))) ||
      (p.k === 4 && doorClosed(b));
    return collides && (p.k === 13 ? obstructs(b, -5) || obstructs(b, 5) : obstructs(b, side));
  });
}
function shoot(s, cannon = false, turret = null, crewAim = null) {
  const seatAngle = s.seatAngle ?? ((s.parts.find((p) => p.k === 7)?.rot || 0) * PI) / 2;
  const aim = crewAim ?? (s !== me || keys.has(' ') || aimX === null ? seatAngle : localAim());
  const kind = turret ? 13 : cannon ? 6 : 4,
    tick = round(clock * hz),
    spec = weapons[kind];
  const gunList = turret ? [turret] : s.parts.filter((p) => p.k === kind);
  if (cannon && tick <= (s.cannonTick ?? -Infinity) + 15) return;
  const automatic = s !== me || crewAim !== null || (turret && sailor.mount !== turret);
  const ready = gunList.filter(
    (p) =>
      gunReady(p, tick) &&
      !(automatic && p.heat > 4.35) &&
      (turret || cos((p.rot * PI) / 2 - aim) > cos(40 * deg)),
  );
  const cycle = s.cannonIndex || 0;
  let fired = false;
  for (const p of cannon && ready.length ? [ready[cycle % ready.length]] : ready) {
    const a = turret ? (p.turretAngle ?? (p.rot * PI) / 2) : (p.rot * PI) / 2;
    const side = cannon ? 0 : p.barrel ? 5 : -5;
    const blocked = gunBlocked(s, p, a, side);
    if (turret && blocked) {
      if (time > until) message('Line of fire blocked');
      continue;
    }
    p.lastShot = tick;
    if (cannon) {
      s.cannonTick = tick;
      s.cannonIndex = cycle + 1;
    }

    if (kind === 4) p.barrel = 1 - p.barrel;
    if (blocked) {
      if (s === me && time > until) message('Line of fire blocked');
      continue;
    }
    p.ammo--;
    if (!cannon) {
      p.heat = min(5.15, (p.heat || 0) + Math.sqrt((2.85 + (p.heat || 0)) * 1.1 * 0.08));
      if (p.heat >= 5.15) {
        p.hot = true;
        sound('stall', point(s, p.x * 20, p.y * 20), 0.6);
      }
    }
    p.fired = clock;
    if (turret) p.barrel = 1 - p.barrel;
    const muzzle = spec.muzzle * unit;
    const origin = point(
      s,
      p.x * 20 + sin(a) * muzzle + side * cos(a),
      p.y * 20 - cos(a) * muzzle + side * sin(a),
    );
    const speed = spec.speed * V,
      angle = s.a + a;
    const life = cannon ? 0.05 + ((0.9 + random() * 0.2) * 375) / 15 / 32 : spec.life / hz;
    shots.push({
      ...origin,
      owner: s,
      vx: sin(angle) * speed + (cannon ? s.vx : 0),
      vy: -cos(angle) * speed + (cannon ? s.vy : 0),
      life,
      cannon,
      mounted: !!turret,
      seen: [],
    });
    const flash = cannon ? point(s, p.x * 20 + sin(a) * 9 * unit, p.y * 20 - cos(a) * 9 * unit) : origin;
    effect('turret_muzzle_flash', flash, 16, 40, 8, 55, angle - PI / 2);
    if (!fired)
      sound(
        cannon ? 'cannon' : turret ? 'autoFire' : p.barrel ? 'burst' : 'burst2',
        origin,
        cannon ? 1 : 0.9,
      );
    fired = true;
  }
  if (fired) {
    armed = true;
    s.cool = 0.09;
  } else if (
    !gunList.length &&
    s === me &&
    time > until &&
    (cannon || !s.parts.some((t) => [16, 17, 23].includes(t.k)))
  )
    message(cannon ? 'Press B to install a cannon' : 'Press B to install a machine gun');
}
function shotDamage(q, p) {
  const weapon = isWeapon(p);
  if (q.cannon) {
    const factor = q.seen.length > 2 ? 0.15 : q.seen.length > 1 ? 0.35 : 1;
    return (
      factor *
      (p.k === 15 ? 2 : p.k === 3 ? 1.65 : p.k === 7 || p.k === 9 ? 1.5 : weapon ? 1.35 : !p.k ? 0.4 : 0.55)
    );
  }
  if (q.pistol)
    return p.k === 15
      ? 1.5
      : p.k === 19
        ? 0.4
        : p.k === 10
          ? 1.35
          : p.k === 14
            ? 0.7
            : p.k === 3
              ? 0.75
              : weapon || p.k === 7 || p.k === 9
                ? 0.4
                : 0.25;
  if (q.mounted)
    return p.k === 15
      ? 0.2
      : p.k === 19
        ? 0.1
        : p.k === 10
          ? 0.5
          : p.k === 3 || p.k === 9 || weapon
            ? 0.1
            : 0.02;
  return p.k === 15
    ? 0.15
    : p.k === 19
      ? 0.075
      : p.k === 10
        ? 0.3
        : p.k === 3
          ? 0.06
          : p.k === 9
            ? 0.07
            : weapon
              ? 0.075
              : 0.01;
}
function shotReward(q, s, p) {
  if (!q.owner || q.owner === s) return;
  const weapon = isWeapon(p),
    engine = p.k === 3 || p.k === 15,
    bomb = p.k === 10;
  const reward = q.cannon
    ? bomb || weapon
      ? 4
      : engine
        ? 3
        : !p.k || p.k === 19 || p.k === 20
          ? 6
          : 0
    : q.pistol
      ? bomb || engine
        ? 5
        : !p.k
          ? 10
          : weapon || p.k === 20
            ? 8
            : 0
      : q.mounted
        ? bomb || engine
          ? 2
          : weapon
            ? 1
            : 0
        : bomb || engine
          ? 1
          : 0;
  if (reward) {
    pay(q.owner, reward * (world.vortex ? 3 : 1));
    if (q.owner === me) sound('coin', me, 0.33);
  }
}
function hasCrewSeat(p) {
  return p.k === 7 || p.k === 8 || p.k === 13 || p.k === 22;
}
function impact(q, wet, land = false) {
  if (q.flak || q.rocket) {
    ordnanceHit(q);
    return;
  }
  q.life = 0;
  if (q.cannon) {
    for (const s of ships)
      if (s.alive) {
        for (const p of s.parts.slice())
          if (!hasCrewSeat(p)) {
            const z = point(s, p.x * 20, p.y * 20);
            if (hypot(q.x - z.x, q.y - z.y) <= 8 * unit)
              damage(s, p, s === q.owner && !p.k ? 0.125 : 0.25, q.owner);
          }
      }
  }
  if (wet) {
    spray(q);
    if (q.cannon) sound('cannonSplash', q, 0.55);
  } else if (land) {
    scatter(q, 8, '#ffde87', 90);
    sound(q.cannon ? 'metal' : 'ricochet', q, 0.62);
  }
}
function shoreHit(q, dt) {
  const dx = q.vx * dt,
    dy = q.vy * dt;
  let x = Math.floor(q.x / 20),
    y = Math.floor(q.y / 20),
    f = 0;
  const sx = Math.sign(dx),
    sy = Math.sign(dy),
    stepX = dx ? 20 / Math.abs(dx) : Infinity,
    stepY = dy ? 20 / Math.abs(dy) : Infinity;
  let fx = sx ? ((x + (sx > 0 ? 1 : 0)) * 20 - q.x) / dx : Infinity;
  let fy = sy ? ((y + (sy > 0 ? 1 : 0)) * 20 - q.y) / dy : Infinity;
  while (f <= 1) {
    if (terrainAt(x * 20 + 10, y * 20 + 10) === 4) return f;
    if (fx < fy) {
      f = fx;
      fx += stepX;
      x += sx;
    } else {
      f = fy;
      fy += stepY;
      y += sy;
    }
  }
  return Infinity;
}
function fly(q, dt) {
  if (q.rocket) guideRocket(q);
  let left = min(dt, q.life);
  q.life -= dt;
  for (let n = 0; n < 3 + ships.length && left > 0; n++) {
    const hit = sharkRay(
        q,
        left,
        q.flak || q.rocket ? ordnanceRay(q, left) : ordnanceRay(q, left, crewRay(q, left, firstHit(q, left))),
      ),
      shore = shoreHit(q, left),
      travel = left * min(1, hit?.f ?? 1, shore);
    q.x += q.vx * travel;
    q.y += q.vy * travel;
    left -= travel;
    if (shore <= 1 && shore <= (hit?.f ?? 1)) {
      impact(q, false, true);
      return;
    }
    if (!hit) break;
    if (hit.fish) {
      strikeShark(q, hit.fish);
      return;
    }
    if (q.flak || q.rocket) {
      ordnanceHit(q, hit);
      return;
    }
    if (hit.projectile) {
      damageProjectile(hit.projectile, q.mounted ? 0.5 : 0.35, hit.at);
      impact(q, false);
      return;
    }
    if (strikeCrew(q, hit)) {
      if (!q.cannon) {
        impact(q, false);
        return;
      }
      continue;
    }
    if (q.cannon) {
      q.seen.push(hit.p);
      q.vx *= 0.5;
      q.vy *= 0.5;
    }
    const amount = shotDamage(q, hit.p);
    shotReward(q, hit.s, hit.p);
    damage(hit.s, hit.p, amount, q.owner);
    scatter(q, q.cannon ? 7 : 3, '#ffde87', q.cannon ? 95 : 60);
    sound(q.cannon ? 'pierce' : 'ricochet', q, q.cannon ? 0.7 : 0.45);
    if (!q.cannon || q.seen.length >= 3) {
      impact(q, false);
      return;
    }
  }
  if (q.life <= 0) {
    const tile = terrainAt(q.x, q.y);
    impact(q, tile === 0 || tile === 3, tile !== 0 && tile !== 3);
  }
}
function damage(s, p, amount = 1, attacker = null) {
  if (s.spin !== undefined) return damageDebris(s, p, amount);
  if (attacker?.spin !== undefined) attacker = ships[attacker.id] === s ? null : ships[attacker.id];
  if (!s.alive || !p || !s.parts.includes(p) || (!p.k && s.critical && s.critical > clock + 1e-8)) return;
  const pos = point(s, p.x * 20, p.y * 20);
  if (amount > 0) {
    p.flash = clock + 0.075;
    p.lastDamage = clock;
    s.lastDamage = clock;
    if (p.k === 3 || p.k === 15) hitMotor(s, p, amount);
    if (p.k === 20 && p.critical > clock) return;
    if (!p.k && attacker && attacker !== s) {
      s.alertUntil = clock + 2;
      s.coreAttacker = attacker;
      s.coreAttackedAt = clock;
    }
  }
  p.h -= amount;
  if (p.h > 1e-6) return;
  if (p.k === 20 && !p.critical && !p.disabled) {
    p.critical = clock + 8;
    p.h = 0;
    blast(pos, true);
    return;
  }
  if (!p.k && !s.critical) {
    p.h = 0;
    s.critical = clock + 8;
    criticalStart(s);
    sound('boom', pos);
    blast(pos, true);
    if (s.coreAttacker?.alive && clock - s.coreAttackedAt < 15) bounty(s, s.coreAttacker);
    return;
  }
  const left = p.k ? connected(s.parts.filter((b) => b !== p)) : [];
  const kept = new Set(left),
    loose = s.parts.filter((b) => b !== p && !kept.has(b));
  for (const b of [p, ...loose.slice(0, 40)]) scatter(point(s, b.x * 20, b.y * 20), 12, '#71391b', 160);
  if (s.hands) s.rebuildAfter = clock + 7;
  fracture(s, loose, !left.length);
  s.parts = left;
  s.alive = left.length > 0;
  if (p.k === 10) detonate(s, p, attacker);
  else if (!p.k) {
    blast(pos, true);
    sound('boom', pos, 1.25);
  } else if (p.k !== 20 || !p.critical) {
    splinters(s, p, pos);
    spray(pos, 10);
    sound(p.k === 3 || p.k === 15 || isWeapon(p) ? 'metal' : 'crack', pos, 0.5);
  }
  if (s === me && s.alive && helm && !left.includes(s.seat)) {
    helm = false;
    fire = heavy = false;
    icons();
    message('Helm destroyed');
  }
  if (s === me && sailor.mount && !left.includes(sailor.mount)) dismount();
  if (s.alive) layout(s);
  else {
    hurtCrew(s, 1, null, 'core');
    if (s === me) {
      sailor.mount = null;
      away = shark = null;
      helm = fire = heavy = false;
      icons();
    }
    coreBlast(s);
  }
  if (!s.alive) message(fleet[s.id] + ' sank!');
}
const botMapFields = new WeakMap(),
  botShipRoutes = new WeakMap(),
  botTile = 20;
const botSteps = [
  [-1, 0, 10],
  [1, 0, 10],
  [0, -1, 10],
  [0, 1, 10],
  [-1, -1, 14],
  [1, -1, 14],
  [-1, 1, 14],
  [1, 1, 14],
];
function botField(map) {
  const cached = botMapFields.get(map);
  if (cached) return cached;
  const cols = map.mini.width,
    rows = map.cells.length / cols;
  const clearance = new Uint16Array(map.cells.length);
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const i = x + y * cols,
        k = map.cells[i];
      clearance[i] = k !== 0 && k !== 3 ? 0 : min(x + 1, y + 1, cols - x, rows - y) * 10;
    }
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const i = x + y * cols;
      if (x) clearance[i] = min(clearance[i], clearance[i - 1] + 10);
      if (!y) continue;
      clearance[i] = min(clearance[i], clearance[i - cols] + 10);
      if (x) clearance[i] = min(clearance[i], clearance[i - cols - 1] + 14);
      if (x + 1 < cols) clearance[i] = min(clearance[i], clearance[i - cols + 1] + 14);
    }
  for (let y = rows - 1; y >= 0; y--)
    for (let x = cols - 1; x >= 0; x--) {
      const i = x + y * cols;
      if (x + 1 < cols) clearance[i] = min(clearance[i], clearance[i + 1] + 10);
      if (y + 1 === rows) continue;
      clearance[i] = min(clearance[i], clearance[i + cols] + 10);
      if (x) clearance[i] = min(clearance[i], clearance[i + cols - 1] + 14);
      if (x + 1 < cols) clearance[i] = min(clearance[i], clearance[i + cols + 1] + 14);
    }
  const field = { cols, rows, clearance, cells: map.cells };
  botMapFields.set(map, field);
  return field;
}
function botCell(field, x, y) {
  const col = Math.floor(x / botTile),
    row = Math.floor(y / botTile);
  return col < 0 || row < 0 || col >= field.cols || row >= field.rows ? -1 : col + row * field.cols;
}
function botPoint(field, i) {
  return { x: ((i % field.cols) + 0.5) * botTile, y: (Math.floor(i / field.cols) + 0.5) * botTile };
}
function botWaterLine(field, x, y, goalX, goalY, minimum) {
  const dx = goalX - x,
    dy = goalY - y,
    steps = max(1, Math.ceil(hypot(dx, dy) / 8));
  let last = botCell(field, x, y);
  if (last < 0 || field.clearance[last] < minimum) return false;
  for (let step = 1; step <= steps; step++) {
    const index = botCell(field, x + (dx * step) / steps, y + (dy * step) / steps);
    if (index < 0 || field.clearance[index] < minimum) return false;
    if (
      index !== last &&
      index % field.cols !== last % field.cols &&
      Math.floor(index / field.cols) !== Math.floor(last / field.cols)
    ) {
      const col = index % field.cols,
        row = Math.floor(last / field.cols);
      if (
        field.clearance[col + row * field.cols] < minimum ||
        field.clearance[(last % field.cols) + Math.floor(index / field.cols) * field.cols] < minimum
      )
        return false;
    }
    last = index;
  }
  return true;
}
function botNearestWater(field, x, y, minimum, escape = false) {
  const col = max(0, min(field.cols - 1, Math.floor(x / botTile)));
  const row = max(0, min(field.rows - 1, Math.floor(y / botTile)));
  const source = col + row * field.cols;
  if (field.clearance[source] >= minimum) return source;
  let best = -1,
    score = Infinity;
  const reach = max(10, Math.ceil(minimum / 10) * 2);
  for (let dy = -reach; dy <= reach; dy++)
    for (let dx = -reach; dx <= reach; dx++) {
      const nx = col + dx,
        ny = row + dy,
        d = dx * dx + dy * dy;
      if (nx < 0 || ny < 0 || nx >= field.cols || ny >= field.rows || d >= score) continue;
      const i = nx + ny * field.cols;
      if (field.clearance[i] < minimum) continue;
      const q = botPoint(field, i);
      if (escape && field.clearance[source] > 0 && !botWaterLine(field, x, y, q.x, q.y, 1)) continue;
      best = i;
      score = d;
    }
  return best;
}
function botPathPush(heap, item) {
  let i = heap.length;
  heap.push(item);
  while (i) {
    const parent = (i - 1) >> 1;
    if (heap[parent].priority <= item.priority) break;
    heap[i] = heap[parent];
    i = parent;
  }
  heap[i] = item;
}
function botPathPop(heap) {
  const first = heap[0],
    last = heap.pop();
  if (!heap.length) return first;
  let i = 0;
  while (i * 2 + 1 < heap.length) {
    let child = i * 2 + 1;
    if (child + 1 < heap.length && heap[child + 1].priority < heap[child].priority) child++;
    if (heap[child].priority >= last.priority) break;
    heap[i] = heap[child];
    i = child;
  }
  heap[i] = last;
  return first;
}
function botFindPath(field, from, to, minimum) {
  const { cols, rows, clearance, cells } = field;
  const costs = new Uint32Array(cells.length),
    parents = new Int32Array(cells.length),
    heap = [];
  const goalX = to % cols,
    goalY = Math.floor(to / cols);
  const heuristic = (x, y) => {
    const dx = Math.abs(goalX - x),
      dy = Math.abs(goalY - y);
    return 10 * max(dx, dy) + 4 * min(dx, dy);
  };
  costs[from] = 1;
  botPathPush(heap, { id: from, cost: 1, priority: heuristic(from % cols, Math.floor(from / cols)) });
  let found = false;
  while (heap.length) {
    const { id, cost } = botPathPop(heap);
    if (cost !== costs[id]) continue;
    if (id === to) {
      found = true;
      break;
    }
    const x = id % cols,
      y = Math.floor(id / cols);
    for (const [dx, dy, length] of botSteps) {
      const nx = x + dx,
        ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const next = nx + ny * cols;
      if (clearance[next] < minimum) continue;
      if (dx && dy && (clearance[id + dx] < minimum || clearance[id + dy * cols] < minimum)) continue;
      const shoal = cells[next] === 3 ? 4 : 0,
        shore = clearance[next] < minimum + 10 ? 2 : 0;
      const nextCost = cost + length + shoal + shore;
      if (costs[next] && costs[next] <= nextCost) continue;
      costs[next] = nextCost;
      parents[next] = id;
      botPathPush(heap, { id: next, cost: nextCost, priority: nextCost + heuristic(nx, ny) });
    }
  }
  const path = [];
  if (!found) return path;
  for (let id = to; id !== from; id = parents[id]) path.push(botPoint(field, id));
  path.reverse();
  return path;
}
function botHeading(s, target) {
  const field = botField(world),
    minimum = max(20, Math.ceil(((s.radius || 40) + 65) / 2));
  const direct = atan2(target.x - s.x, s.y - target.y);
  let route = botShipRoutes.get(s);
  const reset = !route || route.field !== field || route.target !== target || route.minimum !== minimum;
  if (reset) {
    route = { field, target, minimum, checkAt: -Infinity, searchAt: -Infinity, path: [], index: 0 };
    botShipRoutes.set(s, route);
  }
  if (clock >= route.checkAt) {
    route.checkAt = clock + 0.18;
    route.clear = botWaterLine(field, s.x, s.y, target.x, target.y, minimum);
  }
  s.botNavigating = !route.clear;
  s.botRouteBlocked = false;
  s.botBraking = false;
  if (route.clear) {
    route.path = [];
    route.index = 0;
    route.searchAt = -Infinity;
    return direct;
  }
  const current = botCell(field, s.x, s.y);
  if (current < 0 || field.clearance[current] < minimum) {
    const safe = botNearestWater(field, s.x, s.y, minimum, true);
    if (safe >= 0) {
      const q = botPoint(field, safe);
      return atan2(q.x - s.x, s.y - q.y);
    }
    s.botRouteBlocked = true;
    return s.a + (s.seatAngle || 0);
  }
  if (
    clock >= route.searchAt &&
    (!route.path.length || hypot(target.x - route.goalX, target.y - route.goalY) > 100)
  ) {
    const to = botNearestWater(field, target.x, target.y, minimum);
    route.path = to >= 0 ? botFindPath(field, current, to, minimum) : [];
    route.index = 0;
    route.goalX = target.x;
    route.goalY = target.y;
    route.searchAt = clock + (route.path.length ? 0.75 : 2);
  }
  let waypoint = route.path[route.index];
  while (waypoint && hypot(waypoint.x - s.x, waypoint.y - s.y) < 13) waypoint = route.path[++route.index];
  if (waypoint) {
    for (let i = min(route.path.length - 1, route.index + 20); i > route.index; i--) {
      const q = route.path[i];
      if (botWaterLine(field, s.x, s.y, q.x, q.y, minimum)) {
        waypoint = q;
        route.index = i;
        break;
      }
    }
    if (botWaterLine(field, s.x, s.y, waypoint.x, waypoint.y, minimum)) {
      const heading = atan2(waypoint.x - s.x, s.y - waypoint.y),
        error = heading - s.a - (s.seatAngle || 0);
      s.botBraking =
        cos(error) < 0.92 ||
        (s.v > 30 && !botWaterLine(field, s.x, s.y, s.x + s.vx * 0.9, s.y + s.vy * 0.9, minimum));
      return heading;
    }
    route.path = [];
    route.index = 0;
  }
  s.botRouteBlocked = true;
  return s.a + (s.seatAngle || 0);
}
const botWorkRadius = 6;
const botGridSides = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const botCoreCover = [
  [0, -1],
  [-1, 0],
  [1, 0],
  [0, 1],
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
  [-1, -2],
  [1, -2],
  [-2, -1],
  [2, -1],
  [-2, 1],
  [2, 1],
  [-1, 2],
  [1, 2],
  [-3, -2],
  [3, -2],
  [-3, -1],
  [3, -1],
];

function botFrontier(s) {
  const used = new Set(s.parts.map((p) => p.x + ':' + p.y)),
    frontier = new Map();
  for (const p of s.parts)
    for (const [dx, dy] of botGridSides) {
      const x = p.x + dx,
        y = p.y + dy,
        key = x + ':' + y;
      if (max(Math.abs(x), Math.abs(y)) <= botWorkRadius && !used.has(key)) frontier.set(key, { x, y });
    }
  return [...frontier.values()];
}

function botLocationClear(s, { x, y }) {
  // Check the corners as well as the centre when the ship is rotated.
  for (const [dx, dy] of [
    [0, 0],
    [-8, -8],
    [-8, 8],
    [8, -8],
    [8, 8],
  ]) {
    const q = point(s, x * 20 + dx, y * 20 + dy);
    if (q.x < 0 || q.y < 0 || q.x >= world.w || q.y >= world.h || terrainAt(q.x, q.y) === 4) return false;
  }
  const q = point(s, x * 20, y * 20);
  if (overlapsFloat(q) || world.stations.some((p) => hypot(p.x - q.x, p.y - q.y) < 20)) return false;
  for (const other of ships) {
    if (
      other === s ||
      !other.alive ||
      hypot(other.x - q.x, other.y - q.y) > (other.radius ?? other.parts.length * 20) + 21
    )
      continue;
    if (
      other.parts.some((p) => {
        const pos = point(other, p.x * 20, p.y * 20);
        return hypot(pos.x - q.x, pos.y - q.y) < 20;
      })
    )
      return false;
  }
  return true;
}

function botMotorOutlet(p) {
  return { x: p.x - round(sin((p.rot * PI) / 2)), y: p.y + round(cos((p.rot * PI) / 2)) };
}

function botClearGunLanes(s, p) {
  const planned = { parts: [...s.parts, p] };
  const lanes = (gun) => (gun.k === 4 ? [-5, 5] : [0]);
  if (weapons[p.k] && lanes(p).some((lane) => gunBlocked(planned, p, (p.rot * PI) / 2, lane))) return false;
  return !s.parts.some(
    (gun) =>
      weapons[gun.k] &&
      lanes(gun).some(
        (lane) =>
          !gunBlocked(s, gun, (gun.rot * PI) / 2, lane) && gunBlocked(planned, gun, (gun.rot * PI) / 2, lane),
      ),
  );
}

function botMotorRoles(s) {
  return [
    s.motors.some((p) => p.motor.back > 0),
    s.motors.some((p) => p.motor.turn === 1),
    s.motors.some((p) => p.motor.turn === -1),
  ];
}

function botCanPlace(s, p, role) {
  if (s.noBuild?.has(p.x + ':' + p.y) || !botLocationClear(s, p)) return false;
  if (s === me && !away && wallOverlap(sailor.x, sailor.y, p.x, p.y)) return false;
  if (s.hands && isHull(p) && s.hands.some((h) => h.health && wallOverlap(h.x, h.y, p.x, p.y))) return false;
  if (s === me && away?.type === 'swim') return false;
  if (s.hands && !s.hands.some((h) => h.health && hypot(h.x - p.x * 20, h.y - p.y * 20) <= 32 * unit))
    return false;
  if (
    s.motors.some((motor) => {
      const outlet = botMotorOutlet(motor);
      return p.x === outlet.x && p.y === outlet.y;
    })
  )
    return false;
  if (p.k === 3 || p.k === 15) {
    const outlet = botMotorOutlet(p);
    if (!botLocationClear(s, outlet) || s.parts.some((q) => q.x === outlet.x && q.y === outlet.y))
      return false;
  }
  if (!botClearGunLanes(s, p)) return false;
  if ((!s.seat && p.k !== 7) || (!s.motors.length && role === undefined)) return true;
  const previous = botMotorRoles(s);
  const preview = { parts: [...s.parts, p].map((part) => ({ ...part })) };
  layout(preview);
  const next = botMotorRoles(preview);
  return previous.every((needed, index) => !needed || next[index]) && (role === undefined || next[role]);
}

function botPickPart(s, frontier, kind, rot, rank, role) {
  if ((!s.hands && restricted(kind)) || cost[kind] > s.wallet || (kind === 22 && teamFlakCount(s) >= 40))
    return null;
  const candidates = frontier
    .map((cell) => ({ ...cell, rank: rank(cell) }))
    .filter((cell) => Number.isFinite(cell.rank))
    .sort((a, b) => a.rank - b.rank);
  for (const { x, y } of candidates) {
    const p = tile(x, y, kind, rot);
    if (botCanPlace(s, p, role)) return p;
  }
  return null;
}

function botRepairChoice(s, core, essential) {
  const eligible = (p) => !p.critical && !p.fuse && p.h > 0 && p.h < hp[p.k] - 1e-6;
  if (eligible(core) && core.h / hp[0] < (essential ? 0.65 : 0.94) && s.wallet >= 10) return core;
  if (essential) return null;
  return (
    s.parts
      .filter(
        (p) =>
          p.k &&
          eligible(p) &&
          p.h / hp[p.k] < 0.72 &&
          (p.k === 7 ||
            p.k === 3 ||
            p.k === 15 ||
            p.k === 4 ||
            p.k === 6 ||
            Math.abs(p.x) + Math.abs(p.y) <= 4),
      )
      .sort((a, b) => a.h / hp[a.k] - b.h / hp[b.k])[0] ?? null
  );
}

// One engineer commits to a job. New hits invalidate the work before any gold is spent.
function repairAllowed(p) {
  return (
    !p.critical &&
    !p.fuse &&
    !p.pulseAt &&
    p.h > 0 &&
    p.h < hp[p.k] - 0.001 &&
    !(p.manualUntil > clock || p.cutUntil > clock || p.serviced > clock) &&
    clock - (p.lastDamage ?? -Infinity) >= (p.k ? 5 : 8)
  );
}
function botRepairPart(s, p, completing = false) {
  if (!repairAllowed(p)) return false;
  const price = p.k === 12 ? 1 : max(1, cost[p.k]);
  const heal = hp[p.k] * (p.k ? min(0.12, (5 + price * 0.04) / price) : 0.01);
  const progress = min(p.h, p.toolReclaim ?? p.h);
  const repaired = min(hp[p.k], progress + heal);
  const fee = repaired > p.h + 1e-6 ? (p.k ? Math.floor((5 + price * 0.04) * 0.5) : 10) : 0;
  if (fee > s.wallet) return false;
  if (s.hands && !completing) {
    if (s.repairJob) return false;
    const hand = workCrew(s, p, true);
    if (!hand) return false;
    s.repairJob = { hand, part: p, finish: hand.busy };
    return true;
  }
  p.serviced = clock + (p.k ? 1.5 : 4);
  p.toolReclaim = repaired;
  if (fee) {
    p.h = min(hp[p.k], p.h + heal);
    s.wallet -= fee;
  }
  const hit = point(s, p.x * 20, p.y * 20);
  sound('construct', hit, 0.25);
  scatter(hit, 3, '#a1ffd1', 35);
  return true;
}

function botBuildTick(s) {
  if (!s.alive || s.critical || (s.hands ? !s.hands.some((h) => h.health) : !crewAlive(s))) return;
  const tick = round(clock * hz);
  if (tick < (s.botBuildAt ?? 0)) return;
  s.botBuildAt = tick + (s.inCombat ? 135 : 23);
  const core = s.parts.find((p) => p.k === 0);
  if (!core || s.wallet <= 0) return;
  layout(s);
  const rot = s.seat?.rot ?? 0,
    angle = (rot * PI) / 2,
    c = round(cos(angle)),
    n = round(sin(angle));
  const side = (p) => (p.x - core.x) * c + (p.y - core.y) * n,
    rear = (p) => (p.y - core.y) * c - (p.x - core.x) * n;
  const [hasDrive, hasLeft, hasRight] = botMotorRoles(s);
  const gunReady = s.parts.some(
    (p) => p.k === 4 && p.rot === rot && (!gunBlocked(s, p, angle, -5) || !gunBlocked(s, p, angle, 5)),
  );
  const essential = !s.seat || !hasDrive;
  const damaged = s.hands ? null : botRepairChoice(s, core, essential);
  if (damaged === core && botRepairPart(s, core)) {
    s.botBuildAt = tick + 15;
    return;
  }
  // Candidate cells always share a side with the current ship.
  const frontier = botFrontier(s);
  const pick = (kind, rank, role) => botPickPart(s, frontier, kind, rot, rank, role);
  const engine = (lateral, role) =>
    pick(
      3,
      (p) => {
        if (lateral && Math.sign(side(p)) !== Math.sign(lateral)) return Infinity;
        return role === 1 || role === 2
          ? Math.abs(side(p) - Math.sign(lateral) * 3) + Math.abs(rear(p)) * 5
          : Math.abs(side(p) - lateral) * 3 + Math.abs(rear(p) - 3) * 2;
      },
      role,
    );
  const gun = (kind) =>
    pick(kind, (p) => (rear(p) < 0 ? Math.abs(side(p)) * 3 + Math.abs(rear(p) + 3) : Infinity));
  let added;
  // Keep the helm reachable from the center and put paired thrusters on the beam.
  if (!s.seat)
    added = pick(7, (p) => {
      const reachable = botGridSides.some(([x, y]) =>
        s.parts.some((q) => q.x === p.x + x && q.y === p.y + y && !isHull(q)),
      );
      return reachable ? Math.abs(side(p)) * 4 + Math.abs(rear(p) - 3) : Infinity;
    });
  else if (!hasDrive) added = engine(0, 0);
  else if (gunReady || s.wallet >= cost[3] + cost[4]) {
    if (!hasLeft) added = engine(-2, 1);
    if (!added && !hasRight) added = engine(2, 2);
  }
  if (!added && !essential && !gunReady) {
    added = gun(4);
    // Keep the first weapon affordable until warmup ends.
    if (!added) return;
  }
  if (!added && !essential && damaged && botRepairPart(s, damaged)) {
    s.botBuildAt = tick + 15;
    return;
  }
  // Use measured torque instead of counting propellers. A reversed outer pair
  // lets the bow swing without pushing a turning ship straight into the target.
  if (!added && !essential && s.hands && s.wallet >= cost[3] + 200) {
    const thrust = [0, 0];
    for (const m of s.motors) {
      const { turn, torque } = m.motor;
      if (turn) thrust[turn > 0 ? 1 : 0] += Math.abs(torque) * motorScale(m);
    }
    const weak = thrust[0] <= thrust[1] ? 0 : 1;
    if (thrust[weak] < 0.85 && s.motors.length < 9) {
      const sideWanted = weak === 0 ? -4 : 4;
      added = botPickPart(
        s,
        frontier,
        3,
        (rot + 2) % 4,
        (p) => (side(p) === sideWanted && rear(p) === 0 ? 0 : Infinity),
        weak === 0 ? 2 : 1,
      );
    }
  }
  if (!added && !essential && s.hands && s.wallet >= cost[6] + 200 && !s.parts.some((p) => p.k === 6))
    added = gun(6);
  if (!added && !essential && s.hands && s.wallet >= cost[13] + 200 && !s.parts.some((p) => p.k === 13))
    added = gun(13);
  if (!added && !essential && s.hands && s.wallet >= cost[3] + 200) {
    const drives = s.motors.filter((m) => m.motor.back > 0);
    if (drives.length < 7) {
      // Restore the missing twin before starting another pair.
      const lanes = [1, -1, 2, -2].filter((x) => !drives.some((m) => side(m) === x && rear(m) === 3));
      const paired = (x) => (lanes.includes(-x) ? 1 : 0);
      lanes.sort((a, b) => paired(a) - paired(b));
      for (const lane of lanes) {
        added = pick(3, (p) => (rear(p) === 3 && side(p) === lane ? 0 : Infinity));
        if (added) break;
      }
    }
  }
  if (!added && !essential) {
    const cover = (p) =>
      s.hands && Math.abs(side(p)) + Math.abs(rear(p)) < 3
        ? -1
        : botCoreCover.findIndex(([x, y]) => side(p) === x && rear(p) === y);
    const reserve = s.hands ? 200 : gunReady ? 45 : 125;
    if (s.wallet >= cost[2] + reserve)
      added = pick(2, (p) => {
        const i = cover(p);
        return i < 0 ? Infinity : i;
      });
    if (!added && !s.parts.some((p) => p.k === 6) && s.wallet >= cost[6] + reserve) added = gun(6);
    if (!added && s.hands && s.wallet >= cost[4] + reserve && s.parts.filter((p) => p.k === 4).length < 3)
      added = gun(4);
  }
  if (!added || !workCrew(s, added, false)) return;
  if (s.hands) added.byCrew = true;
  s.parts = [...s.parts, added];
  s.wallet -= cost[added.k];
  layout(s);
  sound('place', point(s, added.x * 20, added.y * 20), 0.55);
}
function drive(s, dt) {
  layout(s);
  let turn = 0,
    throttle = 0,
    firing = false;
  if (s === me) {
    if (helm) {
      turn = helmAxis(keys.has('d') || keys.has('arrowright'), keys.has('a') || keys.has('arrowleft'));
      throttle = helmAxis(keys.has('w') || keys.has('arrowup'), keys.has('s') || keys.has('arrowdown'));
      firing = fire || keys.has(' ');
    }
  } else {
    if (world.classic && !s.hands) botBuildTick(s);
    if (!armed && !s.critical) return;
    if (!crewAlive(s)) {
      propel(s, 0, 0, false, false);
      if (s.alive) {
        runOver(s);
        guns(s);
      }
      return;
    }
    if (!s.seat) {
      botCrewActions(s);
      guns(s);
      propel(s, 0, 0, false, false);
      if (s.alive) runOver(s);
      return;
    }
    const dist = (b) => hypot(s.x - b.x, s.y - b.y);
    const target = ships.filter((b) => b !== s && b.alive).sort((a, b) => dist(a) - dist(b))[0];
    if (!target) {
      propel(s, 0, 0, false, false);
      return;
    }
    const range = dist(target);
    const route = botHeading(s, target);
    const gun =
      s.parts.find((p) => p.k === 4 && p.ammo && !p.hot) || s.parts.find((p) => p.k === 6 && p.ammo);
    const lead = min(0.65, range / ((gun?.k === 6 ? 15 : 25) * V));
    const dx = target.x - s.x,
      dy = target.y - s.y;
    const intercept = atan2(
      dx + (target.vx - (gun?.k === 6 ? s.vx : 0)) * lead,
      -dy - (target.vy - (gun?.k === 6 ? s.vy : 0)) * lead,
    );
    const bearing = intercept - s.a - s.seatAngle;
    const closing = ((target.vx - s.vx) * dx + (target.vy - s.vy) * dy) / max(1, range);
    const predictedRange = range + closing * 0.85;
    // Commit to a brief change of angle after taking fire, then re-acquire.
    if (s.botNavigating || range > 530) s.evadeUntil = 0;
    else if (clock >= (s.tacticsAt || 0)) {
      s.tacticsAt = clock + 0.3;
      if (
        clock >= (s.evadeReady || 0) &&
        clock - s.lastDamage < 1.6 &&
        range > 225 &&
        (!gun || s.alertUntil > clock || s.rebuildAfter > clock)
      ) {
        const field = botField(world);
        const first = cos(target.a - intercept) > 0 ? 1 : -1;
        for (const side of [first, -first]) {
          const a = intercept + side * 1.1;
          if (
            !botWaterLine(
              field,
              s.x,
              s.y,
              s.x + sin(a) * 200,
              s.y - cos(a) * 200,
              Math.ceil((s.radius + 65) / 2),
            )
          )
            continue;
          s.evadeAngle = a;
          s.evadeUntil = clock + 2.6;
          s.evadeReady = clock + 11;
          break;
        }
      }
    }
    const evading = clock < s.evadeUntil;
    const desired = evading ? s.evadeAngle : !s.botNavigating && range < 650 ? intercept : route;
    const diff = desired - s.a - s.seatAngle;
    const angle = atan2(sin(diff), cos(diff));
    // Angular drag is 4% per tick. Counter-steer before the bow crosses the aim line.
    const correction = angle - s.steer * 0.52;
    turn =
      !s.botRouteBlocked && Math.abs(correction) > (range < 550 ? 0.035 : 0.065) ? Math.sign(correction) : 0;
    if (!s.botRouteBlocked && !s.botBraking && Math.abs(angle) < 0.9) {
      if (evading || s.botNavigating || predictedRange > 335) throttle = 1;
      else if (predictedRange < 210) throttle = -1;
    }
    firing = !s.botRouteBlocked && cos(bearing) > cos(0.13) && range < 520 && clock > 1.8;
  }
  propel(s, turn, throttle, s === me && keys.has('shift'), s === me ? helm : !!s.seat);
  if (!s.alive) return;
  runOver(s);
  guns(s);
  s.cool -= dt;
  if (firing) shoot(s);
  if (s === me ? helm && heavy : firing) shoot(s, true);
}
function firstHit(q, dt) {
  let closest = Infinity,
    target = null;
  for (const s of ships) {
    if (!s.alive || (s === q.owner && !q.cannon && !q.pistol)) continue;
    const x = q.x - s.x,
      y = q.y - s.y;
    if (
      Math.abs(x) > (s.radius ?? 200) + Math.abs(q.vx * dt) ||
      Math.abs(y) > (s.radius ?? 200) + Math.abs(q.vy * dt)
    )
      continue;
    const c = cos(s.a),
      n = sin(s.a),
      u = x * c + y * n,
      v = y * c - x * n;
    const dx = (q.vx * c + q.vy * n) * dt,
      dy = (q.vy * c - q.vx * n) * dt;
    for (const p of s.parts) {
      if (q.seen?.includes(p)) continue;
      if (p.k === 9 && !plankStops(p, dx, dy)) continue;
      const enemy = s !== q.owner;
      const occupied = p.k === 7 && crewSeat(s) === p;
      const stops =
        isHull(p) ||
        doorClosed(p) ||
        (enemy && (!p.k || p.k === 19 || p.k === 20 || p.k === 10 || isWeapon(p) || occupied));
      if (!stops) continue;
      const enter = segmentBox(p.x * 20 - u, p.y * 20 - v, dx, dy);
      if (enter < closest) {
        closest = enter;
        target = { s, p, f: enter };
      }
    }
  }
  return target;
}
// Shiprekt.as / Booty.as. Team earnings are independent of spendable cash.
let bootyMedian = 1;
function pay(s, coins, points = coins) {
  if (s === me) cash += coins;
  else s.wallet += coins;
  const old = s.score;
  s.score += points;
  if (round(old / 10) !== round(s.score / 10)) {
    const teams = ships.filter((b) => b.alive);
    bootyMedian = Math.floor(teams.reduce((n, b) => n + b.score, 0) / max(1, teams.length)) + 1;
  }
}
function bounty(s, winner) {
  const total = Math.floor(550 * max(0.25, min(1.75, s.score / (bootyMedian + 1))));
  pay(winner, 2 * total, total + 275);
  if ((s === me ? cash : s.wallet) < 138) pay(s, 138, 0);
  if (winner === me) sound('coin', me);
}
// Human.as, HumanCommon.as, BulletClass.as and Respawning.as.
const crewHealth = 1,
  crewRespawnDelay = 7,
  crewSpawnProtection = 2;
function crewState(s) {
  if (s === me) return sailor;
  return (s.crew ??= { health: crewHealth, spawned: 0 });
}
function crewAlive(s) {
  if (!s.alive) return false;
  const human = crewState(s);
  return (human.health ?? crewHealth) > 0;
}
function crewSeat(s) {
  if (!crewAlive(s)) return null;
  if (s === me) {
    if (away) return null;
    return helm ? s.seat : s.parts.includes(sailor.mount) ? sailor.mount : null;
  }
  return armed ? s.seat : null;
}
function crewPoint(s) {
  if (s === me) return away || point(s, sailor.x, sailor.y);
  const seat = crewSeat(s),
    p = seat || s.parts.find((p) => p.k === 0);
  return p ? point(s, p.x * 20, p.y * 20) : point(s, 0, 0);
}
function crewSupport(pos, preferred) {
  const contains = (s) => {
    if (!s.alive) return false;
    const x = pos.x - s.x,
      y = pos.y - s.y;
    const c = cos(s.a),
      n = sin(s.a),
      u = round((x * c + y * n) / 20),
      v = round((y * c - x * n) / 20);
    return s.parts.some((p) => p.x === u && p.y === v);
  };
  return preferred && contains(preferred) ? preferred : ships.find(contains);
}
function crewGibs(s, pos) {
  const vx = (s === me && away?.type === 'swim' ? 0 : s.vx) * 0.5,
    vy = (s === me && away?.type === 'swim' ? 0 : s.vy) * 0.5;
  for (let i = 0; i < 10; i++) {
    const a = random() * 2 * PI,
      v = V * (random() + 0.1 * (i + 1));
    const col = i < 4 ? i : Math.floor(random() * 4),
      row = (i < 4 ? 0 : 2) + Math.floor(random() * 2);
    remains.push({
      x: pos.x,
      y: pos.y,
      vx: vx + cos(a) * v,
      vy: vy + sin(a) * v,
      a,
      id: s.id,
      frame: row * 4 + col,
      ttl: (20 + Math.floor(random() * 90)) / hz,
    });
  }
  for (let i = 0; i < 28; i++) dropBlood(pos, 110);
}
function crewKillLoot(victim, attacker, cause, pos) {
  if (!attacker || attacker === victim || (cause !== 'punch' && cause !== 'pistol')) return;
  const boarding = crewAlive(attacker) && crewSupport(crewPoint(attacker), attacker) === victim;
  pay(attacker, (boarding ? 50 : 15) * (world.vortex ? 3 : 1));
  if (attacker === me) sound('coin', pos, 0.7);
}
function hurtCrew(s, amount, attacker = null, cause = 'impact', pos = crewPoint(s)) {
  const human = crewState(s),
    health = human.health ?? crewHealth;
  if ((!s.alive && cause !== 'core') || health <= 0 || amount <= 0) return false;
  if (cause !== 'core' && clock + 1e-8 < (human.spawned ?? 0) + crewSpawnProtection) return false;
  human.health = max(0, health - amount);
  if (human.health < 1e-8) human.health = 0;
  sound(cause === 'punch' ? 'punch' : 'flesh', pos, cause === 'punch' ? 0.7 : 0.6);
  for (let i = 0; i < 5; i++) dropBlood(pos, 55);
  if (human.health > 0) return true;
  human.deadUntil = s.alive ? clock + crewRespawnDelay : Infinity;
  crewKillLoot(s, attacker, cause, pos);
  sound('death', pos, 0.75);
  crewGibs(s, pos);
  if (s === me) {
    const eaten = cause === 'shark' && shark;
    if (eaten) {
      shark.swallow = clock;
      spray(pos, 48);
      sound('bite', pos, 1.25);
    } else shark = null;
    away = { type: 'dead', x: pos.x, y: pos.y, dead: human.deadUntil, ashore: !!away?.ashore, cause };
    helm = fire = heavy = false;
    human.mount = null;
    human.walking = false;
    kick = 0;
    keys.clear();
    icons();
  }
  return true;
}
function crewTick() {
  const tick = round(clock * hz);
  for (const s of ships)
    if (s.alive) {
      const human = crewState(s);
      if (human.deadUntil) {
        if (clock + 1e-8 < human.deadUntil) continue;
        const core = s.parts.find((p) => p.k === 0);
        if (!core) continue;
        human.health = crewHealth;
        human.spawned = clock;
        human.deadUntil = 0;
        human.punch = human.fired = undefined;
        human.punchTick = human.pistolTick = undefined;
        if (s === me) {
          const x = core.x * 20,
            y = core.y * 20;
          human.x = human.prevX = x;
          human.y = human.prevY = y;
          human.step = 0;
          human.cool = 0;
          human.a = human.prevA = 0;
          away = shark = null;
          helm = fire = heavy = false;
          keys.clear();
          icons();
          message('Back on deck');
          sound('respawn', s);
        }
        continue;
      }
      if (
        tick % 60 === 0 &&
        human.health < crewHealth &&
        !s.critical &&
        !crewSeat(s) &&
        crewSupport(crewPoint(s), s) === s
      ) {
        human.health = min(crewHealth, human.health + 0.1);
      }
    }
}
function crewCircleEntry(x, y, dx, dy, radius = 2.5 * unit) {
  const c = x * x + y * y - radius * radius;
  if (c <= 0) return 0;
  const speed = dx * dx + dy * dy,
    along = x * dx + y * dy,
    delta = along * along - speed * c;
  if (!speed || along >= 0 || delta < 0) return Infinity;
  const f = (-along - Math.sqrt(delta)) / speed;
  return f <= 1 ? f : Infinity;
}
function crewRay(q, dt, hit) {
  let first = hit;
  const dx = q.vx * dt,
    dy = q.vy * dt;
  for (const s of ships) {
    first = handRay(s, q, dx, dy, first);
    if (s === q.owner || !crewAlive(s) || q.crewSeen?.includes(s)) continue;
    if ((q.pistol || q.cannon) && crewSeat(s)) continue;
    const p = crewPoint(s),
      f = crewCircleEntry(q.x - p.x, q.y - p.y, dx, dy);
    if (f < (first?.f ?? Infinity)) first = { s, f, crew: true };
  }
  return first;
}
function strikeCrew(q, hit) {
  const { s, p } = hit;
  const driver = q.pistol && p?.k === 7 && s !== q.owner && crewSeat(s) === p && random() < 1 / 3;
  const machinegunDriver = !q.pistol && !q.cannon && p?.k === 7 && s !== q.owner && crewSeat(s) === p;
  if (!hit.crew && !driver && !machinegunDriver) return false;
  const cause = q.pistol ? 'pistol' : 'weapon';
  const amount = q.cannon ? 0.9 * (q.seen.length > 1 ? 0.35 : 1) : q.pistol ? 0.4 : q.mounted ? 0.2 : 0.15;
  if (hit.hand) {
    woundHand(s, hit.hand, amount, q.owner, cause);
    if (q.cannon) (q.crewSeen ??= []).push(hit.hand);
    return true;
  }
  hurtCrew(s, amount, q.owner, cause, q);
  if (q.cannon) (q.crewSeen ??= []).push(s);
  return true;
}
function crewPunchBlocked(pos, dx, dy) {
  if (shoreHit({ x: pos.x, y: pos.y, vx: dx, vy: dy }, 1) < 1) return true;
  return ships.some((s) => {
    if (!s.alive) return false;
    const x = pos.x - s.x,
      y = pos.y - s.y,
      c = cos(s.a),
      n = sin(s.a);
    if (Math.abs(x) > 200 + Math.abs(dx) || Math.abs(y) > 200 + Math.abs(dy)) return false;
    const u = c * x + n * y,
      v = c * y - n * x,
      du = c * dx + n * dy,
      dv = c * dy - n * dx;
    return s.parts.some((p) => {
      if (!isHull(p) || (p.k === 9 && !plankStops(p, du, dv))) return false;
      return segmentBox(p.x * 20 - u, p.y * 20 - v, du, dv) < 1;
    });
  });
}
// The local player and the opposing captain already occupy one slot each.
function workCrew(s, p, repair) {
  if (!s.hands) return true;
  const reach = (repair ? 48 : 32) * unit;
  let best,
    score = Infinity;
  for (const h of s.hands) {
    if (!h.health || h.busy > clock) continue;
    if (
      armed &&
      s.hands.some((o) => o.health && o !== h) &&
      ships.some((e) => e !== s && e.alive && hypot(e.x - s.x, e.y - s.y) < 850)
    ) {
      if (s === me && !helm && s.seat && h === s.hands.find((o) => o.health)) continue;
      if (s.parts.some((g) => g.k === 13 && g.ammo && hypot(g.x * 20 - h.x, g.y * 20 - h.y) < 8)) continue;
    }
    const d = hypot(h.x - p.x * 20, h.y - p.y * 20);
    if (d > reach) continue;
    const rank = d + (repair ? h.index !== 1 : h.index !== 0) * 24 + (h.jobs || 0) * 8;
    if (rank < score) {
      score = rank;
      best = h;
    }
  }
  if (!best) return false;
  best.jobs = (best.jobs || 0) + 1;
  best.busy = clock + (repair ? (s.inCombat ? 2.4 : 1.6) : 23 / hz);
  best.repair = repair;
  best.work = p;
  best.dest = null;
  best.a = atan2(p.x * 20 - best.x, best.y - p.y * 20);
  return best;
}
function coordinate(s, t) {
  if (!s.alive || s.critical) return;
  if (s.repairJob) {
    const { hand, part, finish } = s.repairJob;
    const cancel =
      s.manualCrew ||
      !hand.health ||
      !s.parts.includes(part) ||
      !repairAllowed(part) ||
      hypot(hand.x - part.x * 20, hand.y - part.y * 20) > 48 * unit;
    if (cancel || clock >= finish) {
      hand.busy = 0;
      hand.work = null;
      s.repairJob = null;
      if (!cancel) botRepairPart(s, part, true);
      s.maintenanceAt = t + round(hz * (s.inCombat ? 2 : 1));
    }
  }
  if (s.manualCrew) return;
  if (t >= (s.maintenanceAt || 0) && !s.repairJob) {
    s.maintenanceAt = t + 12;
    const danger = s.parts.filter((p) => repairAllowed(p) && (!s.inCombat || p.h / hp[p.k] < 0.7));
    const priority = (p) =>
      0.55 * (1 - p.h / hp[p.k]) +
      0.45 * (!p.k ? 1 : [3, 7, 15].includes(p.k) ? 0.85 : isWeapon(p) ? 0.6 : 0.2);
    for (const p of danger.sort((a, b) => priority(b) - priority(a))) {
      if (p.k && s.wallet < 50 && !s.parts.some((q) => q.k === 4)) continue;
      if (botRepairPart(s, p)) break;
    }
  }
  const quiet = clock - (s.lastDamage ?? -Infinity) >= 3;
  const stranded = !s.seat || !s.motors.length;
  if (s.wallet >= cost[7] && clock >= (s.rebuildAfter ?? 0) && (quiet || stranded)) botBuildTick(s);
}
function guardSwimmer(s, h, t, at) {
  if (s !== me || !shark || !away?.pack || away.ashore || h.index !== 2) return false;
  const fish = away.pack.reduce((a, b) =>
    hypot(a.x - away.x, a.y - away.y) < hypot(b.x - away.x, b.y - away.y) ? a : b,
  );
  const dx = fish.x - at.x,
    dy = fish.y - at.y,
    d = hypot(dx, dy);
  if (d > 680 || crewPunchBlocked(at, dx, dy)) return false;
  h.a = atan2(dx, -dy) - s.a;
  h.nextFire = t + 41;
  h.fired = clock;
  firePistol(s, at, s, dx / (d || 1), dy / (d || 1));
  return true;
}
function manDeck(s) {
  s.noBuild = new Set();
  s.wallet = 5 * 325;
  s.botBuildAt = 30;

  const stations = [
    [1, -1],
    [-1, -1],
    [1, 1],
    [-1, 1],
    [0, 1],
  ];
  s.hands = stations.slice(0, s === me ? 5 : 4).map(([x, y], i) => ({
    x: x * 20,
    y: y * 20,
    a: 0,
    health: 1,
    spawned: 0,
    nextFire: i * 7,
    nextMove: i * 10,
    index: i,
  }));
}
function drawHands(s) {
  for (const h of s?.hands || [])
    if (h.health > 0) {
      const working = h.busy > clock && s.parts.includes(h.work);
      if (working) {
        const dx = h.work.x * 20 - h.x,
          dy = h.work.y * 20 - h.y;
        ctx.save();
        ctx.translate(h.x, h.y);
        ctx.rotate(atan2(dy, dx));
        ctx.scale(hypot(dx, dy) / 80, 1);
        stamp('RepairBeam', Math.floor(clock * 12) % 16, 32, 8, 40, 0, 80);
        ctx.restore();
      }
      const frame =
        clock - h.punch < 0.2
          ? 15 + Math.floor((clock - h.punch) * 15)
          : working
            ? 26 + (Math.floor(clock * 7.5) % 2)
            : clock - h.fired < 0.25
              ? 23
              : h.moving
                ? [0, 1, 0, 2][Math.floor(clock * 10) % 4]
                : 0;
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(h.a - PI / 2);
      stamp('Worker', frame, 16, 16, 0, 0, 40, s.id);
      ctx.restore();
      rect(h.x - 5, h.y - 11, 10, 2, '#192334');
      rect(h.x - 5, h.y - 11, 10 * h.health, 2, colors[s.id]);
    }
}
function woundHand(s, h, amount, attacker = null, cause = 'impact') {
  if (h.health <= 0 || amount <= 0 || clock + 1e-8 < h.spawned + crewSpawnProtection) return;
  const pos = point(s, h.x, h.y);
  h.health = max(0, h.health - amount);
  sound(cause === 'punch' ? 'punch' : 'flesh', pos, cause === 'punch' ? 0.7 : 0.6);
  for (let i = 0; i < 4; i++) dropBlood(pos, 60);
  if (h.health < 1e-6) {
    h.health = 0;
    h.respawn = clock + crewRespawnDelay;
    h.dest = null;
    crewKillLoot(s, attacker, cause, pos);
    sound('death', pos, 0.75);
    crewGibs(s, pos);
  }
}
function handRay(s, q, dx, dy, hit) {
  if (!s.alive || s === q.owner) return hit;
  for (const h of s.hands || []) {
    if (!h.health || q.crewSeen?.includes(h)) continue;
    const b = point(s, h.x, h.y),
      f = crewCircleEntry(q.x - b.x, q.y - b.y, dx, dy);
    if (f < (hit?.f ?? Infinity)) hit = { s, f, crew: true, hand: h };
  }
  return hit;
}
function clearDeckShot(s, x, y, dx, dy) {
  return !s.parts.some(
    (p) => (isHull(p) || doorClosed(p)) && Number.isFinite(segmentBox(p.x * 20 - x, p.y * 20 - y, dx, dy)),
  );
}
function battleStation(s, h, enemy, t) {
  if (!armed || !enemy || hypot(enemy.x - s.x, enemy.y - s.y) > 850 + s.radius + enemy.radius) return false;
  if (s === me && !away && hypot(h.x - sailor.x, h.y - sailor.y) < 12 && h !== s.hands.find((o) => o.health))
    return false;
  const d = point({ x: 0, y: 0, a: -s.a }, enemy.x - s.x, enemy.y - s.y);
  const here = s.deck.get(round(h.x / 20) + ',' + round(h.y / 20));
  if (!here) return false;
  const bearing = atan2(d.x, -d.y);
  const helmGunner =
    s === me &&
    !helm &&
    s.seat &&
    h === s.hands.find((o) => o.health) &&
    s.parts.some(
      (g) =>
        (g.k === 4 || g.k === 6) && g.ammo && cos((g.rot * PI) / 2 - bearing) > 0.97 && hypot(d.x, d.y) < 800,
    );
  const usable = (p) => (helmGunner ? p === s.seat : p.k === 13 && p.ammo && p !== sailor.mount);
  if (helmGunner && here === s.seat && hypot(h.x - here.x * 20, h.y - here.y * 20) < 6) {
    h.dest = null;
    h.moving = false;
    h.x = here.x * 20;
    h.y = here.y * 20;
    h.a = bearing;
    for (const cannon of [false, true])
      if (s.parts.some((g) => g.k === (cannon ? 6 : 4))) shoot(s, cannon, null, bearing);
    return true;
  }
  if (here.k === 13 && usable(here) && hypot(h.x - here.x * 20, h.y - here.y * 20) < 6) {
    const at = point(s, here.x * 20, here.y * 20),
      target = crewAlive(enemy) ? crewPoint(enemy) : enemy;
    const a = atan2(target.x - at.x, at.y - target.y) - s.a;
    if (!gunBlocked(s, here, a, 0) && hypot(at.x - target.x, at.y - target.y) < 900) {
      h.x = here.x * 20;
      h.y = here.y * 20;
      h.a = here.turretAngle = a;
      h.moving = false;
      h.dest = null;
      shoot(s, false, here);
      return true;
    }
  }
  if (h.dest || t < (h.planAt || 0)) return false;
  h.planAt = t + 10;
  const queue = [{ p: here, first: null }],
    seen = new Set([here]);
  let best = null,
    score = Infinity;
  for (const { p, first } of queue) {
    const dx = d.x - p.x * 20,
      dy = d.y - p.y * 20;
    const occupied =
      s.hands.some(
        (o) => o !== h && o.health && (o.dest === p || hypot(o.x - p.x * 20, o.y - p.y * 20) < 15),
      ) ||
      (s === me && !away && hypot(sailor.x - p.x * 20, sailor.y - p.y * 20) < 13);
    if (
      (!occupied || (helmGunner && p === s.seat)) &&
      (usable(p) || clearDeckShot(s, p.x * 20, p.y * 20, dx, dy))
    ) {
      const rank = hypot(dx, dy) + (usable(p) ? -1000 : 0) + 0.4 * hypot(p.x * 20 - h.x, p.y * 20 - h.y);
      if (rank < score) {
        score = rank;
        best = first;
      }
    }
    for (const [x, y] of botGridSides) {
      const next = s.deck.get(p.x + x + ',' + (p.y + y));
      if (!next || seen.has(next) || (next.k === 9 && plankStops(next, x, y))) continue;
      seen.add(next);
      queue.push({ p: next, first: first || next });
    }
  }
  h.nextMove = t + 20;
  h.dest = best;
  return false;
}
function handsTick(s, dt) {
  if (!s.hands || !s.alive) return;
  const enemy = ships.find((b) => b !== s && b.alive);
  const t = round(clock * hz);
  s.inCombat = armed && !!enemy && hypot(enemy.x - s.x, enemy.y - s.y) < 850 + s.radius + enemy.radius;
  coordinate(s, t);
  if (s.deckShape !== s.parts) {
    s.deckShape = s.parts;
    s.deck = new Map();
    for (const p of s.parts) if (!isHull(p) || p.k === 9) s.deck.set(p.x + ',' + p.y, p);
  }
  const deck = s.deck;
  for (const h of s.hands) {
    if (!h.health) {
      if (clock < h.respawn || s.critical) continue;
      Object.assign(h, { health: 1, spawned: clock, x: 0, y: 0, nextMove: t, nextFire: t + 15 });
    }
    const x = round(h.x / 20),
      y = round(h.y / 20);
    if (!deck.has(x + ',' + y)) {
      if (!s.parts.some((p) => p.x === x && p.y === y)) {
        h.spawned = -10;
        woundHand(s, h, 2);
        continue;
      }
      h.x = h.y = 0;
      h.dest = null;
      continue;
    }
    if (h.dest && !deck.has(h.dest.x + ',' + h.dest.y)) h.dest = null;
    if (h.busy > clock && s.parts.includes(h.work)) {
      h.moving = false;
      continue;
    }
    if (battleStation(s, h, enemy, t)) continue;
    if (s === me && !away && hypot(h.x - sailor.x, h.y - sailor.y) < 12 && !h.dest) h.nextMove = t;
    if (!h.dest && t >= h.nextMove) {
      const choices = [];
      for (const [u, v] of [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ]) {
        const p = deck.get(u + ',' + v);
        if (!p || (p.k === 9 && plankStops(p, u - x, v - y))) continue;
        if (
          s.hands.some((o) => o !== h && o.health && (o.dest === p || hypot(o.x - u * 20, o.y - v * 20) < 16))
        )
          continue;
        if (s === me && !away && hypot(sailor.x - u * 20, sailor.y - v * 20) < 16) continue;
        if (s !== me && p === crewSeat(s)) continue;
        choices.push(p);
      }
      h.dest = choices[Math.floor(random() * choices.length)];
      h.nextMove = t + 28 + Math.floor(random() * 52);
    }
    h.moving = !!h.dest;
    if (h.dest) {
      const dx = h.dest.x * 20 - h.x,
        dy = h.dest.y * 20 - h.y,
        d = hypot(dx, dy);
      h.a = atan2(dx, -dy);
      if (d <= dt * 85) {
        h.x = h.dest.x * 20;
        h.y = h.dest.y * 20;
        h.dest = null;
      } else {
        h.x += (dx * dt * 85) / d;
        h.y += (dy * dt * 85) / d;
      }
    }
    if (t < h.nextFire) continue;
    if (guardSwimmer(s, h, t, point(s, h.x, h.y))) continue;
    if (!armed || !enemy) continue;
    if (hypot(enemy.x - s.x, enemy.y - s.y) > 640 + s.radius + enemy.radius) {
      h.nextFire = t + 8;
      continue;
    }
    const at = point(s, h.x, h.y);
    let target = crewAlive(enemy) ? crewPoint(enemy) : enemy;
    for (const o of enemy.hands || [])
      if (o.health) {
        const p = point(enemy, o.x, o.y);
        if (hypot(p.x - at.x, p.y - at.y) < hypot(target.x - at.x, target.y - at.y)) target = p;
      }
    const d = hypot(target.x - at.x, target.y - at.y);
    if (d > 640) {
      h.nextFire = t + 6;
      continue;
    }
    const a = atan2(
      target.x - at.x + ((enemy.vx - s.vx) * d) / (9 * V),
      at.y - target.y - ((enemy.vy - s.vy) * d) / (9 * V),
    );
    h.a = a - s.a;
    h.nextFire = t + 41 + Math.floor(random() * 9);
    const fx = sin(h.a),
      fy = -cos(h.a);
    if (!clearDeckShot(s, h.x, h.y, fx * d, fy * d)) {
      h.nextFire = t + 6;
      continue;
    }
    if (d <= 10 * unit && !crewPunchBlocked(at, target.x - at.x, target.y - at.y)) {
      const victim = enemy.hands?.find(
        (o) =>
          o.health && hypot(point(enemy, o.x, o.y).x - target.x, point(enemy, o.x, o.y).y - target.y) < 1,
      );
      if (victim) woundHand(enemy, victim, 0.25, s, 'punch');
      else if (crewAlive(enemy)) hurtCrew(enemy, 0.25, s, 'punch');
      h.nextFire = t + 16;
      h.punch = clock;
      continue;
    }
    h.fired = clock;
    firePistol(s, at, s, sin(a), -cos(a));
  }
}
function punchBlock(pos) {
  const aim = deckToolAim();
  if (!aim) return false;
  const dx = aim.x - pos.x,
    dy = aim.y - pos.y,
    d = hypot(dx, dy);
  const reach = 10 * unit,
    ratio = min(1, reach / (d || 1));
  let best = null,
    depth = Infinity;
  for (const s of ships)
    if (s.alive) {
      const c = cos(s.a),
        n = sin(s.a),
        u = (pos.x - s.x) * c + (pos.y - s.y) * n,
        v = (pos.y - s.y) * c - (pos.x - s.x) * n;
      const du = dx * c + dy * n,
        dv = dy * c - dx * n;
      for (const p of s.parts) {
        if (!p.k && s === me) continue;
        const x = p.x * 20 - u,
          y = p.y * 20 - v;
        const pointed = Math.abs(x - du) <= 10 && Math.abs(y - dv) <= 10;
        if (!pointed && !isHull(p) && !doorClosed(p)) continue;
        if (!pointed && Math.abs(x) <= 10 && Math.abs(y) <= 10) continue;
        const f = segmentBox(x, y, du * ratio, dv * ratio);
        if (f < depth) {
          depth = f;
          best = { s, p, pointed };
        }
      }
    }
  if (
    !best ||
    (!best.pointed && best.s === me) ||
    depth > shoreHit({ ...pos, vx: dx * ratio, vy: dy * ratio }, 1)
  )
    return false;
  const { s, p } = best,
    at = point(s, p.x * 20, p.y * 20);
  if (s !== me) armed = true;
  else if (p.h <= 1) rememberRemoval(p);
  p.manualUntil = clock + 5;
  damage(s, p, p.k ? 1 : 0.25, me);
  sound('crack', at, 0.58);
  scatter(at, 8, '#e4a866', 95);
  message(names[p.k] + ' · ' + max(0, Math.ceil((p.h / hp[p.k]) * 100)) + '%');
  return true;
}
function rememberRemoval(p) {
  if (me.noBuild) me.noBuild.add(p.x + ':' + p.y);
}
function crewActions(s, angle, punchPressed, pistolPressed) {
  if (!crewAlive(s) || crewSeat(s) || (!punchPressed && !pistolPressed)) return;
  const tick = round(clock * hz),
    human = crewState(s),
    pos = crewPoint(s),
    support = crewSupport(pos, s);
  const forwardX = sin(angle),
    forwardY = -cos(angle);
  if (punchPressed) {
    if ((!support && !(s === me && away?.ashore)) || tick <= (human.punchTick ?? -Infinity) + 15) return;
    human.punchTick = tick;
    human.punch = clock;
    human.punchVariant = random() < 0.5;
    let target = null,
      nearest = 10 * unit;
    for (const other of ships) {
      if (other === s || !other.alive) continue;
      function check(p, hand) {
        const dx = p.x - pos.x,
          dy = p.y - pos.y,
          d = hypot(dx, dy);
        if (d <= nearest && dx * forwardX + dy * forwardY >= d * 0.5 && !crewPunchBlocked(pos, dx, dy)) {
          target = { other, hand };
          nearest = d;
        }
      }
      if (crewAlive(other)) check(crewPoint(other));
      for (const h of other.hands || []) if (h.health) check(point(other, h.x, h.y), h);
    }
    if (target) {
      armed = true;
      if (target.hand) woundHand(target.other, target.hand, 0.25, s, 'punch');
      else hurtCrew(target.other, 0.25, s, 'punch');
    } else if (s === me && punchBlock(pos)) return;
    else sound('swish', pos, 0.5);
    return;
  }
  if (tick <= (human.pistolTick ?? -Infinity) + 40) return;
  human.pistolTick = tick;
  human.fired = clock;
  armed = true;
  if (s === me) kick = 1;
  firePistol(s, pos, support, forwardX, forwardY);
}
function firePistol(s, pos, support, forwardX, forwardY) {
  const muzzle = (support ? 3 : 9) * unit;
  const origin = { x: pos.x + forwardX * muzzle, y: pos.y + forwardY * muzzle };
  const spread = random() * 2 * PI,
    r = random() * 0.2 * V;
  const vx = forwardX * 9 * V + (support?.vx || 0) + cos(spread) * r,
    vy = forwardY * 9 * V + (support?.vy || 0) + sin(spread) * r;
  shots.push({ ...origin, owner: s, vx, vy, life: 0.05 + 350 / 9 / 32, pistol: true });
  scatter(origin, 5, '#ffde87', 73);
  sound('pistol', origin, 0.75);
}
function botCrewActions(s) {
  if (!armed || !crewAlive(s) || crewSeat(s)) return;
  const pos = crewPoint(s),
    other = ships.find((b) => b !== s && crewAlive(b));
  if (!other) return;
  const target = crewPoint(other),
    dx = target.x - pos.x,
    dy = target.y - pos.y,
    d = hypot(dx, dy);
  if (d > 520) return;
  const angle = atan2(dx, -dy);
  crewState(s).a = angle - s.a;
  crewActions(s, angle, d <= 10 * unit, d > 10 * unit);
}
function awayCrewActions() {
  if (!crewAlive(me) || !away) return;
  const angle = aimX === null ? me.a + sailor.a : heading() + atan2(aimX - W / 2, cy - aimY);
  if (aimX !== null && (fire || heavy || keys.has(' '))) sailor.a = angle - me.a;
  crewActions(
    me,
    angle,
    fire && !touch && !deckToolUsesPrimary(),
    !deckToolUsesSecondary() && (heavy || keys.has(' ') || (touch && fire)),
  );
}
// Human.as, PlaceBlocks.as and BlockProduction.as. Distances use Shiprekt units.
const deckModes = ['pistol', 'repair', 'reclaim', 'place'];
const deckModeLabel = { pistol: 'Pistol', repair: 'Repair', reclaim: 'Dismantle', place: 'Build' };
const deckWork = { mode: 'pistol', kind: 1, rot: 0, turnUntil: 0, workAt: 0, placeAt: 0 };
let deckToolMenu, deckToolSelect, deckToolButtons;

function initDeckTools() {
  const menu = document.createElement('details');
  menu.id = 'deckTools';
  menu.style.position = 'relative';
  const summary = document.createElement('summary');
  summary.className = 'panel';
  summary.style.cssText = 'cursor:pointer;min-height:32px;padding:5px 8px;white-space:nowrap;list-style:none';
  summary.append('Tools G');
  const options = document.createElement('div');
  options.className = 'panel';
  options.style.cssText =
    'position:absolute;bottom:calc(100% + 4px);right:0;display:grid;min-width:175px;gap:4px;padding:6px;z-index:5';
  deckToolButtons = new Map();
  for (const mode of deckModes.slice(0, 3)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = deckModeLabel[mode];
    b.onclick = () => selectDeckTool(mode);
    options.append(b);
    deckToolButtons.set(mode, b);
  }
  const picker = document.createElement('select');
  picker.setAttribute('aria-label', 'Part to build on deck');
  picker.add(new Option('Build…', ''));
  for (const [kind, name] of buildParts) picker.add(new Option(name + ' · $' + cost[kind], String(kind)));
  picker.onchange = () => {
    if (picker.value) selectDeckTool('place', Number(picker.value));
  };
  options.append(picker);
  menu.append(summary, options);
  $('controls').prepend(menu);
  deckToolMenu = menu;
  deckToolSelect = picker;
  refreshDeckTools();
}

function resetDeckTools() {
  Object.assign(deckWork, { mode: 'pistol', kind: 1, rot: 0, turnUntil: 0, workAt: 0, placeAt: 0 });
  refreshDeckTools();
}

function refreshDeckTools() {
  if (!deckToolMenu) return;
  deckToolMenu.open = false;
  deckToolMenu.firstElementChild.textContent =
    deckWork.mode === 'pistol' ? 'Tools G' : deckModeLabel[deckWork.mode] + ' G';
  for (const [tool, b] of deckToolButtons) b.setAttribute('aria-pressed', String(tool === deckWork.mode));
  deckToolSelect.value = deckWork.mode === 'place' ? String(deckWork.kind) : '';
}

function selectDeckTool(tool, kind = deckWork.kind) {
  $('turnHand').hidden = true;
  if (held) {
    cash += held;
    held = 0;
  }
  deckWork.mode = tool;
  deckWork.kind = kind;
  fire = heavy = false;
  refreshDeckTools();
}

function deckToolOrigin() {
  if (mode !== 'battle' || !me?.alive || endAt || helm || sailor.mount || away?.dead) return null;
  if (away) return away.ashore || (away.type === 'line' && away.t === 1) ? away : null;
  return point(me, sailor.x, sailor.y);
}

function deckToolUsesPrimary() {
  return deckWork.mode === 'place' && !!deckToolOrigin();
}

function deckToolUsesSecondary() {
  return deckWork.mode !== 'pistol' && !!deckToolOrigin();
}

$('turnHand').onclick = turnPiece;
function turnPiece() {
  deckWork.rot = (deckWork.rot + 1) % 4;
  deckWork.turnUntil = clock + 3 / hz;
}
function deckToolKey(event, key) {
  if (!deckToolOrigin() || showMap || event.target?.matches?.('input,select,textarea')) return false;
  if (key === 'g') {
    if (!event.repeat) selectDeckTool(deckModes[(deckModes.indexOf(deckWork.mode) + 1) % deckModes.length]);
  } else if (key === 'r' && deckWork.mode === 'place') {
    if (!event.repeat) turnPiece();
  } else if (/^[1-46789]$/.test(key)) {
    if (!event.repeat) selectDeckTool('place', Number(key));
  } else return false;
  event.preventDefault();
  return true;
}

function deckToolHint() {
  if (!deckToolOrigin() || deckWork.mode === 'pistol') return '';
  if (deckWork.mode === 'place') {
    const name = buildParts.find(([kind]) => kind === deckWork.kind)[1];
    return (
      name +
      ' · $' +
      cost[deckWork.kind] +
      ' · ' +
      (touch ? 'Tap  Place' : 'Left-click to place · R or right-click to rotate') +
      ' · B return part'
    );
  }
  return (
    deckModeLabel[deckWork.mode] +
    ' · ' +
    (touch ? 'Touch and hold' : 'Hold the right mouse button') +
    ' · G  Tools'
  );
}

function deckToolAim() {
  if (aimX === null || !Number.isFinite(aimX) || !Number.isFinite(aimY)) return null;
  const focus = viewOrigin();
  return point({ x: focus.x, y: focus.y, a: heading() }, (aimX - W / 2) / scale, (aimY - cy) / scale);
}

function overlapsFloat(q) {
  return wrecks.some(
    (b) =>
      b.built &&
      b.parts.some((p) => {
        const at = point(b, p.x * 20, p.y * 20);
        return hypot(at.x - q.x, at.y - q.y) < 18;
      }),
  );
}
function installCells(cells, kind, rot) {
  const placed = cells.map((p) => tile(p.x, p.y, kind, rot));
  const touches = (a, b) => a.some((p) => b.some((t) => Math.abs(p.x - t.x) + Math.abs(p.y - t.y) === 1));
  const overlaps = (a, b) => a.some((p) => b.some((t) => p.x === t.x && p.y === t.y));
  for (let i = wrecks.length - 1; i >= 0; i--) {
    const b = wrecks[i];
    if (!b.built) continue;
    const turns = round((b.a - me.a) / (PI / 2));
    if (Math.abs(b.a - me.a - (turns * PI) / 2) > 0.15) continue;
    const aligned = [];
    for (const p of b.parts) {
      const q = deckLocal(point(b, p.x * 20, p.y * 20)),
        x = round(q.x / 20),
        y = round(q.y / 20);
      if (hypot(q.x - x * 20, q.y - y * 20) > 5) break;
      aligned.push({ ...p, x, y, rot: (((p.rot + turns) % 4) + 4) % 4 });
    }
    if (
      aligned.length !== b.parts.length ||
      !touches(placed, aligned) ||
      overlaps(placed, aligned) ||
      overlaps(me.parts, aligned)
    )
      continue;
    placed.push(...aligned);
    wrecks.splice(i, 1);
  }
  if (touches(placed, me.parts)) {
    me.parts = [...me.parts, ...placed];
    layout(me);
    for (const p of placed) me.noBuild?.delete(p.x + ':' + p.y);
  } else {
    const { x, y } = placed[0],
      at = point(me, x * 20, y * 20);
    const raft = {
      ...at,
      a: me.a,
      vx: me.vx,
      vy: me.vy,
      spin: me.steer,
      id: me.id,
      age: 0,
      ttl: Infinity,
      built: true,
      parts: placed.map((p) => ({ ...p, x: p.x - x, y: p.y - y })),
    };
    layout(raft);
    wrecks.push(raft);
    message('Floating part · Connect it to the hull with another part');
  }
}
function deckPreview(origin, aim) {
  if (!aim || away || me.critical) return null;
  const reach = 32 * unit,
    d = hypot(aim.x - origin.x, aim.y - origin.y);
  const fraction = min(1, reach / (d || 1));
  const q = { x: origin.x + (aim.x - origin.x) * fraction, y: origin.y + (aim.y - origin.y) * fraction };
  const dx = q.x - me.x,
    dy = q.y - me.y;
  const x = round((dx * cos(me.a) + dy * sin(me.a)) / 20),
    y = round((dy * cos(me.a) - dx * sin(me.a)) / 20);
  const { kind, rot } = deckWork;
  const [ox, oy] = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ][rot];
  const cells =
    kind === 12
      ? [
          { x, y },
          { x: x + ox, y: y + oy },
        ]
      : [{ x, y }];
  const newCells = cells.map((p) => point(me, p.x * 20, p.y * 20));
  let error = '';
  if (kind === 22 && teamFlakCount(me) >= 40) error = 'Each team can have up to 40 flak guns.';
  else if (cells.some((p) => me.parts.some((old) => old.x === p.x && old.y === p.y)))
    error = 'That spot is occupied.';
  else if (cells.some((pos) => blocksCrewPlacement(kind, pos))) error = 'Step back to build this wall.';
  else if (
    newCells.some((p) => p.x < 0 || p.y < 0 || p.x >= world.w || p.y >= world.h || terrainAt(p.x, p.y) === 4)
  )
    error = 'The part would overlap rock or extend beyond the map.';
  else if (
    newCells.some(
      (q) =>
        world.stations.some((p) => hypot(q.x - p.x, q.y - p.y) < 18) ||
        ships.some(
          (s) =>
            s !== me &&
            s.alive &&
            s.parts.some((p) => {
              const b = point(s, p.x * 20, p.y * 20);
              return hypot(q.x - b.x, q.y - b.y) < 18;
            }),
        ),
    )
  )
    error = 'This spot overlaps another ship or station.';
  else if (newCells.some(overlapsFloat)) error = 'There’s already a floating part here.';
  else if (!held && cost[kind] > cash) error = 'Not enough gold.';
  else if (clock + 1e-8 < max(deckWork.placeAt, deckWork.turnUntil))
    error = 'Wait before placing another part.';
  return { cells, kind, rot, error };
}

function findDeckTarget(origin, aim) {
  if (!aim || hypot(aim.x - origin.x, aim.y - origin.y) > 48 * unit) return null;
  const detach = deckWork.mode === 'reclaim';
  let hit,
    best = Infinity;
  function scan(ship, loose) {
    for (const part of ship.parts) {
      if (part.spent || part.h <= 0) continue;
      const q = point(ship, part.x * 20, part.y * 20);
      const dx = aim.x - q.x,
        dy = aim.y - q.y;
      const u = dx * cos(ship.a) + dy * sin(ship.a),
        v = dy * cos(ship.a) - dx * sin(ship.a);
      const distance = u * u + v * v;
      if (Math.abs(u) <= 10 && Math.abs(v) <= 10 && distance < best) {
        best = distance;
        hit = { ship, part, loose, enemy: !loose && ship !== me, q };
      }
    }
  }
  for (const s of ships)
    if (s.alive && hypot(s.x - aim.x, s.y - aim.y) < 120 + s.parts.length * 20) scan(s, false);
  if (detach)
    for (const chunk of wrecks) if (!chunk.owner && chunk.age < (chunk.ttl || 14) - 1) scan(chunk, true);
  return hit;
}

function deckTreatment(target) {
  const { ship, part, enemy, loose } = target,
    limit = hp[part.k];
  if (part.critical || part.fuse || part.pulseAt) return { error: 'Detonation in progress.' };
  const value = part.k === 12 ? 1 : max(1, cost[part.k]);
  const accumulated = min(part.h, part.toolReclaim ?? part.h);
  const step = limit * (part.k ? (5 + value * 0.04) / value : 0.01);
  if (deckWork.mode === 'reclaim') {
    if (!part.k) return { error: 'The core is fixed in place.' };
    const remaining = max(0, accumulated - step / (enemy ? 3 : 1));
    return { remaining, payout: Math.floor(value * min(1, part.h / limit)), complete: remaining <= 1e-6 };
  }
  if (ship.critical && !part.k) return { error: 'The core is critically damaged.' };
  if (part.h >= limit - 1e-6 && accumulated >= limit - 1e-6)
    return { error: 'This part is already in good condition.' };
  const remaining = min(limit, accumulated + step);
  const fee = remaining > part.h + 1e-6 ? (part.k ? Math.floor((5 + value * 0.04) * 0.5) : 10) : 0;
  if (fee > cash) return { error: 'Not enough gold.' };
  return { remaining, fee, heal: fee > 0 ? min(limit, part.h + step) : part.h, loose };
}

function deckToolsTick() {
  if (inventory || chatChannel || emoteOpen || deckWork.mode === 'pistol' || showMap) return;
  const origin = deckToolOrigin();
  if (!origin) return;
  const aim = deckToolAim();
  if (deckWork.mode === 'place') {
    if (!fire && !keys.has(' ')) return;
    const preview = deckPreview(origin, aim);
    if (!preview) return;
    if (preview.error) {
      if (clock + 1e-8 >= max(deckWork.placeAt, deckWork.turnUntil) && clock >= deckWork.workAt) {
        message(preview.error);
        deckWork.workAt = clock + 15 / hz;
      }
      return;
    }
    const { cells, kind, rot } = preview;
    installCells(cells, kind, rot);
    if (held) {
      held = 0;
      if (cash >= cost[kind] && (kind !== 22 || teamFlakCount(me) < 40)) {
        cash -= cost[kind];
        held = cost[kind];
      } else selectDeckTool('pistol');
    } else cash -= cost[kind];
    deckWork.placeAt = clock + 23 / hz;
    layout(me);
    sound('place', origin, 0.8);
    return;
  }
  if (!(heavy || keys.has(' ') || (touch && fire)) || (fire && !touch) || clock + 1e-8 < deckWork.workAt)
    return;
  const target = findDeckTarget(origin, aim);
  if (!target) return;
  deckWork.workAt = clock + 15 / hz;
  const update = deckTreatment(target),
    { part, ship, enemy, loose, q } = target;
  if (update.error) {
    message(update.error);
    return;
  }
  part.toolReclaim = update.remaining;
  const repair = deckWork.mode === 'repair';
  scatter(q, repair ? 4 : 6, repair ? '#a1ffd1' : '#ffd083', 37);
  sound('construct', q, 0.3, repair ? 1.1 : 0.88);
  if (!repair && ship === me) {
    if (update.complete) rememberRemoval(part);
    part.manualUntil = clock + 5;
  }
  if (repair) {
    part.h = update.heal;
    cash -= update.fee;
    return;
  }
  if (enemy) {
    armed = true;
    message('Enemy part · Takes longer to dismantle');
  }
  if (!update.complete) return;
  part.disabled = true;
  if (loose) {
    ship.parts = ship.parts.filter((p) => p !== part);
    if (ship.parts.length) layout(ship);
    else ship.age = Infinity;
  } else damage(ship, part, part.h, me);
  cash += update.payout;
  sound('coin', q, 0.65);
  message('Recovered $' + update.payout);
}

function drawDeckTools() {
  if (inventory || chatChannel || emoteOpen || deckWork.mode === 'pistol' || showMap) return;
  const origin = deckToolOrigin();
  if (!origin) return;
  const aim = deckToolAim();
  if (deckWork.mode === 'place') {
    const preview = deckPreview(origin, aim);
    if (!preview) return;
    const { cells, kind, rot, error } = preview;
    if (origin && held) {
      const q = point(me, cells[0].x * 20, cells[0].y * 20);
      line(origin.x, origin.y, q.x, q.y, error ? '#ff8b7c88' : '#a2ffe3aa', 0.7);
    }
    for (const cell of cells) {
      const q = point(me, cell.x * 20, cell.y * 20);
      ctx.save();
      ctx.translate(q.x, q.y);
      ctx.rotate(me.a);
      ctx.globalAlpha = 0.6;
      if (!me.parts.some((p) => p.x === cell.x && p.y === cell.y))
        sprite(kind, colors[0], 1, { rot: rot - (max(0, deckWork.turnUntil - clock) * hz) / 3, barrel: 0 });
      ctx.globalAlpha = 1;
      ctx.strokeStyle = error ? '#ff8b7c' : '#a2ffe3';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(-10, -10, 20, 20);
      ctx.restore();
    }
    return;
  }
  const target = findDeckTarget(origin, aim);
  if (!target) return;
  const { q, part } = target,
    update = deckTreatment(target);
  const repair = deckWork.mode === 'repair',
    tint = update.error ? '#ff8b7c' : repair ? '#9dfbbf' : '#ffc971';
  ring(q.x, q.y, 10.5, tint, 1.1);
  if ((heavy || keys.has(' ') || (touch && fire)) && !update.error) {
    const angle = atan2(q.y - origin.y, q.x - origin.x),
      d = hypot(q.x - origin.x, q.y - origin.y);
    const beam = repair ? 'RepairBeam' : 'ReclaimBeam';
    if (atlas[beam] && d > 0) {
      const frame = Math.floor(clock * hz) % 16;
      ctx.save();
      ctx.translate(origin.x, origin.y);
      ctx.rotate(angle);
      ctx.scale(d / 80, 1);
      stamp(beam, frame, 32, 16, 40, 0, 80);
      ctx.restore();
    } else {
      line(origin.x, origin.y, q.x, q.y, tint, 2.1);
      line(origin.x, origin.y, q.x, q.y, '#fff8dd', 0.8);
    }
    const progress = min(1, max(0, (part.toolReclaim ?? part.h) / hp[part.k]));
    rect(q.x - 9, q.y + 13, 18, 3, '#201929');
    rect(q.x - 9, q.y + 13, 18 * progress, 2, tint);
  }
}
const harpoonRange = 300 * unit,
  harpoonSpeed = 20 * unit;
function harpoonPart(p) {
  return (
    p.k === 2 || p.k === 3 || p.k === 9 || p.k === 11 || p.k === 15 || p.k === 21 || (p.k === 14 && !p.open)
  );
}
function harpoonAnchor(s, p) {
  return point(s, p.x * 20, p.y * 20);
}
function harpoonAim(origin, source) {
  if (!touch && aimX !== null) {
    const q = point({ ...viewOrigin(), a: heading() }, (aimX - W / 2) / scale, (aimY - cy) / scale);
    if (hypot(q.x - origin.x, q.y - origin.y) > unit) return q;
  }
  let target = null,
    nearest = Infinity;
  for (const s of ships)
    if (s.alive && s !== me) {
      for (const p of s.parts)
        if (harpoonPart(p)) {
          const q = harpoonAnchor(s, p),
            distance = hypot(q.x - origin.x, q.y - origin.y);
          if (distance < nearest) {
            nearest = distance;
            target = q;
          }
        }
    }
  if (target) return target;
  const a = me.a + ((source.rot || 0) * PI) / 2;
  return { x: origin.x + sin(a) * harpoonRange, y: origin.y - cos(a) * harpoonRange };
}
function grapple() {
  if (!crewAlive(me)) return;
  if (mode !== 'battle' || !crewAlive(me) || endAt) return;
  if (away?.type === 'swim') return message('Swim to the hull to climb aboard');
  if (away?.type === 'deck') {
    const hook = me.harpoon;
    if (hook?.state !== 'latched' || hook.target !== away.target)
      return message('Press Q to jump into the water');
    const end = harpoonEnd(hook);
    if (hypot(away.x - end.x, away.y - end.y) > 42) return message('Move closer to the harpoon to return');
    away = { type: 'line', target: hook.target, hook, t: 1, dir: -1, x: end.x, y: end.y };
    return;
  }
  if (away?.type === 'line') {
    away.dir *= -1;
    message(away.dir === 1 ? 'Boarding' : 'Returning');
    return;
  }
  if (me.harpoon) {
    if (me.harpoon.state !== 'reel') releaseHarpoon();
    return;
  }
  let source = null,
    nearest = Infinity;
  for (const p of me.parts)
    if (p.k === 8) {
      const distance = hypot(sailor.x - p.x * 20, sailor.y - p.y * 20);
      if (distance < nearest) {
        nearest = distance;
        source = p;
      }
    }
  if (!source) return message('Press B to install a harpoon');
  const origin = harpoonAnchor(me, source),
    aim = harpoonAim(origin, source);
  const dx = aim.x - origin.x,
    dy = aim.y - origin.y,
    d = hypot(dx, dy);
  if (d <= unit) return;
  if (helm) toggleHelm();
  sailor.mount = null;
  const x = dx / d,
    y = dy / d;
  me.harpoon = {
    source,
    state: 'flight',
    ratio: 1,
    x: origin.x + x * unit + (2 * me.vx) / hz,
    y: origin.y + y * unit + (2 * me.vy) / hz,
    vx: x * harpoonSpeed,
    vy: y * harpoonSpeed,
  };
  sound('hook', origin);
  icons();
  message('Harpoon launched · F reel in');
}
function releaseHarpoon() {
  const hook = me.harpoon;
  if (!hook || hook.state === 'reel') return;
  hook.state = 'reel';
  hook.target = hook.targetPart = null;
  sound('hookReel', { x: hook.x, y: hook.y }, 0.85);
  icons();
}
function harpoonTarget(x, y, vx, vy) {
  for (const s of ships)
    if (s.alive) {
      const dx = x - s.x,
        dy = y - s.y;
      if (Math.abs(dx) > s.radius || Math.abs(dy) > s.radius) continue;
      const c = cos(s.a),
        n = sin(s.a),
        col = round((dx * c + dy * n) / 20),
        row = round((dy * c - dx * n) / 20);
      const p = s.parts.find((part) => part.x === col && part.y === row && harpoonPart(part));
      if (!p) continue;
      const facing = s.a + ((p.rot || 0) * PI) / 2;
      if (p.k === 9 && vx * sin(facing) - vy * cos(facing) > 0) continue;
      return { s, p };
    }
  return null;
}
function latchHarpoon(hook, s, p) {
  hook.state = 'latched';
  hook.target = s;
  hook.targetPart = p;
  const end = harpoonAnchor(s, p);
  hook.x = end.x;
  hook.y = end.y;
  sound('hookHit', end, 0.9);
  if (!away && s !== me) {
    const start = harpoonAnchor(me, hook.source);
    away = { type: 'line', target: s, hook, t: 0, dir: 1, x: start.x, y: start.y };
    sailor.walking = true;
    fire = heavy = false;
    icons();
    message('Harpoon latched · W move forward · S go back · Q jump');
  }
}
function pullHarpoon(s, at, dx, dy, stretch) {
  const pivot = harpoonAnchor(s, s.pivot);
  const ox = at.x - pivot.x,
    oy = at.y - pivot.y,
    d = hypot(ox, oy);
  const alignment = d ? Math.abs((ox * dx + oy * dy) / d) : 0;
  const centering = (35 - min(35, d / unit)) / 35;
  const force = (((alignment + centering) * 0.5 + (stretch / unit) ** 2) * V) / s.mass;
  s.vx = min(15 * V, max(-15 * V, s.vx + dx * force));
  s.vy = min(15 * V, max(-15 * V, s.vy + dy * force));
  s.v = hypot(s.vx, s.vy);
}
function moveHarpoon(dt) {
  const hook = me.harpoon;
  if (!hook) return;
  if (!me.alive || !me.parts.includes(hook.source)) {
    me.harpoon = null;
    if (me.alive && away?.hook === hook) enterWater(away);
    icons();
    return;
  }
  const origin = harpoonAnchor(me, hook.source);
  const offdist = hypot(hook.x - origin.x, hook.y - origin.y) - harpoonRange * hook.ratio;
  hook.ratio = max(0.2, hook.ratio - dt);
  const tickScale = dt * hz;
  if (hook.state === 'latched') {
    const target = hook.target,
      p = hook.targetPart;
    if (!target.alive || !target.parts.includes(p)) {
      releaseHarpoon();
      if (away?.hook === hook) enterWater(away);
      return;
    }
    const q = harpoonAnchor(target, p),
      dx = q.x - origin.x,
      dy = q.y - origin.y,
      d = hypot(dx, dy);
    hook.x = q.x;
    hook.y = q.y;
    if (d > harpoonRange && target !== me) {
      layout(me);
      layout(target);
      pullHarpoon(me, origin, dx / d, dy / d, d - harpoonRange);
      pullHarpoon(target, q, -dx / d, -dy / d, d - harpoonRange);
    }
    return;
  }
  const dx = hook.x - origin.x,
    dy = hook.y - origin.y,
    d = hypot(dx, dy),
    nx = dx / (d || 1),
    ny = dy / (d || 1);
  const tension = min(8 * unit, max(0, offdist) * 0.1);
  if (hook.state === 'reel') {
    const recoil = offdist > 0 ? (1000 * unit * unit) / max(d, unit) : 0;
    const speed = (7 * unit + tension + recoil) * tickScale;
    if (d <= speed + 5 * unit) {
      me.harpoon = null;
      sound('hookReset', origin, 0.65);
      icons();
      return;
    }
    hook.x -= nx * speed;
    hook.y -= ny * speed;
    return;
  }
  if (d > harpoonRange) {
    releaseHarpoon();
    return;
  }
  const vx = (hook.vx - nx * tension) * tickScale,
    vy = (hook.vy - ny * tension) * tickScale;
  const steps = Math.ceil(hypot(vx, vy) / 10);
  for (let i = 0; i < steps; i++) {
    hook.x += vx / steps;
    hook.y += vy / steps;
    if (
      hook.x <= 0 ||
      hook.y <= 0 ||
      hook.x >= world.w ||
      hook.y >= world.h ||
      terrainAt(hook.x, hook.y) === 4 ||
      hypot(hook.x - origin.x, hook.y - origin.y) > harpoonRange
    ) {
      releaseHarpoon();
      return;
    }
    const hit = harpoonTarget(hook.x, hook.y, hook.vx, hook.vy);
    if (hit) {
      latchHarpoon(hook, hit.s, hit.p);
      return;
    }
  }
}
function travel(dt) {
  const p = away;
  if (p.type === 'deck') {
    walkEnemy(p, dt);
    return;
  }
  if (p.type !== 'line') {
    swim(p, dt);
    return;
  }
  const hook = p.hook,
    b = hook.target;
  if (
    !me.parts.includes(hook.source) ||
    hook.state !== 'latched' ||
    !b?.alive ||
    !b.parts.includes(hook.targetPart)
  ) {
    releaseHarpoon();
    enterWater(p);
    return;
  }
  const start = harpoonAnchor(me, hook.source),
    end = harpoonAnchor(b, hook.targetPart);
  const d = hypot(end.x - start.x, end.y - start.y);
  if (keys.has('s')) p.dir = -1;
  if (keys.has('w')) p.dir = 1;
  p.t += (p.dir * dt * 112) / max(d, 1);
  if (p.t < 0) {
    p.landing = hook.source;
    board();
    releaseHarpoon();
    return;
  }
  p.t = min(1, p.t);
  p.x = start.x + (end.x - start.x) * p.t;
  p.y = start.y + (end.y - start.y) * p.t;
  sailor.a = atan2(end.x - start.x, start.y - end.y) - me.a;
  sailor.step += dt * 14;
  sailor.walking = true;
  if (p.t === 1 && p.dir > 0) climb(b, deckLocal(end, b));
}
function harpoonEnd(hook) {
  return hook.state === 'latched' && hook.target?.alive && hook.target.parts.includes(hook.targetPart)
    ? harpoonAnchor(hook.target, hook.targetPart)
    : hook;
}
function harpoonBarrelAngle(p) {
  const hook = me?.harpoon;
  if (hook?.source !== p)
    return sailor?.mount === p ? (p.turretAngle ?? (p.rot * PI) / 2) - (p.rot * PI) / 2 : 0;
  const start = harpoonAnchor(me, p),
    end = harpoonEnd(hook);
  return atan2(end.y - start.y, end.x - start.x) - me.a - (((p.rot || 0) - 1) * PI) / 2;
}
function drawHarpoon() {
  const hook = me.harpoon;
  if (!hook || !me.alive || !me.parts.includes(hook.source)) return;
  const start = harpoonAnchor(me, hook.source);
  const end = harpoonEnd(hook);
  const dx = end.x - start.x,
    dy = end.y - start.y,
    d = hypot(dx, dy);
  if (d < unit) return;
  const frame =
    hook.state === 'flight' ? [0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1][Math.floor(clock * hz) % 12] : 3;
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(atan2(dy, dx));
  ctx.save();
  ctx.translate(d / 2, 0);
  ctx.scale(d / 80, 1);
  stamp('Harpoon', frame, 32, 32, 0, 0, 80);
  ctx.restore();
  stamp('Harpoon', 28, 16, 16, d, 0, 40);
  ctx.restore();
}
function facingTarget(s, p) {
  const from = point(s, p.x * 20, p.y * 20),
    angle = s.a + (p.rot * PI) / 2;
  const range = (p.k === 16 ? 60 : 100) * unit,
    dx = sin(angle),
    dy = -cos(angle);
  const hits = [];
  for (const ship of ships)
    if (ship.alive)
      for (const part of ship.parts) {
        if (part === p) continue;
        const q = point(ship, part.x * 20, part.y * 20),
          x = q.x - from.x,
          y = q.y - from.y;
        const z = x * dx + y * dy;
        if (z > 0 && z <= range && Math.abs(x * dy - y * dx) < 10) hits.push({ ship, part, z, q });
      }
  hits.sort((a, b) => a.z - b.z);
  let healed = 0;
  for (const { ship, part, z, q } of hits) {
    const price = part.k === 12 ? 1 : cost[part.k],
      full = hp[part.k];
    if (p.k === 16) {
      if (!part.k || part.critical || part.fuse) break;
      part.toolReclaim = min(part.h, part.toolReclaim ?? part.h) - (full * (s === ship ? 35 : 1)) / price;
      if (part.toolReclaim <= 0) {
        pay(s, Math.floor((price * 0.85 * part.h) / full), 0);
        part.disabled = true;
        damage(ship, part, 999);
      }
    } else {
      if (
        part.critical ||
        (part.h >= full && (part.toolReclaim ?? full) >= full) ||
        (!part.k && ship.critical)
      )
        continue;
      const fee = ship === s || !part.k ? 5 : 1;
      if ((s === me ? cash : s.wallet) < fee) break;
      pay(s, -fee, 0);
      const heal = full * (part.k ? min(1, 5 / price) : 0.01);
      part.toolReclaim = min(full, min(part.h, part.toolReclaim ?? part.h) + heal);
      part.h = min(full, part.h + heal);
      healed++;
    }
    p.beam = { q, until: clock + 0.23 };
    scatter(q, 4, p.k === 16 ? '#ff8b38' : '#4fffee');
    if (p.k === 16 || healed === 5) break;
  }
  if (p.beam?.until > clock) sound('laser', from, 0.24);
}
function repulse(s, p) {
  const origin = point(s, p.x * 20, p.y * 20);
  sound('pulse', origin);
  spray(origin, 85);
  for (const ship of ships)
    if (ship.alive)
      for (const part of ship.parts) {
        const q = point(ship, part.x * 20, part.y * 20),
          dx = q.x - origin.x,
          dy = q.y - origin.y,
          d = hypot(dx, dy) / unit;
        if (d > 18) continue;
        const f = ((1 - d / 27) * (part.k === 3 || part.k === 15 ? 1.5 : 1) * hz) / ship.mass;
        ship.vx += dx * f;
        ship.vy += dy * f;
      }
  damage(s, p, 999);
}
function pointDefenseClear(from, gun, target) {
  const dx = target.x - from.x,
    dy = target.y - from.y,
    d = hypot(dx, dy);
  if (shoreHit({ x: from.x, y: from.y, vx: dx, vy: dy }, 1) <= 1) return false;
  if (d <= 8 * unit) return true;
  const reach = 1 - (8 * unit) / d;
  for (const s of ships)
    if (s.alive) {
      const x = from.x - s.x,
        y = from.y - s.y,
        c = cos(s.a),
        n = sin(s.a);
      if (Math.abs(x) > (s.radius ?? 200) + Math.abs(dx) || Math.abs(y) > (s.radius ?? 200) + Math.abs(dy))
        continue;
      const u = x * c + y * n,
        v = y * c - x * n,
        du = (dx * c + dy * n) * reach,
        dv = (dy * c - dx * n) * reach;
      for (const p of s.parts) {
        if (
          p !== gun &&
          (isWeapon(p) || isHull(p) || doorClosed(p)) &&
          Number.isFinite(segmentBox(p.x * 20 - u, p.y * 20 - v, du, dv))
        )
          return false;
      }
    }
  return true;
}
function auxiliary(s, only = null) {
  const tick = round(clock * hz);
  for (const p of s.parts) {
    if (p.k < 16 || (only && only !== p)) continue;
    if (p.k === 18 && tick >= p.pulseAt) {
      repulse(s, p);
      continue;
    }
    if (p.k === 20 && clock >= p.critical) {
      const q = point(s, p.x * 20, p.y * 20);
      damage(s, p, 999);
      blast(q, true);
      sound('boom', q);
      coreBlast(q, 250);
      continue;
    }
    if (![16, 17, 21, 22, 23].includes(p.k)) continue;
    const auto = p.k === 21 || p.k === 22,
      manual = s === me && p === sailor.mount;
    if (auto && !manual && !armed && world.warmup) continue;
    const rate = { 16: 10, 17: 14, 21: 50, 22: manual ? 40 : 60, 23: 200 }[p.k];
    if (p.lastShot !== undefined ? tick <= p.lastShot + rate : !manual && p.k !== 23 && tick <= rate)
      continue;
    if (p.k >= 21) {
      if (tick % (p.k === 23 ? 480 : 300) === 0) p.ammo = min(p.ammo + 1, p.k === 23 ? 8 : 15);
      if (!p.ammo) continue;
    }
    const pos = point(s, p.x * 20, p.y * 20);
    let angle = (p.rot * PI) / 2,
      range = 460 * unit;
    if (!auto) {
      if (s !== me || !helm || !(fire || keys.has(' '))) continue;
      const aim = aimX === null || keys.has(' ') ? me.seatAngle : localAim();
      if (cos(angle - aim) < cos(40 * deg)) continue;
      p.lastShot = tick;
      if (p.k !== 23) {
        facingTarget(s, p);
        continue;
      }
      p.ammo--;
      if (gunBlocked(s, p, angle, 0)) {
        message('Line of fire blocked');
        continue;
      }
    } else {
      let target = null;
      if (manual) {
        if (!fire && !keys.has(' ')) continue;
        angle = p.turretAngle;
        range = min(range, hypot(aimX - W / 2, aimY - cy) / scale);
      } else {
        const detection = (p.k === 21 ? 100 : 380) * unit;
        let priority = Infinity;
        function consider(q) {
          const d = hypot(q.x - pos.x, q.y - pos.y),
            score = d + (p.k === 21 && q.crew ? 80 * unit : 0);
          if (d < detection && score < priority && (p.k !== 21 || pointDefenseClear(pos, p, q))) {
            range = d;
            priority = score;
            target = q;
          }
        }
        for (const q of shots)
          if (q.owner !== s && q.life > 0 && (q.rocket || (p.k === 21 && (q.cannon || q.flak || q.pistol))))
            consider(q);
        if (!target || p.k === 21)
          for (const b of ships)
            if (b !== s && b.alive) {
              if (crewAlive(b)) consider({ ...crewPoint(b), crew: b });
              if (p.k === 22)
                for (const t of b.parts)
                  if (!t.k || isWeapon(t) || t.k === 19 || t.k === 20) consider(point(b, t.x * 20, t.y * 20));
            }
        if (!target) continue;
        angle = atan2(target.x - pos.x, pos.y - target.y) - s.a;
      }
      if (p.k !== 21 && gunBlocked(s, p, angle, 0)) continue;
      p.turretAngle = angle;
      p.lastShot = tick;
      p.ammo--;
      p.fired = clock;
      if (p.k === 21) {
        p.beam = { q: { x: target.x, y: target.y }, until: clock + 0.15 };
        sound('laser', pos, 0.6);
        if (target.crew) hurtCrew(target.crew, 0.01, s, 'weapon');
        else damageProjectile(target, target.rocket ? 0.5 : 1);
        continue;
      }
    }
    armed = true;
    const rocket = p.k === 23,
      a = s.a + angle;
    const spread = rocket ? 0 : random() * (manual ? 1.5 : 2.25) * V,
      dir = rocket ? 0 : random() * 2 * PI;
    const offsetX = rocket ? s.vx : cos(dir) * spread,
      offsetY = rocket ? s.vy : sin(dir) * spread;
    const muzzle = rocket ? 20 : 9 * unit;
    const speed = (rocket ? 3 : 9) * V,
      life = rocket ? 25 : max(0.25, 0.05 + range / unit / 9 / 32);
    shots.push({
      x: pos.x + muzzle * sin(a),
      y: pos.y - muzzle * cos(a),
      vx: sin(a) * speed + offsetX,
      vy: -cos(a) * speed + offsetY,
      a,
      owner: s,
      rocket,
      flak: !rocket,
      life,
      born: tick,
      seen: [],
    });
    sound(rocket ? 'rocket' : 'flak', pos, 0.85);
  }
}
function guideRocket(q) {
  if (q.owner === me && crewSeat(me) && fire && aimX !== null) {
    const dx = (aimX - W / 2) / scale,
      dy = (aimY - cy) / scale,
      f = min(1, (225 * unit) / (hypot(dx, dy) || 1));
    const target = point({ ...viewOrigin(), a: heading() }, dx * f, dy * f),
      diff = atan2(target.x - q.x, q.y - target.y) - q.a;
    q.a += max(-3 * deg, min(3 * deg, atan2(sin(diff), cos(diff))));
  }
  if (round(clock * hz) - q.born > 15) {
    q.vx += sin(q.a) * V * 0.4;
    q.vy -= cos(q.a) * V * 0.4;
    if (round(clock * hz) % 3 === 0) effect('GenericSmoke1', q, 32, 24, 8, 24);
  }
}
function ordnanceShape(q, p, ship, fragment) {
  if (isHull(p) || p.k === 14) return true;
  if (ship === q.owner) return false;
  if (!p.k || p.k === 19 || p.k === 20 || p.k === 10 || isWeapon(p)) return true;
  return p.k === 7 && (fragment || (q.rocket && crewSeat(ship) === p));
}
function ordnanceProjectileRadius(q) {
  return (q.rocket ? 4 : q.cannon ? 3 : q.pistol ? 1.5 : 1) * unit;
}
function ordnanceRay(q, dt, hit = null, fragment = false) {
  if (!q.flak && !q.rocket && (q.cannon || q.pistol)) return hit;
  if (q.rocket && round(clock * hz) - q.born <= 4) return null;
  const dx = q.vx * dt,
    dy = q.vy * dt;
  let nearest = hit,
    limit = hit?.f ?? Infinity;
  if (q.flak || q.rocket)
    for (const s of ships)
      if (s.alive) {
        const x = q.x - s.x,
          y = q.y - s.y;
        if (
          Math.abs(x) <= (s.radius ?? 200) + Math.abs(dx) &&
          Math.abs(y) <= (s.radius ?? 200) + Math.abs(dy)
        ) {
          const c = cos(s.a),
            n = sin(s.a),
            u = x * c + y * n,
            v = y * c - x * n,
            du = dx * c + dy * n,
            dv = dy * c - dx * n;
          for (const p of s.parts) {
            if (!ordnanceShape(q, p, s, fragment) || (p.k === 9 && !fragment && !plankStops(p, du, dv)))
              continue;
            const f = segmentBox(p.x * 20 - u, p.y * 20 - v, du, dv);
            if (f < limit) {
              nearest = { s, p, f };
              limit = f;
            }
          }
        }
        nearest = handRay(s, q, dx, dy, nearest);
        limit = nearest?.f ?? Infinity;
        if (s === q.owner || !crewAlive(s) || crewSeat(s)) continue;
        const b = crewPoint(s),
          f = crewCircleEntry(q.x - b.x, q.y - b.y, dx, dy);
        if (f < limit) {
          nearest = { s, crew: true, f };
          limit = f;
        }
      }
  for (const p of shots) {
    if (
      p === q ||
      p.life <= 0 ||
      p.owner === q.owner ||
      !(p.rocket || (q.flak && (p.flak || p.pistol || p.cannon)))
    )
      continue;
    const x = fragment ? p.x : (p.stepX ?? p.x),
      y = fragment ? p.y : (p.stepY ?? p.y);
    const tx = fragment ? 0 : (p.stepVX ?? p.vx) * dt,
      ty = fragment ? 0 : (p.stepVY ?? p.vy) * dt;
    const radius = ordnanceProjectileRadius(p) + (fragment ? 0 : ordnanceProjectileRadius(q));
    const scale = (2.5 * unit) / radius;
    const f = crewCircleEntry((q.x - x) * scale, (q.y - y) * scale, (dx - tx) * scale, (dy - ty) * scale);
    if (f < limit) {
      nearest = { projectile: p, at: { x: x + tx * f, y: y + ty * f }, f };
      limit = f;
    }
  }
  return nearest;
}
function damageProjectile(q, amount, at) {
  if (q.life <= 0 || q.detonated) return;
  q.durability = (q.durability ?? 1) - amount;
  if (q.durability > 1e-8) return;
  if (at) {
    q.x = at.x;
    q.y = at.y;
  }
  impact(q, false);
}
function ordnanceDamage(q, hit, direct) {
  const { s, p, projectile, at } = hit;
  if (projectile) {
    const amount = q.flak ? (projectile.rocket ? 0.25 : 0.06) * (direct ? 7 : 1) : 4;
    damageProjectile(projectile, amount, at);
    return;
  }
  if (hit.hand) {
    woundHand(s, hit.hand, q.flak ? 0.3 * (direct ? 7 : 1) : 1.4);
    return;
  }
  if (hit.crew) {
    hurtCrew(s, q.flak ? 0.3 * (direct ? 7 : 1) : 1.4, q.owner, 'weapon', at ?? crewPoint(s));
    return;
  }
  if (!s?.alive || !s.parts.includes(p)) return;
  const k = p.k,
    weapon = isWeapon(p),
    core = !k || k === 19 || k === 20,
    engine = k === 3 || k === 15;
  const base = q.flak
    ? k === 3 || k === 9
      ? 0.2
      : k === 15
        ? 0.4
        : k === 14
          ? 0.3
          : weapon || core || k === 7 || k === 10
            ? 0.1
            : 0.06
    : k === 15
      ? 5
      : k === 3 || k === 9
        ? 3
        : k === 7 || weapon
          ? 2.5
          : k === 19
            ? 1.5
            : core
              ? 0.65
              : 1.4;
  const award = q.flak
    ? k === 10
      ? 4
      : engine
        ? 2
        : !k
          ? 8
          : k === 20
            ? 6
            : weapon
              ? 5
              : 0
    : !direct
      ? 0
      : k === 10
        ? 20
        : engine
          ? 15
          : !k
            ? 30
            : k === 20
              ? 25
              : weapon
                ? 20
                : isHull(p)
                  ? 15
                  : 0;
  if (s !== q.owner && award) pay(q.owner, award * (world.vortex ? 3 : 1));
  if (k === 10 && (q.flak || direct)) light(s, p);
  else damage(s, p, base * (q.flak ? (direct ? 7 : 1) : direct ? 1 : 0.5), q.owner);
}
function ordnanceHit(q, hit) {
  if (q.detonated) return;
  q.detonated = true;
  q.life = 0;
  blast(q);
  sound(q.flak ? 'flakHit' : 'boom', q, 0.65);
  if (hit) ordnanceDamage(q, hit, true);
  if (q.flak) {
    if (hit) return;
    const range = 50 * unit,
      angle = random() * 2 * PI;
    for (let i = 0; i < 12; i++) {
      const a = angle + (i * PI) / 6,
        ray = { x: q.x, y: q.y, vx: sin(a) * range, vy: -cos(a) * range, owner: q.owner, flak: true };
      const target = ordnanceRay(ray, 1, null, true);
      if (target && target.f < shoreHit(ray, 1)) ordnanceDamage(q, target, false);
    }
    return;
  }
  const radius = 8 * unit;
  for (const s of ships)
    if (s.alive)
      for (const p of s.parts) {
        if (!p.k || hasCrewSeat(p)) continue;
        const z = point(s, p.x * 20, p.y * 20);
        if (hypot(z.x - q.x, z.y - q.y) <= radius) ordnanceDamage(q, { s, p }, false);
      }
}

function restricted(k) {
  return world.warmup && [4, 6, 10, 11, 13, 21, 22, 23].includes(k);
}
function economy() {
  const tick = round(clock * hz);
  for (const p of world.stations) {
    if (tick < (p.check ?? 40)) continue;
    const team = ships.find((s) => {
      if (
        !crewAlive(s) ||
        s.id === p.owner ||
        (s === me && away?.dead) ||
        (p.claim !== undefined && p.claim !== s.id)
      )
        return false;
      const q = crewPoint(s);
      return hypot(q.x - p.x, q.y - p.y) <= 8 * unit;
    });
    if (team) p.claim = team.id;
    p.progress = max(0, (p.progress || 0) + (team ? 1 : -1));
    if (p.progress >= 25) {
      p.owner = p.claim;
      p.progress = 0;
      sound('capture', me);
      message(fleet[p.owner] + ' captured a station');
    }
    if (!p.progress) p.claim = undefined;
    p.check = tick + (p.progress ? 15 : 40);
  }
  if (world.vortex) return;
  if (tick % 30 === 0) collectTreasure(tick);
  if (tick % 150) return;
  for (const s of ships)
    if (s.alive) {
      const balance = s === me ? cash : s.wallet;
      const engines = 1 + s.parts.filter((p) => p.k === 3 || p.k === 15).length;
      const count = s.parts.filter((p) => p.k !== 12).length;
      if (
        crewAlive(s) &&
        (s !== me || !held) &&
        balance < 50 &&
        (Math.floor((count - engines) / engines) > 3 || world.warmup)
      )
        pay(s, min(15, 50 - balance), 0);
      if (crewAlive(s)) pay(s, 4 * world.stations.filter((p) => p.owner === s.id).length);
      if (s === me && s.hands && s.wallet < 50) s.wallet = min(50, s.wallet + 15);
    }
}
function station(p) {
  stamp('Station', 0, 16, 16, p.x, p.y, 40, p.owner ?? 0);
  if (p.owner !== undefined) ring(p.x, p.y, 19, colors[p.owner], 2);
  if (p.progress) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 22, -PI / 2, PI * ((2 * p.progress) / 25 - 0.5));
    ctx.strokeStyle = colors[p.claim];
    ctx.lineWidth = 4;
    ctx.stroke();
  }
}
const explosions = [];
function detonate(s, p) {
  if (!p.disabled) explosions.push({ ...point(s, p.x * 20, p.y * 20), owner: s });
}
function light(s, p) {
  if (p.fuse || p.disabled || p.spent) return;
  p.fuse = clock + 2;
  sound('timer', point(s, p.x * 20, p.y * 20));
}
function resolveBlasts() {
  for (const chunk of wrecks)
    for (const p of chunk.parts) {
      if (p.k === 10 && p.fuse && clock + 1e-8 >= p.fuse && !p.spent && !p.disabled) {
        damageDebris(chunk, p, 999);
      }
    }
  for (const s of ships)
    for (const p of s.parts) if (p.k === 10 && p.fuse && clock + 1e-8 >= p.fuse) damage(s, p, 999);
  for (const blastPoint of explosions) {
    blast(blastPoint, true);
    sound('boom', blastPoint);
    for (const chunk of wrecks) {
      if (!chunk.geometry) continue;
      for (const p of chunk.parts) {
        const q = point(chunk, p.x * 20, p.y * 20),
          d = hypot(q.x - blastPoint.x, q.y - blastPoint.y) / unit;
        if (d > 16 || p.spent) continue;
        if (p.k === 10) light(chunk, p);
        else damageDebris(chunk, p, d > 13 ? 2.5 : 5);
      }
    }
    for (const s of ships)
      if (s.alive) {
        layout(s);
        for (const h of s.hands || []) {
          const q = point(s, h.x, h.y);
          if (hypot(q.x - blastPoint.x, q.y - blastPoint.y) <= 16 * unit) woundHand(s, h, 5);
        }
        const human = crewPoint(s);
        if (hypot(human.x - blastPoint.x, human.y - blastPoint.y) <= 16 * unit)
          hurtCrew(s, 5, blastPoint.owner, 'blast');
        const hits = [];
        for (const p of s.parts) {
          const q = point(s, p.x * 20, p.y * 20),
            x = (q.x - blastPoint.x) / unit,
            y = (q.y - blastPoint.y) / unit,
            d = hypot(x, y);
          if (d > 16) continue;
          s.vx += (x * 0.15 * V) / s.mass;
          s.vy += (y * 0.15 * V) / s.mass;
          if (p.k === 10) light(s, p);
          hits.push({ p, amount: d > 13 ? 2.5 : 5 });
        }
        for (const { p, amount } of hits) {
          if (!s.parts.includes(p)) continue;
          const value = !p.k
            ? 35
            : p.k === 10 || isWeapon(p) || p.k === 7
              ? 20
              : isHull(p) || p.k === 14
                ? 15
                : p.k === 1
                  ? 5
                  : 0;
          if (value && s !== blastPoint.owner && p.h > 0)
            pay(blastPoint.owner, max(1, Math.floor((value * min(amount, p.h)) / hp[p.k])));
          if (p.k !== 10) damage(s, p, amount, blastPoint.owner);
        }
      }
  }
  explosions.length = 0;
}
function equipment(key) {
  if (mode !== 'battle' || away || endAt || !crewAlive(me)) return;
  const kind = { t: 13, c: 12, x: 10, v: 18 }[key];
  if (key === 't' && sailor.mount) return dismount();
  if (key === 't' && helm) return message('Press E to leave the helm');
  const distance = (p) => hypot(p.x * 20 - sailor.x, p.y * 20 - sailor.y);
  const part = me.parts
    .filter((p) => (p.k === kind || (kind === 13 && p.k === 22)) && !p.fuse && !p.pulseAt)
    .sort((a, b) => distance(a) - distance(b))[0];
  if (!part) return message('Install ' + names[kind] + ' with B');
  if (kind === 13) {
    if (distance(part) > 32) return message('Move closer to the heavy machine gun');
    mountStation(part);
  } else if (kind === 18) {
    part.pulseAt = round(clock * hz) + 40;
    message('Repulsor activated');
  } else if (kind === 10) {
    light(me, part);
    armed = true;
    message('Bomb armed · 2 s');
  } else decouple();
}
let camAngle = 0,
  camZoom = 1;
function heading() {
  return mode === 'dock' ? me.a : camAngle;
}
function viewOrigin() {
  return mode === 'dock' ? me : away || point(me, sailor.x, sailor.y);
}
function localAim() {
  return heading() - me.a + atan2(aimX - W / 2, cy - aimY);
}
function zoomStep(direction) {
  camZoom = min(2, max(0.5, camZoom * (direction > 0 ? 0.5 : 2)));
}
// SunkShipSpawner.as / SunkShip.as. One captain per side in local duels.
function collectTreasure(tick) {
  const { w, h, treasure } = world;
  if (tick % 60 === 0 && treasure.reduce((sum, p) => sum + p.amount, 0) < ships.length * 500) {
    const radius = min((Math.sqrt(w * h) / 20) * 2.5, 700) * unit,
      penalty = max(0, 1 - tick / 162000);
    for (let i = 0; i < (penalty > 0.4 ? 15 : 5); i++) {
      const span = i < 5 ? 0.4 : penalty;
      const x = w / 2 + span * (2 * random() - 1) * (w / 2 - 80 * unit),
        y = h / 2 + span * (2 * random() - 1) * (h / 2 - 80 * unit);
      const dist = (p) => hypot(x - p.x, y - p.y);
      if (
        treasure.some((p) => dist(p) < radius) ||
        (penalty >= 0.2 && ships.some((s) => dist(s) < radius * 0.5))
      )
        continue;
      if (terrainAt(x, y)) break;
      const amount = max(100, Math.floor(200 * (1 - hypot(x - w / 2, y - h / 2) / min(w, h))));
      treasure.push({
        x,
        y,
        amount,
        born: tick,
        angle: random() * PI * 2,
        size: (17 * unit * amount) / 60,
        ttl: 15,
      });
      break;
    }
  }
  for (const p of treasure) {
    const distance = (s) => hypot(p.x - s.x, p.y - s.y);
    if (!p.amount) {
      if (ships.some((s) => distance(s) <= 195 * unit)) p.ttl = 15;
      p.ttl--;
      continue;
    }
    if (tick === p.born) continue;
    let collected = false;
    for (const s of ships)
      if (crewAlive(s) && (s !== me || !away) && distance(s) <= 65 * unit) {
        const amount = Math.ceil(p.amount * 0.13),
          last = p.amount - amount <= 50;
        pay(s, last ? 50 : amount);
        if (s === me) sound('coin', s, 0.6);
        collected = true;
        p.amount = last ? 0 : p.amount - amount;
        if (!p.amount) break;
      }
    if (!collected) {
      if (p.amount < 50) p.ttl = 0;
      else if (p.amount < 100 || tick - p.born > 3600) p.amount -= 2;
    }
  }
  world.treasure = treasure.filter((p) => p.ttl > 0);
}
function criticalStart(s) {
  if (s.parts.length < 10) return;
  s.parts.forEach((p, i) => {
    if (!p.k || (i % 4 === 0 && p.k !== 12)) p.burstTick = round(clock * hz) + 20 + Math.floor(random() * 80);
  });
}
function criticalTick(s) {
  const tick = round(clock * hz);
  for (const p of s.parts)
    if (tick > p.burstTick && s.parts.includes(p)) {
      p.burstTick = tick + 20 + Math.floor(random() * 45);
      const q = point(s, p.x * 20, p.y * 20);
      blast(q);
      sound('boom', q, 0.36, 1.35);
      if (p.k) damage(s, p, hp[p.k] * 0.25);
    }
}
function coreBlast(s, radius = 25 * 20) {
  for (const other of ships)
    if (other !== s && other.alive) {
      for (const p of other.parts) {
        const q = point(other, p.x * 20, p.y * 20),
          d = hypot(q.x - s.x, q.y - s.y);
        if (d > radius || p.critical) continue;
        if (p.k === 10) light(other, p);
        else damage(other, p, max(0.1, hp[p.k] * 1.5 * (1 - d / radius)));
      }
    }
}
function startVortex() {
  if (!world || world.vortex || endAt || mode !== 'battle') return false;
  const tick = round(clock * hz);
  world.vortex = {
    x: world.w / 2,
    y: world.h / 2,
    born: tick,
    force: 1,
    angle: 90 * deg,
    nextDamage: (Math.floor((tick + 300) / hz) + 1) * hz,
    nextSound: clock,
    particles: [],
  };
  armed = true;
  message('Whirlpool active · Last ship afloat wins');
  return true;
}
function vortexPullShip(s, vortex, mass, mothership, at = s) {
  const dx = at.x - vortex.x,
    dy = at.y - vortex.y,
    d = hypot(dx, dy);
  if (!d) return;
  const distance = d / unit,
    factor = distance > 600 ? 3 : distance > 315 || distance < 50 ? 2 : 1;
  const x = dx / d,
    y = dy / d,
    c = cos(vortex.angle),
    n = sin(vortex.angle);
  const resistance = mothership ? Math.sqrt(mass) * 65 : max(200, mass * 35);
  const scale = (vortex.force * V) / resistance,
    swirl = scale / (factor * factor);
  s.vx -= x * scale * factor + (x * c - y * n) * swirl;
  s.vy -= y * scale * factor + (y * c + x * n) * swirl;
}
function vortexPullSwimmer(vortex) {
  if (away?.type !== 'swim' || away.dead || away.ashore) return;
  const dx = away.x - vortex.x,
    dy = away.y - vortex.y,
    d = hypot(dx, dy);
  if (!d) return;
  const x = dx / d,
    y = dy / d,
    c = cos(75 * deg),
    n = sin(75 * deg);
  const radial = min(1, d / (500 * unit)),
    swirl = (1 - radial) * 2.5;
  const force = min(5, vortex.force) * unit * 0.5;
  const nextX = min(world.w - 5, max(5, away.x - (x * radial + (x * c - y * n) * swirl) * force));
  const nextY = min(world.h - 5, max(5, away.y - (y * radial + (y * c + x * n) * swirl) * force));
  if (terrainAt(nextX, nextY) !== 4) {
    away.x = nextX;
    away.y = nextY;
  }
}
function vortexDamage(vortex) {
  const outer = 50 * unit,
    center = 15 * unit;
  for (const s of ships)
    if (s.alive) {
      const crew = crewPoint(s),
        distance = hypot(crew.x - vortex.x, crew.y - vortex.y);
      if (distance < center) hurtCrew(s, 999, null, 'drown', crew);
      else if (distance < outer && s === me && away?.type === 'swim' && !away.dead && !away.ashore)
        hurtCrew(s, 0.25, null, 'drown', crew);
      if (hypot(s.x - vortex.x, s.y - vortex.y) > outer + s.radius) continue;
      for (const p of s.parts) {
        if (!s.alive) break;
        const q = point(s, p.x * 20, p.y * 20),
          d = hypot(q.x - vortex.x, q.y - vortex.y);
        if (d < center) {
          if (!p.k) s.critical = clock || Number.EPSILON;
          damage(s, p, 999);
        } else if (d < outer && random() < 0.5) damage(s, p, 0.25);
      }
    }
  for (let i = wrecks.length - 1; i >= 0; i--) {
    const chunk = wrecks[i];
    const kept = chunk.parts.filter((p) => {
      const q = point(chunk, p.x * 20, p.y * 20);
      return hypot(q.x - vortex.x, q.y - vortex.y) >= center;
    });
    if (!kept.length) wrecks.splice(i, 1);
    else if (kept.length !== chunk.parts.length) {
      chunk.parts = kept;
      delete chunk.mass;
    }
  }
}
function vortexParticles(vortex, tick) {
  const particles = vortex.particles,
    c = cos(vortex.angle),
    n = sin(vortex.angle);
  if (tick % (reduced ? 10 : 5) === 0) {
    const phase = Math.floor(tick / 6),
      r = 225 * unit;
    const x = cos(phase) * r,
      y = sin(phase) * r;
    particles.push({ x, y, born: tick }, { x: -x, y: -y, born: tick });
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i],
      d = hypot(p.x, p.y);
    if (d < 30 * unit || tick - p.born >= 160) {
      particles.splice(i, 1);
      continue;
    }
    const x = p.x / d,
      y = p.y / d;
    const inward = (275 * unit) / (d / unit + 20),
      swirl = d / 30;
    p.x -= x * inward + (x * c - y * n) * swirl;
    p.y -= y * inward + (y * c + x * n) * swirl;
  }
}
function vortexTick() {
  const vortex = world?.vortex;
  if (!vortex || endAt) return;
  const tick = round(clock * hz);
  const listener = away || me;
  if (
    clock >= vortex.nextSound &&
    audio &&
    !muted &&
    samples.vortex &&
    hypot(listener.x - vortex.x, listener.y - vortex.y) < 2400
  ) {
    sound('vortex', vortex, 3);
    vortex.nextSound = clock + samples.vortex.duration;
  }
  for (const s of ships)
    if (s.alive) {
      layout(s);
      const pivot = point(s, s.pivot.x * 20, s.pivot.y * 20);
      vortexPullShip(s, vortex, s.mass, true, pivot);
    }
  for (const chunk of wrecks) {
    chunk.mass ??= chunk.parts.reduce((mass, p) => mass + weights[p.k], 0);
    vortexPullShip(chunk, vortex, chunk.mass, false);
  }
  vortexPullSwimmer(vortex);
  vortexParticles(vortex, tick);
  if (tick >= vortex.nextDamage) {
    vortex.nextDamage += hz;
    vortex.force += 0.4;
    vortex.angle = max(0, vortex.angle - 0.2 * deg);
    vortexDamage(vortex);
  }
}
function drawVortex() {
  const vortex = world?.vortex;
  if (!vortex) return;
  const tick = clock * hz;
  ctx.save();
  ctx.translate(vortex.x, vortex.y);
  ctx.save();
  ctx.rotate(-(tick - vortex.born) * 6 * deg);
  stamp('Whirlpool', 0, 32, 32, 0, 0, 64 * unit);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.72;
  for (const p of vortex.particles)
    stamp('water_whirl', min(7, Math.floor((tick - p.born) / 20)), 16, 16, p.x, p.y, 16 * unit);
  ctx.restore();
  ctx.restore();
}
function updateCarriedMass() {
  for (const s of ships) s.carryMass = 0;
  if (!held || !crewAlive(me)) return;
  const support = crewSupport(crewPoint(me), me);
  if (support) support.carryMass = 2.5 * weights[deckWork.kind];
}
function tick(dt) {
  for (const s of ships) remember(s);
  remember(sailor);
  remember(away);
  remember(shark);
  clock += dt;
  effectsStep(dt);
  bloodTick(dt);
  if (!endAt) {
    if (
      !armed &&
      ships.some((s) => s !== me && s.alive && hypot(s.x - me.x, s.y - me.y) < 640 + s.radius + me.radius)
    )
      armed = true;
    if (world.warmup && (armed || round(clock * hz) >= 151 * hz)) finishPrep();
    crewTick();
    if (crewAlive(me)) {
      walk(dt);
      deckToolsTick();
    }
    updateCarriedMass();
    vortexTick();
    for (const s of ships)
      if (s.alive) {
        if (s.critical) {
          criticalTick(s);
          if (clock + 1e-8 >= s.critical) {
            damage(
              s,
              s.parts.find((p) => !p.k),
              0,
            );
            continue;
          }
          if (round(clock * 30) % 3 === 0) scatter(s, 3, colors[s.id], 120);
        }
        drive(s, dt);
        if (s.alive) {
          handsTick(s, dt);
          auxiliary(s);
        }
      }
    for (const s of ships)
      for (const b of ships)
        if (s.alive && b.alive && s.id < b.id) {
          collide(s, b);
        }
    moveHarpoon(dt);
    for (const q of shots) {
      q.stepX = q.x;
      q.stepY = q.y;
      q.stepVX = q.vx;
      q.stepVY = q.vy;
    }
    for (const q of shots) if (q.life > 0) fly(q, dt);
    shots = shots.filter((q) => q.life > 0);
    resolveBlasts();
    syncBoarder();
    economy();
  }
  for (const b of bits) {
    b.life -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.spin !== undefined) {
      b.angle += b.spin * dt;
      b.vx *= 0.91;
      b.vy *= 0.91;
      b.spin *= 0.94;
      if (b.life <= 0) foam.push({ x: b.x, y: b.y, vx: 0, vy: 0, age: 0, ttl: 0.32, w: 14 });
    }
  }
  bits = bits.filter((b) => b.life > 0);
  if (!ships.some((s) => s.alive && s.critical) && ships.filter((s) => s.alive).length <= 1) {
    if (!endAt) {
      endAt = clock + 1.25;
      shots = [];
      away = null;
      shark = null;
      icons();
    }
    if (clock < endAt) return;
    mode = 'end';
    dialog(
      !ships.some((s) => s.alive) ? 'Draw' : me.alive ? 'Victory!' : 'Core destroyed',
      round(clock) +
        ' s of combat. ' +
        (me.alive
          ? 'Your ship was the last one afloat.'
          : 'Press B to reinforce your hull in the next match.'),
      true,
    );
  }
}
function ocean() {
  const r = (...a) => rectangle(ctx, ...a);
  const dock = mode === 'dock';
  sea();
  if (!dock) drawVortex();
  surfaceFX();
  if (!dock) drawHarpoon();
  if (!dock) {
    for (const b of bits) {
      ctx.globalAlpha = min(1, b.life * 1.5);
      if (b.spin === undefined) {
        r(b.x, b.y, b.size, b.size, b.color);
        continue;
      }
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      r(-b.size / 2, -1, b.size, 3, '#211d1e');
      r(-b.size / 2, -2, b.size, 2, b.color);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    for (const s of ships)
      if (s.alive && hypot(s.x - (away || me).x, s.y - (away || me).y) < (hypot(W, H) / scale) * 0.71 + 200) {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.a);
        drawShip(s.parts, s.id);
        if (s === me && !away) character();
        ctx.restore();
      }
    if (away) drawAway();
    drawBlood();
    fireFX();
    visuals();
    drawDeckTools();
  } else {
    ctx.translate(me.x, me.y);
    ctx.rotate(me.a);
    const k = hover?.tool === removePart ? removePart : selected;
    const checks = previewPlacement(k);
    const good = checks && !checks.error;
    const l = panX - W / 2 / scale,
      t = panY - cy / scale,
      right = l + W / scale,
      bottom = t + H / scale;
    ctx.beginPath();
    for (let x = Math.floor((l + 10) / 20) * 20 - 10; x < right; x += 20) {
      ctx.moveTo(x, t);
      ctx.lineTo(x, bottom);
    }
    for (let y = Math.floor((t + 10) / 20) * 20 - 10; y < bottom; y += 20) {
      ctx.moveTo(l, y);
      ctx.lineTo(right, y);
    }
    ctx.strokeStyle = '#92d7ff32';
    ctx.lineWidth = 0.8 / scale;
    ctx.stroke();
    drawShip(plan, 0);
    character();
    if (checks && !showMap) {
      const shade = good ? (k === removePart ? '#ffcd92' : '#a2ffe3') : '#ff917a';
      for (const { x, y } of checks.cells || [hover]) {
        if (!inBuildGrid({ x, y })) continue;
        if (k !== removePart && k !== repairPart && !plan.some((p) => p.x === x && p.y === y)) {
          ctx.save();
          ctx.translate(x * 20, y * 20);
          ctx.globalAlpha = good ? 0.76 : 0.5;
          sprite(k, colors[0], 1, { rot: rotation, barrel: 0 });
          ctx.restore();
        }
        r(x * 20 - 10, y * 20 - 10, 20, 20, good ? '#a2ffe322' : '#ff55384d');
        ctx.strokeStyle = shade;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(x * 20 - 10, y * 20 - 10, 20, 20);
      }
    }
    const instruction =
      k === removePart
        ? 'Select a part to remove.'
        : k === repairPart
          ? 'Select a damaged part.'
          : weaponHelp(k) || 'Select an empty tile next to the hull.';
    const estimate =
      checks?.delta === undefined
        ? instruction
        : checks.loose?.length
          ? 'Will detach ' + checks.loose.length + ' part(s) from the Nexus'
          : checks.delta > 0
            ? 'Refunds $' + checks.delta
            : checks.delta < 0
              ? 'Costs $' + -checks.delta
              : 'No gold refund.';
    const status = time < until ? notice : checks?.error || estimate;
    label('buildStatus', status + '\n' + buildPerformance());
    $('buildStatus').classList.toggle('invalid', !!checks?.error && time >= until);
  }
  ctx.restore();
}
function labels() {
  for (const s of ships)
    if (s.alive && s !== me) {
      const origin = viewOrigin(),
        dx = s.x - origin.x,
        dy = s.y - origin.y,
        x = (dx * cos(heading()) + dy * sin(heading())) * scale,
        y = (dy * cos(heading()) - dx * sin(heading())) * scale;
      const f = min(1, (W / 2 - 40) / Math.abs(x), ((y < 0 ? cy : H - cy) - 85) / Math.abs(y));
      ctx.save();
      ctx.translate(W / 2 + x * f, cy + y * f);
      if (f < 1) {
        ctx.rotate(atan2(y, x));
        ctx.fillStyle = colors[s.id];
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(-7, -8);
        ctx.lineTo(-7, 8);
        ctx.fill();
      } else {
        ctx.translate(0, -87 * scale);
        ctx.textAlign = 'center';
        ctx.font = 'bold 13px monospace';
        rectangle(ctx, -28, -14, 56, 19, '#132f46');
        ctx.fillStyle = colors[s.id];
        ctx.fillText(fleet[s.id], 0, 0);
      }
      ctx.restore();
    }
}
const svg = (body) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">' +
  body +
  '</svg>';
const wheel = svg(
  '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 1v22M1 12h22M4 4l16 16M4 20 20 4"/>',
);
function icons() {
  $('build').hidden = !!away;
  $('helm').hidden = !!away && (away.type !== 'swim' || !!away.dead);
  $('dive').hidden = $('rope').hidden = !!away?.dead || away?.type === 'swim';
  $('rope').innerHTML = away ? 'Reverse <kbd>F</kbd>' : 'Harpoon <kbd>F</kbd>';
  $('sound').innerHTML = svg(
    '<path d="M3 9h4l5-5v16l-5-5H3z"/>' +
      (muted ? '<path d="m16 9 6 6m0-6-6 6"/>' : '<path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>'),
  );
  $('sound').setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
  $('help').innerHTML = svg('<path d="M8 5v14m8-14v14" stroke-width="4"/>');
  interactionLabel();
}
$('sound').onclick = () => {
  muted = !muted;
  icons();
  mix();
};
function label(id, value) {
  if ($(id).textContent !== value) $(id).textContent = value;
}
function camera(dt) {
  if (mode !== 'battle') return;
  const ease = reduced ? 1 : 1 - Math.exp(-dt * 12);
  let target = camAngle;
  if (away?.dead) target = 0;
  else if (away?.type === 'deck')
    target = away.target.a + (round((camAngle - away.target.a) / (PI / 2)) * PI) / 2;
  else if (away?.ashore) target = (round(camAngle / (PI / 2)) * PI) / 2;
  else if (!away) {
    if (helm || sailor.mount) target = me.a + (helm ? me.seatAngle : ((sailor.mount.rot || 0) * PI) / 2);
    else target = me.a + (round((camAngle - me.a) / (PI / 2)) * PI) / 2;
  }
  camAngle += atan2(sin(target - camAngle), cos(target - camAngle)) * ease;
  const zoom = away?.dead && away.dead - clock > 5 ? 2 : camZoom;
  scale += (min(1.65, W / 520, H / 400) * zoom - scale) * ease;
  cy = H / 2;
}

function remember(p) {
  if (p) {
    p.prevX = p.x;
    p.prevY = p.y;
    p.prevA = p.a;
  }
}
function blend(p, f) {
  if (!p || p.prevX === undefined) return;
  p.endX = p.x;
  p.endY = p.y;
  p.endA = p.a;
  p.x = p.prevX + (p.x - p.prevX) * f;
  p.y = p.prevY + (p.y - p.prevY) * f;
  if (p.prevA !== undefined && p.omega !== undefined) p.a = p.prevA + (p.a - p.prevA) * f;
}
function restore(p) {
  if (!p || p.endX === undefined) return;
  p.x = p.endX;
  p.y = p.endY;
  p.a = p.endA;
}
function paint() {
  const f = mode === 'battle' ? min(1, max(0, acc * hz)) : 1;
  for (const s of ships) blend(s, f);
  blend(sailor, f);
  blend(away, f);
  blend(shark, f);
  ctx.imageSmoothingEnabled = false;
  ocean();
  radar();
  bubble();
  if ((armed || world.classic) && !showMap && !away && mode !== 'dock') labels();
  for (const s of ships) restore(s);
  restore(sailor);
  restore(away);
  restore(shark);
}

let last = performance.now();
function frame(now) {
  const dt = max(0, min(0.25, (now - last) / 1000));
  last = now;
  if (!$('modal').open) {
    time += dt;
    if (mode === 'battle') {
      camera(dt);
      acc += dt;
      while (acc + 1e-10 >= 1 / hz && mode === 'battle') {
        tick(1 / hz);
        acc -= 1 / hz;
      }
    }
  }
  mix();
  paint();
  hud();
  requestAnimationFrame(frame);
}
loadSprites()
  .then(() => {
    createUI();
    initDeckTools();
    setupSocial();
    launch();
    requestAnimationFrame(frame);
  })
  .catch((e) => {
    label('title', 'Could not load the game: ' + e.message);
    console.error(e);
  });
