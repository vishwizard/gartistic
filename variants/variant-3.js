(function () {
  'use strict';

  /* 1. Three.js Painterly Crimson Horizon & Mist Shader */
  const mistCanvas = document.getElementById('v3-mist-canvas');
  if (mistCanvas && typeof THREE !== 'undefined') {
    try {
      const renderer = new THREE.WebGLRenderer({ canvas: mistCanvas, alpha: true, antialias: false });
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.35));

      const scene = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const uniforms = {
        uTime:  { value: 0 },
        uMouse: { value: new THREE.Vector2(0.5, 0.4) }
      };

      const mat = new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position,1.0); }`,
        fragmentShader: `
          uniform float uTime;
          uniform vec2 uMouse;
          varying vec2 vUv;
          float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
          float noise(vec2 p){
            vec2 i=floor(p), f=fract(p), u=f*f*(3.0-2.0*f);
            return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);
          }
          void main() {
            float t = uTime * 0.08;
            float n = noise(vUv * 2.5 + vec2(t, -t * 0.5)) * 0.6 + noise(vUv * 5.0 - vec2(t * 0.4)) * 0.4;
            float horizon = exp(-abs(vUv.y - 0.12) * 3.2);
            float ptr = exp(-distance(vUv, uMouse) * 3.2) * 0.4;
            vec3 col = vec3(0.69, 0.07, 0.15) * (horizon * 0.42 + ptr * 0.48) * (0.65 + n * 0.55);
            gl_FragColor = vec4(col, 0.85);
          }
        `
      });
      scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));

      let tx = 0.5, ty = 0.4;
      document.addEventListener('mousemove', (e) => {
        tx = e.clientX / window.innerWidth;
        ty = 1 - e.clientY / window.innerHeight;
      }, { passive: true });

      const clock = new THREE.Clock();
      function tick() {
        requestAnimationFrame(tick);
        uniforms.uTime.value = clock.getElapsedTime();
        uniforms.uMouse.value.x += (tx - uniforms.uMouse.value.x) * 0.05;
        uniforms.uMouse.value.y += (ty - uniforms.uMouse.value.y) * 0.05;
        renderer.render(scene, camera);
      }
      tick();

      window.addEventListener('resize', () => {
        renderer.setSize(window.innerWidth, window.innerHeight, false);
      });
    } catch {}
  }

  /* 2. Hero Live Word Rotation + Variable Font Width Pointer Response */
  const liveWord = document.getElementById('v3-live-word');
  const words = ['shadow.', 'pigment.', 'silence.', 'tension.'];
  let wIdx = 0;
  if (liveWord) {
    setInterval(() => {
      liveWord.classList.add('is-swap');
      setTimeout(() => {
        wIdx = (wIdx + 1) % words.length;
        liveWord.textContent = words[wIdx];
        liveWord.classList.remove('is-swap');
      }, 240);
    }, 2600);
  }

  const h1 = document.getElementById('v3-kinetic-h1');
  if (h1) {
    document.addEventListener('mousemove', (e) => {
      const ratio = e.clientX / Math.max(1, window.innerWidth);
      const wdth = Math.round(92 + ratio * 30);
      h1.style.fontVariationSettings = `"wdth" ${wdth}`;
    }, { passive: true });
  }

  /* 3. Mobile Nav */
  const menuBtn = document.getElementById('v3-menu-btn');
  const mobileNav = document.getElementById('v3-mobile-nav');
  if (menuBtn && mobileNav) {
    menuBtn.addEventListener('click', () => {
      const open = menuBtn.getAttribute('aria-expanded') === 'true';
      menuBtn.setAttribute('aria-expanded', String(!open));
      mobileNav.hidden = open;
    });
    mobileNav.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => {
        menuBtn.setAttribute('aria-expanded', 'false');
        mobileNav.hidden = true;
      });
    });
  }

  /* 4. Marquee Pause */
  const marqueeBand = document.querySelector('.v3-marquee-band');
  const pauseBtn = document.getElementById('v3-marquee-pause');
  if (pauseBtn && marqueeBand) {
    pauseBtn.addEventListener('click', () => {
      const paused = marqueeBand.classList.toggle('is-paused');
      pauseBtn.setAttribute('aria-pressed', String(paused));
      pauseBtn.textContent = paused ? 'Play' : 'Pause';
    });
  }

  /* 5. White-Wall Filter + Subtle Pointer Tilt */
  document.querySelectorAll('.v3-wfilter').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.v3-wfilter').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const cat = btn.dataset.cat;
      document.querySelectorAll('.v3-frame-card').forEach((card) => {
        card.style.display = (cat === 'all' || card.dataset.cat === cat) ? '' : 'none';
      });
    });
  });

  /* 6. Giant-Type-Pass Scroll Background Position */
  const passText = document.getElementById('v3-pass-text');
  if (passText && typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger);
    gsap.to(passText, {
      backgroundPosition: '50% 80%',
      ease: 'none',
      scrollTrigger: { trigger: '#type-pass', start: 'top bottom', end: 'bottom top', scrub: true }
    });
  }

  /* 7. Modal & Inquiry Bridge */
  const modal = document.getElementById('v3-modal');
  const modalBg = document.getElementById('v3-modal-bg');
  const modalX = document.getElementById('v3-modal-x');
  let activeTitle = '';

  document.querySelectorAll('.v3-frame-trigger').forEach((btn) => {
    btn.addEventListener('click', () => {
      const card = btn.closest('.v3-frame-card');
      activeTitle = card.dataset.title || '';
      document.getElementById('v3-m-img').src = card.querySelector('img').src;
      document.getElementById('v3-m-img').alt = activeTitle;
      document.getElementById('v3-m-status').textContent = card.dataset.status || '';
      document.getElementById('v3-m-title').textContent = activeTitle;
      document.getElementById('v3-m-specs').textContent = (card.dataset.med || '') + ' · ' + (card.dataset.size || '') + ' · ' + (card.dataset.year || '');
      document.getElementById('v3-m-story').textContent = card.dataset.story || '';
      modal.hidden = false;
    });
  });

  const closeModal = () => { if (modal) modal.hidden = true; };
  if (modalX) modalX.addEventListener('click', closeModal);
  if (modalBg) modalBg.addEventListener('click', closeModal);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal && !modal.hidden) closeModal(); });

  const mInq = document.getElementById('v3-m-inquire');
  if (mInq) {
    mInq.addEventListener('click', () => {
      closeModal();
      const subj = document.getElementById('v3-subject');
      const msg = document.getElementById('v3-msg');
      if (subj) subj.value = 'Inquiry: ' + activeTitle;
      if (msg && !msg.value.trim()) msg.value = 'I would like to inquire about acquiring "' + activeTitle + '".';
      document.getElementById('inquire')?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => document.getElementById('v3-name')?.focus(), 500);
    });
  }

  /* 8. Contact Form */
  const form = document.getElementById('v3-form');
  const statusEl = document.getElementById('v3-status');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      let ok = true;
      [['v3-name', 'v3-name-err', false], ['v3-email', 'v3-email-err', true], ['v3-subject', 'v3-subject-err', false], ['v3-msg', 'v3-msg-err', false]].forEach(([id, errId, isMail]) => {
        const el = document.getElementById(id);
        const er = document.getElementById(errId);
        const v = el.value.trim();
        const bad = !v || (isMail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
        el.setAttribute('aria-invalid', String(bad));
        er.hidden = !bad;
        if (bad) ok = false;
      });
      if (!ok) {
        statusEl.hidden = false;
        statusEl.textContent = 'Please check the highlighted fields.';
        return;
      }
      const subj = document.getElementById('v3-subject').value.trim();
      const body = 'From: ' + document.getElementById('v3-name').value.trim() + ' (' + document.getElementById('v3-email').value.trim() + ')\n\n' + document.getElementById('v3-msg').value.trim();
      statusEl.hidden = false;
      statusEl.textContent = 'Opening your email app with your inquiry…';
      window.location.href = 'mailto:hello@aetheria.example?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(body);
    });
  }
})();
