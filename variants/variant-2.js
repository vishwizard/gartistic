(function () {
  'use strict';

  /* 1. Three.js Warm Gallery Sunlight & Paper Grain Background */
  const sunCanvas = document.getElementById('v2-sunlight-canvas');
  if (sunCanvas && typeof THREE !== 'undefined') {
    try {
      const renderer = new THREE.WebGLRenderer({ canvas: sunCanvas, alpha: true, antialias: false });
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));

      const scene = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const uniforms = {
        uTime:  { value: 0 },
        uMouse: { value: new THREE.Vector2(0.7, 0.3) }
      };

      const mat = new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position,1.0); }`,
        fragmentShader: `
          uniform float uTime;
          uniform vec2 uMouse;
          varying vec2 vUv;
          float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
          void main() {
            vec2 m = uMouse;
            float d = distance(vUv, m);
            float warmGlow = exp(-d * 2.4) * 0.32;
            float beam = smoothstep(0.65, 0.0, abs(vUv.x - 0.55 + sin(uTime * 0.25 + vUv.y * 2.0) * 0.12)) * 0.16;
            float grain = (hash(vUv * 420.0 + fract(uTime)) - 0.5) * 0.04;
            vec3 col = mix(vec3(0.92, 0.85, 0.74), vec3(0.72, 0.35, 0.22), warmGlow);
            gl_FragColor = vec4(col + grain, warmGlow + beam);
          }
        `
      });
      scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));

      let tx = 0.7, ty = 0.6;
      document.addEventListener('mousemove', (e) => {
        tx = e.clientX / window.innerWidth;
        ty = 1 - e.clientY / window.innerHeight;
      }, { passive: true });

      const clock = new THREE.Clock();
      function loop() {
        requestAnimationFrame(loop);
        uniforms.uTime.value = clock.getElapsedTime();
        uniforms.uMouse.value.x += (tx - uniforms.uMouse.value.x) * 0.04;
        uniforms.uMouse.value.y += (ty - uniforms.uMouse.value.y) * 0.04;
        renderer.render(scene, camera);
      }
      loop();

      window.addEventListener('resize', () => {
        renderer.setSize(window.innerWidth, window.innerHeight, false);
      });
    } catch {}
  }

  /* 2. Mobile Menu */
  const burger = document.getElementById('v2-burger');
  const mobileNav = document.getElementById('v2-mobile-nav');
  if (burger && mobileNav) {
    burger.addEventListener('click', () => {
      const open = burger.getAttribute('aria-expanded') === 'true';
      burger.setAttribute('aria-expanded', String(!open));
      mobileNav.hidden = open;
    });
    mobileNav.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => {
        burger.setAttribute('aria-expanded', 'false');
        mobileNav.hidden = true;
      });
    });
  }

  /* 3. Darkroom Hover-Peek Catalogue + Filter + Inquire Bridge */
  const rows = [...document.querySelectorAll('#v2-peek-list li')];
  const pImg = document.getElementById('v2-preview-img');
  const pTitle = document.getElementById('v2-p-title');
  const pMeta = document.getElementById('v2-p-meta');
  const pStory = document.getElementById('v2-p-story');
  let activeWorkTitle = 'Echoes of Neon';

  function selectPeekRow(li) {
    if (!li) return;
    rows.forEach((r) => r.classList.remove('is-active'));
    li.classList.add('is-active');
    activeWorkTitle = li.dataset.title || '';
    if (pImg) { pImg.src = li.dataset.img; pImg.alt = activeWorkTitle; }
    if (pTitle) pTitle.textContent = activeWorkTitle;
    if (pMeta) pMeta.textContent = li.dataset.meta || '';
    if (pStory) pStory.textContent = li.dataset.story || '';
  }

  rows.forEach((li) => {
    li.addEventListener('mouseenter', () => selectPeekRow(li));
    li.addEventListener('focus', () => selectPeekRow(li));
    li.addEventListener('click', () => selectPeekRow(li));
  });

  document.querySelectorAll('.v2-cat-filter').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.v2-cat-filter').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const cat = btn.dataset.cat;
      let firstVisible = null;
      rows.forEach((li) => {
        const show = (cat === 'all' || li.dataset.cat === cat);
        li.style.display = show ? '' : 'none';
        if (show && !firstVisible) firstVisible = li;
      });
      if (firstVisible) selectPeekRow(firstVisible);
    });
  });

  const inquireBtn = document.getElementById('v2-inquire-piece');
  if (inquireBtn) {
    inquireBtn.addEventListener('click', () => {
      const subj = document.getElementById('v2-subject');
      const msg = document.getElementById('v2-msg');
      if (subj) subj.value = 'Inquiry: ' + activeWorkTitle;
      if (msg && !msg.value.trim()) msg.value = 'Hello, I would love pricing and shipping details for "' + activeWorkTitle + '".';
      document.getElementById('commission')?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => document.getElementById('v2-name')?.focus(), 500);
    });
  }

  /* 4. Pinned Photo-Chapters Wipe (GSAP ScrollTrigger) */
  const chapterMeta = [
    { step: 'Chapter 01 / 04', title: '01. Nocturnal Observation', desc: 'Walking silent streets after rainfall, studying how warm amber light reflects off dark stone and wet slate.' },
    { step: 'Chapter 02 / 04', title: '02. Instinctive Study', desc: 'Rough silhouettes pulled out of toned grounds, ten charcoal sketches in an hour so only raw momentum survives.' },
    { step: 'Chapter 03 / 04', title: '03. Layered Glazing', desc: 'Translucent coats of oil and cold wax built patiently across weeks so dark passages glow from within.' },
    { step: 'Chapter 04 / 04', title: '04. Final Exhibition Piece', desc: 'When the studio lights drop and the canvas still holds the entire room in quiet tension, the work is complete.' }
  ];

  const wipes = [...document.querySelectorAll('.v2-ch-wipe')];
  const chStep = document.getElementById('v2-ch-step');
  const chTitle = document.getElementById('v2-ch-title');
  const chDesc = document.getElementById('v2-ch-desc');

  if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined' && wipes.length) {
    gsap.registerPlugin(ScrollTrigger);
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: '#chapters',
        start: 'top top',
        end: '+=2400',
        pin: '#v2-chapters-sticky',
        scrub: 0.6,
        onUpdate: (self) => {
          const idx = Math.min(3, Math.floor(self.progress * 3.99));
          const c = chapterMeta[idx];
          if (chStep) chStep.textContent = c.step;
          if (chTitle) chTitle.textContent = c.title;
          if (chDesc) chDesc.textContent = c.desc;
        }
      }
    });

    wipes.forEach((w, idx) => {
      tl.to(w, { clipPath: 'inset(0% 0 0 0)', ease: 'none', duration: 1 }, idx * 1.1);
    });
  }

  /* 5. Contact Form */
  const form = document.getElementById('v2-form');
  const statusEl = document.getElementById('v2-status');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      let ok = true;
      [['v2-name', 'v2-name-err', false], ['v2-email', 'v2-email-err', true], ['v2-subject', 'v2-subject-err', false], ['v2-msg', 'v2-msg-err', false]].forEach(([id, errId, isMail]) => {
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
        statusEl.textContent = 'Please check the fields marked above.';
        return;
      }
      const subj = document.getElementById('v2-subject').value.trim();
      const body = 'From: ' + document.getElementById('v2-name').value.trim() + ' (' + document.getElementById('v2-email').value.trim() + ')\n\n' + document.getElementById('v2-msg').value.trim();
      statusEl.hidden = false;
      statusEl.textContent = 'Opening your email app with your commission note…';
      window.location.href = 'mailto:hello@aetheria.example?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(body);
    });
  }
})();
