// Start at the top of the page when the opening plays or the page is refreshed. A shared link to an artist still works.
const root = document.documentElement;
const reloaded = performance.getEntriesByType('navigation')[0]?.type === 'reload';
const toArtist = !reloaded && [...document.querySelectorAll('.tabs a')].some((a) => a.hash === location.hash);
const toTop = () => { if (!toArtist) scrollTo({ top: 0, behavior: 'instant' }); };
if (!toArtist && (reloaded || root.classList.contains('intro'))) {
  history.scrollRestoration = 'manual';
  try { if (location.hash) history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* previews may block this */ }
  toTop();
  addEventListener('load', toTop);
}

// All sound is made here in code, no audio files. Browsers stay silent until the visitor taps something.
const sound = (() => {
  let ctx;
  let live; // the opening's own volume, so skipping can cut it off
  let on = false;
  try { on = localStorage.sound === 'on'; } catch (e) { /* private mode */ }
  const button = document.querySelector('#sound');
  const show = () => button.setAttribute('aria-pressed', String(on));
  show();

  const noise = (c, seconds, shape) => {
    const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (shape ? shape(i / data.length) : 1);
    return buffer;
  };
  // Everything runs through a limiter, plus a short room echo.
  const room = (c) => {
    const master = c.createGain();
    const limit = c.createDynamicsCompressor();
    limit.threshold.value = -14;
    limit.ratio.value = 14;
    limit.attack.value = 0.001;
    limit.release.value = 0.12;
    const out = c.createGain();
    out.gain.value = 0.5;
    const echo = c.createConvolver();
    echo.buffer = noise(c, 1.5, (v) => (1 - v) ** 4);
    const wet = c.createGain();
    wet.gain.value = 0.3;
    master.connect(limit);
    master.connect(echo).connect(wet).connect(limit);
    limit.connect(out).connect(c.destination);
    return master;
  };
  const hiss = (c, to, at, long, type, from, end, q, level, buffer) => {
    const src = c.createBufferSource();
    src.buffer = buffer || noise(c, long);
    const filter = c.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(end, at + long);
    const gain = c.createGain();
    gain.gain.setValueAtTime(level, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + long);
    src.connect(filter).connect(gain).connect(to);
    src.start(at);
    src.stop(at + long);
    return gain;
  };
  const thump = (c, to, at, long, from, end, level) => {
    const tone = c.createOscillator();
    tone.frequency.setValueAtTime(from, at);
    tone.frequency.exponentialRampToValueAtTime(end, at + long);
    const gain = c.createGain();
    gain.gain.setValueAtTime(level, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + long);
    tone.connect(gain).connect(to);
    tone.start(at);
    tone.stop(at + long);
  };

  // shots: [{ at: milliseconds, pan: -1 to 1 }], open: when the doors swing, in milliseconds.
  const opening = (c, to, t0, shots, open) => {
    const crack = noise(c, 0.4);
    shots.forEach(({ at, pan }, i) => {
      const t = t0 + at / 1000;
      const level = i < 2 ? 2.4 : 0.5 + Math.random() * 0.3;
      const side = c.createStereoPanner();
      side.pan.value = pan * 0.7;
      side.connect(to);
      hiss(c, side, t, 0.3, 'lowpass', 7500 + Math.random() * 2000, 350, 0.5, level, crack);
      hiss(c, side, t, 0.05, 'highpass', 2500, 2000, 0.7, level * 0.7, crack);
      hiss(c, side, t + 0.012, 0.07, 'bandpass', 1500, 700, 4, level * 0.9, crack);
      thump(c, side, t, 0.2, 170, 42, level * 0.9);
    });
    // Boot on the door, then rusty hinges.
    const t = t0 + open / 1000;
    thump(c, to, t, 0.3, 120, 36, 1.1);
    hiss(c, to, t, 0.16, 'lowpass', 1400, 200, 0.6, 0.8);
    const hinge = c.createOscillator();
    hinge.type = 'sawtooth';
    const pitch = Array.from({ length: 24 }, (_, i) => 82 + 60 * Math.sin(i / 23 * Math.PI) + Math.random() * 14);
    hinge.frequency.setValueCurveAtTime(pitch, t + 0.1, 0.8);
    const wood = c.createBiquadFilter();
    wood.type = 'bandpass';
    wood.Q.value = 7;
    wood.frequency.setValueCurveAtTime([620, 980, 1350, 1100, 700], t + 0.1, 0.8);
    const gain = c.createGain();
    gain.gain.setValueCurveAtTime(Array.from({ length: 40 }, (_, i) => Math.sin(i / 39 * Math.PI) * (0.7 + Math.random() * 1.3)), t + 0.1, 0.8);
    hinge.connect(wood).connect(gain).connect(to);
    hinge.start(t + 0.1);
    hinge.stop(t + 0.9);
  };
  // Four claws a hair apart, then the page tearing away.
  const claw = (c, to, t0) => {
    [0, 0.022, 0.048, 0.07].forEach((late, i) => hiss(c, to, t0 + late, 0.24, 'bandpass', 5200 - i * 500, 800, 1.1, 3.4));
    thump(c, to, t0 + 0.02, 0.2, 110, 40, 1.6);
    const rip = noise(c, 0.55, (v) => (Math.random() < 0.12 + v * 0.3 ? 1 : 0.16) * Math.sin(Math.PI * v) ** 0.6);
    hiss(c, to, t0 + 0.68, 0.55, 'bandpass', 1500, 3400, 0.6, 5, rip);
    [0.3, 0.43, 0.61].forEach((at) => thump(c, to, t0 + at + Math.random() * 0.05, 0.07, 340 + Math.random() * 200, 900, 0.16));
  };

  // Call from a tap. Resolves to true once the browser really lets sound play.
  const wake = async () => {
    try {
      if (!ctx) { ctx = new AudioContext(); ctx.master = room(ctx); }
      if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise((done) => setTimeout(done, 250))]);
      return ctx.state === 'running';
    } catch (e) { return false; }
  };
  const set = (value) => {
    on = value;
    show();
    try { localStorage.sound = on ? 'on' : 'off'; } catch (e) { /* private mode */ }
  };
  const hush = () => {
    if (!live) return;
    live.gain.cancelScheduledValues(ctx.currentTime);
    live.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
    live = null;
  };
  button.addEventListener('click', async () => {
    set(!on);
    if (!on) hush();
    else if (await wake()) claw(ctx, ctx.master, ctx.currentTime + 0.02);
  });

  return {
    room, opening, claw, wake, set, hush,
    wanted: () => on,
    playOpening: (shots, open) => {
      hush();
      live = ctx.createGain();
      live.connect(ctx.master);
      opening(ctx, live, ctx.currentTime + 0.02, shots, open);
    },
    playClaw: () => { if (on && ctx && ctx.state === 'running') claw(ctx, ctx.master, ctx.currentTime); },
  };
})();

// The claw swipe and its blood, for switching between artists.
const { RIP, slashes, bleed } = (() => {
  // The swipe: slashes are drawn, held for a beat, then torn wide open. p runs from 0 to 1.
  const RIP = 1250;
  const STEPS = 120;
  const noise = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const smooth = (x) => { const i = Math.floor(x); const f = x - i; return noise(i) + (noise(i + 1) - noise(i)) * f * f * (3 - 2 * f); };
  const ease = (x) => Math.min(1, Math.max(0, x));
  const reachAt = (p) => 1 - (1 - ease(p / 0.17)) ** 2;
  const spreadAt = (p) => ease((p - 0.52) / 0.48) ** 2.2;

  // The two edges of each of the four slashes, in screen pixels.
  const edges = (p) => {
    const reach = reachAt(p);
    const spread = spreadAt(p);
    const w = innerWidth;
    const h = innerHeight;
    const angle = Math.atan2(h, -w * 0.45);
    const L = Math.hypot(w, h) * 1.5;
    const band = L / 4;
    return [0, 1, 2, 3].map((k) => {
      const middle = (k - 1.5) * (band * 0.42 + spread * band * 0.58);
      return [-1, 1].map((sign) => Array.from({ length: STEPS + 1 }, (_, i) => {
        const v = i / STEPS;
        const jag = 0.55 + 0.6 * smooth(i * 0.22 + k * 40 + sign * 9) + 0.22 * noise(i + k * 300 + sign * 70);
        const claw = Math.sin(Math.PI * v) ** 0.7 * band * 0.075 * jag;
        const s = (v * reach - 0.5) * L;
        const o = middle + sign * (reach * claw + spread * band * 0.56);
        return [w / 2 + s * Math.cos(angle) - o * Math.sin(angle), h / 2 + s * Math.sin(angle) + o * Math.cos(angle)];
      }));
    });
  };
  const slashes = (p) => `polygon(${edges(p).flatMap(([a, b]) => [...a, ...b.reverse()]).map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`;

  // Blood wells up along the cuts, sprays off the swipe, runs down, then leaves with the torn page.
  const canvas = document.querySelector('#blood');
  const g = canvas.getContext('2d');
  let run = 0;
  const bleed = () => {
    run += 1;
    const mine = run;
    const w = innerWidth;
    const h = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const scale = Math.min(1.25, Math.max(0.7, w / 1100));
    const pick1 = (a, b) => a + Math.random() * (b - a);
    const cuts = edges(0.5);
    const inView = ([x, y]) => x > -20 && x < w + 20 && y > -20 && y < h;
    // Drips hang from the lower lip of each cut and stay with it as the page tears away.
    const drips = cuts.flatMap(([, low], k) => {
      const spots = low.map((at, i) => i).filter((i) => inView(low[i]));
      const count = Math.round(spots.length / 4.2);
      return Array.from({ length: count }, () => {
        const i = spots[Math.floor(Math.random() * spots.length)];
        const big = Math.random() ** 2.2;
        return { k, i, r: (1 + big * 2.6) * scale, fall: (14 + big * 190 + Math.random() * 40) * scale, start: 70 + (i / STEPS) * 210 + Math.random() * 240, speed: 260 + Math.random() * 420 };
      });
    });
    const spray = cuts.flatMap(([, low]) => low.filter(inView).flatMap(([x, y], i) => (i % 3 ? [] : [0, 1, 2].map(() => ({
      x, y, r: (0.5 + 2.6 * Math.random() ** 3) * scale, long: pick1(1, 2.6), vx: pick1(-0.5, 0.12) * scale, vy: pick1(-0.1, 0.55) * scale, start: 40 + i * 2,
    })))));
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.hidden = false;
    let begin = 0;
    const frame = (now) => {
      if (mine !== run) return;
      begin = begin || now;
      const t = now - begin;
      const p = t / RIP;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);

      // Wet, ragged edges with drips running out of them, carried off as the page tears.
      const wet = 1 - ease((p - 0.84) / 0.16);
      if (wet > 0) {
        const swell = ease((t - 30) / 420);
        const now4 = edges(Math.min(p, 1));
        g.globalAlpha = wet;
        const shapes = (grow, color) => {
          g.fillStyle = color;
          g.beginPath();
          now4.forEach((pair, k) => pair.forEach((line, side) => {
            const out = side ? 1 : -1;
            const thick = (i) => Math.sin(Math.PI * i / STEPS) ** 0.5 * swell * scale * grow * (1 + 15 * smooth(i * 0.19 + k * 31 + side * 17) ** 2.4 + 4 * noise(i * 3 + k + side));
            line.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
            for (let i = STEPS; i >= 0; i -= 1) g.lineTo(line[i][0] + out * thick(i) * 0.75, line[i][1] + out * thick(i) * 0.65);
            g.closePath();
          }));
          drips.forEach((d) => {
            const a = t - d.start;
            if (a < 0) return;
            const [x, y] = now4[d.k][1][d.i];
            const run2 = d.fall * (1 - Math.exp(-a / d.speed)) * grow;
            const q = d.r * grow;
            const top = y - 2;
            const end = y + run2;
            const flare = q * 2.6;
            const neck = y + Math.min(run2 * 0.5, q * 7);
            g.moveTo(x - flare, top);
            g.quadraticCurveTo(x - q * 0.7, y + 2, x - q * 0.62, neck);
            g.lineTo(x - q, end - q);
            g.arc(x, end, q, Math.PI, 0, true);
            g.lineTo(x + q * 0.62, neck);
            g.quadraticCurveTo(x + q * 0.7, y + 2, x + flare, top);
            g.closePath();
          });
          g.fill('nonzero');
        };
        shapes(1, '#5a0504');
        shapes(0.62, '#8c0d0a');
      }

      const fade = 1 - ease((t - 1150) / 450);
      g.fillStyle = '#7d0a08';
      spray.forEach((d) => {
        const a = t - d.start;
        if (a < 0) return;
        const go = 190 * (1 - Math.exp(-a / 110));
        g.globalAlpha = fade;
        g.beginPath();
        g.ellipse(d.x + d.vx * go, d.y + d.vy * go, d.r, d.r * d.long, Math.atan2(d.vy, d.vx) - Math.PI / 2, 0, 7);
        g.fill();
      });
      g.globalAlpha = 1;
      if (t < 1650) requestAnimationFrame(frame);
      else canvas.hidden = true;
    };
    return () => requestAnimationFrame(frame);
  };

  return { RIP, slashes, bleed };
})();

// Opening: the saloon doors are shot full of holes, then swing open. Click or press a key to skip.
{
  const doors = document.querySelector('#door');
  const between = (a, b) => a + Math.random() * (b - a);
  let run = 0;
  const finish = () => { run += 1; root.classList.remove('intro', 'ready', 'loud'); dispatchEvent(new Event('doorsopen')); };
  const skip = () => { sound.hush(); finish(); };
  const OPEN = 1950; // when the doors are kicked in, in milliseconds

  // Closed, ragged outline around a point.
  const ragged = (c, x, y, r, rough) => {
    c.beginPath();
    for (let i = 0; i < 16; i += 1) {
      const a = i / 16 * Math.PI * 2;
      const q = r * between(1 - rough, 1 + rough);
      c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    c.closePath();
  };

  const planks = (c, w, h, logo) => {
    const wide = Math.max(74, w / 11);
    for (let x = 0, n = 0; x < w; x += wide, n += 1) {
      const tone = between(0, 9);
      c.fillStyle = `rgb(${30 + tone},${20 + tone * 0.7},${13 + tone * 0.5})`;
      c.fillRect(x, 0, wide + 1, h);
      for (let i = 0; i < 26; i += 1) {
        const at = x + between(3, wide - 3);
        const sway = between(-7, 7);
        c.strokeStyle = `rgba(${Math.random() < 0.6 ? '0,0,0' : '120,82,50'},${between(0.05, 0.22)})`;
        c.lineWidth = between(0.5, 1.8);
        c.beginPath();
        c.moveTo(at, 0);
        c.bezierCurveTo(at + sway, h * 0.3, at - sway, h * 0.7, at + sway * 0.4, h);
        c.stroke();
      }
      c.fillStyle = '#050302';
      c.fillRect(x - 1.5, 0, 3, h);
    }
    const shade = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.hypot(w, h) * 0.56);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,0,.72)');
    c.fillStyle = shade;
    c.fillRect(0, 0, w, h);
    const size = Math.min(w * 0.72, h * 0.6, 520);
    if (logo.naturalWidth) c.drawImage(logo, (w - size) / 2, (h - size) / 2, size, size);
  };

  // One bullet hole: scorched rim, splintered wood along the grain, daylight behind.
  const hole = (c, { x, y, r }) => {
    const glow = c.createRadialGradient(x, y, 0, x, y, r * 6);
    glow.addColorStop(0, 'rgba(255,205,125,.2)');
    glow.addColorStop(0.4, 'rgba(255,195,110,.06)');
    glow.addColorStop(1, 'rgba(255,190,100,0)');
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = glow;
    c.fillRect(x - r * 6, y - r * 6, r * 12, r * 12);
    c.globalCompositeOperation = 'source-over';
    ragged(c, x, y, r * 2.1, 0.3);
    c.fillStyle = 'rgba(8,4,2,.7)';
    c.fill();
    for (let i = 0; i < 16; i += 1) {
      const a = between(0, Math.PI * 2);
      const long = r * between(1.3, 2.1) * (1 + Math.abs(Math.sin(a)) ** 3 * between(0, 1.3));
      c.fillStyle = ['#8f6338', '#6b4828', '#46301c', '#b08150'][i % 4];
      c.beginPath();
      c.moveTo(x + Math.cos(a - 0.2) * r * 0.9, y + Math.sin(a - 0.2) * r * 0.9);
      c.lineTo(x + Math.cos(a) * long, y + Math.sin(a) * long);
      c.lineTo(x + Math.cos(a + 0.2) * r * 0.9, y + Math.sin(a + 0.2) * r * 0.9);
      c.fill();
    }
    [-1, 1].forEach((way) => {
      if (Math.random() < 0.25) return;
      const long = r * between(3, 8);
      const sway = between(-r, r) * 0.6;
      c.fillStyle = 'rgba(255,205,135,.5)';
      c.beginPath();
      c.moveTo(x - r * 0.22, y);
      c.quadraticCurveTo(x + sway, y + way * long * 0.5, x + sway * 0.6, y + way * long);
      c.quadraticCurveTo(x + sway + r * 0.12, y + way * long * 0.5, x + r * 0.22, y);
      c.fill();
    });
    ragged(c, x, y, r * 1.12, 0.16);
    c.fillStyle = '#140b06';
    c.fill();
    ragged(c, x + r * 0.08, y + r * 0.1, r * 0.9, 0.2);
    const light = c.createRadialGradient(x, y, 0, x, y, r);
    light.addColorStop(0, '#fffaf0');
    light.addColorStop(1, '#ffd48c');
    c.fillStyle = light;
    c.fill();
  };

  const play = async (loud) => {
    run += 1;
    const mine = run;
    toTop();
    const logo = document.querySelector('.story img');
    const loaded = Promise.all([document.fonts.ready, logo.decode().catch(() => {})]);
    await Promise.race([loaded, new Promise((done) => setTimeout(done, 2500))]);
    if (mine !== run) return;
    root.classList.toggle('loud', loud);
    try { sessionStorage.opened = '1'; } catch (e) { /* private mode */ }
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = innerWidth;
    const h = innerHeight;
    // Each door is its own canvas showing half of one picture.
    const half = Math.ceil(w / 2);
    const leaves = [...doors.children].map((el, i) => {
      el.getAnimations().forEach((a) => a.cancel());
      el.width = half * dpr;
      el.height = h * dpr;
      el.style.width = `${half}px`;
      return { el, g: el.getContext('2d'), left: i ? w - half : 0 };
    });
    const wall = document.createElement('canvas');
    wall.width = w * dpr;
    wall.height = h * dpr;
    const c = wall.getContext('2d');
    c.scale(dpr, dpr);
    planks(c, w, h, logo);

    // Spread the shots out: each one takes the emptiest of a few random spots. Two lone shots, then a volley.
    const count = Math.min(60, Math.max(28, Math.round(w * h / 20000)));
    const size = Math.min(1.25, Math.max(0.8, w / 1100));
    const shots = [];
    for (let n = 0; n < count; n += 1) {
      const spots = Array.from({ length: 4 }, () => ({ x: between(0.03, 0.97) * w, y: between(0.04, 0.96) * h }));
      const room = (s) => Math.min(...shots.map((o) => Math.hypot(o.x - s.x, o.y - s.y)), 1e4);
      const spot = spots.reduce((best, s) => (room(s) > room(best) ? s : best));
      const at = n < 2 ? 300 + n * 270 : 800 + (n - 2) / (count - 2) * 880 + between(-14, 14);
      shots.push({ ...spot, r: (5 + 7 * Math.random() ** 1.6) * size, at, chips: Array.from({ length: 7 }, () => ({ vx: between(-0.24, 0.24), vy: between(-0.34, 0.06), s: between(1.2, 4), spin: between(-0.02, 0.02) })) });
    }

    if (loud) sound.playOpening(shots.map((s) => ({ at: s.at, pan: s.x / w * 2 - 1 })), OPEN);
    const start = performance.now();
    const frame = (now) => {
      if (mine !== run) return;
      const t = now - start;
      let kick = 0;
      shots.forEach((s) => {
        if (t < s.at) return;
        if (!s.done) { hole(c, s); s.done = true; }
        kick = Math.max(kick, 1 - (t - s.at) / 110);
      });
      const jolt = Math.max(0, kick) * 3.5;
      leaves.forEach(({ g, left }) => {
        g.setTransform(dpr, 0, 0, dpr, -left * dpr, 0);
        g.drawImage(wall, Math.sin(t) * jolt - 6, Math.cos(t * 1.3) * jolt - 6, w + 12, h + 12);
        // The gap between the doors.
        g.fillStyle = '#050302';
        g.fillRect(w / 2 - 2, 0, 4, h);
        // Wood chips knocked loose by each shot.
        g.fillStyle = '#a97a49';
        shots.forEach((s) => {
          const a = t - s.at;
          if (a < 0 || a > 520) return;
          g.globalAlpha = 1 - a / 520;
          s.chips.forEach((d) => {
            g.save();
            g.translate(s.x + d.vx * a, s.y + d.vy * a + a * a * 0.0011);
            g.rotate(d.spin * a);
            g.fillRect(-d.s, -d.s * 0.3, d.s * 2, d.s * 0.6);
            g.restore();
          });
          g.globalAlpha = 1;
        });
      });
      if (t < OPEN) { requestAnimationFrame(frame); return; }
      const swings = leaves.map(({ el }, i) => el.animate([
        { transform: 'rotateY(0deg)', filter: 'brightness(1)' },
        { transform: `rotateY(${i ? -97 : 97}deg)`, filter: 'brightness(.3)' },
      ], { duration: 850, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards' }).finished);
      Promise.all(swings).then(() => { if (mine === run) finish(); }, () => { /* replayed */ });
    };
    frame(start);
    root.classList.add('ready');
  };

  // Start the opening over with sound. Only works from a tap, which is what browsers require.
  const playLoud = async () => {
    sound.set(true);
    const loud = await sound.wake();
    root.classList.add('intro');
    scrollTo({ top: 0, behavior: 'instant' });
    play(loud).catch(finish);
  };
  doors.addEventListener('click', skip);
  document.querySelector('#loud').addEventListener('click', playLoud);
  document.querySelector('#again').addEventListener('click', playLoud);
  addEventListener('keydown', (e) => {
    if (root.classList.contains('intro') && e.key !== 'Tab' && e.target.id !== 'loud') skip();
  });
  if (root.classList.contains('intro')) (sound.wanted() ? sound.wake() : Promise.resolve(false)).then(play).catch(finish);
}

// Blood wells up along the top of the shop name, runs down the letters and drips off the bottom.
{
  const title = document.querySelector('h1');
  const canvas = title.querySelector('canvas');
  const g = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = (i) => { const x = Math.sin(i * 91.7 + 47.3) * 43758.5453; return x - Math.floor(x); };
  const soft = (x) => { const i = Math.floor(x); const f = x - i; return rnd(i) + (rnd(i + 1) - rnd(i)) * f * f * (3 - 2 * f); };
  const FULL = 9000; // milliseconds until the blood has settled
  let run = 0;

  const pour = (settled) => {
    run += 1;
    const mine = run;
    const style = getComputedStyle(title);
    const em = parseFloat(style.fontSize);
    const w = title.clientWidth;
    const h = title.clientHeight + em * 0.42;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const layer = () => { const c = document.createElement('canvas'); c.width = w * dpr; c.height = h * dpr; const x = c.getContext('2d', { willReadFrequently: true }); x.scale(dpr, dpr); return x; };
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;

    // Redraw the word off screen to learn the exact shape of each letter.
    const ink = layer();
    const word = 'REVENANT';
    ink.font = `${em}px Rye`;
    const box = ink.measureText(word);
    const mark = document.createElement('span'); // sits on the baseline for a moment, to measure it
    mark.style.cssText = 'display:inline-block;width:0;height:0';
    title.prepend(mark);
    const base = mark.getBoundingClientRect().bottom - title.getBoundingClientRect().top;
    mark.remove();
    ink.fillText(word, 0, base);
    const cap = box.actualBoundingBoxAscent;
    const { data, width, height } = ink.getImageData(0, 0, w * dpr, h * dpr);
    const top = [];
    const foot = [];
    for (let x = 0; x < w; x += 1) {
      const column = Math.min(width - 1, Math.round(x * dpr));
      top[x] = -1;
      foot[x] = -1;
      for (let y = 0; y < height; y += 1) {
        if (data[(y * width + column) * 4 + 3] > 140) {
          if (top[x] < 0) top[x] = y / dpr;
          foot[x] = y / dpr;
        }
      }
    }
    const high = (x) => top[x] >= 0 && top[x] < base - cap * 0.86;
    const low = (x) => foot[x] > base - cap * 0.05;

    const streams = [];
    [...word].forEach((letter, n) => {
      const from = Math.ceil(ink.measureText(word.slice(0, n)).width);
      const to = Math.floor(ink.measureText(word.slice(0, n + 1)).width);
      const tops = [];
      const feet = [];
      for (let x = from + 3; x < to - 3; x += 1) { if (high(x)) tops.push(x); if (low(x)) feet.push(x); }
      for (let i = 0; i < 6 && tops.length; i += 1) {
        const q = rnd(n * 31 + i * 7);
        const x = tops[Math.floor((i + rnd(n * 17 + i)) / 6 * tops.length)];
        streams.push({ x, y: top[x], r: em * (0.006 + 0.013 * q ** 2), long: cap * (0.16 + 0.8 * rnd(n * 13 + i * 5) ** 1.5), start: 150 + 1500 * rnd(n * 5 + i * 3), speed: 900 + 1500 * rnd(n + i * 11) });
      }
      // The heaviest streams run the whole letter and hang off its feet.
      for (let i = 0; i < 2 + (n % 2) && feet.length; i += 1) {
        const x = feet[Math.floor((i + 0.15 + 0.7 * rnd(n * 23 + i)) / (2 + (n % 2)) * feet.length)];
        const r = em * (0.008 + 0.01 * rnd(n * 3 + i * 19));
        const start = 300 + 1300 * rnd(n * 7 + i * 29);
        streams.push({ x, y: top[x], r, long: foot[x] - top[x] + 4, start, speed: 1100, inside: !high(x) });
        streams.push({ x, y: foot[x] - 2, r: r * 0.85, long: em * (0.05 + 0.24 * rnd(n * 41 + i * 3) ** 1.4), start: start + 2300, speed: 1700, hangs: true });
      }
    });

    const drawStream = (c, s, t, thin) => {
      const a = t - s.start;
      if (a <= 0) return;
      const long = s.long * (1 - Math.exp(-a / s.speed));
      const r = s.r * thin;
      if (long < r) return;
      const end = s.y + long - r;
      const wide = s.inside ? 0.7 : s.hangs ? 1.7 : 2.8;
      c.moveTo(s.x - r * wide, s.y);
      c.quadraticCurveTo(s.x - r * 0.75, s.y + Math.min(long * 0.3, r * 3), s.x - r * 0.66, s.y + Math.min(long * 0.5, r * 8));
      c.lineTo(s.x - r, end);
      c.arc(s.x, end, r, Math.PI, 0, true);
      c.lineTo(s.x + r * 0.66, s.y + Math.min(long * 0.5, r * 8));
      c.quadraticCurveTo(s.x + r * 0.75, s.y + Math.min(long * 0.3, r * 3), s.x + r * wide, s.y);
      c.closePath();
    };
    const coat = layer();
    const paint = (t) => {
      // On the letters: a wet edge along the top plus the streams, trimmed to the letter shapes.
      coat.globalCompositeOperation = 'source-over';
      coat.clearRect(0, 0, w, h);
      const swell = 1 - Math.exp(-t / 1300);
      [[1, '#650705'], [0.68, '#930f0b']].forEach(([thin, color]) => {
        coat.fillStyle = color;
        coat.beginPath();
        for (let x = 0; x < w; x += 1) {
          if (high(x)) coat.rect(x, top[x] - 1, 1.6, cap * (0.02 + 0.2 * soft(x / em * 11) ** 2.2) * swell * (thin === 1 ? 1 : 0.74) + 1);
        }
        coat.fill();
        coat.beginPath();
        streams.forEach((s) => { if (!s.hangs) drawStream(coat, s, t, thin); });
        coat.fill();
      });
      coat.globalCompositeOperation = 'destination-in';
      coat.drawImage(ink.canvas, 0, 0, w, h);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      g.drawImage(coat.canvas, 0, 0, w, h);
      [[1, '#650705'], [0.62, '#930f0b']].forEach(([thin, color]) => {
        g.fillStyle = color;
        g.beginPath();
        streams.forEach((s) => { if (s.hangs) drawStream(g, s, t, thin); });
        g.fill();
      });
    };
    if (settled || calm) { paint(FULL * 3); return; }

    // Once it settles, a drop lets go every so often.
    const hanging = streams.filter((s) => s.hangs);
    let begin = 0;
    let drop;
    let next = FULL + 600;
    const still = layer();
    const frame = (now) => {
      if (mine !== run) return;
      begin = begin || now;
      const t = now - begin;
      if (t < FULL) {
        paint(t);
      } else {
        if (!still.done) { still.drawImage(canvas, 0, 0, w, h); still.done = true; }
        if (!drop && t > next) drop = { s: hanging[Math.floor(Math.random() * hanging.length)], t };
        if (drop) {
          const a = t - drop.t;
          const { s } = drop;
          const swell = Math.min(1, a / 900);
          const fall = Math.max(0, a - 900);
          const y = s.y + s.long + fall * fall * 0.0007;
          g.clearRect(0, 0, w, h);
          g.drawImage(still.canvas, 0, 0, w, h);
          g.globalAlpha = Math.max(0, Math.min(1, (h - y) / (em * 0.12)));
          g.fillStyle = '#930f0b';
          g.beginPath();
          g.ellipse(s.x, y - s.r * 0.6, s.r * (0.8 + 0.5 * swell), s.r * (1 + 0.8 * swell), 0, 0, 7);
          g.fill();
          g.globalAlpha = 1;
          if (y > h) { drop = null; next = t + 1200 + Math.random() * 2600; }
        }
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };

  document.fonts.load('40px Rye').then(() => {
    if (!root.classList.contains('intro')) pour();
    addEventListener('doorsopen', () => pour());
    let width = innerWidth;
    addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; pour(true); } });
  });
}

// Show whether the shop is open right now, in Loveland time. Update this if the hours change.
{
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', weekday: 'short', hour: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
  const get = (type) => parts.find((p) => p.type === type).value;
  const isOpen = get('weekday') !== 'Mon' && Number(get('hour')) >= 12 && Number(get('hour')) < 20;
  const label = document.querySelector('#open');
  label.textContent = isOpen ? 'Open now' : 'Closed now';
  label.classList.toggle('on', isOpen);
  label.hidden = false;
}

// Give the menu a solid background once the shop name scrolls away.
new IntersectionObserver(([hero]) => {
  document.querySelector('header').classList.toggle('solid', !hero.isIntersecting);
}, { rootMargin: '-70px 0px 0px' }).observe(document.querySelector('.hero h1'));

// Show one artist at a time. The cards, the sticky names and links such as #serena all pick an artist.
{
  const artists = [...document.querySelectorAll('.artist')];
  const tabs = document.querySelector('.tabs');
  const plank = document.querySelector('.plank');
  const links = [...document.querySelectorAll('.cards a, .tabs a')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // Slide the sign plate behind the chosen name.
  const place = () => {
    const tab = tabs.querySelector('[aria-current]');
    plank.style.width = `${tab.offsetWidth}px`;
    plank.style.transform = `translateX(${tab.offsetLeft}px)`;
    tabs.scrollTo({ left: tab.offsetLeft - (tabs.clientWidth - tab.offsetWidth) / 2, behavior: calm.matches ? 'auto' : 'smooth' });
  };
  const pick = (id) => {
    artists.forEach((a) => a.classList.toggle('on', a.id === id));
    links.forEach((a) => {
      if (a.hash === `#${id}`) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
    place();
  };

  const go = (hash) => {
    const swap = () => {
      pick(hash.slice(1));
      document.querySelector(hash).scrollIntoView({ behavior: 'instant' });
    };
    if (calm.matches) { swap(); return; }
    if (!document.startViewTransition) { swap(); bleed()(); return; }
    if (sound.wanted()) sound.wake();
    let start;
    document.startViewTransition(() => { swap(); start = bleed(); }).ready.then(() => {
      start();
      sound.playClaw();
      const frames = Array.from({ length: 41 }, (_, i) => ({ clipPath: slashes(i / 40) }));
      document.documentElement.animate(frames, { duration: RIP, fill: 'both', pseudoElement: '::view-transition-new(root)' });
    }).catch(() => { document.querySelector('#blood').hidden = true; });
  };

  const known = (hash) => artists.some((a) => `#${a.id}` === hash);
  document.querySelectorAll('.cards a, .tabs a, .next').forEach((link) => link.addEventListener('click', (e) => {
    e.preventDefault();
    go(link.hash);
  }));
  const linked = toArtist && known(location.hash);
  pick(linked ? location.hash.slice(1) : 'twister');
  if (linked) document.querySelector(location.hash).scrollIntoView();
  document.fonts.ready.then(place);
  addEventListener('resize', place);
  document.querySelectorAll('.more').forEach((button) => button.addEventListener('click', () => {
    button.previousElementSibling.classList.add('all');
    button.remove();
  }));
}

// Larger view. Without JavaScript the links open the image itself.
{
  const dialog = document.querySelector('dialog');
  const view = dialog.querySelector('.view');
  const caption = dialog.querySelector('p');
  let set = [];
  let at = 0;
  const show = (i) => {
    at = (i + set.length) % set.length;
    const link = set[at];
    const label = link.querySelector('img').alt;
    const el = document.createElement(link.dataset.video ? 'video' : 'img');
    if (link.dataset.video) Object.assign(el, { src: link.dataset.video, controls: true, autoplay: true, muted: true, loop: true, playsInline: true });
    else Object.assign(el, { src: link.href, alt: label });
    view.replaceChildren(el);
    caption.textContent = label;
  };
  document.querySelectorAll('.grid').forEach((grid) => grid.addEventListener('click', (e) => {
    const link = e.target.closest('a');
    if (!link) return;
    e.preventDefault();
    set = [...grid.querySelectorAll('a')].filter((a) => a.offsetParent);
    show(set.indexOf(link));
    dialog.showModal();
  }));
  dialog.querySelector('.prev').addEventListener('click', () => show(at - 1));
  dialog.querySelector('.next').addEventListener('click', () => show(at + 1));
  dialog.querySelector('.x').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => view.replaceChildren());
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') show(at - 1);
    if (e.key === 'ArrowRight') show(at + 1);
  });
}
