/* ============================================================
   Nahdlatut Turats — Shared Shell & Interactive Helpers
   Automatically renders Header, Drawer, Mobile Bottom Nav,
   Command Search (⌘K), Footer & Toast based on body[data-page]
   ============================================================ */

(function () {
  const active = document.body.dataset.page || 'beranda';

  const navItems = [
    { id: 'beranda', href: 'index.html', label: 'Beranda' },
    { id: 'wacana', href: 'wacana.html', label: 'Wacana' },
    { id: 'ulama', href: 'ulama.html', label: 'Direktori Ulama' },
    { id: 'pustaka', href: 'pustaka.html', label: 'Pustaka Digital' },
    { id: 'inventaris', href: 'inventaris.html', label: 'Inventaris Turats' },
    { id: 'center', href: 'turats-center.html', label: 'Turats Center' },
    { id: 'store', href: 'store.html', label: 'Store' },
    { id: 'kontributor', href: 'daftar-kontributor.html', label: 'Kontributor' }
  ];

  // Mount Header
  const headerMount = document.getElementById('site-header');
  if (headerMount) {
    headerMount.innerHTML = `
      <header class="navbar">
        <div class="navbar-inner">
          <a href="index.html" class="brand">
            <svg class="brand-mark" viewBox="0 0 48 48" fill="none" aria-hidden="true">
              <path d="M24 2L29.5 10.5L39.5 8.5L37.5 18.5L46 24L37.5 29.5L39.5 39.5L29.5 37.5L24 46L18.5 37.5L8.5 39.5L10.5 29.5L2 24L10.5 18.5L8.5 8.5L18.5 10.5L24 2Z" fill="#0C3B2E" stroke="#C29642" stroke-width="1.6"/>
              <circle cx="24" cy="24" r="11" stroke="#E5C982" stroke-width="1.1"/>
              <path d="M24 15L26.5 21.5L33 24L26.5 26.5L24 33L21.5 26.5L15 24L21.5 21.5L24 15Z" fill="#D4B062"/>
            </svg>
            <div class="brand-text">
              <strong>NAHDLATUT TURATS</strong>
              <span>Pusat Khazanah &amp; Manuskrip Ulama Nusantara</span>
            </div>
          </a>

          <div class="nav-actions">
            <button class="search-trigger" id="openSearchBtn" type="button" aria-label="Cari cepat">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
              <span>Cari kitab, ulama, naskah...</span>
              <kbd>⌘K</kbd>
            </button>
            <a class="btn-link" href="admin.html">Admin</a>
            <a class="btn-emerald" href="daftar-kontributor.html">Gabung Kontributor</a>
            <button class="mobile-menu-btn" id="openDrawerBtn" type="button" aria-label="Buka menu">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
            </button>
          </div>
        </div>
        <div class="navbar-sub">
          <div class="navbar-sub-inner">
            <nav class="nav-links" aria-label="Navigasi Utama">
              ${navItems.map(n => `<a href="${n.href}" class="${active === n.id ? 'active' : ''}">${n.label}</a>`).join('')}
            </nav>
          </div>
        </div>
      </header>
    `;
  }

  // Mount Footer
  const footerMount = document.getElementById('site-footer');
  if (footerMount) {
    footerMount.innerHTML = `
      <footer class="footer">
        <div class="container footer-inner">
          <div class="footer-brand">
            <strong>NAHDLATUT TURATS</strong>
            <p>Merawat khazanah keilmuan Islam Nusantara untuk generasi masa depan.</p>
          </div>
          <div class="footer-links">
            <a href="pustaka.html">Pustaka Digital</a>
            <a href="inventaris.html">Inventarisasi</a>
            <a href="ulama.html">Direktori Ulama</a>
            <a href="turats-center.html">Turats Center</a>
            <a href="store.html">Store</a>
            <a href="tim.html">Profil Tim</a>
            <a href="ruang-kontributor.html">Portal Kontributor</a>
            <a href="admin.html">Dashboard RBAC</a>
            <span>© 2026 Nahdlatut Turats</span>
          </div>
        </div>
      </footer>
    `;
  }

  // Mount Mobile Bottom Nav + Drawer + Search Modal + Toast
  const chrome = document.createElement('div');
  chrome.innerHTML = `
    <nav class="bottom-nav" aria-label="Navigasi Mobile">
      <a href="index.html" class="${active === 'beranda' ? 'active' : ''}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1v-9.5z"/></svg>
        <span>Beranda</span>
      </a>
      <a href="wacana.html" class="${active === 'wacana' ? 'active' : ''}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5h16M4 10h16M4 15h10M4 20h10"/></svg>
        <span>Wacana</span>
      </a>
      <a href="ulama.html" class="${active === 'ulama' || active === 'biografi' ? 'active' : ''}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.5"/><path d="M3 19c0-3 2.7-5 6-5s6 2 6 5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14c2.8.3 5 2 5 5"/></svg>
        <span>Ulama</span>
      </a>
      <a href="pustaka.html" class="${active === 'pustaka' || active === 'viewer' || active === 'inventaris' ? 'active' : ''}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5a2 2 0 012-2h6v18H6a2 2 0 01-2-2V5z"/><path d="M20 5a2 2 0 00-2-2h-6v18h6a2 2 0 002-2V5z"/></svg>
        <span>Pustaka</span>
      </a>
      <a href="#" id="mobileMenuTab">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
        <span>Menu</span>
      </a>
    </nav>

    <div class="drawer" id="drawer">
      <div class="drawer-panel">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <strong style="font-family:var(--font-display);font-size:19px;color:var(--emerald-900);">Nahdlatut Turats</strong>
          <button class="modal-close" id="closeDrawerBtn" type="button">×</button>
        </div>
        <div class="drawer-divider">Area Publik</div>
        <a href="index.html" class="${active === 'beranda' ? 'active' : ''}">Beranda</a>
        <a href="wacana.html" class="${active === 'wacana' ? 'active' : ''}">Wacana &amp; Resensi</a>
        <a href="baca-artikel.html" class="${active === 'artikel' ? 'active' : ''}">Halaman Baca Artikel</a>
        <a href="agenda.html" class="${active === 'agenda' ? 'active' : ''}">Agenda &amp; Kajian</a>
        <a href="ulama.html" class="${active === 'ulama' ? 'active' : ''}">Direktori Ulama Nusantara</a>
        <a href="biografi.html" class="${active === 'biografi' ? 'active' : ''}">Biografi &amp; Jaringan Sanad</a>
        <a href="peta-sanad.html" class="${active === 'peta-sanad' ? 'active' : ''}">Peta Sanad Nusantara</a>
        <a href="pustaka.html" class="${active === 'pustaka' ? 'active' : ''}">Pustaka Digital</a>
        <a href="viewer.html" class="${active === 'viewer' ? 'active' : ''}">Manuscript Viewer (Tahqiq)</a>
        <a href="inventaris.html" class="${active === 'inventaris' ? 'active' : ''}">Inventarisasi &amp; Kodikologi</a>
        <a href="turats-center.html" class="${active === 'center' ? 'active' : ''}">Turats Center</a>
        <a href="store.html" class="${active === 'store' ? 'active' : ''}">Turats Store</a>
        <a href="detail-produk.html" class="${active === 'produk' ? 'active' : ''}">Detail Produk &amp; Keranjang</a>
        <a href="tim.html" class="${active === 'tim' ? 'active' : ''}">Profil Tim</a>
        <div class="drawer-divider">Komunitas &amp; Internal</div>
        <a href="daftar-kontributor.html" class="${active === 'kontributor' ? 'active' : ''}">Pendaftaran Kontributor</a>
        <a href="ruang-kontributor.html" class="${active === 'ruang-kontributor' ? 'active' : ''}">Ruang Kerja Kontributor</a>
        <a href="login.html" class="${active === 'login' ? 'active' : ''}">Login &amp; Verifikasi 2FA</a>
        <a href="admin.html" class="${active === 'admin' ? 'active' : ''}">Admin Dashboard (RBAC)</a>
      </div>
    </div>

    <div class="modal-backdrop" id="searchModal" role="dialog" aria-modal="true" aria-label="Pencarian cepat">
      <div class="modal-box">
        <div class="modal-head">
          <h3>Pencarian Cepat Turats</h3>
          <button class="modal-close" type="button" onclick="window.NT.closeModal('searchModal')">×</button>
        </div>
        <input class="input" id="cmdInput" type="search" placeholder="Loncat ke halaman, ulama, naskah, atau modul..." />
        <ul class="cmd-list" id="cmdResults">
          <li><a href="biografi.html"><span>Hadratusy Syaikh KH. Hasyim Asy’ari</span><strong>Biografi &amp; Sanad</strong></a></li>
          <li><a href="peta-sanad.html"><span>Peta Sebaran Ulama &amp; Jaringan Sanad</span><strong>Peta Interaktif</strong></a></li>
          <li><a href="baca-artikel.html"><span>Kajian Filologi: Sabilal Muhtadin</span><strong>Baca Artikel</strong></a></li>
          <li><a href="agenda.html"><span>Kalender Kajian, Webinar &amp; Workshop</span><strong>Agenda</strong></a></li>
          <li><a href="viewer.html"><span>Kitab Siraj ath-Thalibin (NT-MNS-0482)</span><strong>Viewer Tahqiq</strong></a></li>
          <li><a href="detail-produk.html"><span>Detail Buku &amp; Checkout Store</span><strong>Store</strong></a></li>
          <li><a href="login.html"><span>Login Multi-Role &amp; Verifikasi 2FA</span><strong>Keamanan</strong></a></li>
          <li><a href="admin.html"><span>Dashboard Manajemen Multi-User RBAC</span><strong>Admin</strong></a></li>
        </ul>
      </div>
    </div>

    <div class="toast" id="toast" role="status" aria-live="polite"></div>
  `;
  document.body.appendChild(chrome);

  // Shared API
  let cartCount = 0;
  let toastTimer;
  function showToast(msg) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
  }
  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('open');
  }
  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('open');
  }
  function openDrawer() { document.getElementById('drawer')?.classList.add('open'); }
  function closeDrawer() { document.getElementById('drawer')?.classList.remove('open'); }

  window.NT = {
    showToast,
    openModal,
    closeModal,
    openDrawer,
    closeDrawer,
    addToCart(name) {
      cartCount++;
      showToast(`${name} ditambahkan ke keranjang (${cartCount} item).`);
    }
  };

  // Wire global triggers
  document.getElementById('openSearchBtn')?.addEventListener('click', () => {
    openModal('searchModal');
    setTimeout(() => document.getElementById('cmdInput')?.focus(), 50);
  });
  document.getElementById('openDrawerBtn')?.addEventListener('click', openDrawer);
  document.getElementById('mobileMenuTab')?.addEventListener('click', e => {
    e.preventDefault();
    openDrawer();
  });
  document.getElementById('closeDrawerBtn')?.addEventListener('click', closeDrawer);
  document.getElementById('drawer')?.addEventListener('click', e => {
    if (e.target.id === 'drawer') closeDrawer();
  });
  document.querySelectorAll('.modal-backdrop').forEach(m => {
    m.addEventListener('click', e => { if (e.target === m) m.classList.remove('open'); });
  });
  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openModal('searchModal');
      setTimeout(() => document.getElementById('cmdInput')?.focus(), 50);
    }
    if (e.key === 'Escape') {
      closeModal('searchModal');
      closeModal('videoModal');
      closeDrawer();
    }
  });
})();
