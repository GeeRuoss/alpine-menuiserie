'use strict';

const menu = document.querySelector('#menu');
const trigger = document.querySelector('.burger');
trigger.addEventListener('click', () => {
  menu.showModal();
  trigger.setAttribute('aria-expanded', 'true');
});
menu.addEventListener('close', () => trigger.setAttribute('aria-expanded', 'false'));
menu.querySelectorAll('a, .close').forEach(item => {
  item.addEventListener('click', () => menu.close());
});

const projects = Array.from(document.querySelectorAll('.project'));
const links = Array.from(document.querySelectorAll('.directory a'));
let active = 0;
let scheduled = false;

function highlight() {
  scheduled = false;
  const position = innerHeight * .49;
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
  }
}

function update() {
  if (scheduled || innerWidth < 850) return;
  scheduled = true;
  requestAnimationFrame(highlight);
}
window.addEventListener('scroll', update, {passive: true});
window.addEventListener('resize', update);
window.addEventListener('pageshow', update);
document.fonts.ready.then(update);

for (const project of projects) {
  const album = project.querySelector('.album');
  const slides = [...album.querySelectorAll('.slide')];
  const count = album.querySelector('.controls span');
  const caption = album.querySelector('.album__foot p');
  let current = 0;
  function show(index) {
    slides[current].hidden = true;
    current = (index + slides.length) % slides.length;
    const slide = slides[current];
    const img = slide.querySelector('img');
    img.loading = 'eager';
    slide.hidden = false;
    caption.textContent = slide.dataset.caption;
    count.textContent = (current + 1) + ' / ' + slides.length;
  }
  for (const button of project.querySelectorAll('.view,.more')) {
    button.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || !album.showModal) return;
      e.preventDefault();
      // Reuse the visible cover while the larger file loads.
      const first = slides[0].querySelector('img');
      first.style.background = 'center / contain no-repeat url("' + project.querySelector('.project__photo').currentSrc + '")';
      show(0);
      album.showModal();
    });
  }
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

// A photo appears once, without changing its scale or delaying navigation.
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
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
