const uploadForm = document.getElementById('upload-form');
const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('media-file');
const dropzoneEmpty = document.getElementById('dropzone-empty');
const dropzonePreview = document.getElementById('dropzone-preview');
const titleInput = document.getElementById('project-title');
const tagInput = document.getElementById('project-tag');
const descInput = document.getElementById('project-description');
const wideInput = document.getElementById('project-wide');
const progressWrap = document.getElementById('upload-progress-wrap');
const progressBar = document.getElementById('upload-progress-bar');
const progressText = document.getElementById('upload-progress-text');
const submitBtn = document.getElementById('upload-submit-btn');
const resetBtn = document.getElementById('upload-reset-btn');
const statusEl = document.getElementById('upload-status');
const uploadedList = document.getElementById('uploaded-list');
const uploadedEmpty = document.getElementById('uploaded-empty');
const uploadedCount = document.getElementById('uploaded-count');

const MAX_BYTES = 200 * 1024 * 1024;
let selectedFile = null;
let previewObjectUrl = null;
let isUploading = false;

function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    let value = bytes;
    let unitIndex = 0;
    while (value >= 1024 && unitIndex < units.length - 1) {
        value /= 1024;
        unitIndex += 1;
    }
    return `${value >= 10 || unitIndex === 0 ? Math.round(value) : value.toFixed(1)} ${units[unitIndex]}`;
}

function formatDate(timestamp) {
    if (!timestamp) return '';
    try {
        return new Date(timestamp).toLocaleDateString('cs-CZ', {
            day: 'numeric',
            month: 'numeric',
            year: 'numeric',
        });
    } catch {
        return '';
    }
}

function setStatus(message, type = '') {
    statusEl.textContent = message;
    statusEl.className = type ? `form-status ${type}` : 'form-status';
}

function clearPreview() {
    if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
        previewObjectUrl = null;
    }
    selectedFile = null;
    fileInput.value = '';
    dropzonePreview.replaceChildren();
    dropzonePreview.hidden = true;
    dropzoneEmpty.hidden = false;
    resetBtn.hidden = true;
}

function applySelectedFile(file) {
    if (!file) {
        clearPreview();
        return;
    }

    if (file.size > MAX_BYTES) {
        clearPreview();
        setStatus('Soubor je příliš velký (maximum je 200 MB).', 'error');
        return;
    }

    if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
    }

    selectedFile = file;
    previewObjectUrl = URL.createObjectURL(file);
    dropzonePreview.replaceChildren();

    const isVideo =
        file.type.startsWith('video/') ||
        /\.(mp4|webm|mov|m4v)$/i.test(file.name);

    const media = document.createElement(isVideo ? 'video' : 'img');
    media.src = previewObjectUrl;
    if (isVideo) {
        media.controls = true;
        media.muted = true;
        media.playsInline = true;
    } else {
        media.alt = file.name;
    }

    const meta = document.createElement('span');
    meta.className = 'dropzone-meta';
    meta.textContent = `${file.name} (${formatBytes(file.size)})`;

    dropzonePreview.append(media, meta);
    dropzoneEmpty.hidden = true;
    dropzonePreview.hidden = false;
    resetBtn.hidden = false;
    setStatus('');

    if (!titleInput.value.trim()) {
        titleInput.value = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    }
}

fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    applySelectedFile(file);
});

dropzone.addEventListener('dragover', (event) => {
    event.preventDefault();
    dropzone.classList.add('is-dragover');
});

dropzone.addEventListener('dragleave', () => {
    dropzone.classList.remove('is-dragover');
});

dropzone.addEventListener('drop', (event) => {
    event.preventDefault();
    dropzone.classList.remove('is-dragover');
    const file = event.dataTransfer?.files?.[0];
    if (file) {
        applySelectedFile(file);
    }
});

dropzone.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        fileInput.click();
    }
});

resetBtn.addEventListener('click', () => {
    clearPreview();
    setStatus('');
});

function setProgress(percent) {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    progressBar.style.width = `${clamped}%`;
    progressText.textContent = `${clamped} %`;
}

function uploadFileWithProgress(file, metadata) {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/projects');
        xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
        xhr.setRequestHeader('X-Title', encodeURIComponent(metadata.title));
        xhr.setRequestHeader('X-Tag', encodeURIComponent(metadata.tag));
        xhr.setRequestHeader('X-Description', encodeURIComponent(metadata.description));
        xhr.setRequestHeader('X-Filename', encodeURIComponent(file.name));
        xhr.setRequestHeader('X-Wide', metadata.wide ? '1' : '0');

        xhr.upload.addEventListener('progress', (event) => {
            if (event.lengthComputable) {
                setProgress((event.loaded / event.total) * 100);
            }
        });

        xhr.addEventListener('load', () => {
            let data = {};
            try {
                data = JSON.parse(xhr.responseText);
            } catch {
                // Ne-JSON odpověď
            }
            if (xhr.status >= 200 && xhr.status < 300) {
                resolve(data);
            } else {
                reject(new Error(data.error || `Chyba nahrávání (HTTP ${xhr.status}).`));
            }
        });

        xhr.addEventListener('error', () => {
            reject(new Error('Nepodařilo se spojit se serverem.'));
        });

        xhr.send(file);
    });
}

uploadForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isUploading) return;

    const title = titleInput.value.trim();
    const tag = tagInput.value.trim();
    const description = descInput.value.trim();
    const wide = wideInput.checked;

    if (!selectedFile) {
        setStatus('Vyber prosím fotku nebo video.', 'error');
        return;
    }

    if (!title) {
        setStatus('Vyplň prosím název.', 'error');
        titleInput.focus();
        return;
    }

    isUploading = true;
    submitBtn.disabled = true;
    resetBtn.disabled = true;
    progressWrap.hidden = false;
    setProgress(0);
    setStatus('Nahrávám...', 'info');

    try {
        await uploadFileWithProgress(selectedFile, {
            title,
            tag,
            description,
            wide,
        });
        setProgress(100);
        setStatus('Hotovo! Položka se přidala do záložky Nafocené projekty.', 'info');
        uploadForm.reset();
        clearPreview();
        await loadProjects();
    } catch (error) {
        setStatus(error.message || 'Nahrávání se nezdařilo.', 'error');
    } finally {
        isUploading = false;
        submitBtn.disabled = false;
        resetBtn.disabled = false;
        setTimeout(() => {
            progressWrap.hidden = true;
        }, 900);
    }
});

function createProjectCard(item) {
    const card = document.createElement('article');
    card.className = 'uploaded-item';

    const mediaWrap = document.createElement('div');
    mediaWrap.className = 'uploaded-media';

    if (item.kind === 'video') {
        const video = document.createElement('video');
        video.src = item.url;
        video.controls = true;
        video.muted = true;
        video.playsInline = true;
        video.preload = 'metadata';
        mediaWrap.appendChild(video);
    } else {
        const img = document.createElement('img');
        img.src = item.url;
        img.alt = item.title || 'Nahraná fotka';
        img.loading = 'lazy';
        mediaWrap.appendChild(img);
    }

    const body = document.createElement('div');
    body.className = 'uploaded-body';

    const top = document.createElement('div');
    top.className = 'uploaded-meta-top';

    const title = document.createElement('h3');
    title.className = 'uploaded-title';
    title.textContent = item.title || 'Bez názvu';

    const tag = document.createElement('span');
    tag.className = 'ledger-tag';
    tag.textContent = item.tag || (item.kind === 'video' ? 'Video' : 'Fotka');

    top.append(title, tag);
    body.appendChild(top);

    if (item.description) {
        const desc = document.createElement('p');
        desc.className = 'uploaded-desc';
        desc.textContent = item.description;
        body.appendChild(desc);
    }

    const details = document.createElement('p');
    details.className = 'uploaded-details';
    const parts = [
        item.wide ? 'Celá šířka' : 'Standardní karta',
        formatBytes(item.size),
        formatDate(item.createdAt),
    ].filter(Boolean);
    details.textContent = parts.join(' • ');
    body.appendChild(details);

    const actions = document.createElement('div');
    actions.className = 'uploaded-item-actions';

    const openLink = document.createElement('a');
    openLink.className = 'uploaded-open-link';
    openLink.href = '/index.html#fotky';
    openLink.textContent = 'Otevřít v galerii →';

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn-danger-outline';
    deleteBtn.textContent = 'Smazat';
    deleteBtn.addEventListener('click', async () => {
        if (!window.confirm(`Opravdu smazat „${item.title || 'tuto položku'}“?`)) {
            return;
        }
        deleteBtn.disabled = true;
        try {
            const response = await fetch(`/api/projects/${encodeURIComponent(item.id)}`, {
                method: 'DELETE',
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(data.error || 'Nepodařilo se smazat položku.');
            }
            setStatus('Položka byla smazána.', 'info');
            await loadProjects();
        } catch (error) {
            deleteBtn.disabled = false;
            setStatus(error.message || 'Nepodařilo se smazat položku.', 'error');
        }
    });

    actions.append(openLink, deleteBtn);
    body.appendChild(actions);

    card.append(mediaWrap, body);
    return card;
}

async function loadProjects() {
    try {
        const response = await fetch('/api/projects', { cache: 'no-store' });
        if (!response.ok) {
            throw new Error('Nepodařilo se načíst položky.');
        }
        const items = await response.json();
        uploadedList.replaceChildren();

        if (!Array.isArray(items) || items.length === 0) {
            uploadedEmpty.hidden = false;
            uploadedCount.textContent = '0 položek';
            return;
        }

        uploadedEmpty.hidden = true;
        uploadedCount.textContent =
            items.length === 1
                ? '1 položka'
                : items.length < 5
                    ? `${items.length} položky`
                    : `${items.length} položek`;

        items.forEach((item) => {
            uploadedList.appendChild(createProjectCard(item));
        });
    } catch {
        setStatus('Nepodařilo se načíst seznam nahraných položek.', 'error');
    }
}

loadProjects();
