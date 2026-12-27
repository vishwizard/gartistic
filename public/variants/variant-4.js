(function () {
  'use strict';

  /* 1. Top Scroll Progress */
  const progressBar = document.getElementById('v4-progress');
  window.addEventListener('scroll', () => {
    if (!progressBar) return;
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    progressBar.style.width = ((window.scrollY / max) * 100).toFixed(2) + '%';
  }, { passive: true });

  /* 2. Spotlight Radial Glow Tracking (Obsidian Gold) */
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.querySelectorAll('.v4-spotlight').forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - rect.left) + 'px');
        card.style.setProperty('--my', (e.clientY - rect.top) + 'px');
      });
    });
  }

  /* 3. Mobile Drawer */
  const menuBtn = document.getElementById('v4-menu-btn');
  const drawer = document.getElementById('v4-drawer');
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

  /* 4. Three.js Liquid Canvas Hero (Obsidian & Gold) */
  const stage = document.getElementById('v4-liquid-stage');
  const canvas = document.getElementById('v4-liquid-canvas');
  const fallbackImg = document.getElementById('v4-stage-fallback');
  const stageTitle = document.getElementById('v4-stage-title');
  const stageLabel = document.getElementById('v4-stage-label');
  let texLoader, liquidUniforms, renderer, markCanvasDirty;

  function loadPaintingTexture(url) {
    if (!texLoader || !liquidUniforms) return;
    texLoader.setCrossOrigin('anonymous');
    texLoader.load(url, (tex) => {
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      liquidUniforms.uTex.value = tex;
      liquidUniforms.uImgAspect.value = tex.image.width / Math.max(1, tex.image.height);
      if (markCanvasDirty) markCanvasDirty();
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
      uHover:     { value: 0 },
      uAspect:    { value: rect.width / Math.max(1, rect.height) },
      uImgAspect: { value: 0.8 }
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: liquidUniforms,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position,1.0); }`,
      fragmentShader: `
        uniform sampler2D uTex;
        uniform float uTime;
        uniform vec2 uMouse;
        uniform float uVelo;
        uniform float uHover;
        uniform float uAspect;
        uniform float uImgAspect;
        varying vec2 vUv;
        void main() {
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
          float ripple = exp(-dist * 5.5) * sin(dist * 22.0 - uTime * 5.5) * (uVelo * 0.014);
          vec2 dir = dist > 0.001 ? normalize(diff) : vec2(0.0);

          float r = texture2D(uTex, clamp(uv + dir * ripple * 1.12, 0.0, 1.0)).r;
          float g = texture2D(uTex, clamp(uv + dir * ripple, 0.0, 1.0)).g;
          float b = texture2D(uTex, clamp(uv + dir * ripple * 0.88, 0.0, 1.0)).b;
          vec3 col = vec3(r, g, b);
          col += vec3(0.79, 0.64, 0.35) * exp(-dist * 5.0) * (uHover * 0.05 + uVelo * 0.11);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });

    scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
    loadPaintingTexture(fallbackImg.src);

    let targetX = 0.5, targetY = 0.5, velo = 0, hoverTarget = 0, hoverAmount = 0;
    let needsRender = true;
    markCanvasDirty = () => { needsRender = true; };

    function pointerCoords(e) {
      const r = stage.getBoundingClientRect();
      return {
        nx: Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width))),
        ny: Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / Math.max(1, r.height)))
      };
    }

    stage.addEventListener('mouseenter', (e) => {
      const { nx, ny } = pointerCoords(e);
      targetX = nx;
      targetY = ny;
      liquidUniforms.uMouse.value.set(nx, ny);
      hoverTarget = 1;
      velo = Math.max(velo, 0.55);
      needsRender = true;
    });

    stage.addEventListener('mousemove', (e) => {
      if (e.target.closest('.v4-stage-overlay')) {
        hoverTarget = 0;
        return;
      }
      const { nx, ny } = pointerCoords(e);
      const moved = Math.hypot(nx - targetX, ny - targetY);
      hoverTarget = 1;
      if (moved > 0.001) {
        velo = Math.min(1, velo + moved * 3.5);
        targetX = nx;
        targetY = ny;
        needsRender = true;
      }
    });

    let tapDecayTimer = null;
    stage.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.v4-stage-overlay')) return;
      const { nx, ny } = pointerCoords(e);
      targetX = nx;
      targetY = ny;
      liquidUniforms.uMouse.value.set(nx, ny);
      hoverTarget = 1;
      velo = Math.max(velo, 0.72);
      needsRender = true;
      if (e.pointerType !== 'mouse') {
        clearTimeout(tapDecayTimer);
        tapDecayTimer = setTimeout(() => { hoverTarget = 0; needsRender = true; }, 420);
      }
    });

    stage.addEventListener('mouseleave', () => {
      hoverTarget = 0;
      needsRender = true;
    });

    const clock = new THREE.Clock();
    function tick() {
      requestAnimationFrame(tick);
      if (!liquidUniforms.uTex.value) return;

      const dt = Math.min(0.05, clock.getDelta());
      const prevVelo = velo;
      const prevHover = hoverAmount;

      if (velo > 0) {
        velo *= Math.exp(-dt * 6.0);
        if (velo < 0.002) velo = 0;
      }
      hoverAmount += (hoverTarget - hoverAmount) * Math.min(1, dt * 8.0);
      if (hoverTarget === 0 && hoverAmount < 0.002) hoverAmount = 0;

      if (velo > 0 || hoverAmount > 0 || prevVelo > 0 || prevHover > 0 || needsRender) {
        liquidUniforms.uTime.value += dt;
        liquidUniforms.uMouse.value.x += (targetX - liquidUniforms.uMouse.value.x) * Math.min(1, dt * 10.0);
        liquidUniforms.uMouse.value.y += (targetY - liquidUniforms.uMouse.value.y) * Math.min(1, dt * 10.0);
        liquidUniforms.uVelo.value = velo;
        liquidUniforms.uHover.value = hoverAmount;
        renderer.render(scene, camera);
        needsRender = false;
      }
    }
    tick();

    window.addEventListener('resize', () => {
      const r = stage.getBoundingClientRect();
      renderer.setSize(r.width, r.height, false);
      liquidUniforms.uAspect.value = r.width / Math.max(1, r.height);
      needsRender = true;
    });

    // Expose shader state strictly for automated verification
    stage._liquidDebug = () => ({ velo, hover: hoverAmount });
  }
  initLiquidCanvas();

  const stageSwitcher = document.getElementById('v4-stage-switcher');
  function selectHeroPlate(btn) {
    if (!btn) return;
    stageSwitcher?.querySelectorAll('.v4-plate-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    if (fallbackImg) fallbackImg.src = btn.dataset.src || '';
    if (stageTitle) stageTitle.textContent = btn.dataset.title || '';
    if (stageLabel) stageLabel.textContent = btn.dataset.label || '';
    if (btn.dataset.src) loadPaintingTexture(btn.dataset.src);
  }
  stageSwitcher?.addEventListener('click', (e) => {
    const btn = e.target.closest('.v4-plate-btn');
    if (btn) selectHeroPlate(btn);
  });

  /* 5. GSAP Registration + Giant-Type-Pass + Pinned Photo-Chapters */
  if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger);

    // LIGHT FROM SHADOW painting glide inside letterforms
    const passText = document.getElementById('v4-pass-text');
    if (passText) {
      gsap.to(passText, {
        backgroundPosition: '50% 82%',
        ease: 'none',
        scrollTrigger: { trigger: '#practice', start: 'top bottom', end: 'bottom top', scrub: true }
      });
    }

    // Pinned Scroll Photo-Chapters Wipe
    const chapterMeta = [
      { step: 'Chapter 01 / 04', title: '01. Architectural Linework', desc: 'Precision pen-and-ink architecture mapping horizons, geometry, and riverfront stillness before a drop of colour is mixed.' },
      { step: 'Chapter 02 / 04', title: '02. Expressive Graphite', desc: 'High-contrast charcoal and graphite portraiture building velvet shadows, fine ornaments, and quiet emotion.' },
      { step: 'Chapter 03 / 04', title: '03. Saturated Acrylics & Motif', desc: 'Blooming pink lotuses, gold glazes, and luminous blues bringing devotional storytelling vividly onto canvas.' },
      { step: 'Chapter 04 / 04', title: '04. Signed Exhibition Canvas', desc: 'Finished under warm studio light and signed by hand — vibrant acrylics alive with sacred rhythm and warmth.' }
    ];

    const wipes = [...document.querySelectorAll('.v4-ch-wipe')];
    const chStep = document.getElementById('v4-ch-step');
    const chTitle = document.getElementById('v4-ch-title');
    const chDesc = document.getElementById('v4-ch-desc');
    const chBarFill = document.getElementById('v4-ch-bar-fill');
    const chDots = [...document.querySelectorAll('.v4-ch-dots i')];

    if (wipes.length) {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: '#chapters',
          start: 'top top',
          end: '+=2400',
          pin: '#v4-chapters-sticky',
          scrub: 0.6,
          onUpdate: (self) => {
            const idx = Math.min(3, Math.floor(self.progress * 3.99));
            const c = chapterMeta[idx];
            if (chStep) chStep.textContent = c.step;
            if (chTitle) chTitle.textContent = c.title;
            if (chDesc) chDesc.textContent = c.desc;
            if (chBarFill) chBarFill.style.width = ((idx + 1) * 25) + '%';
            chDots.forEach((d, i) => d.classList.toggle('on', i <= idx));
          }
        }
      });
      wipes.forEach((w, idx) => {
        tl.to(w, { clipPath: 'inset(0% 0 0 0)', ease: 'none', duration: 1 }, idx * 1.1);
      });
    }
  }

  /* 6. Darkroom Hover-Peek Archive + Live Database Sync + Modal Lightbox */
  const peekList = document.getElementById('v4-peek-list');
  const filterAllBtn = document.getElementById('v4-filter-all');
  const filterOilBtn = document.getElementById('v4-filter-oil');
  const filterSketchBtn = document.getElementById('v4-filter-sketch');
  const filterDigitalBtn = document.getElementById('v4-filter-digital');
  const pImg = document.getElementById('v4-preview-img');
  const pTitle = document.getElementById('v4-p-title');
  const pMeta = document.getElementById('v4-p-meta');
  const pPrice = document.getElementById('v4-p-price');
  const pStory = document.getElementById('v4-p-story');
  const pStatus = document.getElementById('v4-p-status');
  let activeCat = 'all';
  let activeItem = {
    title: 'Tandav of Devotion',
    status: 'Original Available',
    meta: 'Acrylic & Gold Glaze on Canvas · 90 × 120 cm · 2025',
    price: '',
    story: 'Signed canvas capturing Shiva and Shakti suspended inside sunlit golden ochre washes and midnight cobalt rhythm.',
    img: 'assets/art/works/shiva-shakti-tandav.jpg'
  };

  function getRows() {
    return peekList ? [...peekList.querySelectorAll('li')] : [];
  }

  function preloadRowImages() {
    getRows().forEach((li) => {
      if (li.dataset.img) {
        const preload = new Image();
        preload.src = li.dataset.img;
      }
    });
  }
  preloadRowImages();

  function selectPeekRow(li) {
    if (!li) return;
    getRows().forEach((r) => r.classList.remove('is-active'));
    li.classList.add('is-active');
    activeItem = {
      title: li.dataset.title || '',
      status: li.dataset.status || '',
      meta: li.dataset.meta || '',
      price: li.dataset.price || '',
      story: li.dataset.story || '',
      img: li.dataset.img || ''
    };
    if (pImg) { pImg.src = activeItem.img; pImg.alt = activeItem.title; }
    if (pTitle) pTitle.textContent = activeItem.title;
    if (pMeta) pMeta.textContent = activeItem.meta;
    if (pPrice) {
      pPrice.textContent = activeItem.price;
      pPrice.hidden = !activeItem.price;
    }
    if (pStory) pStory.textContent = activeItem.story;
    if (pStatus) pStatus.textContent = activeItem.status;
  }

  peekList?.addEventListener('mouseover', (e) => {
    const li = e.target.closest('li');
    if (li && peekList.contains(li)) selectPeekRow(li);
  });
  peekList?.addEventListener('focusin', (e) => {
    const li = e.target.closest('li');
    if (li && peekList.contains(li)) selectPeekRow(li);
  });
  peekList?.addEventListener('click', (e) => {
    const li = e.target.closest('li');
    if (li && peekList.contains(li)) selectPeekRow(li);
  });

  const carTrack = document.getElementById('v4-carousel-track');
  const carCount = document.getElementById('v4-car-count');
  const carPrev = document.getElementById('v4-car-prev');
  const carNext = document.getElementById('v4-car-next');

  function setActiveItemFromRow(li) {
    if (!li) return;
    activeItem = {
      title: li.dataset.title || '',
      status: li.dataset.status || '',
      meta: li.dataset.meta || '',
      price: li.dataset.price || '',
      story: li.dataset.story || '',
      img: li.dataset.img || ''
    };
  }

  function updateCarouselStatus() {
    if (!carTrack) return;
    const cards = [...carTrack.querySelectorAll('.v4-mcard')];
    if (!cards.length) {
      if (carCount) carCount.textContent = '00 / 00';
      if (carPrev) carPrev.disabled = true;
      if (carNext) carNext.disabled = true;
      return;
    }
    const trackRect = carTrack.getBoundingClientRect();
    const center = trackRect.left + trackRect.width * 0.42;
    let bestIdx = 0;
    let bestDist = Infinity;
    cards.forEach((card, idx) => {
      const r = card.getBoundingClientRect();
      const d = Math.abs(r.left + r.width / 2 - center);
      if (d < bestDist) { bestDist = d; bestIdx = idx; }
    });
    const pad = (n) => String(n).padStart(2, '0');
    if (carCount) carCount.textContent = `${pad(bestIdx + 1)} / ${pad(cards.length)}`;
    if (carPrev) carPrev.disabled = bestIdx <= 0;
    if (carNext) carNext.disabled = bestIdx >= cards.length - 1;
  }

  function renderMobileCarousel() {
    if (!carTrack) return;
    const visibleRows = getRows().filter((li) => activeCat === 'all' || li.dataset.cat === activeCat);
    carTrack.innerHTML = '';

    visibleRows.forEach((li) => {
      const card = document.createElement('article');
      card.className = 'v4-mcard';

      const frame = document.createElement('div');
      frame.className = 'v4-mcard-frame';
      frame.tabIndex = 0;
      frame.setAttribute('role', 'button');
      frame.setAttribute('aria-label', `Expand ${li.dataset.title || 'artwork'}`);

      const img = document.createElement('img');
      img.src = li.dataset.img || '';
      img.alt = li.dataset.title || '';

      const badge = document.createElement('span');
      badge.className = 'v4-preview-badge';
      badge.textContent = li.dataset.status || 'Available';

      frame.append(img, badge);
      frame.addEventListener('click', () => {
        setActiveItemFromRow(li);
        openModal();
      });

      const body = document.createElement('div');
      body.className = 'v4-mcard-body';

      const top = document.createElement('div');
      const meta = document.createElement('span');
      meta.className = 'v4-mcard-meta';
      meta.textContent = li.dataset.meta || '';
      const h3 = document.createElement('h3');
      h3.textContent = li.dataset.title || '';
      const story = document.createElement('p');
      story.className = 'v4-mcard-story';
      story.textContent = li.dataset.story || '';
      top.append(meta, h3, story);

      const actions = document.createElement('div');
      actions.className = 'v4-mcard-actions';

      const inqBtn = document.createElement('button');
      inqBtn.type = 'button';
      inqBtn.className = 'v4-btn v4-btn--primary';
      inqBtn.textContent = 'Inquire →';
      inqBtn.addEventListener('click', () => jumpToInquiryWithPiece(li.dataset.title || ''));

      const viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.className = 'v4-btn v4-btn--outline';
      viewBtn.textContent = 'Full View';
      viewBtn.addEventListener('click', () => {
        setActiveItemFromRow(li);
        openModal();
      });

      actions.append(inqBtn, viewBtn);
      body.append(top, actions);
      card.append(frame, body);
      carTrack.appendChild(card);
    });

    carTrack.scrollLeft = 0;
    updateCarouselStatus();
  }

  let carRaf = null;
  carTrack?.addEventListener('scroll', () => {
    if (carRaf) return;
    carRaf = requestAnimationFrame(() => {
      carRaf = null;
      updateCarouselStatus();
    });
  }, { passive: true });

  function stepCarousel(dir) {
    if (!carTrack) return;
    const card = carTrack.querySelector('.v4-mcard');
    const step = (card ? card.getBoundingClientRect().width : 300) + 14;
    carTrack.scrollBy({ left: dir * step, behavior: 'smooth' });
  }
  carPrev?.addEventListener('click', () => stepCarousel(-1));
  carNext?.addEventListener('click', () => stepCarousel(1));

  function applyCategoryFilter(cat) {
    activeCat = cat || 'all';
    let first = null;
    getRows().forEach((li) => {
      const show = activeCat === 'all' || li.dataset.cat === activeCat;
      li.style.display = show ? '' : 'none';
      if (show && !first) first = li;
    });
    if (first) selectPeekRow(first);
    renderMobileCarousel();
  }
  renderMobileCarousel();

  document.querySelectorAll('.v4-filter').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.v4-filter').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      applyCategoryFilter(btn.dataset.cat);
    });
  });

  function buildPeekRowElement(art, isActive) {
    const li = document.createElement('li');
    li.tabIndex = 0;
    if (isActive) li.className = 'is-active';
    li.dataset.cat = art.category || 'oil';
    li.dataset.title = art.title || '';
    li.dataset.status = art.status || 'Available';
    li.dataset.meta = art.metaLine || [art.mediumFull, art.dimensions, art.year].filter(Boolean).join(' · ');
    li.dataset.price = art.price || '';
    li.dataset.story = art.story || '';
    li.dataset.img = art.imageUrl || '';

    const left = document.createElement('div');
    const strong = document.createElement('strong');
    strong.textContent = art.title || '';
    const sub = document.createElement('span');
    sub.textContent = [art.mediumShort || art.mediumFull, art.dimensions].filter(Boolean).join(' · ');
    left.append(strong, sub);

    const badge = document.createElement('em');
    badge.textContent = art.badgeShort || art.status || '';

    li.append(left, badge);
    return li;
  }

  async function loadLiveCatalogue() {
    try {
      const res = await fetch('/api/artworks');
      if (!res.ok) return;
      const data = await res.json();
      const list = Array.isArray(data.artworks) ? data.artworks : [];
      if (!list.length) return;

      // Update Hero Liquid Plates from artworks flagged featuredHero (fallback top 3)
      const heroWorks = list.filter((a) => a.featuredHero).slice(0, 3);
      const plates = heroWorks.length ? heroWorks : list.slice(0, 3);
      const numerals = ['I', 'II', 'III'];
      if (stageSwitcher && plates.length) {
        stageSwitcher.innerHTML = '';
        plates.forEach((art, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'v4-plate-btn' + (idx === 0 ? ' active' : '');
          btn.textContent = numerals[idx] || String(idx + 1);
          btn.dataset.src = art.imageUrl;
          btn.dataset.title = art.title;
          btn.dataset.label = `Featured Plate ${numerals[idx] || idx + 1} — ${art.mediumShort || art.mediumFull || 'Studio Work'}`;
          stageSwitcher.appendChild(btn);
        });
        selectHeroPlate(stageSwitcher.querySelector('.v4-plate-btn'));
      }

      // Rebuild Darkroom Hover-Peek Archive
      if (peekList) {
        peekList.innerHTML = '';
        list.forEach((art, idx) => peekList.appendChild(buildPeekRowElement(art, idx === 0)));
        const oilCount = list.filter((a) => a.category === 'oil').length;
        const sketchCount = list.filter((a) => a.category === 'sketch').length;
        const digitalCount = list.filter((a) => a.category === 'digital').length;
        if (filterAllBtn) filterAllBtn.textContent = `All (${list.length})`;
        if (filterOilBtn) filterOilBtn.hidden = oilCount === 0;
        if (filterSketchBtn) filterSketchBtn.hidden = sketchCount === 0;
        if (filterDigitalBtn) filterDigitalBtn.hidden = digitalCount === 0;
        preloadRowImages();
        applyCategoryFilter(activeCat);
      }
    } catch {
      // Static fallback works remain interactive if backend server is offline
    }
  }
  loadLiveCatalogue();

  function jumpToInquiryWithPiece(title) {
    const subj = document.getElementById('v4-subject');
    const msg = document.getElementById('v4-msg');
    if (subj) subj.value = 'Inquiry: ' + title;
    if (msg && !msg.value.trim()) msg.value = 'Hello Garima, I would like to know more about "' + title + '".';
    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => document.getElementById('v4-name')?.focus(), 550);
  }

  document.getElementById('v4-inquire-piece')?.addEventListener('click', () => jumpToInquiryWithPiece(activeItem.title));

  // Modal lightbox
  const modal = document.getElementById('v4-modal');
  const modalBg = document.getElementById('v4-modal-bg');
  const modalX = document.getElementById('v4-modal-x');

  function openModal() {
    if (!modal) return;
    document.getElementById('v4-m-img').src = activeItem.img;
    document.getElementById('v4-m-img').alt = activeItem.title;
    document.getElementById('v4-m-status').textContent = activeItem.status;
    document.getElementById('v4-modal-title').textContent = activeItem.title;
    document.getElementById('v4-m-meta').textContent = activeItem.meta;
    document.getElementById('v4-m-story').textContent = activeItem.story;
    modal.hidden = false;
    document.body.classList.add('modal-open');
    modalX?.focus();
  }
  function closeModal() {
    if (!modal) return;
    modal.hidden = true;
    document.body.classList.remove('modal-open');
  }

  document.getElementById('v4-open-modal-btn')?.addEventListener('click', openModal);
  document.getElementById('v4-preview-open')?.addEventListener('click', openModal);
  modalX?.addEventListener('click', closeModal);
  modalBg?.addEventListener('click', closeModal);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal && !modal.hidden) closeModal(); });
  document.getElementById('v4-m-inquire')?.addEventListener('click', () => {
    closeModal();
    jumpToInquiryWithPiece(activeItem.title);
  });

  /* 7. Simple Contact Form & Copy Email */
  const copyBtn = document.getElementById('v4-copy-email');
  if (copyBtn && navigator.clipboard) {
    copyBtn.addEventListener('click', () => {
      navigator.clipboard.writeText('Garima03835@gmail.com').then(() => {
        copyBtn.textContent = 'Copied';
        setTimeout(() => { copyBtn.textContent = 'Copy'; }, 2000);
      });
    });
  }

  const form = document.getElementById('v4-form');
  const statusRow = document.getElementById('v4-status-row');
  const statusEl = document.getElementById('v4-status');
  const mailtoBtn = document.getElementById('v4-mailto-btn');

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      let ok = true;
      [['v4-name', 'v4-name-err', false], ['v4-email', 'v4-email-err', true], ['v4-subject', 'v4-subject-err', false], ['v4-msg', 'v4-msg-err', false]].forEach(([id, errId, isMail]) => {
        const el = document.getElementById(id);
        const er = document.getElementById(errId);
        const v = el.value.trim();
        const bad = !v || (isMail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
        el.setAttribute('aria-invalid', String(bad));
        er.hidden = !bad;
        if (bad) ok = false;
      });

      if (!ok) {
        statusRow.hidden = false;
        statusEl.textContent = 'Please check the highlighted fields above.';
        statusEl.style.color = '#e05858';
        mailtoBtn.hidden = true;
        return;
      }

      const nameVal = document.getElementById('v4-name').value.trim();
      const emailVal = document.getElementById('v4-email').value.trim();
      const subjVal = document.getElementById('v4-subject').value.trim();
      const msgVal = document.getElementById('v4-msg').value.trim();
      const endpoint = form.getAttribute('data-endpoint');
      const mailUrl = 'mailto:Garima03835@gmail.com?subject=' + encodeURIComponent(subjVal) +
        '&body=' + encodeURIComponent('From: ' + nameVal + ' (' + emailVal + ')\n\n' + msgVal);

      if (endpoint) {
        statusRow.hidden = false;
        statusEl.textContent = 'Sending message…';
        statusEl.style.color = '#c9a45a';
        mailtoBtn.href = mailUrl;
        mailtoBtn.hidden = true;
        try {
          const r = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ inquiryType: 'Contact Message', name: nameVal, email: emailVal, subject: subjVal, message: msgVal })
          });
          const data = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(data.error || 'Failed');
          statusEl.textContent = data.message || "Message sent! Garima will reply soon.";
          statusEl.style.color = '#c9a45a';
          mailtoBtn.hidden = false;
          form.reset();
        } catch {
          statusEl.textContent = 'Opening your email app with your message pre-filled…';
          statusEl.style.color = '#c9a45a';
          mailtoBtn.hidden = false;
          window.location.href = mailUrl;
        }
      } else {
        statusRow.hidden = false;
        statusEl.textContent = 'Opening your email app with your message pre-filled…';
        statusEl.style.color = '#c9a45a';
        mailtoBtn.href = mailUrl;
        mailtoBtn.hidden = false;
        window.location.href = mailUrl;
      }
    });
  }
})();
