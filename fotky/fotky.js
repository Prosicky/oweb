const uploadForm = document.getElementById('upload-form');
const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('media-file');
const previewWrap = document.getElementById('preview-tiles-wrap');
const previewCount = document.getElementById('preview-count');
const previewClearBtn = document.getElementById('preview-clear-btn');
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

const MAX_BYTES = 500 * 1024 * 1024;
let selectedItems = [];
let nextQueueId = 1;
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

function formatFileCount(count) {
    if (count === 1) return '1 vybraný soubor';
    if (count < 5) return `${count} vybrané soubory`;
    return `${count} vybraných souborů`;
}

function titleFromFilename(filename) {
    return filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || filename;
}

function setStatus(message, type = '') {
    statusEl.textContent = message;
    statusEl.className = type ? `form-status ${type}` : 'form-status';
}

function clearQueue() {
    selectedItems.forEach((entry) => URL.revokeObjectURL(entry.url));
    selectedItems = [];
    fileInput.value = '';
    renderPreviewTiles();
}

function removeQueueItem(id) {
    const idx = selectedItems.findIndex((entry) => entry.id === id);
    if (idx === -1) return;
    URL.revokeObjectURL(selectedItems[idx].url);
    selectedItems.splice(idx, 1);
    renderPreviewTiles();
}

function renderPreviewTiles() {
    dropzonePreview.replaceChildren();

    if (selectedItems.length === 0) {
        previewWrap.hidden = true;
        resetBtn.hidden = true;
        submitBtn.textContent = 'Nahrát do Nafocených projektů';
        return;
    }

    previewWrap.hidden = false;
    resetBtn.hidden = false;
    previewCount.textContent = formatFileCount(selectedItems.length);
    submitBtn.textContent =
        selectedItems.length === 1
            ? 'Nahrát do Nafocených projektů'
            : `Nahrát ${selectedItems.length} položek do galerie`;

    selectedItems.forEach((entry) => {
        const tile = document.createElement('div');
        tile.className = 'preview-tile';

        const mediaWrap = document.createElement('div');
        mediaWrap.className = 'preview-tile-media';

        const media = document.createElement(entry.isVideo ? 'video' : 'img');
        media.src = entry.url;
        if (entry.isVideo) {
            media.muted = true;
            media.playsInline = true;
            media.preload = 'metadata';
        } else {
            media.alt = entry.file.name;
        }
        mediaWrap.appendChild(media);

        const badge = document.createElement('span');
        badge.className = 'preview-tile-badge';
        badge.textContent = entry.isVideo ? 'VIDEO' : 'FOTKA';

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'preview-tile-remove';
        removeBtn.setAttribute('aria-label', `Odebrat ${entry.file.name}`);
        removeBtn.textContent = '×';
        removeBtn.addEventListener('click', () => {
            if (isUploading) return;
            removeQueueItem(entry.id);
        });

        const info = document.createElement('div');
        info.className = 'preview-tile-info';

        const nameEl = document.createElement('span');
        nameEl.className = 'preview-tile-name';
        nameEl.textContent = entry.file.name;
        nameEl.title = entry.file.name;

        const sizeEl = document.createElement('span');
        sizeEl.className = 'preview-tile-size';
        sizeEl.textContent = formatBytes(entry.file.size);

        info.append(nameEl, sizeEl);
        tile.append(mediaWrap, badge, removeBtn, info);
        dropzonePreview.appendChild(tile);
    });
}

function addFiles(fileList) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    const oversized = [];
    let added = 0;

    files.forEach((file) => {
        if (file.size > MAX_BYTES) {
            oversized.push(file.name);
            return;
        }
        const isVideo =
            file.type.startsWith('video/') ||
            /\.(mp4|webm|mov|m4v)$/i.test(file.name);

        selectedItems.push({
            id: nextQueueId++,
            file,
            url: URL.createObjectURL(file),
            isVideo,
        });
        added += 1;
    });

    fileInput.value = '';
    renderPreviewTiles();

    if (oversized.length > 0) {
        setStatus(
            `Některé soubory přesahují 500 MB a nebyly přidány: ${oversized.join(', ')}.`,
            'error'
        );
    } else if (added > 0) {
        setStatus('');
    }
}

fileInput.addEventListener('change', () => {
    addFiles(fileInput.files);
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
    addFiles(event.dataTransfer?.files);
});

dropzone.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        fileInput.click();
    }
});

resetBtn.addEventListener('click', () => {
    if (isUploading) return;
    clearQueue();
    setStatus('');
});

if (previewClearBtn) {
    previewClearBtn.addEventListener('click', () => {
        if (isUploading) return;
        clearQueue();
        setStatus('');
    });
}

function setProgress(percent, label) {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    progressBar.style.width = `${clamped}%`;
    progressText.textContent = label || `${clamped} %`;
}

function uploadFileWithProgress(file, metadata, onProgress) {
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
            if (event.lengthComputable && typeof onProgress === 'function') {
                onProgress((event.loaded / event.total) * 100);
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

    if (selectedItems.length === 0) {
        setStatus('Vyber prosím alespoň jednu fotku nebo video.', 'error');
        return;
    }

    const baseTitle = titleInput.value.trim();
    const tag = tagInput.value.trim();
    const description = descInput.value.trim();
    const wide = wideInput.checked;

    const batch = selectedItems.slice();
    const total = batch.length;
    const failedIds = new Set();
    let uploadedCountOk = 0;

    isUploading = true;
    submitBtn.disabled = true;
    resetBtn.disabled = true;
    if (previewClearBtn) previewClearBtn.disabled = true;
    progressWrap.hidden = false;
    setProgress(0, total > 1 ? `0 / ${total}` : '0 %');
    setStatus(total > 1 ? `Nahrávám ${total} souborů...` : 'Nahrávám...', 'info');

    for (let i = 0; i < batch.length; i += 1) {
        const entry = batch[i];
        const itemTitle = baseTitle
            ? (total > 1 ? `${baseTitle} (${i + 1})` : baseTitle)
            : titleFromFilename(entry.file.name);

        try {
            await uploadFileWithProgress(
                entry.file,
                { title: itemTitle, tag, description, wide },
                (filePct) => {
                    const overallPct = ((i + filePct / 100) / total) * 100;
                    const label = total > 1 ? `${i + 1}/${total} · ${Math.round(filePct)} %` : `${Math.round(filePct)} %`;
                    setProgress(overallPct, label);
                }
            );
            uploadedCountOk += 1;
            removeQueueItem(entry.id);
        } catch (error) {
            failedIds.add(entry.id);
            setStatus(`Chyba u souboru „${entry.file.name}“: ${error.message}`, 'error');
        }
    }

    await loadProjects();

    isUploading = false;
    submitBtn.disabled = false;
    resetBtn.disabled = false;
    if (previewClearBtn) previewClearBtn.disabled = false;

    if (failedIds.size === 0) {
        setProgress(100, total > 1 ? `${total}/${total}` : '100 %');
        setStatus(
            total === 1
                ? 'Hotovo! Položka se přidala do záložky Nafocené projekty.'
                : `Hotovo! Nahráno ${uploadedCountOk} položek do záložky Nafocené projekty.`,
            'info'
        );
        uploadForm.reset();
        renderPreviewTiles();
    } else if (uploadedCountOk > 0) {
        setStatus(
            `Nahráno ${uploadedCountOk} z ${total} položek. Zbývající soubory můžeš zkusit nahrát znovu.`,
            'error'
        );
    }

    setTimeout(() => {
        progressWrap.hidden = true;
    }, 900);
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
