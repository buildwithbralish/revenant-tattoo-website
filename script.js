// Claw opening: four slashes rip through the logo on black, then tear open onto the page.
{
  const root = document.documentElement;
  const canvas = document.querySelector('#claw');
  const g = canvas.getContext('2d');
  const rand = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const finish = () => root.classList.remove('intro', 'ready');

  // y offset, start, end, width, delay. The outer claws are shorter and thinner, like a real swipe.
  const claws = [
    { y: -1.62, from: 0.13, to: 0.8, wide: 0.17, late: 70 },
    { y: -0.56, from: 0.03, to: 0.95, wide: 0.31, late: 0 },
    { y: 0.52, from: 0.05, to: 0.99, wide: 0.33, late: 25 },
    { y: 1.55, from: 0.16, to: 0.86, wide: 0.2, late: 95 },
  ];

  const play = async () => {
    const logo = document.querySelector('.story img');
    const loaded = Promise.all([document.fonts.ready, logo.decode().catch(() => {})]);
    await Promise.race([loaded, new Promise((done) => setTimeout(done, 2500))]);
    try { sessionStorage.claw = '1'; } catch (e) { /* private mode */ }
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = innerWidth;
    const h = innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const angle = Math.atan2(h * 1.15, -w * 0.62 - h * 0.12);
    const L = Math.min(Math.hypot(w, h) * 1.02, h * 1.35);
    const s = Math.min(L * 0.15, w * 0.24);
    const start = performance.now();
    const N = 150;

    const edge = (c, k, p, grow, sign) => Array.from({ length: N + 1 }, (_, i) => {
      const u = c.from + (c.to - c.from) * p * (i / N);
      const v = i / N;
      const taper = Math.min(1, v * 5) ** 0.7 * (1 - v ** 5);
      const tear = 0.8 + 0.28 * Math.sin(u * 23 + k * 2 + sign) + 0.34 * (rand(k * 997 + Math.round(u * 210) + (sign > 0 ? 400 : 0)) - 0.5);
      const bow = Math.sin(u * Math.PI) * s * 0.42;
      return [(u - 0.5) * L * (1 + grow * 0.9), c.y * s - bow + sign * (s * c.wide * 0.5 * taper * tear + grow * L * (0.5 + 0.1 * tear))];
    });
    const trace = (points) => { g.beginPath(); points.forEach(([x, y]) => g.lineTo(x, y)); };

    const frame = (now) => {
      if (!root.classList.contains('intro')) return;
      const t = now - start - 450; // hold on the logo first
      const open = clamp((t - 1050) / 750);
      const grow = open ** 3;
      const jolt = t > 380 && t < 800 ? Math.sin(t / 11) * 5 * (1 - (t - 380) / 420) : 0;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#050505';
      g.fillRect(0, 0, w, h);
      g.translate(w / 2 + jolt, h / 2 + jolt * 0.6);
      if (logo.naturalWidth) {
        const size = Math.min(w * 0.72, h * 0.6, 520);
        g.globalAlpha = clamp((t + 450) / 250);
        g.drawImage(logo, -size / 2, -size / 2, size, size);
        g.globalAlpha = 1;
      }
      g.rotate(angle);
      claws.forEach((c, k) => {
        const p = clamp((t - 380 - c.late) / 240);
        if (p === 0) return;
        const a = edge(c, k, 1 - (1 - p) ** 2, grow, -1);
        const b = edge(c, k, 1 - (1 - p) ** 2, grow, 1);
        g.globalCompositeOperation = 'destination-out';
        trace(a.concat([...b].reverse()));
        g.fill();
        // A thin lit lip on one side gives the tear some depth.
        g.globalCompositeOperation = 'source-atop';
        trace(b);
        g.strokeStyle = `rgba(234,223,202,${0.95 * (1 - open)})`;
        g.lineWidth = 2.5;
        g.stroke();
      });
      if (open < 1) requestAnimationFrame(frame);
      else finish();
    };
    frame(start);
    root.classList.add('ready');
  };

  canvas.addEventListener('click', finish);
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
    }).catch(() => { canvas.hidden = true; });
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
