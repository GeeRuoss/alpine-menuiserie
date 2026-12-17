'use strict';

// Keep keyboard focus visible when a dialog restores its opener.
const page = document.documentElement;
document.addEventListener('pointerdown', () => page.classList.add('pointer'), true);
document.addEventListener('keydown', () => page.classList.remove('pointer'), true);

const menu = document.querySelector('#menu');
const trigger = document.querySelector('.burger');
trigger.addEventListener('click', () => {
  menu.showModal();
  trigger.setAttribute('aria-expanded', 'true');
});
menu.addEventListener('click', event => {
  if (event.target === menu && event.clientX < menu.getBoundingClientRect().left) menu.close();
});
menu.addEventListener('close', () => trigger.setAttribute('aria-expanded', 'false'));
menu.querySelectorAll('a, .close').forEach(item => {
  item.addEventListener('click', () => menu.close());
});

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const directory = document.querySelector('.directory');
const compact = matchMedia('(max-width: 849px)');
const work = document.querySelector('.work');
const projects = Array.from(document.querySelectorAll('.project'));
const links = Array.from(document.querySelectorAll('.directory a'));
let active = 0;
let scheduled = false;

// Only complete labels are shown in the horizontal index on small screens.
if ('IntersectionObserver' in window) {
  const edge = new IntersectionObserver(entries => {
    for (const entry of entries) {
      entry.target.classList.toggle('partial', entry.intersectionRatio < .99);
    }
  }, {root: directory, rootMargin: '0px -12px', threshold: .99});
  links.forEach(link => edge.observe(link));
}

function positionIndex() {
  if (!compact.matches) return;
  const item = links[active];
  directory.scrollTo({
    left: item.offsetLeft + (item.offsetWidth - directory.clientWidth) / 2,
    behavior: reduced.matches ? 'instant' : 'smooth'
  });
}

// Preview a name under the pointer. Scrolling restores the project in view.
function clearPreview() {
  directory.querySelector('[data-preview]')?.removeAttribute('data-preview');
}
directory.addEventListener('pointermove', event => {
  if (compact.matches || event.pointerType === 'touch') return;
  const item = event.target.closest('a');
  if (item?.hasAttribute('data-preview')) return;
  clearPreview();
  if (item) item.setAttribute('data-preview', '');
});
directory.addEventListener('pointerleave', clearPreview);
directory.addEventListener('click', clearPreview);
directory.addEventListener('keydown', clearPreview);

function highlight() {
  scheduled = false;
  clearPreview();
  // On tall screens the second picture can already reach the centre on entry.
  const entering = work.getBoundingClientRect().top >= innerHeight * .05;
  const position = entering ? 0 : innerHeight * .49 + (compact.matches ? directory.parentElement.offsetHeight / 2 : 0);
  let closest = Infinity;
  let selected = 0;
  for (const [index, project] of projects.entries()) {
    const box = project.getBoundingClientRect();
    const distance = Math.max(box.top - position, position - box.bottom, 0);
    if (distance < closest) {
      selected = index;
      closest = distance;
    }
  }
  if (active !== selected) {
    links[active].removeAttribute('aria-current');
    active = selected;
    links[active].setAttribute('aria-current', 'location');
    positionIndex();
  }
}

function update() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(highlight);
}
window.addEventListener('scroll', update, {passive: true});
window.addEventListener('resize', () => { update(); positionIndex(); });
window.addEventListener('pageshow', update);
document.fonts.ready.then(() => { update(); positionIndex(); });

for (const project of projects) {
  const album = project.querySelector('.album');
  const slides = [...album.querySelectorAll('.slide')];
  const count = album.querySelector('.controls span');
  let current = 0;
  function show(index) {
    slides[current].hidden = true;
    current = (index + slides.length) % slides.length;
    const slide = slides[current];
    const img = slide.querySelector('img');
    img.loading = 'eager';
    slide.hidden = false;
    count.textContent = (current + 1) + ' / ' + slides.length;
  }
  project.querySelector('.view').addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || !album.showModal) return;
    e.preventDefault();
    // Reuse the visible cover while the larger file loads.
    const first = slides[0].querySelector('img');
    first.style.background = 'center / contain no-repeat url("' + project.querySelector('.project__photo').currentSrc + '")';
    show(0);
    album.showModal();
  });
  album.querySelector('.close').addEventListener('click', () => album.close());
  album.querySelector('.prev').addEventListener('click', () => show(current - 1));
  album.querySelector('.next').addEventListener('click', () => show(current + 1));
  album.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') show(current - 1);
    if (e.key === 'ArrowRight') show(current + 1);
  });
  let start;
  album.addEventListener('touchstart', e => {
    start = e.touches.length === 1 ? e.touches[0] : null;
  }, {passive:true});
  album.addEventListener('touchend', e => {
    if (!start || e.touches.length) return;
    const dx = e.changedTouches[0].clientX - start.clientX;
    const dy = e.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.5)) show(current + (dx < 0 ? 1 : -1));
    start = null;
  }, {passive:true});
}

// Smooth the wheel only. Touch, keyboard, zoom and dialog scrolling stay native.
let frame = 0;
let target = 0;
let position = 0;
let previous = 0;

function stopWheel() {
  cancelAnimationFrame(frame);
  frame = 0;
}

function advance(time) {
  const elapsed = Math.max(1, Math.min(64, time - previous));
  previous = time;
  position += (target - position) * (1 - Math.exp(-elapsed / 94));
  if (Math.abs(target - position) < .6) position = target;
  window.scrollTo({top: position, behavior: 'instant'});
  frame = position === target ? 0 : requestAnimationFrame(advance);
}

function wheel(event) {
  if (reduced.matches || event.defaultPrevented || !event.cancelable ||
      event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
      Math.abs(event.deltaX) >= Math.abs(event.deltaY) || document.querySelector('dialog[open]')) return;

  const unit = event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? innerHeight : 1;
  const delta = event.deltaY * unit;
  const end = Math.max(0, page.scrollHeight - page.clientHeight);
  if (!frame) {
    position = target = window.scrollY;
    previous = performance.now() - 12;
  }
  if (delta * (target - position) < 0) target = position;
  target = Math.min(end, Math.max(0, target + delta));
  if (!frame && target === position) return;
  event.preventDefault();
  if (!frame) frame = requestAnimationFrame(advance);
}

window.addEventListener('wheel', wheel, {passive:false});
for (const type of ['pointerdown', 'keydown', 'touchstart', 'resize', 'hashchange', 'pagehide']) {
  window.addEventListener(type, stopWheel, {capture:true, passive:true});
}
reduced.addEventListener('change', stopWheel);

// A photo appears once, without changing its scale or delaying navigation.
if ('IntersectionObserver' in window && !reduced.matches) {
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.replace('waiting', 'arrived');
      reveal.unobserve(entry.target);
    }
  });
  document.querySelectorAll('.reveal').forEach(item => {
    if (item.getBoundingClientRect().top < innerHeight) return;
    item.classList.add('waiting');
    reveal.observe(item);
  });
}
