// Redirect to login page if not authenticated
if (sessionStorage.getItem('rbAdminLoggedIn') !== 'true') {
  window.location.href = 'login.html';
}

function logout() {
  sessionStorage.removeItem('rbAdminLoggedIn');
  window.location.href = 'login.html';
}
document.getElementById('logout-btn')?.addEventListener('click', logout);
document.getElementById('logout-btn-top')?.addEventListener('click', logout);

const DB_NAME = 'rbTechnologieMediaDB', STORE = 'media';
const DEFAULT_MEDIA = {
  hero: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=80',
  about: 'https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=900&q=80',
  gallery1: 'https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?auto=format&fit=crop&w=800&q=80',
  gallery2: 'https://images.unsplash.com/photo-1557597774-9d273605dfa9?auto=format&fit=crop&w=800&q=80',
  gallery3: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=800&q=80',
  video: 'https://www.w3schools.com/html/mov_bbb.mp4'
};

let db;
const pendingFiles = {};
const toast = document.getElementById('toast');

function notify(message) {
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2600);
}

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function saveBlob(key, blob, meta = {}) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put({ blob, name: blob?.name || key, type: blob?.type || meta.type, ...meta }, key);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

function getBlob(key) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

function deleteBlob(key) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(key);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

function showPreview(key, fileOrRecord) {
  const el = document.getElementById('preview-' + key);
  if (!el) return;
  const file = fileOrRecord?.blob || (fileOrRecord instanceof File ? fileOrRecord : null);
  const isVideo = key === 'video';
  const src = file ? URL.createObjectURL(file) : DEFAULT_MEDIA[key];
  el.innerHTML = isVideo
    ? `<video src="${src}" controls muted></video>`
    : `<img src="${src}" alt="${key} preview">`;
}

async function refreshCore() {
  for (const key of ['hero', 'about', 'gallery1', 'gallery2', 'gallery3', 'video']) {
    showPreview(key, await getBlob(key));
  }
}

document.querySelectorAll('input[type=file][data-slot]').forEach(input =>
  input.addEventListener('change', () => {
    const file = input.files[0], key = input.dataset.slot;
    if (!file) return;
    const isVideo = key === 'video';
    if (isVideo ? !file.type.startsWith('video/') : !file.type.startsWith('image/')) {
      notify('Please choose a valid ' + (isVideo ? 'video' : 'image') + ' file.');
      input.value = '';
      return;
    }
    pendingFiles[key] = file;
    showPreview(key, file);
  })
);

document.querySelectorAll('[data-save]').forEach(button =>
  button.addEventListener('click', async () => {
    const key = button.dataset.save, file = pendingFiles[key];
    if (!file) { notify('Choose a file before saving.'); return; }
    try {
      await saveBlob(key, file);
      delete pendingFiles[key];
      document.getElementById('file-' + key).value = '';
      notify('Saved ' + (key === 'video' ? 'video' : 'image') + '.');
    } catch (e) {
      notify('Could not save. Browser storage may be full.');
    }
  })
);

document.querySelectorAll('[data-clear]').forEach(button =>
  button.addEventListener('click', async () => {
    const key = button.dataset.clear;
    await deleteBlob(key);
    delete pendingFiles[key];
    document.getElementById('file-' + key).value = '';
    showPreview(key, null);
    notify('Reset to default placeholder media.');
  })
);

// --- DYNAMIC EXTRA IMAGE & VIDEO BLOCKS ---
function getExtraList() {
  return JSON.parse(localStorage.getItem('rbExtraBlocks') || '[]');
}
function saveExtraList(list) {
  localStorage.setItem('rbExtraBlocks', JSON.stringify(list));
  updateStats(list);
}
function updateStats(list = getExtraList()) {
  const extraImages = list.filter(b => b.type === 'image').length;
  const extraVideos = list.filter(b => b.type === 'video').length;
  document.getElementById('stat-images').textContent = 5 + extraImages;
  document.getElementById('stat-videos').textContent = 1 + extraVideos;
  document.getElementById('stat-extra').textContent = list.length;
  document.getElementById('extra-empty-msg').style.display = list.length ? 'none' : 'block';
}

async function renderExtraBlocks() {
  const grid = document.getElementById('extra-media-grid');
  const list = getExtraList();
  grid.innerHTML = '';
  updateStats(list);

  for (const block of list) {
    const record = await getBlob(block.id);
    const card = document.createElement('article');
    card.className = 'media-card';
    const isVideo = block.type === 'video';
    const previewHtml = record?.blob
      ? (isVideo
          ? `<video src="${URL.createObjectURL(record.blob)}" controls muted></video>`
          : `<img src="${URL.createObjectURL(record.blob)}" alt="${block.title}">`)
      : `<span>${isVideo ? '▶' : '▧'}</span><small>No ${block.type} uploaded</small>`;

    card.innerHTML = `
      <div class="preview" id="preview-${block.id}">${previewHtml}</div>
      <div class="media-info">
        <span class="block-type-badge ${isVideo ? 'video' : ''}">${isVideo ? 'VIDEO BLOCK' : 'IMAGE BLOCK'}</span>
        <input class="block-title-input" type="text" value="${block.title}" placeholder="Enter caption / title" data-title-id="${block.id}">
        <label class="upload-button" for="file-${block.id}">Choose ${block.type}</label>
        <input id="file-${block.id}" type="file" accept="${isVideo ? 'video/mp4,video/webm,video/ogg' : 'image/*'}" data-extra-file="${block.id}">
        <button class="save-button" type="button" data-extra-save="${block.id}">Save</button>
        <button class="clear-button" type="button" data-extra-delete="${block.id}">Delete</button>
      </div>
    `;
    grid.appendChild(card);

    card.querySelector(`[data-extra-file="${block.id}"]`).addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      pendingFiles[block.id] = file;
      const pv = document.getElementById(`preview-${block.id}`);
      pv.innerHTML = isVideo
        ? `<video src="${URL.createObjectURL(file)}" controls muted></video>`
        : `<img src="${URL.createObjectURL(file)}" alt="preview">`;
    });

    card.querySelector(`[data-extra-save="${block.id}"]`).addEventListener('click', async () => {
      const newTitle = card.querySelector(`[data-title-id="${block.id}"]`).value.trim() || (isVideo ? 'Video Block' : 'Image Block');
      const currentList = getExtraList().map(b => b.id === block.id ? { ...b, title: newTitle } : b);
      saveExtraList(currentList);
      if (pendingFiles[block.id]) {
        await saveBlob(block.id, pendingFiles[block.id], { title: newTitle, type: block.type });
        delete pendingFiles[block.id];
      }
      notify('Extra ' + block.type + ' block saved!');
    });

    card.querySelector(`[data-extra-delete="${block.id}"]`).addEventListener('click', async () => {
      await deleteBlob(block.id);
      delete pendingFiles[block.id];
      saveExtraList(getExtraList().filter(b => b.id !== block.id));
      renderExtraBlocks();
      notify('Block removed.');
    });
  }
}

document.getElementById('add-image-block').addEventListener('click', () => {
  const list = getExtraList();
  list.push({ id: 'extra_' + Date.now(), type: 'image', title: 'New Gallery Image' });
  saveExtraList(list);
  renderExtraBlocks();
  notify('New image block added.');
});

document.getElementById('add-video-block').addEventListener('click', () => {
  const list = getExtraList();
  list.push({ id: 'extra_' + Date.now(), type: 'video', title: 'New Showcase Video' });
  saveExtraList(list);
  renderExtraBlocks();
  notify('New video block added.');
});

// Business details form
const form = document.getElementById('details-form');
form.addEventListener('submit', e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(form).entries());
  localStorage.setItem('rbTechnologieDetails', JSON.stringify(data));
  document.getElementById('details-status').textContent = 'Saved in this browser.';
  notify('Business details saved.');
});

(async () => {
  try {
    db = await openDB();
    await refreshCore();
    await renderExtraBlocks();
    const saved = JSON.parse(localStorage.getItem('rbTechnologieDetails') || 'null');
    if (saved) for (const [key, value] of Object.entries(saved)) {
      if (form.elements[key]) form.elements[key].value = value;
    }
  } catch (e) {
    notify('Your browser does not support local media storage.');
  }
})();
