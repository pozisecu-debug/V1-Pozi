const app = document.getElementById('app');

const STORAGE = {
  users: 'workspace_users_v2',
  session: 'workspace_session_v2',
  theme: 'workspace_theme_v2',
};

const now = () => new Date().toISOString();
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
const read = (k, fb) => { try { return JSON.parse(localStorage.getItem(k)) ?? fb; } catch { return fb; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const hash = (s) => btoa(unescape(encodeURIComponent(s))).split('').reverse().join('');

function applyTheme() {
  const theme = localStorage.getItem(STORAGE.theme) || 'dark';
  document.documentElement.classList.toggle('light', theme === 'light');
}

function getUsers() { return read(STORAGE.users, []); }
function setUsers(users) { write(STORAGE.users, users); }
function getSession() { return localStorage.getItem(STORAGE.session); }
function setSession(email) { localStorage.setItem(STORAGE.session, email); }
function clearSession() { localStorage.removeItem(STORAGE.session); }

function ensureDemoUser() {
  const users = getUsers();
  if (!users.some((u) => u.email === 'demo@workspace.app')) {
    users.push({
      id: uid(),
      name: 'Demo',
      email: 'demo@workspace.app',
      passHash: hash('Demo123!'),
      notes: [{ id: uid(), title: 'Bienvenido', content: 'Tu workspace está listo.', tags: ['inicio'], createdAt: now(), updatedAt: now() }],
      createdAt: now(),
    });
    setUsers(users);
  }
}

function currentUser() {
  const email = getSession();
  if (!email) return null;
  return getUsers().find((u) => u.email === email) || null;
}

function saveUser(user) {
  const users = getUsers().map((u) => (u.email === user.email ? user : u));
  setUsers(users);
}

function renderAuth(message = '') {
  app.innerHTML = `
    <div class="auth">
      <div class="card grid">
        <h1>Workspace Pro</h1>
        <p class="small">Inicia sesión o crea una cuenta.</p>
        <p class="small">Demo: <b>demo@workspace.app</b> / <b>Demo123!</b></p>
        ${message ? `<p class="small">${message}</p>` : ''}

        <h3>Entrar</h3>
        <input id="login-email" type="email" placeholder="Email" />
        <input id="login-pass" type="password" placeholder="Contraseña" />
        <button id="login-btn">Entrar</button>

        <h3>Crear cuenta</h3>
        <input id="reg-name" type="text" placeholder="Nombre" />
        <input id="reg-email" type="email" placeholder="Email" />
        <input id="reg-pass" type="password" placeholder="Contraseña (mín 6)" />
        <button id="reg-btn" class="ok">Registrarme</button>
      </div>
    </div>`;

  const login = () => {
    const email = document.getElementById('login-email').value.trim().toLowerCase();
    const pass = document.getElementById('login-pass').value;
    const users = getUsers();
    const user = users.find((u) => u.email === email);

    if (!user) return renderAuth('No existe una cuenta con ese correo.');
    if (user.passHash !== hash(pass)) return renderAuth('Contraseña incorrecta.');

    setSession(email);
    renderWorkspace();
  };

  const register = () => {
    const name = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim().toLowerCase();
    const pass = document.getElementById('reg-pass').value;

    if (!name || !email || pass.length < 6) {
      return renderAuth('Completa todos los campos (contraseña mínimo 6).');
    }

    const users = getUsers();
    if (users.some((u) => u.email === email)) return renderAuth('Ese correo ya está registrado.');

    users.push({ id: uid(), name, email, passHash: hash(pass), notes: [], createdAt: now() });
    setUsers(users);
    setSession(email);
    renderWorkspace();
  };

  document.getElementById('login-btn').onclick = login;
  document.getElementById('reg-btn').onclick = register;
  document.getElementById('login-pass').addEventListener('keydown', (e) => e.key === 'Enter' && login());
  document.getElementById('reg-pass').addEventListener('keydown', (e) => e.key === 'Enter' && register());
}

function renderWorkspace() {
  const user = currentUser();
  if (!user) return renderAuth();

  let selectedId = user.notes[0]?.id || null;

  app.innerHTML = `
    <div class="workspace container">
      <div class="topbar card">
        <div>
          <h2>Hola, ${user.name}</h2>
          <p class="small">Workspace personal</p>
        </div>
        <div class="actions">
          <button id="theme-btn" class="secondary">Tema</button>
          <button id="new-btn" class="ok">Nueva nota</button>
          <button id="logout-btn" class="danger">Salir</button>
        </div>
      </div>

      <div class="main-layout">
        <section class="card grid">
          <input id="search" placeholder="Buscar" />
          <div id="list" class="note-list"></div>
        </section>

        <section class="card grid">
          <input id="title" placeholder="Título" />
          <input id="tags" placeholder="Etiquetas (coma)" />
          <textarea id="content" placeholder="Contenido"></textarea>
          <div class="actions">
            <button id="save-btn" class="ok">Guardar</button>
            <button id="delete-btn" class="danger">Eliminar</button>
          </div>
          <p id="meta" class="meta"></p>
        </section>
      </div>
    </div>`;

  const $ = (id) => document.getElementById(id);

  function renderList() {
    const q = $('search').value.toLowerCase();
    const filtered = user.notes.filter((n) => `${n.title} ${n.content}`.toLowerCase().includes(q));
    $('list').innerHTML = filtered.length
      ? filtered.map((n) => `<article class="note-item ${n.id === selectedId ? 'active' : ''}" data-id="${n.id}"><h4>${n.title || 'Sin título'}</h4><p>${(n.content || '').slice(0, 80)}</p></article>`).join('')
      : '<p class="small">No hay notas.</p>';

    [...$('list').querySelectorAll('.note-item')].forEach((el) => {
      el.onclick = () => {
        selectedId = el.dataset.id;
        loadEditor();
        renderList();
      };
    });
  }

  function loadEditor() {
    const note = user.notes.find((n) => n.id === selectedId);
    $('title').value = note?.title || '';
    $('tags').value = (note?.tags || []).join(',');
    $('content').value = note?.content || '';
    $('meta').textContent = note ? `Actualizada: ${new Date(note.updatedAt).toLocaleString()}` : 'Sin nota seleccionada';
  }

  function persist() {
    saveUser(user);
    renderList();
    loadEditor();
  }

  $('new-btn').onclick = () => {
    const n = { id: uid(), title: '', content: '', tags: [], createdAt: now(), updatedAt: now() };
    user.notes.unshift(n);
    selectedId = n.id;
    persist();
  };

  $('save-btn').onclick = () => {
    const note = user.notes.find((n) => n.id === selectedId);
    if (!note) return;
    note.title = $('title').value.trim();
    note.tags = $('tags').value.split(',').map((s) => s.trim()).filter(Boolean);
    note.content = $('content').value;
    note.updatedAt = now();
    persist();
  };

  $('delete-btn').onclick = () => {
    if (!selectedId) return;
    user.notes = user.notes.filter((n) => n.id !== selectedId);
    selectedId = user.notes[0]?.id || null;
    persist();
  };

  $('search').oninput = renderList;
  $('theme-btn').onclick = () => {
    const next = localStorage.getItem(STORAGE.theme) === 'light' ? 'dark' : 'light';
    localStorage.setItem(STORAGE.theme, next);
    applyTheme();
  };
  $('logout-btn').onclick = () => { clearSession(); renderAuth('Sesión cerrada.'); };

  renderList();
  loadEditor();
}

ensureDemoUser();
applyTheme();
getSession() ? renderWorkspace() : renderAuth();
