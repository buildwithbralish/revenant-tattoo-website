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
  const root = document.documentElement;
  const doors = document.querySelector('#door');
  const between = (a, b) => a + Math.random() * (b - a);
  const finish = () => root.classList.remove('intro', 'ready');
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

  const play = async () => {
    const logo = document.querySelector('.story img');
    const loaded = Promise.all([document.fonts.ready, logo.decode().catch(() => {})]);
    await Promise.race([loaded, new Promise((done) => setTimeout(done, 2500))]);
    try { sessionStorage.opened = '1'; } catch (e) { /* private mode */ }
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = innerWidth;
    const h = innerHeight;
    // Each door is its own canvas showing half of one picture.
    const half = Math.ceil(w / 2);
    const leaves = [...doors.children].map((el, i) => {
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

    const start = performance.now();
    const frame = (now) => {
      if (!root.classList.contains('intro')) return;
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
      Promise.all(swings).then(finish, finish);
    };
    frame(start);
    root.classList.add('ready');
  };

  doors.addEventListener('click', finish);
  addEventListener('keydown', () => finish(), { once: true });
  if (root.classList.contains('intro')) play().catch(finish);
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
    let start;
    document.startViewTransition(() => { swap(); start = bleed(); }).ready.then(() => {
      start();
      const frames = Array.from({ length: 41 }, (_, i) => ({ clipPath: slashes(i / 40) }));
      document.documentElement.animate(frames, { duration: RIP, fill: 'both', pseudoElement: '::view-transition-new(root)' });
    }).catch(() => { document.querySelector('#blood').hidden = true; });
  };

  const known = (hash) => artists.some((a) => `#${a.id}` === hash);
  document.querySelectorAll('.cards a, .tabs a, .next').forEach((link) => link.addEventListener('click', (e) => {
    e.preventDefault();
    try { history.replaceState(null, '', link.hash); } catch (err) { /* previews may block this */ }
    go(link.hash);
  }));
  const linked = known(location.hash);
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
