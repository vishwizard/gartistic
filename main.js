/* ======================================================
   AETHERIA NOIR — Main Script
   Three.js GLSL Shader Nebula + Interactive Particle Field
   GSAP + ScrollTrigger · Lenis · Spotlight & Modal Conversion
   ====================================================== */

(function () {
  'use strict';

  const osReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let motionPaused = false;
  const isMobile = window.innerWidth < 768;

  /* ==================================================
     1. LENIS SMOOTH SCROLL
     ================================================== */
  let lenis = null;
  if (!osReduced && typeof Lenis !== 'undefined') {
    lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true
    });
    if (typeof ScrollTrigger !== 'undefined') {
      lenis.on('scroll', ScrollTrigger.update);
    }
    if (typeof gsap !== 'undefined') {
      gsap.ticker.add((time) => lenis.raf(time * 1000));
      gsap.ticker.lagSmoothing(0);
    }
  }

  /* ==================================================
     2. SNAPPY PRELOADER (NEVER HANGS ON SLOW CDNs)
     ================================================== */
  const preloader = document.getElementById('preloader');
  const preloaderFill = document.getElementById('preloader-fill');
  let loadProgress = 0;
  let preloaderDone = false;

  function tickLoader() {
    if (preloaderDone) return;
    loadProgress += (94 - loadProgress) * 0.12;
    if (preloaderFill) preloaderFill.style.width = loadProgress + '%';
    if (loadProgress < 92) requestAnimationFrame(tickLoader);
  }
  tickLoader();

  function finishPreloader() {
    if (preloaderDone) return;
    preloaderDone = true;
    if (preloaderFill) preloaderFill.style.width = '100%';
    setTimeout(function () {
      if (preloader) preloader.classList.add('done');
      initHeroAnimation();
      startStatCount();
    }, 280);
  }

  // Trigger on fonts ready OR after max 950ms so visitor never waits
  Promise.race([
    document.fonts ? document.fonts.ready : Promise.resolve(),
    new Promise((resolve) => setTimeout(resolve, 900))
  ]).then(finishPreloader);

  /* ==================================================
     3. THREE.JS — GLSL ATMOSPHERE SHADER + DUAL PARTICLE FIELD
     ================================================== */
  const webglContainer = document.getElementById('webgl-bg');
  let renderer;

  function initThreeJS() {
    if (typeof THREE === 'undefined' || !webglContainer) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x08080a, 0.00075);

    const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 1, 2200);
    camera.position.z = 620;

    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
    } catch (err) {
      return; // WebGL unavailable — CSS fallback stays clean
    }
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    webglContainer.appendChild(renderer.domElement);

    // --- Layer A: GLSL Ambient Shader Plane (ThreeUI-inspired atmospheric field) ---
    const shaderUniforms = {
      uTime:   { value: 0 },
      uMouse:  { value: new THREE.Vector2(0.5, 0.5) },
      uScroll: { value: 0 },
      uColorA: { value: new THREE.Color(0x00f0ff) },
      uColorB: { value: new THREE.Color(0xc8a45e) }
    };

    const shaderGeo = new THREE.PlaneGeometry(2, 2);
    const shaderMat = new THREE.ShaderMaterial({
      uniforms: shaderUniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec2 uMouse;
        uniform float uScroll;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        varying vec2 vUv;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 3; i++) {
            v += a * noise(p);
            p *= 2.05;
            a *= 0.5;
          }
          return v;
        }
        void main() {
          vec2 uv = vUv;
          vec2 mouseOffset = (uMouse - 0.5) * 0.28;
          float t = uTime * 0.07;
          float n1 = fbm(uv * 2.4 + mouseOffset + vec2(t, -t * 0.6));
          float n2 = fbm(uv * 3.2 - mouseOffset + vec2(-t * 0.5, t * 0.8 + n1));
          float glow = smoothstep(0.38, 0.82, n2);
          float dist = distance(uv, uMouse);
          float spot = exp(-dist * 3.8) * 0.45;
          vec3 col = mix(uColorA, uColorB, clamp(uScroll * 1.1 + n1 * 0.4, 0.0, 1.0));
          float alpha = (glow * 0.24 + spot * 0.28);
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    const bgQuad = new THREE.Mesh(shaderGeo, shaderMat);
    bgQuad.frustumCulled = false;
    scene.add(bgQuad);

    // --- Layer B: Soft Bokeh Particle Texture ---
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 64;
    pCanvas.height = 64;
    const pCtx = pCanvas.getContext('2d');
    const grad = pCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.28, 'rgba(255,255,255,0.65)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    pCtx.fillStyle = grad;
    pCtx.fillRect(0, 0, 64, 64);
    const pTex = new THREE.CanvasTexture(pCanvas);

    // Primary cyan orbital dust
    const count1 = isMobile ? 1100 : 2400;
    const geo1 = new THREE.BufferGeometry();
    const pos1 = new Float32Array(count1 * 3);
    for (let i = 0; i < count1; i++) {
      const i3 = i * 3;
      const angle = Math.random() * Math.PI * 2;
      const radius = 60 + Math.random() * 780;
      const spiral = angle + radius * 0.0024;
      pos1[i3]     = Math.cos(spiral) * radius + (Math.random() - 0.5) * 110;
      pos1[i3 + 1] = (Math.random() - 0.5) * 580;
      pos1[i3 + 2] = Math.sin(spiral) * radius + (Math.random() - 0.5) * 110;
    }
    geo1.setAttribute('position', new THREE.BufferAttribute(pos1, 3));

    const mat1 = new THREE.PointsMaterial({
      map: pTex,
      size: isMobile ? 3.2 : 4.6,
      color: 0x62e8ff,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true
    });
    const particles1 = new THREE.Points(geo1, mat1);
    scene.add(particles1);

    // Secondary gold embers
    const count2 = isMobile ? 300 : 650;
    const geo2 = new THREE.BufferGeometry();
    const pos2 = new Float32Array(count2 * 3);
    for (let i = 0; i < count2; i++) {
      const i3 = i * 3;
      pos2[i3]     = (Math.random() - 0.5) * 1300;
      pos2[i3 + 1] = (Math.random() - 0.5) * 850;
      pos2[i3 + 2] = (Math.random() - 0.5) * 1300;
    }
    geo2.setAttribute('position', new THREE.BufferAttribute(pos2, 3));
    const mat2 = new THREE.PointsMaterial({
      map: pTex,
      size: isMobile ? 1.8 : 2.3,
      color: 0xc8a45e,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true
    });
    const particles2 = new THREE.Points(geo2, mat2);
    scene.add(particles2);

    // Mouse & Scroll state
    let mouseX = 0, mouseY = 0, targetX = 0, targetY = 0;
    let normX = 0.5, normY = 0.5;
    let scrollProgress = 0;

    document.addEventListener('mousemove', function (e) {
      mouseX = (e.clientX - window.innerWidth / 2) * 0.5;
      mouseY = (e.clientY - window.innerHeight / 2) * 0.5;
      normX = e.clientX / window.innerWidth;
      normY = 1.0 - (e.clientY / window.innerHeight);
    }, { passive: true });

    window.addEventListener('scroll', function () {
      const docMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollProgress = Math.min(1, Math.max(0, window.scrollY / docMax));
    }, { passive: true });

    const clock = new THREE.Clock();
    let frameReq = null;
    function animate() {
      frameReq = requestAnimationFrame(animate);
      if (motionPaused) return;
      const t = clock.getElapsedTime();
      const speedScale = osReduced ? 0.25 : 1.0;

      targetX += (mouseX - targetX) * 0.04;
      targetY += (mouseY - targetY) * 0.04;

      shaderUniforms.uTime.value = t * speedScale;
      shaderUniforms.uMouse.value.x += (normX - shaderUniforms.uMouse.value.x) * 0.06;
      shaderUniforms.uMouse.value.y += (normY - shaderUniforms.uMouse.value.y) * 0.06;
      shaderUniforms.uScroll.value += (scrollProgress - shaderUniforms.uScroll.value) * 0.05;

      particles1.rotation.y = t * 0.018 * speedScale + targetX * 0.00045 + scrollProgress * 1.1;
      particles1.rotation.x = t * 0.006 * speedScale + targetY * 0.00025;
      particles2.rotation.y = -t * 0.01 * speedScale + targetX * 0.00025 - scrollProgress * 0.6;
      particles2.rotation.x = t * 0.004 * speedScale - targetY * 0.00018;
      camera.position.z = 620 - scrollProgress * 160;

      renderer.render(scene, camera);
    }
    animate();

    window.addEventListener('resize', function () {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }
  initThreeJS();

  /* ==================================================
     4. CUSTOM CURSOR & MAGNETIC BUTTONS & SPOTLIGHT CARDS
     ================================================== */
  const cursorOuter = document.getElementById('cursor-outer');
  const cursorInner = document.getElementById('cursor-inner');
  const cursorLabel = document.getElementById('cursor-label');
  const hasFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  if (cursorOuter && cursorInner && hasFinePointer) {
    let cx = -100, cy = -100, ox = -100, oy = -100;

    document.addEventListener('mousemove', function (e) {
      cx = e.clientX;
      cy = e.clientY;
      cursorInner.style.transform = 'translate(' + cx + 'px,' + cy + 'px) translate(-50%,-50%)';
    }, { passive: true });

    function updateOuter() {
      ox += (cx - ox) * 0.14;
      oy += (cy - oy) * 0.14;
      cursorOuter.style.transform = 'translate(' + ox + 'px,' + oy + 'px) translate(-50%,-50%)';
      requestAnimationFrame(updateOuter);
    }
    updateOuter();

    const hoverSelector = 'a, button, .gallery-card, .filter-btn, .tag, input, textarea, .social-link';
    document.addEventListener('mouseover', function (e) {
      const labeled = e.target.closest('[data-cursor]');
      const target = e.target.closest(hoverSelector);
      if (labeled && cursorLabel) {
        cursorLabel.textContent = labeled.getAttribute('data-cursor');
        cursorOuter.classList.add('has-label', 'hovering');
        cursorInner.classList.add('hovering');
      } else if (target) {
        cursorOuter.classList.add('hovering');
        cursorInner.classList.add('hovering');
      }
    });

    document.addEventListener('mouseout', function (e) {
      const labeled = e.target.closest('[data-cursor]');
      const target = e.target.closest(hoverSelector);
      if (labeled && cursorLabel) {
        cursorOuter.classList.remove('has-label', 'hovering');
        cursorInner.classList.remove('hovering');
      } else if (target) {
        cursorOuter.classList.remove('hovering');
        cursorInner.classList.remove('hovering');
      }
    });
  }

  // Spotlight radial glow tracking (21st.dev card pattern)
  if (hasFinePointer) {
    document.querySelectorAll('.spotlight-card').forEach(function (card) {
      card.addEventListener('mousemove', function (e) {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - rect.left) + 'px');
        card.style.setProperty('--my', (e.clientY - rect.top) + 'px');
      });
    });

    // Subtle magnetic buttons
    document.querySelectorAll('.magnetic').forEach(function (btn) {
      btn.addEventListener('mousemove', function (e) {
        const rect = btn.getBoundingClientRect();
        const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.18;
        const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.18;
        btn.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
      });
      btn.addEventListener('mouseleave', function () {
        btn.style.transform = '';
      });
    });
  }

  /* ==================================================
     5. GSAP SETUP
     ================================================== */
  if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger);
  }

  // Top scroll progress indicator
  const topProgressFill = document.getElementById('top-progress-fill');
  if (topProgressFill) {
    window.addEventListener('scroll', function () {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const pct = (window.scrollY / max) * 100;
      topProgressFill.style.width = pct.toFixed(2) + '%';
    }, { passive: true });
  }

  /* ==================================================
     6. HERO ENTRANCE & COUNTERS
     ================================================== */
  function initHeroAnimation() {
    if (motionPaused || typeof gsap === 'undefined') {
      document.documentElement.classList.add('motion-paused');
      return;
    }
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.to('.hero-word', { y: 0, duration: 0.95, stagger: 0.14, ease: 'power4.out' })
      .to('.hero-eyebrow', { opacity: 1, duration: 0.55 }, 0.25)
      .to('.hero-lead', { opacity: 1, y: 0, duration: 0.7 }, 0.5)
      .to('.hero-actions', { opacity: 1, y: 0, duration: 0.7 }, 0.65)
      .to('.hero-stats', { opacity: 1, y: 0, duration: 0.7 }, 0.8)
      .to('.scroll-indicator', { opacity: 1, duration: 0.6 }, 1.0);
  }

  function startStatCount() {
    document.querySelectorAll('.stat-num[data-count]').forEach(function (el) {
      const target = parseInt(el.dataset.count, 10);
      if (motionPaused || typeof gsap === 'undefined') {
        el.textContent = target;
        return;
      }
      const counter = { val: 0 };
      gsap.to(counter, {
        val: target,
        duration: 1.8,
        ease: 'power2.out',
        delay: 0.4,
        onUpdate: function () {
          el.textContent = Math.round(counter.val);
        }
      });
    });
  }

  /* ==================================================
     7. GENERAL SCROLL REVEALS & PARALLAX
     ================================================== */
  if (typeof gsap !== 'undefined') {
    gsap.utils.toArray('.reveal-up').forEach(function (el) {
      gsap.to(el, {
        opacity: 1,
        y: 0,
        duration: 0.75,
        ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 86%', once: true }
      });
    });

    if (!isMobile) {
      if (!osReduced) {
        gsap.to('.about-frame img', {
          yPercent: -7,
          ease: 'none',
          scrollTrigger: { trigger: '.about', start: 'top bottom', end: 'bottom top', scrub: 1 }
        });
      }

      // Scroll Tiles Band — opposing scroll-driven translation + kinetic velocity skew
      const skewSetter1 = !osReduced ? gsap.quickTo('#tiles-row-1', 'skewX', { duration: 0.35, ease: 'power3.out' }) : null;
      const skewSetter2 = !osReduced ? gsap.quickTo('#tiles-row-2', 'skewX', { duration: 0.35, ease: 'power3.out' }) : null;

      gsap.to('#tiles-row-1', {
        x: -260,
        ease: 'none',
        scrollTrigger: {
          trigger: '.scroll-tiles-band',
          start: 'top bottom',
          end: 'bottom top',
          scrub: 1,
          onUpdate: function (self) {
            if (!skewSetter1 || motionPaused) return;
            const vel = Math.max(-2.5, Math.min(2.5, self.getVelocity() * -0.002));
            skewSetter1(vel);
            skewSetter2(-vel);
          }
        }
      });
      gsap.to('#tiles-row-2', {
        x: 20,
        ease: 'none',
        scrollTrigger: { trigger: '.scroll-tiles-band', start: 'top bottom', end: 'bottom top', scrub: 1 }
      });
    }
  }

  /* ==================================================
     8. HORIZONTAL PINNED GALLERY + DYNAMIC FILTERING
     ================================================== */
  const galleryTrack = document.getElementById('gallery-track');
  const galleryCounter = document.getElementById('gallery-counter');
  let galleryTween = null;

  function setupGalleryScroll() {
    if (galleryTween) {
      if (galleryTween.scrollTrigger) galleryTween.scrollTrigger.kill();
      galleryTween.kill();
      galleryTween = null;
    }
    if (!galleryTrack || motionPaused || window.innerWidth <= 768 || typeof gsap === 'undefined') {
      if (galleryTrack) gsap.set(galleryTrack, { clearProps: 'transform' });
      return;
    }

    const getScrollDistance = function () {
      const padLeft = parseFloat(getComputedStyle(galleryTrack.parentElement).paddingLeft) || 40;
      return Math.max(0, galleryTrack.scrollWidth - window.innerWidth + padLeft * 1.4);
    };

    const dist = getScrollDistance();
    if (dist <= 0) {
      gsap.set(galleryTrack, { x: 0 });
      return;
    }

    galleryTween = gsap.to(galleryTrack, {
      x: function () { return -getScrollDistance(); },
      ease: 'none',
      scrollTrigger: {
        trigger: '.gallery-stage',
        start: 'top top',
        end: function () { return '+=' + (getScrollDistance() + 180); },
        pin: true,
        scrub: 1,
        anticipatePin: 1,
        invalidateOnRefresh: true
      }
    });
  }

  setupGalleryScroll();
  window.addEventListener('load', setupGalleryScroll);
  let resizeTimer;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      setupGalleryScroll();
      if (typeof ScrollTrigger !== 'undefined') ScrollTrigger.refresh();
    }, 200);
  });

  // Gallery Filter Pills
  document.querySelectorAll('.filter-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.filter-btn').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      const filter = btn.dataset.filter;
      let visibleCount = 0;

      document.querySelectorAll('.gallery-card').forEach(function (card) {
        const show = (filter === 'all' || card.dataset.category === filter);
        card.style.display = show ? '' : 'none';
        if (show) visibleCount++;
      });

      if (galleryCounter) {
        const padded = String(visibleCount).padStart(2, '0');
        galleryCounter.textContent = padded + ' Pieces · Click any to inspect';
      }

      setupGalleryScroll();
      if (typeof ScrollTrigger !== 'undefined') ScrollTrigger.refresh();
    });
  });

  /* ==================================================
     9. PROCESS — STICKY SCROLL STORYTELLING
     ================================================== */
  const stages = document.querySelectorAll('.stage');
  const stageImgs = document.querySelectorAll('.process-img-wrap');
  const progressFill = document.getElementById('progress-fill');

  function activateStage(index) {
    stages.forEach(function (s, idx) {
      s.classList.toggle('active', idx === index);
    });
    stageImgs.forEach(function (imgWrap, idx) {
      imgWrap.classList.toggle('active', idx === index);
    });
  }

  if (typeof ScrollTrigger !== 'undefined' && stages.length) {
    stages.forEach(function (stage, i) {
      stage.addEventListener('click', function () {
        activateStage(i);
        if (lenis) lenis.scrollTo(stage, { offset: -140 });
      });
      ScrollTrigger.create({
        trigger: stage,
        start: 'top 58%',
        end: 'bottom 42%',
        onEnter: function () { activateStage(i); },
        onEnterBack: function () { activateStage(i); }
      });
    });

    if (progressFill) {
      gsap.to(progressFill, {
        height: '100%',
        ease: 'none',
        scrollTrigger: {
          trigger: '.process-narrative',
          start: 'top 55%',
          end: 'bottom 55%',
          scrub: 0.6
        }
      });
    }
  }

  /* ==================================================
     10. ARTWORK INSPECTOR MODAL (CONVERSION BRIDGE)
     ================================================== */
  const modal = document.getElementById('art-modal');
  const modalBackdrop = document.getElementById('art-modal-backdrop');
  const modalClose = document.getElementById('art-modal-close');
  const modalImg = document.getElementById('modal-img');
  const modalTitle = document.getElementById('modal-title');
  const modalStatus = document.getElementById('modal-status');
  const modalMedium = document.getElementById('modal-medium');
  const modalSize = document.getElementById('modal-size');
  const modalYear = document.getElementById('modal-year');
  const modalStory = document.getElementById('modal-story');
  const modalInquireBtn = document.getElementById('modal-inquire-btn');
  let activePieceTitle = '';

  function openArtModal(card) {
    if (!modal || !card) return;
    const imgEl = card.querySelector('.gallery-img img');
    activePieceTitle = card.dataset.title || '';
    modalImg.src = imgEl ? imgEl.src : '';
    modalImg.alt = imgEl ? imgEl.alt : activePieceTitle;
    modalTitle.textContent = activePieceTitle;
    modalStatus.textContent = card.dataset.status || '';
    modalMedium.textContent = card.dataset.medium || '';
    modalSize.textContent = card.dataset.size || '';
    modalYear.textContent = card.dataset.year || '';
    modalStory.textContent = card.dataset.story || '';

    modal.hidden = false;
    document.body.classList.add('modal-open');
    if (lenis) lenis.stop();
    if (modalClose) modalClose.focus();
  }

  function closeArtModal() {
    if (!modal) return;
    modal.hidden = true;
    document.body.classList.remove('modal-open');
    if (lenis) lenis.start();
  }

  document.querySelectorAll('.gallery-card .gallery-link').forEach(function (trigger) {
    trigger.addEventListener('click', function () {
      openArtModal(trigger.closest('.gallery-card'));
    });
  });

  if (modalClose) modalClose.addEventListener('click', closeArtModal);
  if (modalBackdrop) modalBackdrop.addEventListener('click', closeArtModal);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modal && !modal.hidden) closeArtModal();
  });

  if (modalInquireBtn) {
    modalInquireBtn.addEventListener('click', function () {
      const piece = activePieceTitle;
      closeArtModal();

      // Switch Inquiry Type pill to Acquire Work
      document.querySelectorAll('.inquiry-pill').forEach(function (pill) {
        const isAcquire = pill.dataset.type === 'Acquire Original / Print';
        pill.classList.toggle('active', isAcquire);
        if (isAcquire) {
          const hiddenType = document.getElementById('f-type');
          if (hiddenType) hiddenType.value = pill.dataset.type;
        }
      });

      const subj = document.getElementById('f-subject');
      const msg = document.getElementById('f-message');
      if (subj) subj.value = 'Inquiry: ' + piece;
      if (msg && !msg.value.trim()) {
        msg.value = 'Hello, I would love to inquire about availability and pricing for "' + piece + '".';
      }

      const contactSec = document.getElementById('contact');
      if (contactSec) {
        if (lenis) lenis.scrollTo(contactSec, { offset: -40 });
        else contactSec.scrollIntoView({ behavior: 'smooth' });
      }
      setTimeout(function () {
        const nameInput = document.getElementById('f-name');
        if (nameInput) nameInput.focus();
      }, 650);
    });
  }

  /* ==================================================
     11. NAVIGATION & MOBILE MENU & ANCHOR SCROLL
     ================================================== */
  const nav = document.getElementById('site-nav');
  let lastScroll = 0;

  window.addEventListener('scroll', function () {
    const scrollY = window.scrollY;
    if (nav) {
      if (scrollY > 220 && scrollY > lastScroll) nav.classList.add('hidden');
      else nav.classList.remove('hidden');
    }
    lastScroll = scrollY;
  }, { passive: true });

  const toggle = document.getElementById('nav-toggle');
  const mobileMenu = document.getElementById('mobile-menu');
  if (toggle && mobileMenu) {
    toggle.addEventListener('click', function () {
      const isOpen = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!isOpen));
      mobileMenu.classList.toggle('open', !isOpen);
      mobileMenu.setAttribute('aria-hidden', String(isOpen));
      document.body.style.overflow = isOpen ? '' : 'hidden';
    });
    mobileMenu.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        toggle.setAttribute('aria-expanded', 'false');
        mobileMenu.classList.remove('open');
        mobileMenu.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
      });
    });
  }

  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      const href = a.getAttribute('href');
      if (!href || href === '#') return;
      const target = document.querySelector(href);
      if (target) {
        e.preventDefault();
        if (lenis) lenis.scrollTo(target, { offset: -40 });
        else target.scrollIntoView({ behavior: 'smooth' });
      }
    });
  });

  /* ==================================================
     12. CONTACT FORM, INQUIRY PILLS & COPY EMAIL
     ================================================== */
  const copyBtn = document.getElementById('copy-email-btn');
  if (copyBtn && navigator.clipboard) {
    copyBtn.addEventListener('click', function () {
      navigator.clipboard.writeText('hello@aetheria.example').then(function () {
        copyBtn.textContent = 'Copied';
        setTimeout(function () { copyBtn.textContent = 'Copy'; }, 2000);
      });
    });
  }

  document.querySelectorAll('.inquiry-pill').forEach(function (pill) {
    pill.addEventListener('click', function () {
      document.querySelectorAll('.inquiry-pill').forEach(function (p) { p.classList.remove('active'); });
      pill.classList.add('active');
      const hiddenType = document.getElementById('f-type');
      if (hiddenType) hiddenType.value = pill.dataset.type || '';
    });
  });

  const form = document.getElementById('contact-form');
  const formStatusBox = document.getElementById('form-status-box');
  const formStatus = document.getElementById('form-status');
  const mailtoFallback = document.getElementById('mailto-fallback');

  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      let valid = true;

      form.querySelectorAll('[aria-invalid]').forEach(function (el) { el.removeAttribute('aria-invalid'); });
      form.querySelectorAll('.field-error').forEach(function (el) { el.hidden = true; });

      const fields = [
        { input: 'f-name', error: 'f-name-err' },
        { input: 'f-email', error: 'f-email-err' },
        { input: 'f-subject', error: 'f-subject-err' },
        { input: 'f-message', error: 'f-message-err' }
      ];

      let firstBad = null;
      fields.forEach(function (f) {
        const input = document.getElementById(f.input);
        const errEl = document.getElementById(f.error);
        if (!input || !errEl) return;
        const val = input.value.trim();
        let bad = !val;
        if (f.input === 'f-email' && val && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) bad = true;

        if (bad) {
          valid = false;
          input.setAttribute('aria-invalid', 'true');
          errEl.hidden = false;
          if (!firstBad) firstBad = input;
        }
      });

      if (!valid) {
        if (firstBad) firstBad.focus();
        formStatusBox.hidden = false;
        formStatus.textContent = 'Please check the highlighted fields above.';
        formStatus.style.color = '#ff5a5a';
        if (mailtoFallback) mailtoFallback.hidden = true;
        return;
      }

      const nameVal = document.getElementById('f-name').value.trim();
      const emailVal = document.getElementById('f-email').value.trim();
      const typeVal = (document.getElementById('f-type') && document.getElementById('f-type').value) || 'General';
      const subjectVal = document.getElementById('f-subject').value.trim();
      const messageVal = document.getElementById('f-message').value.trim();
      const endpoint = form.getAttribute('data-endpoint');

      formStatusBox.hidden = false;
      formStatus.textContent = 'Sending inquiry…';
      formStatus.style.color = '#00f0ff';
      if (mailtoFallback) mailtoFallback.hidden = true;

      if (endpoint) {
        fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ inquiryType: typeVal, name: nameVal, email: emailVal, subject: subjectVal, message: messageVal })
        })
          .then(function (res) {
            if (!res.ok) throw new Error('Request failed');
            formStatus.textContent = "Inquiry sent! I'll reply within 24 hours.";
            formStatus.style.color = '#00f0ff';
            form.reset();
          })
          .catch(function () {
            formStatus.textContent = 'Network error. Please use your email app below.';
            formStatus.style.color = '#ff5a5a';
          });
      } else {
        // Static site preview + real pre-filled mailto action
        const mailBody = 'Inquiry Type: ' + typeVal + '\nFrom: ' + nameVal + ' (' + emailVal + ')\n\n' + messageVal;
        const mailUrl = 'mailto:hello@aetheria.example?subject=' + encodeURIComponent('[' + typeVal + '] ' + subjectVal) + '&body=' + encodeURIComponent(mailBody);

        setTimeout(function () {
          formStatus.textContent = "Ready to send via your email client (or connect Formspree to data-endpoint).";
          formStatus.style.color = '#00f0ff';
          if (mailtoFallback) {
            mailtoFallback.href = mailUrl;
            mailtoFallback.hidden = false;
          }
          window.location.href = mailUrl;
        }, 450);
      }
    });
  }

  /* ==================================================
     13. THREE.JS SUBTLE OPACITY MODULATION + MOTION TOGGLE
     ================================================== */
  if (renderer && webglContainer) {
    window.addEventListener('scroll', function () {
      const progress = Math.min(1, window.scrollY / 1400);
      webglContainer.style.opacity = String(Math.max(0.42, 1 - progress * 0.45));
    }, { passive: true });
  }

  const motionToggleBtn = document.getElementById('motion-toggle');
  if (motionToggleBtn) {
    motionToggleBtn.addEventListener('click', function () {
      motionPaused = !motionPaused;
      document.documentElement.classList.toggle('motion-paused', motionPaused);
      motionToggleBtn.setAttribute('aria-pressed', String(motionPaused));
      motionToggleBtn.textContent = motionPaused ? 'Motion: Paused' : 'Motion: On';
      if (lenis) {
        if (motionPaused) lenis.stop();
        else lenis.start();
      }
      setupGalleryScroll();
      if (typeof ScrollTrigger !== 'undefined') ScrollTrigger.refresh();
    });
  }

})();
