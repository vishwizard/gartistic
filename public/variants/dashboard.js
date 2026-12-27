(function () {
  'use strict';

  const authView = document.getElementById('auth-view');
  const dashView = document.getElementById('dash-view');
  const loginForm = document.getElementById('login-form');
  const loginIdEl = document.getElementById('login-id');
  const loginPassEl = document.getElementById('login-pass');
  const togglePassBtn = document.getElementById('toggle-pass');
  const loginErr = document.getElementById('login-err');

  const signedInLabel = document.getElementById('signed-in-label');
  const dbChip = document.getElementById('db-chip');
  const smtpChip = document.getElementById('smtp-chip');
  const logoutBtn = document.getElementById('logout-btn');

  const statTotal = document.getElementById('stat-total');
  const statSplit = document.getElementById('stat-split');
  const statHero = document.getElementById('stat-hero');
  const statInq = document.getElementById('stat-inquiries');
  const inqBadge = document.getElementById('inq-badge');

  // Artwork Form Elements
  const artForm = document.getElementById('artwork-form');
  const editIdEl = document.getElementById('edit-id');
  const formEyebrow = document.getElementById('form-eyebrow');
  const formHeading = document.getElementById('form-heading');
  const cancelEditBtn = document.getElementById('cancel-edit-btn');
  const dropzone = document.getElementById('dropzone');
  const artFileEl = document.getElementById('art-file');
  const dzEmpty = document.getElementById('dropzone-empty');
  const dzPreview = document.getElementById('dropzone-preview');
  const previewThumb = document.getElementById('preview-thumb');
  const previewName = document.getElementById('preview-filename');
  const artUrlEl = document.getElementById('art-url');
  const artTitleEl = document.getElementById('art-title');
  const artCatEl = document.getElementById('art-cat');
  const artYearEl = document.getElementById('art-year');
  const artMediumEl = document.getElementById('art-medium');
  const artDimsEl = document.getElementById('art-dims');
  const artStatusEl = document.getElementById('art-status');
  const artPriceEl = document.getElementById('art-price');
  const artStoryEl = document.getElementById('art-story');
  const artHeroEl = document.getElementById('art-hero');
  const artVisibleEl = document.getElementById('art-visible');
  const artFormMsg = document.getElementById('art-form-msg');
  const artSubmitBtn = document.getElementById('art-submit-btn');

  // Lists & Filters
  const adminArtList = document.getElementById('admin-art-list');
  const adminArtEmpty = document.getElementById('admin-art-empty');
  const searchArtEl = document.getElementById('search-art');
  const inqListEl = document.getElementById('inq-list');
  const inqEmptyEl = document.getElementById('inq-empty');

  // Credentials Modal
  const credsModal = document.getElementById('creds-modal');
  const credsForm = document.getElementById('creds-form');
  const credsMsg = document.getElementById('creds-msg');

  let artworks = [];
  let inquiries = [];
  let artFilter = 'all';
  let artQuery = '';
  let inqFilter = 'all';
  let pendingFile = null;
  let pendingPreviewObjUrl = null;
  let pendingDeleteArtId = null;

  async function api(url, options = {}) {
    const res = await fetch(url, { credentials: 'same-origin', ...options });
    let data = {};
    try { data = await res.json(); } catch {}
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function showFormMsg(el, text, isOk) {
    el.hidden = false;
    el.textContent = text;
    el.className = 'form-msg ' + (isOk ? 'is-ok' : 'is-err');
  }

  function setStatusChips(status) {
    if (!status) return;
    if (status.mode === 'mongodb') {
      dbChip.textContent = `MongoDB: ${status.dbName}`;
      dbChip.className = 'chip is-live';
    } else {
      dbChip.textContent = 'Storage: Local Fallback (Add MONGODB_URI)';
      dbChip.className = 'chip is-warn';
    }

    if (status.smtpConfigured) {
      smtpChip.textContent = 'Email Alerts: Active';
      smtpChip.className = 'chip is-live';
    } else {
      smtpChip.textContent = 'Inbox: Dashboard Only';
      smtpChip.className = 'chip is-warn';
    }
  }

  async function boot() {
    try {
      const session = await api('/api/auth/me');
      setStatusChips(session.status);
      if (session.authenticated) {
        enterDashboard(session.user);
      } else {
        showAuth();
      }
    } catch {
      showAuth();
    }
  }

  function showAuth() {
    dashView.hidden = true;
    authView.hidden = false;
    loginIdEl.focus();
  }

  async function enterDashboard(user) {
    authView.hidden = true;
    dashView.hidden = false;
    signedInLabel.textContent = `Signed in as ${user.loginId}`;
    await Promise.all([refreshArtworks(), refreshInquiries()]);
  }

  // Login Handlers
  togglePassBtn?.addEventListener('click', () => {
    const show = loginPassEl.type === 'password';
    loginPassEl.type = show ? 'text' : 'password';
    togglePassBtn.textContent = show ? 'Hide' : 'Show';
  });

  loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginErr.hidden = true;
    try {
      const res = await api('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loginId: loginIdEl.value, password: loginPassEl.value })
      });
      loginForm.reset();
      await boot();
      if (res.user) enterDashboard(res.user);
    } catch (err) {
      loginErr.textContent = err.message || 'Sign in failed.';
      loginErr.hidden = false;
    }
  });

  logoutBtn?.addEventListener('click', async () => {
    await api('/api/auth/logout', { method: 'POST' });
    artworks = [];
    inquiries = [];
    showAuth();
  });

  // Tabs
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      const tab = btn.dataset.tab;
      document.getElementById('panel-artworks').hidden = tab !== 'artworks';
      document.getElementById('panel-inquiries').hidden = tab !== 'inquiries';
    });
  });

  // Dropzone File Selection
  function setImagePreview(src, label) {
    if (!src) {
      dzEmpty.hidden = false;
      dzPreview.hidden = true;
      previewThumb.src = '';
      return;
    }
    previewThumb.src = src;
    previewName.textContent = label || 'Artwork image';
    dzEmpty.hidden = true;
    dzPreview.hidden = false;
  }

  function handleSelectedFile(file) {
    if (!file) return;
    pendingFile = file;
    artUrlEl.value = '';
    if (pendingPreviewObjUrl) URL.revokeObjectURL(pendingPreviewObjUrl);
    pendingPreviewObjUrl = URL.createObjectURL(file);
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    setImagePreview(pendingPreviewObjUrl, `${file.name} (${sizeMb} MB)`);
  }

  dropzone?.addEventListener('click', () => artFileEl.click());
  dropzone?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); artFileEl.click(); }
  });
  artFileEl?.addEventListener('change', () => {
    if (artFileEl.files && artFileEl.files[0]) handleSelectedFile(artFileEl.files[0]);
  });
  dropzone?.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('is-over'); });
  dropzone?.addEventListener('dragleave', () => dropzone.classList.remove('is-over'));
  dropzone?.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('is-over');
    if (e.dataTransfer?.files?.[0]) handleSelectedFile(e.dataTransfer.files[0]);
  });

  artUrlEl?.addEventListener('input', () => {
    const val = artUrlEl.value.trim();
    if (val) {
      pendingFile = null;
      setImagePreview(val, 'Linked artwork URL');
    } else if (!pendingFile) {
      setImagePreview('', '');
    }
  });

  async function optimizeImageForUpload(file) {
    if (!file || file.type === 'image/gif' || file.size <= 2.5 * 1024 * 1024) return file;
    return new Promise((resolve) => {
      const img = new Image();
      const objUrl = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(objUrl);
        const maxSide = 1920;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        if (!ctx) return resolve(file);
        ctx.drawImage(img, 0, 0, w, h);
        c.toBlob((blob) => {
          if (!blob || blob.size >= file.size) return resolve(file);
          resolve(new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' }));
        }, 'image/jpeg', 0.86);
      };
      img.onerror = () => { URL.revokeObjectURL(objUrl); resolve(file); };
      img.src = objUrl;
    });
  }

  function resetArtForm() {
    editIdEl.value = '';
    artForm.reset();
    artYearEl.value = '2026';
    artVisibleEl.checked = true;
    artHeroEl.checked = false;
    pendingFile = null;
    if (pendingPreviewObjUrl) { URL.revokeObjectURL(pendingPreviewObjUrl); pendingPreviewObjUrl = null; }
    setImagePreview('', '');
    formEyebrow.textContent = 'New Canvas / Edition';
    formHeading.textContent = 'Upload Artwork';
    artSubmitBtn.textContent = 'Upload to Gallery →';
    cancelEditBtn.hidden = true;
    artFormMsg.hidden = true;
  }

  cancelEditBtn?.addEventListener('click', resetArtForm);

  artForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    artFormMsg.hidden = true;

    const title = artTitleEl.value.trim();
    if (!title) {
      showFormMsg(artFormMsg, 'Please enter the artwork title.', false);
      return;
    }

    const editingId = editIdEl.value.trim();
    if (!editingId && !pendingFile && !artUrlEl.value.trim()) {
      showFormMsg(artFormMsg, 'Please upload a painting image file (or paste an image URL).', false);
      return;
    }

    const fd = new FormData();
    if (pendingFile) {
      const optimized = await optimizeImageForUpload(pendingFile);
      fd.append('image', optimized, optimized.name || pendingFile.name || 'artwork.jpg');
    } else if (artUrlEl.value.trim()) {
      fd.append('imageUrl', artUrlEl.value.trim());
    }

    fd.append('title', title);
    fd.append('category', artCatEl.value);
    fd.append('year', artYearEl.value.trim());
    fd.append('mediumFull', artMediumEl.value.trim());
    fd.append('dimensions', artDimsEl.value.trim());
    fd.append('status', artStatusEl.value);
    fd.append('price', artPriceEl.value.trim());
    fd.append('story', artStoryEl.value.trim());
    fd.append('featuredHero', String(artHeroEl.checked));
    fd.append('visible', String(artVisibleEl.checked));

    artSubmitBtn.disabled = true;
    artSubmitBtn.textContent = editingId ? 'Saving...' : 'Uploading...';

    try {
      const url = editingId ? `/api/admin/artworks/${encodeURIComponent(editingId)}` : '/api/admin/artworks';
      await api(url, { method: editingId ? 'PUT' : 'POST', body: fd });
      await refreshArtworks();
      resetArtForm();
      showFormMsg(artFormMsg, editingId ? 'Artwork details updated on the live gallery.' : 'Artwork uploaded and published to the live gallery.', true);
    } catch (err) {
      showFormMsg(artFormMsg, err.message || 'Upload failed.', false);
    } finally {
      artSubmitBtn.disabled = false;
      artSubmitBtn.textContent = editIdEl.value ? 'Save Changes' : 'Upload to Gallery →';
    }
  });

  function populateEditForm(art) {
    editIdEl.value = art.id;
    artTitleEl.value = art.title;
    artCatEl.value = art.category;
    artYearEl.value = art.year;
    artMediumEl.value = art.mediumFull || art.mediumShort;
    artDimsEl.value = art.dimensions;
    // Match select or fall back
    const hasOpt = [...artStatusEl.options].some((o) => o.value === art.status);
    if (!hasOpt && art.status) {
      const opt = new Option(art.status, art.status, true, true);
      artStatusEl.add(opt);
    }
    artStatusEl.value = art.status;
    artPriceEl.value = art.price || '';
    artStoryEl.value = art.story || '';
    artHeroEl.checked = Boolean(art.featuredHero);
    artVisibleEl.checked = art.visible !== false;
    pendingFile = null;
    artUrlEl.value = art.imageUrl.startsWith('http') ? art.imageUrl : '';
    setImagePreview(art.imageUrl, art.title);

    formEyebrow.textContent = 'Editing Published Work';
    formHeading.textContent = art.title;
    artSubmitBtn.textContent = 'Save Changes';
    cancelEditBtn.hidden = false;
    artFormMsg.hidden = true;
    document.querySelector('.upload-panel')?.scrollIntoView({ behavior: 'smooth' });
  }

  // Artwork Stats + Rendering
  function updateStats() {
    const oilCount = artworks.filter((a) => a.category === 'oil').length;
    const otherCount = artworks.filter((a) => a.category === 'sketch' || a.category === 'digital').length;
    const heroCount = artworks.filter((a) => a.featuredHero).length;
    const newInqCount = inquiries.filter((i) => i.status === 'new').length;

    statTotal.textContent = String(artworks.length);
    statSplit.textContent = `${oilCount} / ${otherCount}`;
    statHero.textContent = `${Math.min(heroCount, 3)} / 3`;
    statInq.textContent = String(inquiries.length);
    inqBadge.textContent = String(newInqCount);
    inqBadge.hidden = newInqCount === 0;
  }

  function renderArtworks() {
    const filtered = artworks.filter((a) => {
      if (artFilter === 'oil' && a.category !== 'oil') return false;
      if (artFilter === 'sketch' && a.category !== 'sketch') return false;
      if (artFilter === 'digital' && a.category !== 'digital') return false;
      if (artFilter === 'hero' && !a.featuredHero) return false;
      if (artQuery && !a.title.toLowerCase().includes(artQuery)) return false;
      return true;
    });

    adminArtList.innerHTML = '';
    adminArtEmpty.hidden = filtered.length > 0;

    filtered.forEach((art) => {
      const row = document.createElement('div');
      row.className = 'art-row';

      const img = document.createElement('img');
      img.className = 'art-thumb';
      img.src = art.imageUrl;
      img.alt = art.title;

      const info = document.createElement('div');
      info.className = 'art-info';

      const h3 = document.createElement('h3');
      h3.textContent = art.title;
      const meta = document.createElement('p');
      meta.className = 'art-meta';
      meta.textContent = [art.mediumFull || art.mediumShort, art.dimensions, art.year, art.price].filter(Boolean).join(' · ');

      const badges = document.createElement('div');
      badges.className = 'art-badges';

      const statusBadge = document.createElement('span');
      statusBadge.className = 'badge badge--gold';
      statusBadge.textContent = art.status;
      badges.appendChild(statusBadge);

      if (art.featuredHero) {
        const heroBadge = document.createElement('span');
        heroBadge.className = 'badge badge--gold';
        heroBadge.textContent = 'Hero Liquid Stage';
        badges.appendChild(heroBadge);
      }
      if (!art.visible) {
        const hideBadge = document.createElement('span');
        hideBadge.className = 'badge badge--hidden';
        hideBadge.textContent = 'Hidden on Site';
        badges.appendChild(hideBadge);
      }

      info.append(h3, meta, badges);

      const actions = document.createElement('div');
      actions.className = 'art-row-actions';

      const heroBtn = document.createElement('button');
      heroBtn.type = 'button';
      heroBtn.className = 'btn btn--outline btn--sm';
      heroBtn.textContent = art.featuredHero ? 'Unfeature Hero' : 'Feature Hero';
      heroBtn.addEventListener('click', () => quickPatchArtwork(art.id, { featuredHero: !art.featuredHero }));

      const visBtn = document.createElement('button');
      visBtn.type = 'button';
      visBtn.className = 'btn btn--outline btn--sm';
      visBtn.textContent = art.visible ? 'Hide' : 'Show';
      visBtn.addEventListener('click', () => quickPatchArtwork(art.id, { visible: !art.visible }));

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn--outline btn--sm';
      editBtn.textContent = 'Edit';
      editBtn.addEventListener('click', () => populateEditForm(art));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn--danger btn--sm';
      delBtn.textContent = pendingDeleteArtId === art.id ? 'Confirm Delete' : 'Delete';
      delBtn.addEventListener('click', async () => {
        if (pendingDeleteArtId !== art.id) {
          pendingDeleteArtId = art.id;
          renderArtworks();
          setTimeout(() => {
            if (pendingDeleteArtId === art.id) { pendingDeleteArtId = null; renderArtworks(); }
          }, 3500);
          return;
        }
        pendingDeleteArtId = null;
        await api(`/api/admin/artworks/${encodeURIComponent(art.id)}`, { method: 'DELETE' });
        await refreshArtworks();
      });

      actions.append(heroBtn, visBtn, editBtn, delBtn);
      row.append(img, info, actions);
      adminArtList.appendChild(row);
    });
  }

  async function quickPatchArtwork(id, payload) {
    await api(`/api/admin/artworks/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    await refreshArtworks();
  }

  async function refreshArtworks() {
    const res = await api('/api/admin/artworks');
    artworks = res.artworks || [];
    updateStats();
    renderArtworks();
  }

  // Catalogue Filters
  document.querySelectorAll('#admin-filters .pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#admin-filters .pill').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      artFilter = btn.dataset.filter;
      renderArtworks();
    });
  });

  searchArtEl?.addEventListener('input', () => {
    artQuery = searchArtEl.value.trim().toLowerCase();
    renderArtworks();
  });

  // Inquiries Inbox
  function renderInquiries() {
    const filtered = inquiries.filter((i) => inqFilter === 'all' || i.status === inqFilter);
    inqListEl.innerHTML = '';
    inqEmptyEl.hidden = filtered.length > 0;

    filtered.forEach((inq) => {
      const card = document.createElement('div');
      card.className = 'inq-row';

      const top = document.createElement('div');
      top.className = 'inq-top';

      const left = document.createElement('div');
      const h3 = document.createElement('h3');
      h3.textContent = inq.subject;
      const meta = document.createElement('p');
      meta.className = 'inq-meta';
      const dateStr = new Date(inq.createdAt).toLocaleString();
      meta.textContent = `${inq.name} (${inq.email}) · ${inq.inquiryType} · ${dateStr}`;
      left.append(h3, meta);

      const badge = document.createElement('span');
      badge.className = 'badge badge--gold';
      badge.textContent = inq.emailSent ? `${inq.status.toUpperCase()} · Emailed` : inq.status.toUpperCase();
      top.append(left, badge);

      const msgBox = document.createElement('div');
      msgBox.className = 'inq-msg';
      msgBox.textContent = inq.message;

      const foot = document.createElement('div');
      foot.className = 'inq-foot';

      const sel = document.createElement('select');
      ['new', 'replied', 'archived'].forEach((st) => {
        const opt = new Option(st.charAt(0).toUpperCase() + st.slice(1), st, false, inq.status === st);
        sel.add(opt);
      });
      sel.addEventListener('change', async () => {
        await api(`/api/admin/inquiries/${encodeURIComponent(inq.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: sel.value })
        });
        await refreshInquiries();
      });

      const rightBtns = document.createElement('div');
      rightBtns.className = 'dash-actions';

      const replyLink = document.createElement('a');
      replyLink.className = 'btn btn--primary btn--sm';
      replyLink.href = `mailto:${inq.email}?subject=${encodeURIComponent('Re: ' + inq.subject)}`;
      replyLink.textContent = 'Reply via Email ↗';

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn--danger btn--sm';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', async () => {
        await api(`/api/admin/inquiries/${encodeURIComponent(inq.id)}`, { method: 'DELETE' });
        await refreshInquiries();
      });

      rightBtns.append(replyLink, delBtn);
      foot.append(sel, rightBtns);
      card.append(top, msgBox, foot);
      inqListEl.appendChild(card);
    });
  }

  async function refreshInquiries() {
    const res = await api('/api/admin/inquiries');
    inquiries = res.inquiries || [];
    updateStats();
    renderInquiries();
  }

  document.querySelectorAll('#inq-filters .pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#inq-filters .pill').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      inqFilter = btn.dataset.status;
      renderInquiries();
    });
  });

  // Security Credentials Modal
  document.getElementById('open-creds-btn')?.addEventListener('click', () => {
    credsMsg.hidden = true;
    credsForm.reset();
    credsModal.hidden = false;
  });
  function closeCreds() { credsModal.hidden = true; }
  document.getElementById('creds-close')?.addEventListener('click', closeCreds);
  document.getElementById('creds-bg')?.addEventListener('click', closeCreds);

  credsForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    credsMsg.hidden = true;
    try {
      const res = await api('/api/auth/credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: document.getElementById('cred-current').value,
          newLoginId: document.getElementById('cred-login').value,
          newPassword: document.getElementById('cred-newpass').value
        })
      });
      signedInLabel.textContent = `Signed in as ${res.loginId}`;
      showFormMsg(credsMsg, 'Studio login credentials updated successfully.', true);
      credsForm.reset();
    } catch (err) {
      showFormMsg(credsMsg, err.message || 'Could not update credentials.', false);
    }
  });

  boot();
})();
