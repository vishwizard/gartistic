(function () {
  'use strict';

  /* 1. Progress Bar */
  const progressBar = document.getElementById('v1-progress');
  window.addEventListener('scroll', () => {
    if (!progressBar) return;
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    progressBar.style.width = ((window.scrollY / max) * 100).toFixed(2) + '%';
  }, { passive: true });

  /* 2. Mobile Drawer */
  const menuBtn = document.getElementById('v1-menu-btn');
  const drawer = document.getElementById('v1-drawer');
  if (menuBtn && drawer) {
    menuBtn.addEventListener('click', () => {
      const open = menuBtn.getAttribute('aria-expanded') === 'true';
      menuBtn.setAttribute('aria-expanded', String(!open));
      drawer.hidden = open;
    });
    drawer.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => {
        menuBtn.setAttribute('aria-expanded', 'false');
        drawer.hidden = true;
      });
    });
  }

  /* 3. Three.js Liquid Canvas Hero Shader (reacts to pointer like wet oil/water) */
  const stage = document.getElementById('liquid-stage');
  const canvas = document.getElementById('liquid-canvas');
  const fallbackImg = document.getElementById('stage-fallback');
  const stageTitle = document.getElementById('stage-title');
  const stageLabel = document.getElementById('stage-label');
  let texLoader, liquidUniforms, renderer;

  function loadPaintingTexture(url) {
    if (!texLoader || !liquidUniforms) return;
    texLoader.setCrossOrigin('anonymous');
    texLoader.load(url, (tex) => {
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      liquidUniforms.uTex.value = tex;
      liquidUniforms.uImgAspect.value = tex.image.width / Math.max(1, tex.image.height);
    });
  }

  function initLiquidCanvas() {
    if (typeof THREE === 'undefined' || !canvas || !stage) return;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      return;
    }
    const rect = stage.getBoundingClientRect();
    renderer.setSize(rect.width, rect.height, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    texLoader = new THREE.TextureLoader();
    liquidUniforms = {
      uTex:       { value: null },
      uTime:      { value: 0 },
      uMouse:     { value: new THREE.Vector2(0.5, 0.5) },
      uVelo:      { value: 0 },
      uAspect:    { value: rect.width / Math.max(1, rect.height) },
      uImgAspect: { value: 0.8 }
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: liquidUniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uTex;
        uniform float uTime;
        uniform vec2 uMouse;
        uniform float uVelo;
        uniform float uAspect;
        uniform float uImgAspect;
        varying vec2 vUv;

        void main() {
          // Cover UV mapping so painting fills stage without distortion
          vec2 uv = vUv;
          if (uAspect > uImgAspect) {
            float sc = uImgAspect / uAspect;
            uv.y = (uv.y - 0.5) * sc + 0.5;
          } else {
            float sc = uAspect / uImgAspect;
            uv.x = (uv.x - 0.5) * sc + 0.5;
          }

          vec2 diff = vUv - uMouse;
          diff.x *= uAspect;
          float dist = length(diff);
          float ripple = exp(-dist * 5.0) * sin(dist * 24.0 - uTime * 5.0) * (0.012 + uVelo * 0.025);
          vec2 dir = dist > 0.001 ? normalize(diff) : vec2(0.0);

          vec2 rUv = clamp(uv + dir * ripple * 1.15, 0.0, 1.0);
          vec2 gUv = clamp(uv + dir * ripple, 0.0, 1.0);
          vec2 bUv = clamp(uv + dir * ripple * 0.85, 0.0, 1.0);

          float r = texture2D(uTex, rUv).r;
          float g = texture2D(uTex, gUv).g;
          float b = texture2D(uTex, bUv).b;
          vec3 col = vec3(r, g, b);

          // Subtle antique gold sheen around pointer
          col += vec3(0.79, 0.64, 0.35) * exp(-dist * 4.5) * (0.06 + uVelo * 0.14);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });

    scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
    loadPaintingTexture(fallbackImg.src);

    let targetX = 0.5, targetY = 0.5, velo = 0;
    stage.addEventListener('mousemove', (e) => {
      const r = stage.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width;
      const ny = 1 - (e.clientY - r.top) / r.height;
      velo = Math.min(1, velo + Math.hypot(nx - targetX, ny - targetY) * 4.5);
      targetX = nx;
      targetY = ny;
    });
    stage.addEventListener('mouseleave', () => {
      targetX = 0.5;
      targetY = 0.5;
    });

    const clock = new THREE.Clock();
    function tick() {
      requestAnimationFrame(tick);
      if (!liquidUniforms.uTex.value) return;
      liquidUniforms.uTime.value = clock.getElapsedTime();
      liquidUniforms.uMouse.value.x += (targetX - liquidUniforms.uMouse.value.x) * 0.09;
      liquidUniforms.uMouse.value.y += (targetY - liquidUniforms.uMouse.value.y) * 0.09;
      velo *= 0.92;
      liquidUniforms.uVelo.value = velo;
      renderer.render(scene, camera);
    }
    tick();

    window.addEventListener('resize', () => {
      const r = stage.getBoundingClientRect();
      renderer.setSize(r.width, r.height, false);
      liquidUniforms.uAspect.value = r.width / Math.max(1, r.height);
    });
  }
  initLiquidCanvas();

  /* Plate Switcher in Hero */
  document.querySelectorAll('.v1-plate-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.v1-plate-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const src = btn.dataset.src;
      if (fallbackImg) fallbackImg.src = src;
      if (stageTitle) stageTitle.textContent = btn.dataset.title;
      if (stageLabel) stageLabel.innerHTML = btn.dataset.label;
      loadPaintingTexture(src);
    });
  });

  /* 4. Word-Highlight Scroll Moment */
  const statementEl = document.getElementById('word-highlight-text');
  if (statementEl) {
    const accents = new Set((statementEl.dataset.accentWords || '').split(',').map((w) => w.trim().toLowerCase()));
    const words = statementEl.textContent.trim().split(/\s+/);
    statementEl.innerHTML = words.map((w) => {
      const clean = w.toLowerCase().replace(/[^a-z]/g, '');
      return `<span class="wh-word${accents.has(clean) ? ' is-accent' : ''}">${w}</span>`;
    }).join(' ');
    const spans = [...statementEl.querySelectorAll('.wh-word')];

    if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
      gsap.registerPlugin(ScrollTrigger);
      ScrollTrigger.create({
        trigger: '#manifesto',
        start: 'top 75%',
        end: 'bottom 45%',
        scrub: true,
        onUpdate: (self) => {
          const litCount = Math.round(self.progress * spans.length);
          spans.forEach((s, i) => s.classList.toggle('is-lit', i <= litCount));
        }
      });
    } else {
      spans.forEach((s) => s.classList.add('is-lit'));
    }
  }

  /* 5. Exhibition Filtering */
  document.querySelectorAll('.v1-filter').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.v1-filter').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const f = btn.dataset.filter;
      document.querySelectorAll('.v1-work').forEach((card) => {
        card.style.display = (f === 'all' || card.dataset.cat === f) ? '' : 'none';
      });
    });
  });

  /* 6. Studio Process Tabs */
  const chapters = document.querySelectorAll('.v1-chapter');
  const panels = document.querySelectorAll('.v1-stage-frame');
  chapters.forEach((ch) => {
    ch.addEventListener('click', () => {
      const step = ch.dataset.step;
      chapters.forEach((c) => {
        const on = c.dataset.step === step;
        c.classList.toggle('active', on);
        c.setAttribute('aria-selected', String(on));
      });
      panels.forEach((p) => p.classList.toggle('active', p.dataset.stepPanel === step));
    });
  });

  /* 7. Artwork Modal & Inquiry Bridge */
  const modal = document.getElementById('v1-modal');
  const modalBg = document.getElementById('v1-modal-bg');
  const modalX = document.getElementById('v1-modal-x');
  let activeTitle = '';

  document.querySelectorAll('.v1-work-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const card = btn.closest('.v1-work');
      activeTitle = card.dataset.title || '';
      document.getElementById('v1-m-img').src = card.querySelector('img').src;
      document.getElementById('v1-m-img').alt = activeTitle;
      document.getElementById('v1-modal-title').textContent = activeTitle;
      document.getElementById('v1-m-status').textContent = card.dataset.status || '';
      document.getElementById('v1-m-med').textContent = card.dataset.medium || '';
      document.getElementById('v1-m-size').textContent = card.dataset.size || '';
      document.getElementById('v1-m-year').textContent = card.dataset.year || '';
      document.getElementById('v1-m-story').textContent = card.dataset.story || '';
      modal.hidden = false;
    });
  });

  const closeModal = () => { if (modal) modal.hidden = true; };
  if (modalX) modalX.addEventListener('click', closeModal);
  if (modalBg) modalBg.addEventListener('click', closeModal);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal && !modal.hidden) closeModal(); });

  const inquireBtn = document.getElementById('v1-m-inquire');
  if (inquireBtn) {
    inquireBtn.addEventListener('click', () => {
      closeModal();
      const subj = document.getElementById('v1-subject');
      const msg = document.getElementById('v1-msg');
      if (subj) subj.value = 'Inquiry: ' + activeTitle;
      if (msg && !msg.value.trim()) msg.value = 'I would like availability and pricing details for "' + activeTitle + '".';
      document.getElementById('commission')?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => document.getElementById('v1-name')?.focus(), 500);
    });
  }

  /* 8. Contact Form & Pills */
  document.querySelectorAll('.v1-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('.v1-pill').forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      document.getElementById('v1-type').value = pill.dataset.type || '';
    });
  });

  const form = document.getElementById('v1-form');
  const statusEl = document.getElementById('v1-status');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      let ok = true;
      const checks = [
        ['v1-name', 'v1-name-err', false],
        ['v1-email', 'v1-email-err', true],
        ['v1-subject', 'v1-subject-err', false],
        ['v1-msg', 'v1-msg-err', false]
      ];
      checks.forEach(([id, errId, isEmail]) => {
        const el = document.getElementById(id);
        const er = document.getElementById(errId);
        const v = el.value.trim();
        const bad = !v || (isEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
        el.setAttribute('aria-invalid', String(bad));
        er.hidden = !bad;
        if (bad) ok = false;
      });
      if (!ok) {
        statusEl.hidden = false;
        statusEl.textContent = 'Please check the fields marked above.';
        return;
      }
      const subject = '[' + document.getElementById('v1-type').value + '] ' + document.getElementById('v1-subject').value.trim();
      const body = 'From: ' + document.getElementById('v1-name').value.trim() + ' (' + document.getElementById('v1-email').value.trim() + ')\n\n' + document.getElementById('v1-msg').value.trim();
      statusEl.hidden = false;
      statusEl.textContent = 'Opening your email app with your inquiry pre-filled…';
      window.location.href = 'mailto:hello@aetheria.example?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    });
  }
})();
