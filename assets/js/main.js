/* ═══════════════════════════════════════════════════════════
   CANVAS — drifting particle constellation background
═══════════════════════════════════════════════════════════ */
(function initCanvas() {
  const canvas = document.getElementById('bg-canvas');
  if (!canvas) return;
  const ctx    = canvas.getContext('2d');
  let W, H, particles;

  const PARTICLE_COUNT = 55;
  const GOLD = '180,155,100'; // soft warm tone on white

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  function randomParticle() {
    return {
      x:    Math.random() * W,
      y:    Math.random() * H,
      r:    Math.random() * 1.2 + 0.3,
      vx:   (Math.random() - 0.5) * 0.18,
      vy:   (Math.random() - 0.5) * 0.18,
      alpha: Math.random() * 0.5 + 0.1,
    };
  }

  function init() {
    resize();
    particles = Array.from({ length: PARTICLE_COUNT }, randomParticle);
  }

  function drawConnections() {
    const LINK_DIST = 120;
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx   = particles[i].x - particles[j].x;
        const dy   = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > LINK_DIST) continue;
        const alpha = (1 - dist / LINK_DIST) * 0.12;
        ctx.beginPath();
        ctx.strokeStyle = `rgba(${GOLD},${alpha})`;
        ctx.lineWidth   = 0.5;
        ctx.moveTo(particles[i].x, particles[i].y);
        ctx.lineTo(particles[j].x, particles[j].y);
        ctx.stroke();
      }
    }
  }

  function tick() {
    ctx.clearRect(0, 0, W, H);
    drawConnections();

    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0) p.x = W;
      if (p.x > W) p.x = 0;
      if (p.y < 0) p.y = H;
      if (p.y > H) p.y = 0;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${GOLD},${p.alpha * 0.35})`;
      ctx.fill();
    }
    requestAnimationFrame(tick);
  }

  window.addEventListener('resize', resize);
  init();
  tick();
})();


/* ═══════════════════════════════════════════════════════════
   SCROLL REVEAL — IntersectionObserver for .reveal elements
═══════════════════════════════════════════════════════════ */
(function initReveal() {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );

  document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));
})();


/* dot-nav removed */


/* ═══════════════════════════════════════════════════════════
   ABSTRACT TOGGLE — expand / collapse paper abstracts
═══════════════════════════════════════════════════════════ */
function toggleAbstract(btn) {
  const abstract = btn.nextElementSibling;
  const isHidden = abstract.classList.contains('hidden');
  abstract.classList.toggle('hidden', !isHidden);
  btn.classList.toggle('open', isHidden);
}


/* parallax removed — photo is static */
/* ═══════════════════════════════════════════════════════════
   DARK MODE TOGGLE
═══════════════════════════════════════════════════════════ */
(function initTheme() {
  const btn  = document.getElementById('theme-toggle');
  const html = document.documentElement;
  const icon = btn ? btn.querySelector('.theme-icon') : null;

  /* restore saved preference */
  const saved = localStorage.getItem('theme');
  if (saved) {
    html.setAttribute('data-theme', saved);
    if (icon) icon.innerHTML = saved === 'dark' ? '&#9728;' : '&#9790;';
  }

  if (!btn) return;

  btn.addEventListener('click', () => {
    const isDark = html.getAttribute('data-theme') === 'dark';
    const next   = isDark ? 'light' : 'dark';
    html.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
    /* sun = light mode, moon = dark mode */
    if (icon) icon.innerHTML = next === 'dark' ? '&#9728;' : '&#9790;';
  });
})();

(function initBackgroundTabs() {
  const tabList = document.querySelector('.background-tabs');
  if (!tabList) return;

  const tabs = [...tabList.querySelectorAll('button')];
  const panels = tabs.map(tab => document.getElementById(tab.dataset.panel));

  tabs.forEach((tab, index) => {
    const panel = panels[index];
    tab.id = panel.id + '-tab';
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;
    tab.addEventListener('click', () => select(index));
  });

  function select(active) {
    tabs.forEach((tab, index) => {
      const selected = index === active;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[index].hidden = !selected;
    });
  }

  function selectFromHash() {
    const index = panels.findIndex(panel => '#' + panel.id === location.hash);
    if (index !== -1) select(index);
    return index;
  }

  tabList.addEventListener('keydown', event => {
    const current = tabs.indexOf(event.target);
    let next;
    if (event.key === 'ArrowRight') next = (current + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') next = (current + tabs.length - 1) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    else return;

    event.preventDefault();
    select(next);
    tabs[next].focus();
  });

  if (selectFromHash() === -1) select(0);
  window.addEventListener('hashchange', selectFromHash);
  tabList.setAttribute('role', 'tablist');
  tabList.setAttribute('aria-label', 'Background');
  tabList.hidden = false;
})();


(async function updateStars() {
  const badge = document.querySelector('.stars-badge');
  if (!badge) return;
  try {
    const response = await fetch(badge.dataset.api);
    if (!response.ok) return;
    const { stargazers_count: count } = await response.json();
    if (!Number.isSafeInteger(count) || count < 0) return;
    const formatted = count.toLocaleString('en-US');
    badge.querySelector('.stars-count').textContent = formatted;
    badge.setAttribute('aria-label', formatted + ' GitHub stars for Embodied-AI-Guide');
  } catch {
    // Keep the published count and stargazers link when GitHub is unavailable.
  }
})();

/* PUBLICATION VIDEO PREVIEWS */
const publicationPreviews = document.querySelectorAll('.pub-preview[data-demo] video');
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const previewObserver = new IntersectionObserver(function(entries) {
  for (const entry of entries) {
    const video = entry.target;
    if (!entry.isIntersecting || motionPreference.matches) {
      video.pause();
      continue;
    }

    video.play().catch(function() {
      // The poster remains a clickable demo if the browser blocks autoplay.
    });
  }
});

publicationPreviews.forEach(video => previewObserver.observe(video));
motionPreference.addEventListener('change', function() {
  publicationPreviews.forEach(function(video) {
    previewObserver.unobserve(video);
    previewObserver.observe(video);
  });
});

/* VIDEO MODAL */
let videoModalTrigger;

function openVideoModal(src) {
  var modal = document.getElementById('video-modal');
  var video = document.getElementById('modal-video');
  var source = document.getElementById('modal-video-src');
  videoModalTrigger = document.activeElement;
  source.src = src;
  modal.style.display = 'flex';
  document.body.style.overflow = 'hidden';
  modal.querySelector('button').focus();
  video.load();
  video.play().catch(function() {
    // Native controls remain available if autoplay is denied.
  });
}

function closeVideoModal() {
  var modal = document.getElementById('video-modal');
  if (!modal || modal.style.display === 'none') return;
  var video = document.getElementById('modal-video');
  video.pause();
  video.currentTime = 0;
  modal.style.display = 'none';
  document.body.style.overflow = '';
  videoModalTrigger?.focus();
}

document.addEventListener('DOMContentLoaded', function() {
  var modal = document.getElementById('video-modal');
  if (modal) {
    modal.addEventListener('click', function(e) {
      if (e.target === this) closeVideoModal();
    });
  }
});

document.addEventListener('click', function(e) {
  const link = e.target.closest('a[data-demo]');
  if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  openVideoModal(link.href);
});

document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') closeVideoModal();
});
