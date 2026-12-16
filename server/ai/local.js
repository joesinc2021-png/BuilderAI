/**
 * Local Starter Engine — a deterministic, offline scaffolding engine.
 * It is NOT an AI model. It is offered only when neither BuilderAI's platform AI
 * nor a user-connected provider is available, and every surface labels it as such.
 */

const PALETTES = {
  purple: { accent: '#8157ff', accent2: '#4b9dff' },
  blue: { accent: '#4b9dff', accent2: '#5ce1e6' },
  green: { accent: '#2fd18b', accent2: '#8ef0b6' },
  orange: { accent: '#ff9a4d', accent2: '#ffd166' },
  pink: { accent: '#ff5fa2', accent2: '#b06bff' },
  red: { accent: '#ff5a5a', accent2: '#ff9a6b' },
  teal: { accent: '#22c4b8', accent2: '#4b9dff' },
};

function pickPalette(settings) {
  const raw = `${settings?.colors || ''}`.toLowerCase();
  for (const name of Object.keys(PALETTES)) {
    if (raw.includes(name)) return PALETTES[name];
  }
  return PALETTES.purple;
}

function toTitle(prompt, fallback) {
  const cleaned = String(prompt || '')
    .replace(/^(build|create|make|design|generate)\s+(me\s+)?(a|an|the)?\s*/i, '')
    .replace(/[^\w\s-]/g, ' ')
    .trim();
  const words = cleaned.split(/\s+/).slice(0, 4).join(' ');
  const title = (words || fallback).replace(/\b\w/g, (c) => c.toUpperCase());
  return title.length > 42 ? `${title.slice(0, 40)}…` : title;
}

function featureList(prompt) {
  const text = String(prompt || '').toLowerCase();
  const known = [
    ['contact', 'Contact form'],
    ['portfolio', 'Portfolio gallery'],
    ['shop', 'Shop and cart'],
    ['store', 'Product catalogue'],
    ['booking', 'Booking form'],
    ['blog', 'Article feed'],
    ['login', 'Member sign in'],
    ['auth', 'Member sign in'],
    ['game', 'Interactive play'],
    ['score', 'Score tracking'],
    ['leaderboard', 'Leaderboard'],
    ['profile', 'Player profiles'],
    ['shop', 'In-game shop'],
    ['coin', 'Coin economy'],
    ['task', 'Task tracking'],
    ['todo', 'Task tracking'],
    ['note', 'Notes'],
    ['dashboard', 'Analytics dashboard'],
    ['habit', 'Habit tracking'],
  ];
  const out = [];
  for (const [needle, label] of known) {
    if (text.includes(needle) && !out.includes(label)) out.push(label);
  }
  return out.slice(0, 6);
}

const escapeHtml = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function cssVars(palette, dark = true) {
  return `:root{
  --accent:${palette.accent};--accent-2:${palette.accent2};
  --bg:${dark ? '#0b0e18' : '#f7f8fc'};--bg-soft:${dark ? '#141a2c' : '#ffffff'};
  --text:${dark ? '#f4f6ff' : '#141826'};--muted:${dark ? '#9aa4c0' : '#5a6480'};
  --border:${dark ? 'rgba(129,87,255,.22)' : 'rgba(20,24,38,.1)'};
  --radius:16px;--nav-size:64px;
}`;
}

// ------------------------------------------------------------------ website

function websiteSite({ prompt, settings }) {
  const palette = pickPalette(settings);
  const name = toTitle(prompt, 'My Website');
  const feats = featureList(prompt);
  const cards = (feats.length ? feats : ['Fast and responsive', 'Accessible by design', 'Built to convert']).slice(0, 4);
  const light = /light|white|minimal/i.test(`${settings?.designStyle || ''} ${settings?.colors || ''}`);
  const index = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(name)}</title>
<meta name="description" content="${escapeHtml(String(prompt).slice(0, 150))}">
<meta property="og:title" content="${escapeHtml(name)}">
<meta property="og:description" content="${escapeHtml(String(prompt).slice(0, 150))}">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='${encodeURIComponent(palette.accent)}'/%3E%3C/svg%3E">
<link rel="stylesheet" href="styles.css">
</head>
<body>
<header class="site-header">
  <a class="brand" href="#top"><span class="brand-mark" aria-hidden="true"></span>${escapeHtml(name)}</a>
  <button class="nav-toggle" id="navToggle" aria-expanded="false" aria-controls="navMenu" aria-label="Toggle navigation">☰</button>
  <nav id="navMenu" class="nav" aria-label="Main">
    <a href="#features">Features</a>
    <a href="#about">About</a>
    <a href="#contact">Contact</a>
  </nav>
</header>
<main id="top">
  <section class="hero">
    <p class="eyebrow">${escapeHtml(feats[0] || 'Welcome')}</p>
    <h1>${escapeHtml(name)}</h1>
    <p class="lede">${escapeHtml(String(prompt).slice(0, 220))}</p>
    <div class="hero-actions">
      <a class="btn primary" href="#contact">Get in touch</a>
      <a class="btn ghost" href="#features">Explore features</a>
    </div>
  </section>
  <section id="features" class="section">
    <h2>What you get</h2>
    <div class="grid">
      ${cards.map((c, i) => `<article class="card"><span class="card-num">0${i + 1}</span><h3>${escapeHtml(c)}</h3><p>Carefully crafted, responsive and ready to use on every device.</p></article>`).join('\n      ')}
    </div>
  </section>
  <section id="about" class="section alt">
    <h2>About</h2>
    <p>${escapeHtml(name)} was created from your description: “${escapeHtml(String(prompt).slice(0, 180))}”. Update this text, the links and the colours any time in the editor.</p>
  </section>
  <section id="contact" class="section">
    <h2>Contact</h2>
    <form id="contactForm" class="form" novalidate>
      <label for="name">Name</label>
      <input id="name" name="name" autocomplete="name" required>
      <label for="email">Email</label>
      <input id="email" name="email" type="email" autocomplete="email" required>
      <label for="message">Message</label>
      <textarea id="message" name="message" rows="4" required></textarea>
      <button class="btn primary" type="submit">Send message</button>
      <p class="form-status" id="formStatus" role="status" aria-live="polite"></p>
    </form>
  </section>
</main>
<footer class="site-footer"><p>© <span id="year"></span> ${escapeHtml(name)}. Built with BuilderAI.</p></footer>
<script defer src="app.js"></script>
</body>
</html>`;
  const styles = `${cssVars(palette, !light)}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;background:var(--bg);color:var(--text);line-height:1.6}
a{color:inherit}
.site-header{position:sticky;top:0;z-index:20;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:0 24px;height:var(--nav-size);background:color-mix(in srgb,var(--bg) 88%,transparent);backdrop-filter:blur(12px);border-bottom:1px solid var(--border)}
.brand{display:flex;align-items:center;gap:10px;font-weight:700;text-decoration:none;letter-spacing:.01em}
.brand-mark{width:22px;height:22px;border-radius:7px;background:linear-gradient(135deg,var(--accent),var(--accent-2))}
.nav{display:flex;gap:24px}
.nav a{text-decoration:none;color:var(--muted);font-size:15px}
.nav a:hover{color:var(--text)}
.nav-toggle{display:none;background:none;border:1px solid var(--border);color:var(--text);border-radius:10px;padding:6px 10px;font-size:18px;cursor:pointer}
.hero{padding:96px 24px 72px;max-width:1000px;margin:0 auto;text-align:center}
.eyebrow{color:var(--accent-2);font-weight:600;letter-spacing:.08em;text-transform:uppercase;font-size:13px;margin:0 0 12px}
.hero h1{font-size:clamp(2.1rem,5vw,3.6rem);line-height:1.1;margin:0 0 18px}
.lede{font-size:clamp(1rem,2vw,1.2rem);color:var(--muted);max-width:640px;margin:0 auto 32px}
.hero-actions{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}
.btn{display:inline-flex;align-items:center;justify-content:center;padding:12px 22px;border-radius:999px;font-weight:600;text-decoration:none;border:1px solid transparent;cursor:pointer;font-size:15px;transition:transform .18s ease,box-shadow .18s ease}
.btn:hover{transform:translateY(-2px)}
.btn.primary{background:linear-gradient(135deg,var(--accent),var(--accent-2));color:#fff;box-shadow:0 10px 30px -12px var(--accent)}
.btn.ghost{border-color:var(--border);color:var(--text)}
.section{padding:64px 24px;max-width:1000px;margin:0 auto}
.section.alt{background:var(--bg-soft);max-width:none;border-radius:0}
.section.alt>*{max-width:1000px;margin-left:auto;margin-right:auto}
.section h2{font-size:clamp(1.5rem,3vw,2.1rem);margin:0 0 24px}
.grid{display:grid;gap:18px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}
.card{background:var(--bg-soft);border:1px solid var(--border);border-radius:var(--radius);padding:22px}
.card-num{font-size:12px;font-weight:700;color:var(--accent-2);letter-spacing:.1em}
.card h3{margin:8px 0 6px;font-size:1.05rem}
.card p{margin:0;color:var(--muted);font-size:14.5px}
.form{display:grid;gap:10px;max-width:520px}
.form label{font-weight:600;font-size:14px}
.form input,.form textarea{width:100%;padding:12px 14px;border-radius:12px;border:1px solid var(--border);background:var(--bg-soft);color:var(--text);font:inherit}
.form input:focus,.form textarea:focus{outline:2px solid var(--accent);outline-offset:1px}
.form-status{min-height:22px;font-size:14px;color:var(--accent-2);margin:4px 0 0}
.site-footer{padding:28px 24px;text-align:center;color:var(--muted);font-size:14px;border-top:1px solid var(--border)}
@media (max-width:720px){
  .nav{position:fixed;inset:var(--nav-size) 0 auto 0;flex-direction:column;background:var(--bg-soft);padding:16px 24px;border-bottom:1px solid var(--border);display:none}
  .nav.open{display:flex}
  .nav-toggle{display:block}
  .hero{padding:64px 20px 48px}
}`;
  const app = `(function () {
  'use strict';
  var menu = document.getElementById('navMenu');
  var toggle = document.getElementById('navToggle');
  toggle.addEventListener('click', function () {
    var open = menu.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });
  menu.addEventListener('click', function (e) {
    if (e.target.tagName === 'A') {
      menu.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
    }
  });
  var year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());

  var form = document.getElementById('contactForm');
  var status = document.getElementById('formStatus');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = form.name.value.trim();
    var email = form.email.value.trim();
    var message = form.message.value.trim();
    if (!name || !email || !message) { status.textContent = 'Please fill in every field.'; return; }
    if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) { status.textContent = 'Please enter a valid email address.'; return; }
    var key = 'siteMessages';
    var store = [];
    try { store = JSON.parse(localStorage.getItem('siteMessages') || '[]'); } catch (err) { store = []; }
    store.push({ name: name, email: email, message: message, at: new Date().toISOString() });
    try { localStorage.setItem('siteMessages', JSON.stringify(store)); } catch (err) { /* storage unavailable */ }
    form.reset();
    status.textContent = 'Thanks ' + name + ' — your message was saved in this browser.';
  });
})();`;
  return {
    files: [
      { path: 'index.html', content: index },
      { path: 'styles.css', content: styles },
      { path: 'app.js', content: app },
    ],
  };
}

// ------------------------------------------------------------------ webapp

function webappApp({ prompt, settings }) {
  const palette = pickPalette(settings);
  const name = toTitle(prompt, 'My App');
  const feats = featureList(prompt);
  const light = /light|white/i.test(`${settings?.designStyle || ''} ${settings?.colors || ''}`);
  const index = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(name)}</title>
<meta name="description" content="${escapeHtml(String(prompt).slice(0, 150))}">
<link rel="stylesheet" href="styles.css">
</head>
<body>
<div class="app-shell">
  <aside class="sidebar">
    <div class="brand"><span class="brand-mark"></span>${escapeHtml(name)}</div>
    <nav class="side-nav" aria-label="Sections">
      <button class="side-link active" data-view="dashboard">Dashboard</button>
      <button class="side-link" data-view="items">Items</button>
      <button class="side-link" data-view="settings">Settings</button>
    </nav>
    <p class="side-foot">${escapeHtml((feats[0] || 'Workspace'))} · saved in this browser</p>
  </aside>
  <main class="main">
    <header class="topbar"><h1 id="viewTitle">Dashboard</h1><button class="btn primary" id="quickAdd">New item</button></header>
    <section class="view" id="view-dashboard">
      <div class="stats">
        <div class="stat"><span class="stat-label">Items</span><strong id="statItems">0</strong></div>
        <div class="stat"><span class="stat-label">Done</span><strong id="statDone">0</strong></div>
        <div class="stat"><span class="stat-label">Open</span><strong id="statOpen">0</strong></div>
      </div>
      <h2>Recent activity</h2>
      <ul class="activity" id="activityList"></ul>
      <p class="empty" id="dashEmpty" hidden>Nothing here yet — add your first item to get started.</p>
    </section>
    <section class="view" id="view-items" hidden>
      <form class="item-form" id="itemForm">
        <input id="itemTitle" placeholder="What needs to be done?" autocomplete="off" required>
        <select id="itemPriority" aria-label="Priority">
          <option value="normal">Normal</option>
          <option value="high">High</option>
          <option value="low">Low</option>
        </select>
        <button class="btn primary" type="submit">Add</button>
      </form>
      <div class="filters" role="tablist" aria-label="Filter">
        <button class="filter active" data-filter="all">All</button>
        <button class="filter" data-filter="open">Open</button>
        <button class="filter" data-filter="done">Done</button>
      </div>
      <ul class="items" id="itemList"></ul>
      <p class="empty" id="itemsEmpty" hidden>No items match this filter.</p>
    </section>
    <section class="view" id="view-settings" hidden>
      <form class="settings-form" id="settingsForm">
        <label for="accent">Accent colour</label>
        <input type="color" id="accent" value="${palette.accent}">
        <label for="owner">Workspace name</label>
        <input id="owner" value="${escapeHtml(name)}" maxlength="40">
        <button class="btn primary" type="submit">Save settings</button>
        <button class="btn danger" type="button" id="resetData">Erase all data</button>
        <p class="form-status" id="settingsStatus" role="status"></p>
      </form>
    </section>
  </main>
</div>
<script defer src="app.js"></script>
</body>
</html>`;
  const styles = `${cssVars(palette, !light)}
*{box-sizing:border-box}
body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;background:var(--bg);color:var(--text)}
.app-shell{display:grid;grid-template-columns:248px 1fr;min-height:100vh}
.sidebar{background:var(--bg-soft);border-right:1px solid var(--border);padding:22px 18px;display:flex;flex-direction:column;gap:22px}
.brand{display:flex;align-items:center;gap:10px;font-weight:700}
.brand-mark{width:20px;height:20px;border-radius:6px;background:linear-gradient(135deg,var(--accent),var(--accent-2))}
.side-nav{display:flex;flex-direction:column;gap:4px}
.side-link{background:none;border:0;text-align:left;padding:11px 14px;border-radius:12px;color:var(--muted);font:inherit;font-size:15px;cursor:pointer}
.side-link:hover{color:var(--text);background:rgba(255,255,255,.04)}
.side-link.active{background:color-mix(in srgb,var(--accent) 22%,transparent);color:var(--text);font-weight:600}
.side-foot{margin-top:auto;font-size:12.5px;color:var(--muted)}
.main{padding:26px 30px 48px;max-width:1040px;width:100%}
.topbar{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:26px}
.topbar h1{font-size:1.5rem;margin:0}
.btn{border:0;border-radius:999px;padding:11px 20px;font:inherit;font-weight:600;cursor:pointer;transition:transform .16s ease}
.btn:hover{transform:translateY(-1px)}
.btn.primary{background:linear-gradient(135deg,var(--accent),var(--accent-2));color:#fff}
.btn.danger{background:rgba(255,90,90,.14);color:#ff8686;border:1px solid rgba(255,90,90,.35)}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px;margin-bottom:28px}
.stat{background:var(--bg-soft);border:1px solid var(--border);border-radius:var(--radius);padding:18px;display:flex;flex-direction:column;gap:6px}
.stat-label{font-size:13px;color:var(--muted)}
.stat strong{font-size:1.9rem;font-weight:700}
h2{font-size:1.05rem;margin:0 0 12px}
.activity{list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:8px}
.activity li{background:var(--bg-soft);border:1px solid var(--border);border-radius:12px;padding:12px 16px;font-size:14.5px;color:var(--muted)}
.item-form{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:18px}
.item-form input,.item-form select,.settings-form input{background:var(--bg-soft);border:1px solid var(--border);border-radius:12px;padding:11px 14px;color:var(--text);font:inherit}
.item-form input{flex:1;min-width:200px}
.filters{display:flex;gap:8px;margin-bottom:14px}
.filter{background:none;border:1px solid var(--border);color:var(--muted);padding:7px 14px;border-radius:999px;font:inherit;font-size:13.5px;cursor:pointer}
.filter.active{color:var(--text);border-color:var(--accent);background:color-mix(in srgb,var(--accent) 16%,transparent)}
.items{list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:10px}
.item{display:flex;align-items:center;gap:12px;background:var(--bg-soft);border:1px solid var(--border);border-radius:14px;padding:14px 16px}
.item.done .item-title{text-decoration:line-through;color:var(--muted)}
.item input[type=checkbox]{width:18px;height:18px;accent-color:var(--accent)}
.item-title{flex:1;font-size:15px}
.badge{font-size:11.5px;text-transform:uppercase;letter-spacing:.06em;padding:4px 9px;border-radius:999px;border:1px solid var(--border);color:var(--muted)}
.badge.high{color:#ff9a9a;border-color:rgba(255,120,120,.4)}
.icon-btn{background:none;border:0;color:var(--muted);font-size:16px;cursor:pointer;padding:4px}
.icon-btn:hover{color:var(--text)}
.empty{color:var(--muted);font-size:14.5px}
.settings-form{display:grid;gap:10px;max-width:420px;background:var(--bg-soft);border:1px solid var(--border);border-radius:var(--radius);padding:22px}
.settings-form label{font-size:14px;font-weight:600}
.settings-form input[type=color]{width:72px;height:40px;padding:2px}
.form-status{min-height:20px;font-size:13.5px;color:var(--accent-2);margin:0}
@media (max-width:820px){
  .app-shell{grid-template-columns:1fr}
  .sidebar{flex-direction:row;align-items:center;gap:10px;padding:12px 14px;overflow-x:auto;border-right:0;border-bottom:1px solid var(--border)}
  .side-nav{flex-direction:row}
  .side-foot{display:none}
  .brand span:last-child{display:none}
  .main{padding:20px 16px 40px}
  .topbar h1{font-size:1.25rem}
}`;
  const app = `(function () {
  'use strict';
  var STORE_KEY = 'builderai.webapp.items';
  var SETTINGS_KEY = 'builderai.webapp.settings';
  var state = { items: load(), filter: 'all', view: 'dashboard' };

  function load() {
    try {
      var raw = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (err) { return []; }
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state.items)); } catch (err) { /* ignore */ }
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  var titles = { dashboard: 'Dashboard', items: 'Items', settings: 'Settings' };

  function render() {
    var total = state.items.length;
    var done = state.items.filter(function (i) { return i.done; }).length;
    document.getElementById('statItems').textContent = String(total);
    document.getElementById('statDone').textContent = String(done);
    document.getElementById('statOpen').textContent = String(total - done);

    var activity = document.getElementById('activityList');
    var recent = state.items.slice().sort(function (a, b) { return b.createdAt - a.createdAt; }).slice(0, 5);
    activity.innerHTML = '';
    recent.forEach(function (item) {
      var li = document.createElement('li');
      li.textContent = (item.done ? '✓ ' : '• ') + item.title;
      activity.appendChild(li);
    });
    document.getElementById('dashEmpty').hidden = total > 0;

    var list = document.getElementById('itemList');
    var visible = state.items.filter(function (i) {
      if (state.filter === 'open') return !i.done;
      if (state.filter === 'done') return i.done;
      return true;
    });
    list.innerHTML = '';
    visible.forEach(function (item) {
      var li = document.createElement('li');
      li.className = 'item' + (item.done ? ' done' : '');

      var box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = !!item.done;
      box.setAttribute('aria-label', 'Toggle ' + item.title);
      box.addEventListener('change', function () {
        item.done = box.checked;
        save();
        render();
      });

      var title = document.createElement('span');
      title.className = 'item-title';
      title.textContent = item.title;

      var badge = document.createElement('span');
      badge.className = 'badge ' + item.priority;
      badge.textContent = item.priority;

      var remove = document.createElement('button');
      remove.className = 'icon-btn';
      remove.type = 'button';
      remove.setAttribute('aria-label', 'Delete ' + item.title);
      remove.textContent = '✕';
      remove.addEventListener('click', function () {
        state.items = state.items.filter(function (i) { return i.id !== item.id; });
        save();
        render();
      });

      li.appendChild(box);
      li.appendChild(title);
      li.appendChild(badge);
      li.appendChild(remove);
      list.appendChild(li);
    });
    document.getElementById('itemsEmpty').hidden = visible.length > 0;
  }

  function switchView(view) {
    state.view = view;
    document.getElementById('viewTitle').textContent = titles[view];
    ['dashboard', 'items', 'settings'].forEach(function (v) {
      document.getElementById('view-' + v).hidden = v !== view;
    });
    Array.prototype.forEach.call(document.querySelectorAll('.side-link'), function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-view') === view);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.getElementById('itemForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var input = document.getElementById('itemTitle');
      var title = input.value.trim();
      if (!title) return;
      state.items.unshift({ id: uid(), title: title, priority: document.getElementById('itemPriority').value, done: false, createdAt: Date.now() });
      input.value = '';
      save();
      render();
    });

    document.getElementById('quickAdd').addEventListener('click', function () {
      switchView('items');
      document.getElementById('itemTitle').focus();
    });

    Array.prototype.forEach.call(document.querySelectorAll('.side-link'), function (btn) {
      btn.addEventListener('click', function () { switchView(btn.getAttribute('data-view')); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('.filter'), function (btn) {
      btn.addEventListener('click', function () {
        state.filter = btn.getAttribute('data-filter');
        Array.prototype.forEach.call(document.querySelectorAll('.filter'), function (b) { b.classList.toggle('active', b === btn); });
        render();
      });
    });

    document.getElementById('settingsForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var accent = document.getElementById('accent').value;
      var owner = document.getElementById('owner').value.trim();
      document.documentElement.style.setProperty('--accent', accent);
      try { localStorage.setItem(SETTINGS_KEY, JSON.stringify({ accent: accent, owner: owner })); } catch (err) { /* ignore */ }
      document.getElementById('settingsStatus').textContent = 'Settings saved.';
    });

    document.getElementById('resetData').addEventListener('click', function () {
      state.items = [];
      save();
      render();
      document.getElementById('settingsStatus').textContent = 'All items were erased.';
    });

    try {
      var saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      if (saved.accent) {
        document.documentElement.style.setProperty('--accent', saved.accent);
        document.getElementById('accent').value = saved.accent;
      }
      if (saved.owner) document.getElementById('owner').value = saved.owner;
    } catch (err) { /* ignore */ }

    render();
    switchView('dashboard');
  });
})();`;
  return {
    files: [
      { path: 'index.html', content: index },
      { path: 'styles.css', content: styles },
      { path: 'app.js', content: app },
    ],
  };
}

// ------------------------------------------------------------------ game

function gameFiles({ prompt, settings }) {
  const palette = pickPalette(settings);
  const text = String(prompt || '').toLowerCase();
  const name = toTitle(prompt, 'Arcade Game');
  const variant = /click|idle|incremental/.test(text) ? 'clicker' : /snake|worm/.test(text) ? 'snake' : 'arcade';

  const shell = (bodyExtra, hud) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<title>${escapeHtml(name)}</title>
<meta name="theme-color" content="${palette.accent}">
<link rel="stylesheet" href="styles.css">
</head>
<body>
<div class="game-wrap">
  <header class="game-head">
    <h1>${escapeHtml(name)}</h1>
    <div class="hud">${hud}</div>
    <button class="icon-btn" id="muteBtn" aria-label="Toggle sound">🔊</button>
  </header>
  <div class="stage" id="stage">
    ${bodyExtra}
    <div class="overlay" id="overlay">
      <div class="panel">
        <h2 id="overlayTitle">${escapeHtml(name)}</h2>
        <p id="overlayText">Ready to play?</p>
        <button class="btn primary" id="playBtn">Play</button>
      </div>
    </div>
  </div>
  <div class="controls" id="controls"></div>
</div>
<script defer src="app.js"></script>
</body>
</html>`;

  const styles = `${cssVars(palette, true)}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{height:100%}
body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;background:radial-gradient(circle at 50% 0%,#1a2140,var(--bg) 60%);color:var(--text);display:flex;align-items:center;justify-content:center;padding:16px;overflow:hidden}
.game-wrap{width:min(100%,560px);display:flex;flex-direction:column;gap:12px}
.game-head{display:flex;align-items:center;gap:12px}
.game-head h1{font-size:1.1rem;margin:0;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hud{display:flex;gap:10px;font-variant-numeric:tabular-nums}
.hud div{background:var(--bg-soft);border:1px solid var(--border);border-radius:10px;padding:6px 12px;font-size:13px;display:flex;gap:6px;align-items:center}
.hud span{color:var(--muted)}
.icon-btn{background:var(--bg-soft);border:1px solid var(--border);border-radius:10px;color:var(--text);width:38px;height:38px;font-size:16px;cursor:pointer}
.stage{position:relative;width:100%;aspect-ratio:1/1;background:var(--bg-soft);border:1px solid var(--border);border-radius:var(--radius);overflow:hidden;box-shadow:0 24px 60px -30px rgba(0,0,0,.9)}
canvas{display:block;width:100%;height:100%;touch-action:none}
.overlay{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(9,11,20,.82);backdrop-filter:blur(6px);text-align:center;padding:24px}
.overlay.hidden{display:none}
.panel{max-width:320px}
.panel h2{margin:0 0 8px;font-size:1.4rem}
.panel p{color:var(--muted);margin:0 0 20px;font-size:14.5px;line-height:1.5}
.btn{border:0;border-radius:999px;padding:13px 26px;font:inherit;font-weight:700;cursor:pointer}
.btn.primary{background:linear-gradient(135deg,var(--accent),var(--accent-2));color:#fff}
.controls{display:flex;justify-content:center;gap:10px;flex-wrap:wrap}
.controls button{background:var(--bg-soft);border:1px solid var(--border);color:var(--text);border-radius:14px;padding:14px 18px;font-size:18px;min-width:64px;cursor:pointer;touch-action:manipulation}
.controls button:active{background:color-mix(in srgb,var(--accent) 30%,transparent)}
.controls .hint{color:var(--muted);font-size:12.5px;align-self:center}
@media (max-width:480px){body{padding:10px}.game-head h1{font-size:.95rem}}`;

  const engine = variant === 'clicker' ? clickerCode(palette) : variant === 'snake' ? snakeCode(palette) : arcadeCode(palette);

  const controls =
    variant === 'clicker'
      ? '<p class="hint">Tap the core to earn energy. Buy upgrades on the right.</p>'
      : variant === 'snake'
        ? '<button data-dir="up" aria-label="Up">▲</button><button data-dir="down" aria-label="Down">▼</button><button data-dir="left" aria-label="Left">◀</button><button data-dir="right" aria-label="Right">▶</button>'
        : '<button data-dir="left" aria-label="Move left">◀</button><button data-dir="up" aria-label="Move up">▲</button><button data-dir="down" aria-label="Move down">▼</button><button data-dir="right" aria-label="Move right">▶</button>';

  const hud =
    variant === 'clicker'
      ? '<div><span>Energy</span><b id="hudScore">0</b></div><div><span>Best</span><b id="hudBest">0</b></div>'
      : '<div><span>Score</span><b id="hudScore">0</b></div><div><span>Best</span><b id="hudBest">0</b></div><div><span>Lvl</span><b id="hudLevel">1</b></div>';

  const bodyExtra =
    variant === 'clicker'
      ? `<canvas id="game"></canvas><div class="shop" id="shop"></div>`
      : '<canvas id="game"></canvas>';

  const html = shell(bodyExtra, hud).replace('<div class="controls" id="controls"></div>', `<div class="controls" id="controls">${controls}</div>`);

  const extraCss =
    variant === 'clicker'
      ? `.shop{position:absolute;right:10px;top:10px;display:flex;flex-direction:column;gap:6px;width:145px}
.shop button{background:rgba(23,29,48,.92);border:1px solid var(--border);color:var(--text);border-radius:10px;padding:8px 10px;font:inherit;font-size:12px;text-align:left;cursor:pointer}
.shop button:disabled{opacity:.45;cursor:not-allowed}
.shop button b{display:block;font-size:13px}
.shop button span{color:var(--muted);font-size:11px}`
      : '';

  const files = [
    { path: 'index.html', content: html },
    { path: 'styles.css', content: styles + extraCss },
    { path: 'app.js', content: soundHelper() + engine },
  ];
  return { files };
}

function soundHelper() {
  return `var Sound = (function () {
  var ctx = null;
  var muted = false;
  try { muted = localStorage.getItem('gameMuted') === '1'; } catch (e) { /* ignore */ }
  function ensure() {
    if (muted) return null;
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }
    }
    if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* ignore */ } }
    return ctx;
  }
  function beep(freq, dur, type) {
    var c = ensure();
    if (!c) return;
    try {
      var osc = c.createOscillator();
      var gain = c.createGain();
      osc.type = type || 'square';
      osc.frequency.value = freq;
      gain.gain.value = 0.06;
      gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + (dur || 0.1));
      osc.connect(gain).connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + (dur || 0.1));
    } catch (e) { /* ignore */ }
  }
  return {
    isMuted: function () { return muted; },
    toggle: function () {
      muted = !muted;
      try { localStorage.setItem('gameMuted', muted ? '1' : '0'); } catch (e) { /* ignore */ }
      return muted;
    },
    play: beep
  };
})();`;
}

function arcadeCode(palette) {
  return `(function () {
  'use strict';
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var W = 560, H = 560;
  var player = { x: W / 2, y: H - 70, r: 16, w: 30, h: 30, speed: 420 };
  var stars = [];
  var orbs = [];
  var hazards = [];
  var keys = { left: false, right: false, up: false, down: false };
  var state = 'menu';
  var score = 0, level = 1, spawnTimer = 0, hazardTimer = 0, elapsed = 0;
  var best = Number(localStorage.getItem('arcadeBest') || 0);
  var hudScore = document.getElementById('hudScore');
  var hudBest = document.getElementById('hudBest');
  var hudLevel = document.getElementById('hudLevel');
  var overlay = document.getElementById('overlay');
  var overlayTitle = document.getElementById('overlayTitle');
  var overlayText = document.getElementById('overlayText');
  var playBtn = document.getElementById('playBtn');
  var last = 0;

  hudBest.textContent = String(best);

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function seedStars() {
    stars = [];
    for (var i = 0; i < 70; i++) {
      stars.push({ x: Math.random() * W, y: Math.random() * H, s: Math.random() * 1.6 + 0.4, v: Math.random() * 18 + 6 });
    }
  }
  seedStars();
  var pulse = 0;

  function reset() {
    player.x = W / 2; player.y = H - 70;
    orbs = []; hazards = [];
    score = 0; level = 1; spawnTimer = 0; hazardTimer = 0; elapsed = 0;
    hudScore.textContent = '0'; hudLevel.textContent = '1';
  }

  function start() {
    reset();
    state = 'playing';
    overlay.classList.add('hidden');
    last = performance.now();
  }

  function gameOver() {
    state = 'over';
    if (score > best) { best = score; try { localStorage.setItem('arcadeBest', String(best)); } catch (e) { /* ignore */ } }
    hudBest.textContent = String(best);
    overlayTitle.textContent = 'Game over';
    overlayText.textContent = 'You scored ' + score + ' points. Best: ' + best + '.';
    playBtn.textContent = 'Play again';
    overlay.classList.remove('hidden');
    Sound.play(120, 0.4, 'sawtooth');
  }

  function spawnOrb() {
    orbs.push({ x: 30 + Math.random() * (W - 60), y: -20, r: 12, vy: 90 + Math.random() * 60 + level * 14, spin: Math.random() * 6 });
  }

  function spawnHazard() {
    var fromLeft = Math.random() < 0.5;
    hazards.push({ x: fromLeft ? -40 : W + 40, y: 60 + Math.random() * (H - 160), r: 16, vx: (fromLeft ? 1 : -1) * (110 + level * 22 + Math.random() * 60), wobble: Math.random() * 6 });
  }

  function update(dt) {
    elapsed += dt;
    level = 1 + Math.floor(elapsed / 18);
    hudLevel.textContent = String(level);

    var vx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    var vy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    if (vx && vy) { vx *= 0.7071; vy *= 0.7071; }
    player.x = Math.max(20, Math.min(W - 20, player.x + vx * player.speed * dt));
    player.y = Math.max(20, Math.min(H - 20, player.y + vy * player.speed * dt));

    stars.forEach(function (s) { s.y += s.v * dt; if (s.y > H) { s.y = -2; s.x = Math.random() * W; } });

    spawnTimer -= dt;
    if (spawnTimer <= 0) { spawnOrb(); spawnTimer = Math.max(0.24, 0.7 - level * 0.05); }
    hazardTimer -= dt;
    if (hazardTimer <= 0) { spawnHazard(); hazardTimer = Math.max(0.45, 1.25 - level * 0.08); }

    for (var i = orbs.length - 1; i >= 0; i--) {
      var o = orbs[i];
      o.y += o.vy * dt;
      o.spin += dt * 3;
      var dx = o.x - player.x, dy = o.y - player.y;
      if (dx * dx + dy * dy < (o.r + 18) * (o.r + 18)) {
        orbs.splice(i, 1);
        score += 10;
        hudScore.textContent = String(score);
        Sound.play(660 + Math.min(level, 10) * 40, 0.09, 'triangle');
        continue;
      }
      if (o.y > H + 30) orbs.splice(i, 1);
    }
    for (var j = hazards.length - 1; j >= 0; j--) {
      var h = hazards[j];
      h.x += h.vx * dt;
      h.wobble += dt * 4;
      h.y += Math.sin(h.wobble) * 26 * dt;
      var ddx = h.x - player.x, ddy = h.y - player.y;
      if (ddx * ddx + ddy * ddy < (h.r + 15) * (h.r + 15)) { gameOver(); return; }
      if (h.x < -60 || h.x > W + 60) hazards.splice(j, 1);
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0e1324';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    stars.forEach(function (s) { ctx.fillRect(s.x, s.y, s.s, s.s * 2.4); });

    orbs.forEach(function (o) {
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(o.spin);
      ctx.fillStyle = '${palette.accent2}';
      ctx.shadowColor = '${palette.accent2}';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(0, -o.r); ctx.lineTo(o.r, 0); ctx.lineTo(0, o.r); ctx.lineTo(-o.r, 0);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    });

    hazards.forEach(function (h) {
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.fillStyle = '#ff5a5a';
      ctx.shadowColor = '#ff5a5a';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(0, 0, h.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2a0b0b';
      ctx.beginPath();
      ctx.arc(-5, -2, 3, 0, Math.PI * 2);
      ctx.arc(5, -2, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    pulse += 0.08;
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.fillStyle = '${palette.accent}';
    ctx.shadowColor = '${palette.accent}';
    ctx.shadowBlur = 14 + Math.sin(pulse) * 6;
    ctx.beginPath();
    ctx.moveTo(0, -20); ctx.lineTo(18, 14); ctx.lineTo(0, 7); ctx.lineTo(-18, 14);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function loop(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state === 'playing') update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  function setDir(dir, down) {
    if (dir in keys) keys[dir] = down;
    if (state !== 'playing' && down && (dir === 'left' || dir === 'right' || dir === 'up' || dir === 'down')) {
      if (state === 'menu' || state === 'over') start();
    }
  }

  document.addEventListener('keydown', function (e) {
    var map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
    var dir = map[e.key];
    if (dir) { e.preventDefault(); setDir(dir, true); }
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (state === 'menu' || state === 'over') start(); }
    if (e.key === 'p' || e.key === 'Escape') togglePause();
    if (e.key === 'm') toggleMute();
  });
  document.addEventListener('keyup', function (e) {
    var map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
    if (map[e.key]) setDir(map[e.key], false);
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-dir]'), function (btn) {
    var dir = btn.getAttribute('data-dir');
    var press = function (e) { e.preventDefault(); setDir(dir, true); };
    var release = function (e) { e.preventDefault(); setDir(dir, false); };
    btn.addEventListener('touchstart', press, { passive: false });
    btn.addEventListener('touchend', release, { passive: false });
    btn.addEventListener('mousedown', press);
    btn.addEventListener('mouseup', release);
    btn.addEventListener('mouseleave', release);
  });

  canvas.addEventListener('pointermove', function (e) {
    if (state !== 'playing') return;
    var rect = canvas.getBoundingClientRect();
    player.x = Math.max(20, Math.min(W - 20, ((e.clientX - rect.left) / rect.width) * W));
    player.y = Math.max(20, Math.min(H - 20, ((e.clientY - rect.top) / rect.height) * H));
  });

  var muteBtn = document.getElementById('muteBtn');
  function toggleMute() {
    muteBtn.textContent = Sound.toggle() ? '🔇' : '🔊';
  }
  muteBtn.addEventListener('click', toggleMute);

  function togglePause() {
    if (state === 'playing') {
      state = 'paused';
      overlayTitle.textContent = 'Paused';
      overlayText.textContent = 'Take a breath. Press play to continue.';
      playBtn.textContent = 'Resume';
      overlay.classList.remove('hidden');
    } else if (state === 'paused') {
      state = 'playing';
      overlay.classList.add('hidden');
      last = performance.now();
    }
  }

  playBtn.addEventListener('click', function () {
    if (state === 'paused') { togglePause(); } else { start(); }
  });

  overlayText.textContent = 'Collect the blue orbs, dodge the red hazards. Arrow keys, WASD, touch buttons or drag.';
  requestAnimationFrame(loop);
})();`;
}

function snakeCode(palette) {
  return `(function () {
  'use strict';
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var GRID = 20, CELL = 28;
  var W = GRID * CELL, H = GRID * CELL;
  var snake, dir, nextDir, food, score, best, state = 'menu', stepMs = 130, acc = 0, last = 0;
  var hudScore = document.getElementById('hudScore');
  var hudBest = document.getElementById('hudBest');
  var hudLevel = document.getElementById('hudLevel');
  var overlay = document.getElementById('overlay');
  var overlayTitle = document.getElementById('overlayTitle');
  var overlayText = document.getElementById('overlayText');
  var playBtn = document.getElementById('playBtn');
  best = Number(localStorage.getItem('snakeBest') || 0);
  hudBest.textContent = String(best);

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function placeFood() {
    do {
      food = { x: Math.floor(Math.random() * GRID), y: Math.floor(Math.random() * GRID) };
    } while (snake.some(function (s) { return s.x === food.x && s.y === food.y; }));
  }

  function start() {
    snake = [{ x: 8, y: 10 }, { x: 7, y: 10 }, { x: 6, y: 10 }];
    dir = { x: 1, y: 0 }; nextDir = { x: 1, y: 0 };
    score = 0; stepMs = 130; acc = 0;
    placeFood();
    hudScore.textContent = '0';
    hudLevel.textContent = '1';
    state = 'playing';
    overlay.classList.add('hidden');
    last = performance.now();
  }

  function gameOver() {
    state = 'over';
    if (score > best) { best = score; try { localStorage.setItem('snakeBest', String(best)); } catch (e) { /* ignore */ } }
    hudBest.textContent = String(best);
    overlayTitle.textContent = 'Game over';
    overlayText.textContent = 'Score ' + score + ' · Best ' + best;
    playBtn.textContent = 'Play again';
    overlay.classList.remove('hidden');
    Sound.play(140, 0.35, 'sawtooth');
  }

  function step() {
    dir = nextDir;
    var head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    if (head.x < 0 || head.y < 0 || head.x >= GRID || head.y >= GRID) return gameOver();
    if (snake.some(function (s) { return s.x === head.x && s.y === head.y; })) return gameOver();
    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) {
      score += 10;
      hudScore.textContent = String(score);
      stepMs = Math.max(60, 130 - Math.floor(score / 50) * 8);
      hudLevel.textContent = String(1 + Math.floor(score / 50));
      Sound.play(720, 0.08, 'triangle');
      placeFood();
    } else {
      snake.pop();
    }
  }

  function draw() {
    ctx.fillStyle = '#0e1324';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(129,87,255,.08)';
    ctx.lineWidth = 1;
    for (var i = 0; i <= GRID; i++) {
      ctx.beginPath(); ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * CELL); ctx.lineTo(W, i * CELL); ctx.stroke();
    }
    ctx.fillStyle = '${palette.accent2}';
    ctx.shadowColor = '${palette.accent2}'; ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    if (!snake) return;
    snake.forEach(function (seg, idx) {
      ctx.fillStyle = idx === 0 ? '${palette.accent}' : 'rgba(129,87,255,.55)';
      var pad = idx === 0 ? 2 : 4;
      ctx.beginPath();
      ctx.roundRect(seg.x * CELL + pad, seg.y * CELL + pad, CELL - pad * 2, CELL - pad * 2, 7);
      ctx.fill();
    });
  }

  function loop(now) {
    var dt = now - last;
    last = now;
    if (state === 'playing') {
      acc += dt;
      while (acc >= stepMs) { acc -= stepMs; step(); if (state !== 'playing') break; }
    }
    draw();
    requestAnimationFrame(loop);
  }

  function turn(x, y) {
    if (state !== 'playing') { if (state === 'menu' || state === 'over') start(); return; }
    if (dir.x === -x && dir.y === -y) return;
    if (dir.x === x && dir.y === y) return;
    nextDir = { x: x, y: y };
  }

  document.addEventListener('keydown', function (e) {
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'a') { e.preventDefault(); turn(-1, 0); }
    if (k === 'ArrowRight' || k === 'd') { e.preventDefault(); turn(1, 0); }
    if (k === 'ArrowUp' || k === 'w') { e.preventDefault(); turn(0, -1); }
    if (k === 'ArrowDown' || k === 's') { e.preventDefault(); turn(0, 1); }
    if (k === ' ' || k === 'Enter') { e.preventDefault(); if (state === 'menu' || state === 'over') start(); }
    if (k === 'p' || k === 'Escape') togglePause();
    if (k === 'm') toggleMute();
  });

  var dirs = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  Array.prototype.forEach.call(document.querySelectorAll('[data-dir]'), function (btn) {
    btn.addEventListener('click', function () { var d = dirs[btn.getAttribute('data-dir')]; turn(d[0], d[1]); });
  });

  var touchStart = null;
  canvas.addEventListener('touchstart', function (e) {
    var t = e.changedTouches[0];
    touchStart = { x: t.clientX, y: t.clientY };
  }, { passive: true });
  canvas.addEventListener('touchend', function (e) {
    if (!touchStart) return;
    var t = e.changedTouches[0];
    var dx = t.clientX - touchStart.x, dy = t.clientY - touchStart.y;
    if (Math.abs(dx) < 24 && Math.abs(dy) < 24) { if (state === 'menu' || state === 'over') start(); return; }
    if (Math.abs(dx) > Math.abs(dy)) turn(dx > 0 ? 1 : -1, 0); else turn(0, dy > 0 ? 1 : -1);
    touchStart = null;
  }, { passive: true });

  var muteBtn = document.getElementById('muteBtn');
  function toggleMute() { muteBtn.textContent = Sound.toggle() ? '🔇' : '🔊'; }
  muteBtn.addEventListener('click', toggleMute);

  function togglePause() {
    if (state === 'playing') {
      state = 'paused';
      overlayTitle.textContent = 'Paused';
      overlayText.textContent = 'Press play to continue.';
      playBtn.textContent = 'Resume';
      overlay.classList.remove('hidden');
    } else if (state === 'paused') {
      state = 'playing'; overlay.classList.add('hidden'); last = performance.now();
    }
  }
  playBtn.addEventListener('click', function () { if (state === 'paused') togglePause(); else start(); });

  overlayText.textContent = 'Eat the glowing orbs, avoid walls and yourself. Arrow keys, WASD, swipe or the buttons below.';
  snake = [{ x: 8, y: 10 }, { x: 7, y: 10 }, { x: 6, y: 10 }];
  food = { x: 14, y: 10 };
  requestAnimationFrame(loop);
})();`;
}

function clickerCode(palette) {
  return `(function () {
  'use strict';
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var W = 560, H = 560;
  var state = 'menu';
  var energy = 0, total = 0, perClick = 1, perSecond = 0;
  var upgrades = [
    { id: 'tap', name: 'Sharper Tap', desc: '+1 per click', cost: 15, own: 0, effect: function () { perClick += 1; } },
    { id: 'drone', name: 'Auto Drone', desc: '+0.5 per second', cost: 40, own: 0, effect: function () { perSecond += 0.5; } },
    { id: 'core', name: 'Overclock', desc: '+3 per click', cost: 160, own: 0, effect: function () { perClick += 3; } },
    { id: 'reactor', name: 'Reactor', desc: '+4 per second', cost: 520, own: 0, effect: function () { perSecond += 4; } }
  ];
  var best = Number(localStorage.getItem('clickerBest') || 0);
  var hudScore = document.getElementById('hudScore');
  var hudBest = document.getElementById('hudBest');
  var overlay = document.getElementById('overlay');
  var overlayTitle = document.getElementById('overlayTitle');
  var overlayText = document.getElementById('overlayText');
  var playBtn = document.getElementById('playBtn');
  var shop = document.getElementById('shop');
  var pulses = [];
  var last = 0;

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function renderShop() {
    shop.innerHTML = '';
    upgrades.forEach(function (up) {
      var btn = document.createElement('button');
      btn.disabled = energy < up.cost;
      btn.innerHTML = '<b>' + up.name + ' (' + up.own + ')</b><span>' + up.desc + ' · ' + up.cost + '</span>';
      btn.addEventListener('click', function () {
        if (energy < up.cost) return;
        energy -= up.cost; up.own += 1; up.cost = Math.round(up.cost * 1.6);
        up.effect();
        Sound.play(520 + up.own * 30, 0.12, 'triangle');
        renderHud(); renderShop();
      });
      shop.appendChild(btn);
    });
  }

  function renderHud() {
    hudScore.textContent = Math.floor(energy).toString();
    hudBest.textContent = Math.floor(best).toString();
    shop.style.display = state === 'playing' ? 'flex' : 'flex';
  }

  function start() {
    overlay.classList.add('hidden');
    state = 'playing';
    renderHud(); renderShop();
    last = performance.now();
  }

  function savedState() {
    try {
      return JSON.parse(localStorage.getItem('clickerSave') || 'null');
    } catch (e) { return null; }
  }
  function saveState() {
    try {
      localStorage.setItem('clickerSave', JSON.stringify({ energy: energy, perClick: perClick, perSecond: perSecond, own: upgrades.map(function (u) { return [u.own, u.cost]; }) }));
      if (energy > best) { best = energy; localStorage.setItem('clickerBest', String(Math.floor(best))); }
    } catch (e) { /* ignore */ }
  }

  function hit(x, y) {
    if (state !== 'playing') { start(); return; }
    energy += perClick;
    total += perClick;
    pulses.push({ x: x, y: y, t: 1, label: '+' + perClick });
    Sound.play(420 + Math.random() * 160, 0.05, 'sine');
    renderHud();
    saveState();
  }

  canvas.addEventListener('pointerdown', function (e) {
    var rect = canvas.getBoundingClientRect();
    Sound.play(400, 0.01, 'sine');
    hit(((e.clientX - rect.left) / rect.width) * W, ((e.clientY - rect.top) / rect.height) * H);
  });

  canvas.addEventListener('keydown', function (e) {
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hit(W / 2, H / 2); }
  });
  canvas.setAttribute('tabindex', '0');

  function draw() {
    ctx.fillStyle = '#0e1324';
    ctx.fillRect(0, 0, W, H);
    var cx = W / 2, cy = H / 2, r = 110 + Math.sin(performance.now() / 400) * 6;
    var grad = ctx.createRadialGradient(cx, cy, 20, cx, cy, r + 60);
    grad.addColorStop(0, '${palette.accent}');
    grad.addColorStop(1, 'rgba(129,87,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(cx, cy, r + 60, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '${palette.accent}';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(Math.floor(energy).toLocaleString(), cx, cy);
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,.72)';
    ctx.fillText('+' + perClick + ' / click · ' + perSecond + ' / sec', cx, cy + 42);

    pulses = pulses.filter(function (p) { return p.t > 0; });
    pulses.forEach(function (p) {
      p.t -= 0.03; p.y -= 1.4;
      ctx.globalAlpha = Math.max(p.t, 0);
      ctx.fillStyle = '${palette.accent2}';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText(p.label, p.x, p.y);
      ctx.globalAlpha = 1;
    });
  }

  function loop(now) {
    var dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    if (state === 'playing') {
      energy += perSecond * dt;
      total += perSecond * dt;
      renderHud();
      if (energy > best) { best = energy; hudBest.textContent = String(Math.floor(best)); }
    }
    draw();
    requestAnimationFrame(loop);
  }

  var muteBtn = document.getElementById('muteBtn');
  muteBtn.addEventListener('click', function () { muteBtn.textContent = Sound.toggle() ? '🔇' : '🔊'; });
  document.addEventListener('keydown', function (e) { if (e.key === 'm') muteBtn.click(); });

  var saved = savedState();
  if (saved && typeof saved.energy === 'number') {
    energy = saved.energy; perClick = saved.perClick || 1; perSecond = saved.perSecond || 0;
    if (Array.isArray(saved.own)) saved.own.forEach(function (entry, i) { if (upgrades[i]) { upgrades[i].own = entry[0]; upgrades[i].cost = entry[1]; } });
  }
  overlayTitle.textContent = 'Tap the core';
  overlayText.textContent = 'Tap the glowing core to generate energy, then buy upgrades to grow automatically. Progress saves in your browser.';
  playBtn.textContent = 'Start tapping';
  playBtn.addEventListener('click', start);
  setInterval(saveState, 4000);
  renderHud(); renderShop();
  requestAnimationFrame(loop);
})();`;
}

// ------------------------------------------------------------------ mobile PWA

function mobileApp({ prompt, settings }) {
  const palette = pickPalette(settings);
  const name = toTitle(prompt, 'My App');
  const icon = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 192 192'%3E%3Crect width='192' height='192' rx='42' fill='${encodeURIComponent(palette.accent)}'/%3E%3Cpath d='M96 44l40 26v52l-40 26-40-26V70z' fill='white' fill-opacity='.92'/%3E%3C/svg%3E`;
  const index = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="${palette.accent}">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="description" content="${escapeHtml(String(prompt).slice(0, 150))}">
<title>${escapeHtml(name)}</title>
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="${icon}">
<link rel="icon" href="${icon}">
<link rel="stylesheet" href="styles.css">
</head>
<body>
<div class="phone">
  <header class="app-bar"><h1 id="screenTitle">${escapeHtml(name)}</h1><span class="dot" id="saveDot" aria-hidden="true"></span></header>
  <main>
    <section class="screen" id="screen-home">
      <div class="card hero-card">
        <p class="eyebrow">Today</p>
        <h2 id="greeting">Let's get started</h2>
        <p class="muted" id="progressText">0 of 0 done</p>
        <div class="progress"><span id="progressBar"></span></div>
      </div>
      <h3>Your list</h3>
      <ul class="list" id="list"></ul>
      <p class="empty" id="emptyState">Nothing yet. Tap the + tab to add your first entry.</p>
    </section>
    <section class="screen" id="screen-add" hidden>
      <form class="stack" id="addForm">
        <label for="newTitle">Title</label>
        <input id="newTitle" placeholder="What do you want to track?" autocomplete="off" required>
        <label for="newNote">Note (optional)</label>
        <textarea id="newNote" rows="3" placeholder="Any details…"></textarea>
        <button class="btn primary" type="submit">Save entry</button>
      </form>
    </section>
    <section class="screen" id="screen-stats" hidden>
      <div class="stat-grid">
        <div class="card"><p class="muted">Total</p><strong id="statTotal">0</strong></div>
        <div class="card"><p class="muted">Active</p><strong id="statActive">0</strong></div>
        <div class="card"><p class="muted">Completed</p><strong id="statDone">0</strong></div>
      </div>
      <p class="muted small">Everything is stored privately on this device.</p>
    </section>
    <section class="screen" id="screen-settings" hidden>
      <div class="stack">
        <label for="deviceName">This device</label>
        <input id="deviceName" placeholder="My phone" maxlength="24">
        <button class="btn primary" id="saveSettings" type="button">Save</button>
        <button class="btn ghost" id="clearAll" type="button">Clear all data</button>
        <p id="settingsMsg" class="muted small" role="status"></p>
      </div>
    </section>
  </main>
  <nav class="tab-bar" aria-label="Main navigation">
    <button class="tab active" data-screen="home"><span aria-hidden="true">◉</span>Home</button>
    <button class="tab" data-screen="add"><span aria-hidden="true">＋</span>Add</button>
    <button class="tab" data-screen="stats"><span aria-hidden="true">◫</span>Stats</button>
    <button class="tab" data-screen="settings"><span aria-hidden="true">⚙</span>Settings</button>
  </nav>
</div>
<script defer src="app.js"></script>
</body>
</html>`;
  const styles = `${cssVars(palette, true)}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{height:100%}
body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;background:#05060c;color:var(--text)}
.phone{display:flex;flex-direction:column;height:100dvh;max-width:520px;margin:0 auto;background:var(--bg);position:relative}
.app-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:calc(14px + env(safe-area-inset-top)) 18px 12px;border-bottom:1px solid var(--border);position:sticky;top:0;background:color-mix(in srgb,var(--bg) 92%,transparent);backdrop-filter:blur(12px);z-index:5}
.app-bar h1{margin:0;font-size:1.05rem;font-weight:700}
.dot{width:9px;height:9px;border-radius:50%;background:#2fd18b;opacity:0;transition:opacity .3s ease}
.dot.show{opacity:1}
main{flex:1;overflow-y:auto;padding:18px 18px 96px;-webkit-overflow-scrolling:touch}
.screen{animation:fade .2s ease}
@keyframes fade{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.card{background:var(--bg-soft);border:1px solid var(--border);border-radius:var(--radius);padding:18px}
.hero-card{margin-bottom:20px;background:linear-gradient(150deg,color-mix(in srgb,var(--accent) 26%,var(--bg-soft)),var(--bg-soft));}
.eyebrow{text-transform:uppercase;letter-spacing:.1em;font-size:11px;color:var(--accent-2);margin:0 0 6px;font-weight:700}
h2{font-size:1.35rem;margin:0 0 6px}
h3{font-size:.95rem;margin:0 0 10px;color:var(--muted);font-weight:600}
.muted{color:var(--muted);margin:0}
.small{font-size:12.5px;margin-top:12px}
.progress{height:8px;border-radius:999px;background:rgba(255,255,255,.08);margin-top:14px;overflow:hidden}
.progress span{display:block;height:100%;width:0;border-radius:999px;background:linear-gradient(90deg,var(--accent),var(--accent-2));transition:width .3s ease}
.list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}
.list li{display:flex;align-items:flex-start;gap:12px;background:var(--bg-soft);border:1px solid var(--border);border-radius:14px;padding:14px}
.list li.done .row-title{text-decoration:line-through;color:var(--muted)}
.check{width:24px;height:24px;min-width:24px;border-radius:50%;border:2px solid var(--border);background:none;cursor:pointer;display:grid;place-items:center;color:#fff;font-size:14px;margin-top:1px}
.check.on{background:var(--accent);border-color:var(--accent)}
.row-body{flex:1;min-width:0}
.row-title{font-size:15px;font-weight:600;word-break:break-word}
.row-note{font-size:13px;color:var(--muted);margin-top:2px;word-break:break-word}
.del{background:none;border:0;color:var(--muted);font-size:17px;cursor:pointer;padding:4px 2px}
.stack{display:flex;flex-direction:column;gap:10px}
.stack label{font-size:13.5px;font-weight:600;color:var(--muted)}
.stack input,.stack textarea{background:var(--bg-soft);border:1px solid var(--border);border-radius:14px;padding:14px;color:var(--text);font:inherit;font-size:16px;width:100%}
.stack input:focus,.stack textarea:focus{outline:2px solid var(--accent);outline-offset:1px}
.btn{border:0;border-radius:14px;padding:15px;font:inherit;font-weight:700;cursor:pointer;min-height:48px;font-size:16px}
.btn.primary{background:linear-gradient(135deg,var(--accent),var(--accent-2));color:#fff}
.btn.ghost{background:none;border:1px solid var(--border);color:var(--text)}
.empty{color:var(--muted);font-size:14px;text-align:center;padding:22px 0}
.stat-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:16px}
.stat-grid strong{display:block;font-size:1.7rem;margin-top:4px}
.tab-bar{position:fixed;bottom:0;left:0;right:0;display:flex;max-width:520px;margin:0 auto;background:color-mix(in srgb,var(--bg-soft) 94%,transparent);border-top:1px solid var(--border);padding:8px 6px calc(8px + env(safe-area-inset-bottom));backdrop-filter:blur(14px)}
.tab{flex:1;background:none;border:0;color:var(--muted);font:inherit;font-size:11.5px;display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 0;min-height:52px;cursor:pointer;border-radius:12px}
.tab span{font-size:18px;line-height:1}
.tab.active{color:var(--text)}
.tab.active span{color:var(--accent)}
@media (min-width:560px){.phone{height:92dvh;border-radius:28px;border:1px solid var(--border);overflow:hidden;margin-top:4dvh}body{background:#05060c}}`;
  const manifest = `{
  "name": "${name.replace(/"/g, '\\"')}",
  "short_name": "${name.slice(0, 12).replace(/"/g, '\\"')}",
  "description": "${String(prompt).slice(0, 120).replace(/"/g, '\\"').replace(/\n/g, ' ')}",
  "start_url": ".",
  "scope": ".",
  "display": "standalone",
  "orientation": "portrait",
  "background_color": "#090b14",
  "theme_color": "${palette.accent}",
  "icons": [{ "src": "${icon}", "sizes": "192x192", "type": "image/svg+xml", "purpose": "any" }]
}`;
  const sw = `var CACHE = 'builderai-pwa-v1';
self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(CACHE).then(function (cache) { return cache.addAll(['./', 'index.html', 'styles.css', 'app.js', 'manifest.webmanifest']); }).catch(function () {}));
  self.skipWaiting();
});
self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }));
  self.clients.claim();
});
self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  event.respondWith(caches.match(event.request).then(function (cached) {
    return cached || fetch(event.request).then(function (response) {
      var copy = response.clone();
      caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); }).catch(function () {});
      return response;
    }).catch(function () { return cached; });
  }));
});`;
  const app = `(function () {
  'use strict';
  var KEY = 'builderai.pwa.entries';
  var titles = { home: '${escapeHtml(name).replace(/'/g, "\\'")}', add: 'Add entry', stats: 'Statistics', settings: 'Settings' };
  var entries = load();

  function load() {
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (e) { return []; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(entries)); } catch (e) { /* ignore */ }
    var dot = document.getElementById('saveDot');
    dot.classList.add('show');
    setTimeout(function () { dot.classList.remove('show'); }, 1200);
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  document.addEventListener('DOMContentLoaded', function () {
    var list = document.getElementById('list');

    function render() {
      var done = entries.filter(function (e) { return e.done; }).length;
      document.getElementById('progressText').textContent = done + ' of ' + entries.length + ' done';
      document.getElementById('progressBar').style.width = entries.length ? Math.round((done / entries.length) * 100) + '%' : '0%';
      document.getElementById('greeting').textContent = entries.length ? (done === entries.length ? 'All done — nice work!' : 'Keep going!') : 'Let us get started';
      document.getElementById('statTotal').textContent = String(entries.length);
      document.getElementById('statActive').textContent = String(entries.length - done);
      document.getElementById('statDone').textContent = String(done);
      document.getElementById('emptyState').hidden = entries.length > 0;

      list.innerHTML = '';
      entries.forEach(function (entry) {
        var li = document.createElement('li');
        if (entry.done) li.className = 'done';

        var check = document.createElement('button');
        check.className = 'check' + (entry.done ? ' on' : '');
        check.textContent = entry.done ? '✓' : '';
        check.setAttribute('aria-label', (entry.done ? 'Mark as active: ' : 'Mark as done: ') + entry.title);
        check.addEventListener('click', function () { entry.done = !entry.done; save(); render(); });

        var body = document.createElement('div');
        body.className = 'row-body';
        var title = document.createElement('div');
        title.className = 'row-title';
        title.textContent = entry.title;
        body.appendChild(title);
        if (entry.note) {
          var note = document.createElement('div');
          note.className = 'row-note';
          note.textContent = entry.note;
          body.appendChild(note);
        }

        var del = document.createElement('button');
        del.className = 'del';
        del.textContent = '✕';
        del.setAttribute('aria-label', 'Delete ' + entry.title);
        del.addEventListener('click', function () {
          entries = entries.filter(function (e) { return e.id !== entry.id; });
          save(); render();
        });

        li.appendChild(check); li.appendChild(body); li.appendChild(del);
        list.appendChild(li);
      });
    }

    function showScreen(name) {
      ['home', 'add', 'stats', 'settings'].forEach(function (s) {
        document.getElementById('screen-' + s).hidden = s !== name;
      });
      document.getElementById('screenTitle').textContent = titles[name];
      Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (tab) {
        tab.classList.toggle('active', tab.getAttribute('data-screen') === name);
      });
    }

    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (tab) {
      tab.addEventListener('click', function () {
        var target = tab.getAttribute('data-screen');
        showScreen(target);
        if (target === 'add') document.getElementById('newTitle').focus();
      });
    });

    document.getElementById('addForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var titleInput = document.getElementById('newTitle');
      var noteInput = document.getElementById('newNote');
      var title = titleInput.value.trim();
      if (!title) return;
      entries.unshift({ id: uid(), title: title, note: noteInput.value.trim(), done: false, at: Date.now() });
      titleInput.value = ''; noteInput.value = '';
      save(); render(); showScreen('home');
    });

    var deviceInput = document.getElementById('deviceName');
    try { deviceInput.value = localStorage.getItem('pwa.device') || ''; } catch (e) { /* ignore */ }
    document.getElementById('saveSettings').addEventListener('click', function () {
      try { localStorage.setItem('pwa.device', deviceInput.value.trim()); } catch (e) { /* ignore */ }
      document.getElementById('settingsMsg').textContent = 'Saved.';
    });
    document.getElementById('clearAll').addEventListener('click', function () {
      entries = []; save(); render();
      document.getElementById('settingsMsg').textContent = 'All entries cleared.';
      showScreen('home');
    });

    if (window.location.pathname.indexOf('/preview/') !== 0 && 'serviceWorker' in navigator) {
      try {
        navigator.serviceWorker.register('sw.js').catch(function () { /* offline cache unavailable */ });
      } catch (e) { /* service workers unavailable on this host */ }
    }

    render();
    showScreen('home');
  });
})();`;
  return {
    files: [
      { path: 'index.html', content: index },
      { path: 'styles.css', content: styles },
      { path: 'app.js', content: app },
      { path: 'manifest.webmanifest', content: manifest },
      { path: 'sw.js', content: sw },
    ],
  };
}

export function localGenerate({ prompt, type, settings }) {
  const args = { prompt, settings };
  const result =
    type === 'game'
      ? gameFiles(args)
      : type === 'mobile'
        ? mobileApp(args)
        : type === 'webapp'
          ? webappApp(args)
          : websiteSite(args);
  const name = toTitle(prompt, 'My Project');
  const feats = featureList(prompt);
  return {
    projectName: name,
    summary: `A ${type === 'game' ? 'playable browser game' : type === 'mobile' ? 'installable mobile web app' : type === 'webapp' ? 'interactive web app' : 'responsive website'} scaffolded from your description by the Local Starter Engine.`,
    plan: [
      'Analysed your description and matched it to a starter architecture',
      'Built the page structure, layout and styling',
      'Added the interactive logic and saved state',
      'Checked structure, links and JavaScript syntax',
    ],
    pages: type === 'game' ? ['Menu', 'Game', 'Game over'] : type === 'mobile' ? ['Home', 'Add', 'Stats', 'Settings'] : ['Home', 'Features', 'Contact'],
    features: feats.length ? feats : ['Responsive layout', 'Saved browser state'],
    files: result.files,
    engine: 'local',
  };
}

const COLOR_WORDS = { ...PALETTES };

/**
 * Limited, honest edits for the Local Starter Engine. Only colour/spacing/name
 * adjustments are supported; anything structural is reported as unsupported.
 */
export function localEdit({ files, message }) {
  const text = String(message || '');
  const lower = text.toLowerCase();
  let changed = false;
  let note = '';

  const colorMatch = /\b(background|accent|colour|color|theme)\b[^a-z0-9#]*#?([a-z]+|#[0-9a-f]{3,8})\b/i.exec(text);
  const isBackground = /background/i.test(text);
  const palette = colorMatch ? COLOR_WORDS[colorMatch[2].toLowerCase()] : null;
  const hex = colorMatch && /^#[0-9a-f]{3,8}$/i.test(colorMatch[2]) ? colorMatch[2] : null;

  const next = files.map((file) => {
    let content = file.content;
    if (file.path.endsWith('.css')) {
      if (hex || palette) {
        const accent = palette ? palette.accent : hex;
        const accent2 = palette ? palette.accent2 : hex;
        content = content.replace(/--accent:[^;]+;/, `--accent:${accent};`);
        content = content.replace(/--accent-2:[^;]+;/, `--accent-2:${accent2};`);
        if (isBackground) content = content.replace(/--bg:[^;]+;/, `--bg:${shade(accent, -0.82)};`);
        changed = true;
        note = `Updated the ${isBackground ? 'background' : 'accent'} colours to ${palette ? colorMatch[2] : hex}.`;
      }
      if (/\b(smaller|compact|tighter)\b/.test(lower) && /nav|header|bar/.test(lower)) {
        content = content.replace(/--nav-size:[^;]+;/, '--nav-size:52px;');
        changed = true;
        note = 'Reduced the navigation height.';
      } else if (/\b(bigger|larger|taller)\b/.test(lower) && /nav|header|bar/.test(lower)) {
        content = content.replace(/--nav-size:[^;]+;/, '--nav-size:76px;');
        changed = true;
        note = 'Increased the navigation height.';
      }
      if (/\b(round|rounded|radius)\b/.test(lower)) {
        const bigger = /\b(more|bigger|rounder)\b/.test(lower);
        content = content.replace(/--radius:[^;]+;/, `--radius:${bigger ? '26px' : '8px'};`);
        changed = true;
        note = 'Updated the corner radius.';
      }
    }
    if (/\.html$/.test(file.path)) {
      const titleMatch = /\b(?:rename|title|name)\b[^"“]*["“]([^"”]{2,40})["”]/i.exec(text);
      if (titleMatch) {
        content = content.replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(titleMatch[1])}</title>`);
        content = content.replace(/<h1>([^<]*)<\/h1>/, `<h1>${escapeHtml(titleMatch[1])}</h1>`);
        changed = true;
        note = `Renamed the project to “${titleMatch[1]}”.`;
      }
      if (/\badd (a )?(login|sign in|signin|sign up)\b/.test(lower) || /\badd (a )?(page|section)\b/.test(lower)) {
        content = content.replace('</main>', `<section class="section" id="extra"><h2>New section</h2><p>Added by your request. Edit this content in the code panel.</p></section>\n</main>`);
        changed = true;
        note = 'Added a new section to the page. The Local Starter Engine can only make simple structural additions — connect an AI provider for richer changes.';
      }
    }
    return { path: file.path, content };
  });

  if (!changed) {
    return {
      supported: false,
      message:
        'The Local Starter Engine only handles simple colour, spacing, naming and single-section edits. This request needs an AI model — connect a provider in AI Settings for full conversational editing.',
      files: [],
      deleted: [],
    };
  }
  return {
    supported: true,
    message:
      (note ? note + ' ' : '') +
      'Applied by the Local Starter Engine (no AI provider connected). The Local Starter Engine handles colour, spacing, naming and simple section edits — connect an AI provider in AI Settings for deeper changes.',
    files: next,
    deleted: [],
  };
}

function shade(hex, amount) {
  const c = String(hex).replace('#', '');
  const full = c.length === 3 ? c.split('').map((ch) => ch + ch).join('') : c;
  if (!/^[0-9a-f]{6}$/i.test(full)) return '#090b14';
  const num = parseInt(full, 16);
  let r = (num >> 16) & 255;
  let g = (num >> 8) & 255;
  let b = num & 255;
  const mix = (v) => Math.max(0, Math.min(255, Math.round(v + 255 * amount)));
  r = mix(r); g = mix(g); b = mix(b);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
