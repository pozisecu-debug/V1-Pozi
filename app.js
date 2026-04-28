const app = document.getElementById('app');
const KEY_USERS = 'workspace_users_v1';
const KEY_SESSION = 'workspace_session_v1';
const KEY_THEME = 'workspace_theme_v1';

const now = () => new Date().toISOString();
const read = (k, fb) => {
  try { return JSON.parse(localStorage.getItem(k)) ?? fb; } catch { return fb; }
};
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));

function applyTheme() {
  const theme = localStorage.getItem(KEY_THEME) || 'dark';
  document.documentElement.classList.toggle('light', theme === 'light');
}

function getUsers() { return read(KEY_USERS, []); }
function setUsers(users) { write(KEY_USERS, users); }
function getSession() { return localStorage.getItem(KEY_SESSION); }
function setSession(email) { localStorage.setItem(KEY_SESSION, email); }
function clearSession() { localStorage.removeItem(KEY_SESSION); }

function hash(input) {
  return btoa(unescape(encodeURIComponent(input))).split('').reverse().join('');
}

function getCurrentUser() {
  const email = getSession();
  if (!email) return null;
  return getUsers().find((u) => u.email === email) || null;
}

function saveCurrentUser(updated) {
  const users = getUsers().map((u) => (u.email === updated.email ? updated : u));
  setUsers(users);
}

function renderAuth(msg = '') {
  app.innerHTML = `
    <div class="auth">
      <div class="card grid">
        <h1>Tu Workspace personal</h1>
        <p class="small">Crea una cuenta para guardar tus notas, tareas e ideas.</p>
        ${msg ? `<p class="small">${msg}</p>` : ''}
        <div class="grid">
          <h3>Iniciar sesión</h3>
          <input id="login-email" type="email" placeholder="Email" />
          <input id="login-pass" type="password" placeholder="Contraseña" />
          <button id="login-btn">Entrar</button>
        </div>
        <hr />
        <div class="grid">
          <h3>Crear cuenta</h3>
          <input id="reg-name" type="text" placeholder="Nombre" />
          <input id="reg-email" type="email" placeholder="Email" />
          <input id="reg-pass" type="password" placeholder="Contraseña (mín. 6)" />
          <button id="reg-btn" class="ok">Registrarme</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('login-btn').onclick = () => {
    const email = document.getElementById('login-email').value.trim().toLowerCase();
    const pass = document.getElementById('login-pass').value;
    const user = getUsers().find((u) => u.email === email && u.passHash === hash(pass));
    if (!user) return renderAuth('Credenciales incorrectas.');
    setSession(email);
    renderWorkspace();
  };

  document.getElementById('reg-btn').onclick = () => {
    const name = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim().toLowerCase();
    const pass = document.getElementById('reg-pass').value;
    if (!name || !email || pass.length < 6) return renderAuth('Completa los datos correctamente.');
    const users = getUsers();
    if (users.some((u) => u.email === email)) return renderAuth('Ese email ya existe.');
    users.push({ name, email, passHash: hash(pass), notes: [], createdAt: now() });
    setUsers(users);
    setSession(email);
    renderWorkspace();
  };
}

function renderWorkspace() {
  const user = getCurrentUser();
  if (!user) return renderAuth();

  const state = {
    query: '',
    tag: 'all',
    selectedId: user.notes[0]?.id || null,
  };

  app.innerHTML = `
  <div class="workspace container">
    <div class="topbar card">
      <div>
        <h2>Hola, ${user.name}</h2>
        <p class="small">Workspace privado: notas, ideas y pendientes.</p>
      </div>
      <div class="actions">
        <button id="theme-btn" class="secondary">Tema</button>
        <button id="export-btn" class="secondary">Exportar JSON</button>
        <label class="secondary" style="display:inline-block;padding:.6rem .8rem;border-radius:10px;background:#334155;cursor:pointer;">
          Importar JSON
          <input id="import-input" type="file" accept="application/json" class="hidden" />
        </label>
        <button id="logout-btn" class="danger">Salir</button>
      </div>
    </div>

    <div class="main-layout">
      <section class="card grid">
        <input id="search" placeholder="Buscar por título o contenido" />
        <select id="tag-filter"><option value="all">Todas las etiquetas</option></select>
        <button id="new-note" class="ok">+ Nueva nota</button>
        <div id="note-list" class="note-list"></div>
      </section>

      <section class="card grid">
        <input id="title" placeholder="Título" />
        <div class="row">
          <input id="tags" placeholder="Etiquetas (ej: trabajo,idea)" />
          <input id="reminder" type="date" />
        </div>
        <textarea id="content" placeholder="Escribe aquí..."></textarea>
        <div class="actions">
          <button id="save-note" class="ok">Guardar</button>
          <button id="delete-note" class="danger">Eliminar</button>
        </div>
        <p id="meta" class="meta">Selecciona o crea una nota.</p>
      </section>
    </div>
  </div>`;

  const byId = (id) => document.getElementById(id);

  function allTags() {
    return [...new Set(user.notes.flatMap((n) => n.tags))].sort();
  }

  function filteredNotes() {
    return user.notes
      .filter((n) => state.tag === 'all' || n.tags.includes(state.tag))
      .filter((n) => `${n.title} ${n.content}`.toLowerCase().includes(state.query.toLowerCase()))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  function syncTagFilter() {
    const select = byId('tag-filter');
    const tags = allTags();
    select.innerHTML = `<option value="all">Todas las etiquetas</option>${tags.map((t) => `<option value="${t}">${t}</option>`).join('')}`;
    select.value = state.tag;
  }

  function renderList() {
    const list = byId('note-list');
    const notes = filteredNotes();
    if (!notes.length) {
      list.innerHTML = '<p class="small">Sin notas para este filtro.</p>';
      return;
    }
    list.innerHTML = notes.map((n) => `
      <article class="note-item ${n.id === state.selectedId ? 'active' : ''}" data-id="${n.id}">
        <h4>${n.title || 'Sin título'}</h4>
        <p>${(n.content || '').slice(0, 90)}</p>
        <p class="small">${n.tags.join(', ') || 'sin etiquetas'}</p>
      </article>
    `).join('');
    [...list.querySelectorAll('.note-item')].forEach((el) => {
      el.onclick = () => {
        state.selectedId = el.dataset.id;
        loadEditor();
        renderList();
      };
    });
  }

  function loadEditor() {
    const note = user.notes.find((n) => n.id === state.selectedId);
    byId('title').value = note?.title || '';
    byId('tags').value = (note?.tags || []).join(',');
    byId('content').value = note?.content || '';
    byId('reminder').value = note?.reminder || '';
    byId('meta').textContent = note
      ? `Creada: ${new Date(note.createdAt).toLocaleString()} · Última edición: ${new Date(note.updatedAt).toLocaleString()}`
      : 'Selecciona o crea una nota.';
  }

  function persist() { saveCurrentUser(user); syncTagFilter(); renderList(); loadEditor(); }

  byId('new-note').onclick = () => {
    const note = { id: crypto.randomUUID(), title: '', tags: [], content: '', reminder: '', createdAt: now(), updatedAt: now() };
    user.notes.unshift(note);
    state.selectedId = note.id;
    persist();
  };

  byId('save-note').onclick = () => {
    const note = user.notes.find((n) => n.id === state.selectedId);
    if (!note) return;
    note.title = byId('title').value.trim();
    note.tags = byId('tags').value.split(',').map((t) => t.trim()).filter(Boolean);
    note.content = byId('content').value.trim();
    note.reminder = byId('reminder').value;
    note.updatedAt = now();
    persist();
  };

  byId('delete-note').onclick = () => {
    if (!state.selectedId) return;
    user.notes = user.notes.filter((n) => n.id !== state.selectedId);
    state.selectedId = user.notes[0]?.id || null;
    persist();
  };

  byId('search').oninput = (e) => { state.query = e.target.value; renderList(); };
  byId('tag-filter').onchange = (e) => { state.tag = e.target.value; renderList(); };

  byId('logout-btn').onclick = () => { clearSession(); renderAuth('Sesión cerrada.'); };
  byId('theme-btn').onclick = () => {
    const theme = localStorage.getItem(KEY_THEME) === 'light' ? 'dark' : 'light';
    localStorage.setItem(KEY_THEME, theme);
    applyTheme();
  };

  byId('export-btn').onclick = () => {
    const payload = JSON.stringify({ notes: user.notes, name: user.name, exportedAt: now() }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `workspace-${user.name.toLowerCase().replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  byId('import-input').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const text = await file.text();
    const data = JSON.parse(text);
    if (!Array.isArray(data.notes)) return;
    user.notes = data.notes.map((n) => ({ ...n, id: n.id || crypto.randomUUID(), updatedAt: n.updatedAt || now(), createdAt: n.createdAt || now(), tags: n.tags || [] }));
    state.selectedId = user.notes[0]?.id || null;
    persist();
  };

  syncTagFilter();
  renderList();
  loadEditor();
}

applyTheme();
getSession() ? renderWorkspace() : renderAuth();
