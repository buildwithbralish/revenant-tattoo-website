// Bear claw opening: a paw swipes across, tears the screen, and the tears open up onto the site.
{
  const root = document.documentElement;
  const canvas = document.querySelector('#bear');
  const g = canvas.getContext('2d');
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const noise = Array.from({ length: 400 }, (_, i) => Math.abs(Math.sin(i * 127.1 + 3) * 43758.5) % 1);
  const clamp = (v) => Math.min(1, Math.max(0, v));
  let run = 0;

  const paw = (s) => {
    g.lineWidth = s * 0.07;
    g.lineJoin = 'round';
    g.strokeStyle = '#17120f';
    // Arm and palm, with a ragged fur edge.
    const edge = [];
    for (let i = 0; i <= 26; i += 1) edge.push([s * (0.5 + i * 0.42), -s * (1.95 + Math.min(i, 3) * 0.08 + (i % 2) * 0.17)]);
    g.beginPath();
    g.moveTo(s * 0.45, 0);
    edge.forEach(([x, y]) => g.lineTo(x, y));
    edge.reverse().forEach(([x, y]) => g.lineTo(x, -y));
    g.closePath();
    g.fillStyle = '#6b3d1e';
    g.fill();
    g.stroke();
    // Fur strokes.
    g.lineWidth = s * 0.05;
    for (let i = 0; i < 34; i += 1) {
      const x = s * (2.2 + noise[i] * 7);
      const y = s * (noise[i + 50] * 3 - 1.5);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * 0.4, y + s * 0.06); g.stroke();
    }
    g.lineWidth = s * 0.07;
    [-1.5, -0.5, 0.5, 1.5].forEach((k) => {
      const y = k * s;
      g.beginPath();
      g.moveTo(s * 0.5, y - s * 0.24);
      g.quadraticCurveTo(-s * 0.35, y - s * 0.3, -s * 0.8, y + s * 0.06);
      g.quadraticCurveTo(-s * 0.2, y + s * 0.04, s * 0.5, y + s * 0.24);
      g.closePath();
      g.fillStyle = '#fff3d6';
      g.fill();
      g.stroke();
      g.beginPath();
      g.ellipse(s * 0.78, y, s * 0.5, s * 0.47, 0, 0, 7);
      g.fillStyle = '#8a5229';
      g.fill();
      g.stroke();
    });
  };

  const play = async () => {
    const id = run += 1;
    root.classList.add('intro');
    root.classList.remove('ready');
    const hero = document.querySelector('.hero img');
    await Promise.race([Promise.all([document.fonts.load('80px Holtwood'), hero.decode().catch(() => {})]), wait(2500)]);
    if (id !== run) return;
    try { sessionStorage.bear = '1'; } catch (e) { /* private mode */ }
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = innerWidth;
    const h = innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const L = Math.hypot(w, h) * 1.1;
    const s = Math.min(w, h) * 0.17;
    const angle = Math.atan2(h, -w);
    const start = performance.now();

    const tear = (y, tip, grow, seed) => {
      const from = -L / 2;
      const steps = 44;
      const side = (sign) => Array.from({ length: steps + 1 }, (_, i) => {
        const u = i / steps;
        const jag = 0.7 + noise[seed + i + (sign > 0 ? 60 : 0)] * 0.6;
        const slim = s * 0.2 * Math.sin(Math.PI * Math.min(1, u * 0.96 + 0.02)) ** 0.7 * jag;
        return [from + (tip - from) * u, y + sign * (slim + grow * jag)];
      });
      g.beginPath();
      side(-1).concat(side(1).reverse()).forEach(([px, py]) => g.lineTo(px, py));
      g.closePath();
    };

    const frame = (now) => {
      if (id !== run) return;
      const t = now - start;
      const swipe = clamp((t - 650) / 620);
      const tipP = swipe * swipe * 1.75;
      const open = clamp((t - 1420) / 520) ** 2;
      const shake = swipe > 0 && open === 0 ? Math.sin(t / 14) * 5 * (1 - clamp((t - 1100) / 300)) : 0;
      g.setTransform(dpr, 0, 0, dpr, shake * dpr, 0);
      g.globalCompositeOperation = 'source-over';
      g.clearRect(-20, 0, w + 40, h);
      g.fillStyle = '#120d0b';
      g.fillRect(-20, 0, w + 40, h);
      g.fillStyle = '#fff3d6';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `${Math.min(w * 0.12, 130)}px Holtwood, serif`;
      g.fillText('Revenant', w / 2, h / 2);
      g.translate(w / 2, h / 2);
      g.rotate(angle);
      const tip = -L / 2 + L * tipP;
      if (swipe > 0) {
        [-1.5, -0.5, 0.5, 1.5].forEach((k, i) => {
          const end = Math.min(tip, L / 2);
          g.lineWidth = s * 0.13;
          g.lineJoin = 'round';
          g.strokeStyle = '#c9261a';
          tear(k * s, end, open * L, i * 37);
          g.stroke();
          g.globalCompositeOperation = 'destination-out';
          g.fill();
          g.globalCompositeOperation = 'source-over';
        });
        // Later tears must not leave red over earlier openings.
        g.globalCompositeOperation = 'destination-out';
        [-1.5, -0.5, 0.5, 1.5].forEach((k, i) => { tear(k * s, Math.min(tip, L / 2), open * L, i * 37); g.fill(); });
        g.globalCompositeOperation = 'source-over';
        g.translate(tip + s * 0.8, 0);
        if (swipe < 1) paw(s);
      }
      if (t < 1960) requestAnimationFrame(frame);
      else stop();
    };
    frame(start);
    root.classList.add('ready');
  };
  const stop = () => { run += 1; root.classList.remove('intro', 'ready'); };

  canvas.addEventListener('click', stop);
  addEventListener('keydown', (e) => { if (root.classList.contains('intro') && e.key !== 'Tab') stop(); });
  document.querySelector('#again').addEventListener('click', play);
  if (root.classList.contains('intro')) play().catch(stop);
}

// Slot machine: an artist, one of their real specialties, and a spot.
{
  const deck = [
    ['Twister', 'Black and grey', 'New school', 'Freehand', 'Something evil'],
    ['Serena', 'Color', 'Neo-traditional', 'Freehand', 'Custom'],
    ['Riana', 'Fine line', 'Horror', 'Illustrative', 'Black and grey'],
    ['Tim', 'New school', 'Traditional', 'Neo-traditional', 'Color illustrative'],
    ['Dylan', 'Black and grey realism', 'Neo-traditional'],
    ['Rhydge', 'American traditional', 'Biomech'],
  ];
  const spots = ['Forearm', 'Calf', 'Shoulder', 'Thigh', 'Upper arm', 'Shin', 'Back', 'Chest'];
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const pull = document.querySelector('#pull');
  const lever = document.querySelector('.lever');
  const reels = [...document.querySelectorAll('.reels ul')];
  const result = document.querySelector('.result');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const all = [deck.map((d) => d[0]), deck.flatMap((d) => d.slice(1)), spots];

  pull.addEventListener('click', () => {
    const [artist, ...styles] = pick(deck);
    const win = [artist, pick(styles), pick(spots)];
    pull.disabled = true;
    lever.classList.add('down');
    setTimeout(() => lever.classList.remove('down'), 350);
    reels.forEach((reel, i) => {
      const count = 12 + i * 5;
      const words = [reel.lastElementChild.textContent, ...Array.from({ length: count }, () => pick(all[i])), win[i]];
      reel.replaceChildren(...words.map((word) => Object.assign(document.createElement('li'), { textContent: word })));
      reel.style.transition = 'none';
      reel.style.transform = 'none';
      reel.getBoundingClientRect();
      reel.style.transition = `transform ${1.1 + i * 0.45}s cubic-bezier(.15,.7,.2,1.02)`;
      reel.style.transform = `translateY(-${(words.length - 1) * 120}px)`;
    });
    setTimeout(() => {
      const idea = `${win[1]} by ${artist}. Spot: ${win[2].toLowerCase()}.`;
      result.textContent = idea;
      const see = document.querySelector('#see');
      see.href = `#${artist.toLowerCase()}`;
      see.textContent = `See ${artist}’s work`;
      document.querySelector('#send').href = `sms:+19702785771?&body=${encodeURIComponent(`Hi! The slot machine on your site dealt me this tattoo idea: ${idea}`)}`;
      document.querySelector('.after').hidden = false;
      pull.disabled = false;
      pull.textContent = 'Pull again';
    }, still.matches ? 0 : 2100);
  });
}

// Show whether the shop is open right now, in Loveland time.
{
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', weekday: 'short', hour: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
  const get = (type) => parts.find((p) => p.type === type).value;
  const isOpen = get('weekday') !== 'Mon' && Number(get('hour')) >= 12 && Number(get('hour')) < 20;
  const neon = document.querySelector('#open');
  neon.textContent = isOpen ? 'Open' : 'Closed';
  neon.classList.toggle('off', !isOpen);
  neon.hidden = false;
}

// "Show all" buttons.
document.querySelectorAll('.more').forEach((button) => button.addEventListener('click', () => {
  const extra = button.parentElement.querySelectorAll('a[hidden]');
  extra.forEach((a) => { a.hidden = false; });
  extra[0].focus();
  button.remove();
}));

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
  document.querySelectorAll('.wall').forEach((wall) => wall.addEventListener('click', (e) => {
    const link = e.target.closest('a');
    if (!link) return;
    e.preventDefault();
    set = [...wall.querySelectorAll('a')];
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
