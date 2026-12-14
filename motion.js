'use strict';
// Motion layer. Every effect is decoration: without it the pages read in full.
(() => {
  const root = document.documentElement;
  window.__motion = true;
  if (!root.classList.contains('motion')) return;

  const fine = matchMedia('(pointer: fine)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // Headlines rise word by word.
  $$('[data-split]').forEach(el => {
    let i = 0;
    const walk = node => [...node.childNodes].forEach(child => {
      if (child.nodeType === 1) return walk(child);
      if (child.nodeType !== 3) return;
      const frag = document.createDocumentFragment();
      child.textContent.split(/(\s+)/).forEach(part => {
        if (!part.trim()) return frag.append(part);
        const word = document.createElement('span');
        const inner = document.createElement('span');
        word.className = 'word';
        inner.textContent = part;
        inner.style.setProperty('--i', i++);
        word.append(inner);
        frag.append(word);
      });
      child.replaceWith(frag);
    });
    walk(el);
  });

  const seen = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('in');
    seen.unobserve(entry.target);
  }), { rootMargin: '0px 0px -8% 0px' });
  requestAnimationFrame(() => $$('[data-split],[data-reveal]').forEach(el => seen.observe(el)));

  const bar = document.createElement('div');
  bar.className = 'progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.append(bar);

  const chapters = $$('.chapter');
  const drifting = $$('[data-parallax]');
  const layers = $$('.scene .layer');
  const timeline = document.querySelector('.timeline');
  const reel = document.querySelector('.reel');
  const track = reel?.querySelector('.reel-track');
  const marquee = document.querySelector('.marquee-track');

  const sizeReel = () => {
    if (reel) reel.style.setProperty('--reel-h', `${innerHeight + Math.max(0, track.scrollWidth - innerWidth)}px`);
  };
  sizeReel();
  addEventListener('resize', sizeReel);
  document.fonts?.ready.then(sizeReel);
  // Keyboard users: scroll the page so a focused reel card comes into view.
  track?.addEventListener('focusin', e => {
    const card = e.target.closest('.card');
    if (card) scrollTo({ top: reel.offsetTop + card.offsetLeft - track.firstElementChild.offsetLeft, behavior: 'instant' });
  });

  let lastY = scrollY, velocity = 0, offset = 0;
  const frame = () => {
    const y = scrollY, vh = innerHeight;
    velocity += (Math.abs(y - lastY) - velocity) * .08;
    lastY = y;
    bar.style.setProperty('--scroll', y / Math.max(1, root.scrollHeight - vh));

    chapters.forEach(ch => {
      // unpinned chapters (short phones) stay in their finished state
      if (getComputedStyle(ch.firstElementChild).position !== 'sticky') return ch.style.removeProperty('--p');
      const r = ch.getBoundingClientRect();
      // starts as the chapter arrives, finishes with room to read before it leaves
      const p = clamp((vh * .45 - r.top) / Math.max(1, (r.height - vh) * .85 + vh * .45));
      ch.style.setProperty('--p', p.toFixed(3));
    });
    drifting.forEach(el => {
      const r = el.parentElement.getBoundingClientRect();
      el.style.translate = `0 ${((r.top + r.height / 2 - vh / 2) * +el.dataset.parallax).toFixed(1)}px`;
    });
    layers.forEach((el, i) => el.style.setProperty('--sy', `${-y * (i + 1) * .09}px`));
    if (timeline) {
      const r = timeline.getBoundingClientRect();
      timeline.style.setProperty('--draw', clamp((vh * .75 - r.top) / r.height).toFixed(3));
    }
    if (reel) {
      const r = reel.getBoundingClientRect();
      const run = Math.max(0, track.scrollWidth - innerWidth);
      reel.classList.toggle('live', r.top < vh * .6);
      track.style.setProperty('--tx', `${-clamp(-r.top / Math.max(1, r.height - vh)) * run}px`);
    }
    if (marquee) {
      offset = (offset + .6 + velocity * .35) % (marquee.scrollWidth / 2);
      marquee.style.transform = `translate3d(${-offset}px,0,0)`;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  if (fine) {
    const cursor = document.createElement('div');
    cursor.className = 'cursor';
    cursor.setAttribute('aria-hidden', 'true');
    document.body.append(cursor);
    const scene = document.querySelector('.scene');
    let cx = -100, cy = -100, tx = cx, ty = cy;
    addEventListener('pointermove', e => {
      tx = e.clientX; ty = e.clientY;
      cursor.classList.add('on');
      cursor.classList.toggle('big', !!e.target.closest('a,button,summary,input'));
      if (scene) {
        const nx = e.clientX / innerWidth - .5, ny = e.clientY / innerHeight - .5;
        scene.style.setProperty('--px', nx);
        scene.style.setProperty('--py', ny);
        scene.style.setProperty('--ry', `${nx * 16 - 6}deg`);
        scene.style.setProperty('--rx', `${-ny * 12}deg`);
      }
    }, { passive: true });
    root.addEventListener('pointerleave', () => cursor.classList.remove('on'));
    const follow = () => {
      cx += (tx - cx) * .2; cy += (ty - cy) * .2;
      cursor.style.translate = `${cx}px ${cy}px`;
      requestAnimationFrame(follow);
    };
    follow();

    $$('.card,.skill-card,.project-row,.experience-row').forEach(el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        el.style.setProperty('--x', `${x * 100}%`);
        el.style.setProperty('--y', `${y * 100}%`);
        if (el.matches('.card,.skill-card')) {
          el.style.setProperty('--ry', `${(x - .5) * 9}deg`);
          el.style.setProperty('--rx', `${(.5 - y) * 9}deg`);
        }
      });
      el.addEventListener('pointerleave', () => { el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); });
    });
    $$('.button').forEach(el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const [ox = 0, oy = 0] = getComputedStyle(el).translate.split(' ').map(v => parseFloat(v) || 0);
        el.style.setProperty('--mx', `${(e.clientX - (r.left - ox) - r.width / 2) * .12}px`);
        el.style.setProperty('--my', `${(e.clientY - (r.top - oy) - r.height / 2) * .18}px`);
      });
      el.addEventListener('pointerleave', () => { el.style.removeProperty('--mx'); el.style.removeProperty('--my'); });
    });
  }

  // Hero backdrop: signals travelling along lanes, bending away from the pointer.
  const canvas = document.querySelector('.hero canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const styles = getComputedStyle(root);
  const accent = styles.getPropertyValue('--accent').trim();
  const line = styles.getPropertyValue('--line').trim();
  let w, h, lanes, mx = -999, my = -999, visible = true;
  const build = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.max(1, Math.round(h / 46));
    lanes = Array.from({ length: n }, (_, i) => ({
      y: (i + .5) * h / n, phase: Math.random() * 7, amp: 8 + Math.random() * 30,
      x: Math.random() * w, speed: .6 + Math.random() * 1.8
    }));
  };
  const laneY = (lane, x, t) => {
    const y = lane.y + Math.sin(x * .006 + lane.phase + t * .0004) * lane.amp;
    const dx = x - mx, dy = y - my, pull = Math.exp(-(dx * dx + dy * dy) / 16000);
    return y + (dy < 0 ? -1 : 1) * pull * 46;
  };
  const draw = t => {
    if (visible) {
      ctx.clearRect(0, 0, w, h);
      lanes.forEach(lane => {
        ctx.globalAlpha = .55; ctx.strokeStyle = line; ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x <= w + 16; x += 16) ctx.lineTo(x, laneY(lane, x, t));
        ctx.stroke();
        lane.x = (lane.x + lane.speed) % (w + 200);
        ctx.strokeStyle = accent; ctx.lineWidth = 2;
        for (let k = 0; k < 12; k++) {
          const x = lane.x - k * 7;
          ctx.globalAlpha = (1 - k / 12) * .55;
          ctx.beginPath();
          ctx.moveTo(x, laneY(lane, x, t));
          ctx.lineTo(x - 7, laneY(lane, x - 7, t));
          ctx.stroke();
        }
      });
    }
    requestAnimationFrame(draw);
  };
  build();
  addEventListener('resize', build);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
  canvas.parentElement.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top;
  });
  canvas.parentElement.addEventListener('pointerleave', () => { mx = my = -999; });
  requestAnimationFrame(draw);
})();
