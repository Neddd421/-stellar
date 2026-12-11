/** SPA router */
window.S = window.S || {};
S.router = (() => {
  const routes = new Map();
  function register(name, handlers = {}) { routes.set(name, handlers); }
  function navigate(name, params) {
    if (name === 'map3d') name = 'mindcorpus'; // legacy route alias
    const prev = S.store.get().view;
    if (prev && routes.has(prev) && routes.get(prev).leave) {
      try { routes.get(prev).leave(); } catch (e) { console.error(e); }
    }
    S.store.set({ view: name });
    document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === name));
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + name));
    const host = document.getElementById('view-' + name);
    const route = routes.get(name);
    if (host && route && route.render) route.render(host, params);
    if (route && route.enter) route.enter(params);
    location.hash = name;
    document.getElementById('sidebar')?.classList.remove('open');
    document.getElementById('sidebarBackdrop')?.classList.remove('open');
  }
  function bootFromHash() {
    const h = (location.hash || '#dashboard').slice(1) || 'dashboard';
    navigate(routes.has(h) ? h : 'dashboard');
  }
  return { register, navigate, bootFromHash };
})();
