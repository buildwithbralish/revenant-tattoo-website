// Filter artists by style.
const chips = document.querySelectorAll('.chips button');
const artists = document.querySelectorAll('.artist');
const count = document.querySelector('.count');

chips.forEach((chip) => chip.addEventListener('click', () => {
  const style = chip.dataset.s;
  chips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
  let shown = 0;
  artists.forEach((a) => {
    a.hidden = Boolean(style) && !a.dataset.styles.split('|').includes(style);
    if (!a.hidden) shown += 1;
  });
  count.textContent = style ? `${shown} ${shown === 1 ? 'artist' : 'artists'} for ${style}` : '';
}));

// Open photos larger. Without JavaScript the links open the image itself.
const dialog = document.querySelector('dialog');
const large = dialog.querySelector('img');
document.querySelectorAll('.works a').forEach((link) => link.addEventListener('click', (e) => {
  e.preventDefault();
  large.src = link.href;
  large.alt = link.querySelector('img').alt;
  dialog.showModal();
}));
dialog.addEventListener('click', (e) => { if (e.target !== large) dialog.close(); });
