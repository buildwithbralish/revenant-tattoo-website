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

  // Four claw slashes as one polygon. reach: how far they have been drawn. spread: how far they have torn open.
  const slashes = (reach, spread) => {
    const w = innerWidth;
    const h = innerHeight;
    const angle = Math.atan2(h, -w * 0.45);
    const L = Math.hypot(w, h) * 1.5;
    const band = L / 4;
    const steps = 22;
    const points = [];
    const add = (s, o) => points.push(`${(w / 2 + s * Math.cos(angle) - o * Math.sin(angle)).toFixed(1)}px ${(h / 2 + s * Math.sin(angle) + o * Math.cos(angle)).toFixed(1)}px`);
    for (let k = 0; k < 4; k += 1) {
      const middle = (k - 1.5) * (band * 0.42 + spread * band * 0.58);
      const side = (sign, i) => {
        const v = i / steps;
        const jag = 0.75 + 0.5 * Math.abs(Math.sin(i * 7.3 + k * 2.1 + sign));
        const claw = Math.sin(Math.PI * v) ** 0.7 * band * 0.075 * jag;
        add((v * reach - 0.5) * L, middle + sign * (reach * claw + spread * band * 0.56));
      };
      for (let i = 0; i <= steps; i += 1) side(-1, i);
      for (let i = steps; i >= 0; i -= 1) side(1, i);
    }
    return `polygon(${points.join(',')})`;
  };
  const go = (hash) => {
    const swap = () => {
      pick(hash.slice(1));
      document.querySelector(hash).scrollIntoView({ behavior: 'instant' });
    };
    if (!document.startViewTransition || calm.matches) { swap(); return; }
    document.startViewTransition(swap).ready.then(() => {
      document.documentElement.animate([
        { clipPath: slashes(0, 0), easing: 'ease-out' },
        { clipPath: slashes(1, 0), offset: 0.36 },
        { clipPath: slashes(1, 0), offset: 0.48, easing: 'cubic-bezier(.6,0,.9,.6)' },
        { clipPath: slashes(1, 1) },
      ], { duration: 720, fill: 'both', pseudoElement: '::view-transition-new(root)' });
    }).catch(() => { /* skipped by a faster second tap */ });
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
