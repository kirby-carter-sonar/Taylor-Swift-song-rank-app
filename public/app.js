const STORAGE_KEY = 'ts-song-ranker:v1';

const el = (id) => document.getElementById(id);
const songList = el('song-list');
const loadDefaultBtn = el('load-default');
const saveBtn = el('save');
const shareBtn = el('share');
const exportBtn = el('export');
const importInput = el('import-file');

let songs = [];
let dragSrcIndex = null;

function render() {
  songList.innerHTML = '';
  songs.forEach((s, i) => {
    const li = document.createElement('li');
    li.className = 'song-item';
    li.setAttribute('draggable', 'true');
    li.dataset.index = i;
    li.tabIndex = 0; // make focusable for keyboard interactions

    const info = document.createElement('div');
    info.className = 'song-info';
    const title = document.createElement('div');
    title.className = 'song-title';
    title.textContent = s.title;
    title.title = 'Double-click to edit';
    title.addEventListener('dblclick', () => startEdit(title, s));

    const meta = document.createElement('div');
    meta.className = 'song-meta';
    meta.textContent = `${s.album}${s.releaseYear ? ' • ' + s.releaseYear : ''}`;

    info.appendChild(title);
    info.appendChild(meta);

    li.appendChild(info);

    // keyboard: move focused item up/down
    li.addEventListener('keydown', (ev) => {
      if (ev.key === 'ArrowUp') { move(i, i - 1); ev.preventDefault(); }
      if (ev.key === 'ArrowDown') { move(i, i + 1); ev.preventDefault(); }
    });

    // drag events
    li.addEventListener('dragstart', (e) => {
      dragSrcIndex = i;
      e.dataTransfer.effectAllowed = 'move';
      li.classList.add('dragging');
    });
    li.addEventListener('dragend', () => { li.classList.remove('dragging'); });

    li.addEventListener('dragover', (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; });
    li.addEventListener('drop', (e) => {
      e.preventDefault();
      if (dragSrcIndex === null) return;
      const tgt = parseInt(li.dataset.index, 10);
      const [item] = songs.splice(dragSrcIndex, 1);
      songs.splice(tgt, 0, item);
      dragSrcIndex = null;
      render();
      save();
    });

    songList.appendChild(li);
  });
}

function startEdit(titleEl, song) {
  const input = document.createElement('input');
  input.value = song.title;
  input.className = 'editable';
  input.addEventListener('blur', () => { song.title = input.value || song.title; render(); save(); });
  input.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') input.blur(); });
  titleEl.replaceWith(input);
  input.focus();
}

function move(from, to) {
  if (to < 0 || to >= songs.length) return;
  const [item] = songs.splice(from, 1);
  songs.splice(to, 0, item);
  render();
  save();
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(songs));
    // subtle UI feedback
    saveBtn.textContent = 'Saved ✓';
    setTimeout(() => (saveBtn.textContent = 'Save'), 900);
  } catch (err) { console.warn('Failed to save', err); }
}

function loadDefault() {
  fetch('songs.json')
    .then(res => res.json())
    .then(data => { songs = data; render(); save(); })
    .catch(err => console.error('Failed to load default songs', err));
}

function exportText() {
  const txt = songs.map((s, i) => `${i + 1}. ${s.title} — ${s.album}${s.releaseYear ? ' (' + s.releaseYear + ')' : ''}`).join('\n');
  const blob = new Blob([txt], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ranked-songs.txt';
  a.click();
  URL.revokeObjectURL(url);
}

function shareURL() {
  try {
    const payload = encodeURIComponent(JSON.stringify(songs));
    const url = `${location.origin}${location.pathname}?data=${payload}`;
    navigator.clipboard.writeText(url).then(() => {
      shareBtn.textContent = 'Link copied ✓';
      setTimeout(() => (shareBtn.textContent = 'Share'), 1000);
    });
  } catch (err) { alert('Failed to copy share link'); }
}

function importFile(file) {
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      const data = JSON.parse(ev.target.result);
      if (Array.isArray(data)) { songs = data; render(); save(); }
      else alert('Invalid file format');
    } catch (err) { alert('Failed to parse file'); }
  };
  reader.readAsText(file);
}

// wire UI
loadDefaultBtn.addEventListener('click', loadDefault);
saveBtn.addEventListener('click', save);
shareBtn.addEventListener('click', shareURL);
exportBtn.addEventListener('click', exportText);
importInput.addEventListener('change', (e) => { const f = e.target.files[0]; if (f) importFile(f); });

// load existing or default / support ?data=encoded query
(function init() {
  const params = new URLSearchParams(location.search);
  const dataParam = params.get('data');
  if (dataParam) {
    try { songs = JSON.parse(decodeURIComponent(dataParam)); render(); save(); return; } catch (err) { console.warn('Invalid shared data, loading stored/default'); }
  }
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    try { songs = JSON.parse(stored); render(); return; } catch (err) { console.warn('Invalid stored data, loading default'); }
  }
  loadDefault();
})();