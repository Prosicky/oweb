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

const lightboxDialog = document.getElementById('lightbox-dialog');
const lightboxTitle = document.getElementById('lightbox-title');
const lightboxCounter = document.getElementById('lightbox-counter');
const lightboxMedia = document.getElementById('lightbox-media');
const lightboxDesc = document.getElementById('lightbox-desc');
const lightboxCloseBtn = document.getElementById('lightbox-close-btn');
const lightboxPrevBtn = document.getElementById('lightbox-prev-btn');
const lightboxNextBtn = document.getElementById('lightbox-next-btn');
const lightboxDeleteBtn = document.getElementById('lightbox-delete-btn');

const MAX_BYTES = 500 * 1024 * 1024;
let selectedItems = [];
let nextQueueId = 1;
let isUploading = false;
let currentLightboxProject = null;
let currentLightboxIndex = 0;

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

function formatAlbumCount(items) {
    const photos = items.filter((i) => i.kind !== 'video').length;
    const videos = items.filter((i) => i.kind === 'video').length;
    const parts = [];
    if (photos > 0) {
        parts.push(photos === 1 ? '1 fotka' : photos < 5 ? `${photos} fotky` : `${photos} fotek`);
    }
    if (videos > 0) {
        parts.push(videos === 1 ? '1 video' : videos < 5 ? `${videos} videa` : `${videos} videí`);
    }
    return parts.join(' • ') || '0 položek';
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
            ? 'Nahrát projekt'
            : `Nahrát album (${selectedItems.length} položek)`;

    selectedItems.forEach((entry) => {
        dropzonePreview.appendChild(createPreviewTile({
            isVideo: entry.isVideo,
            src: entry.url,
            name: entry.file.name,
            size: entry.file.size,
            onRemove: () => {
                if (isUploading) return;
                removeQueueItem(entry.id);
            },
        }));
    });
}

function createPreviewTile({ isVideo, src, name, size, removed = false, onRemove }) {
    const tile = document.createElement('div');
    tile.className = removed ? 'preview-tile is-removed' : 'preview-tile';

    const mediaWrap = document.createElement('div');
    mediaWrap.className = 'preview-tile-media';

    const media = document.createElement(isVideo ? 'video' : 'img');
    if (isVideo) {
        media.muted = true;
        media.playsInline = true;
        media.preload = 'auto';
        media.src = `${src}#t=0.1`;
        media.addEventListener('loadedmetadata', () => {
            try {
                if (media.duration && media.currentTime < 0.05) {
                    media.currentTime = Math.min(0.1, media.duration / 2);
                }
            } catch {
                // Seek není podporován před načtením dat
            }
        }, { once: true });
    } else {
        media.src = src;
        media.alt = name;
    }
    mediaWrap.appendChild(media);

    const badge = document.createElement('span');
    badge.className = 'preview-tile-badge';
    badge.textContent = isVideo ? 'VIDEO' : 'FOTKA';

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'preview-tile-remove';
    removeBtn.setAttribute('aria-label', removed ? `Vrátit ${name}` : `Odebrat ${name}`);
    removeBtn.title = removed ? 'Vrátit zpět' : 'Smazat';
    removeBtn.textContent = removed ? '↺' : '×';
    removeBtn.addEventListener('click', onRemove);

    const info = document.createElement('div');
    info.className = 'preview-tile-info';

    const nameEl = document.createElement('span');
    nameEl.className = 'preview-tile-name';
    nameEl.textContent = name;
    nameEl.title = name;

    const sizeEl = document.createElement('span');
    sizeEl.className = 'preview-tile-size';
    sizeEl.textContent = removed ? 'Smaže se po uložení' : formatBytes(size);

    info.append(nameEl, sizeEl);
    tile.append(mediaWrap, badge, removeBtn, info);
    return tile;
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

function uploadFileRequest(url, file, headers, onProgress) {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', url);
        xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
        xhr.setRequestHeader('X-Filename', encodeURIComponent(file.name));
        Object.entries(headers || {}).forEach(([k, v]) => {
            xhr.setRequestHeader(k, v);
        });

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

    const title = titleInput.value.trim();
    const tag = tagInput.value.trim();
    const description = descInput.value.trim();
    const wide = wideInput.checked;

    if (!title) {
        setStatus('Vyplň prosím název projektu (pro celé album).', 'error');
        titleInput.focus();
        return;
    }

    const batch = selectedItems.slice();
    const total = batch.length;
    let projectId = null;
    let uploadedOk = 0;

    isUploading = true;
    submitBtn.disabled = true;
    resetBtn.disabled = true;
    if (previewClearBtn) previewClearBtn.disabled = true;
    progressWrap.hidden = false;
    setProgress(0, total > 1 ? `0 / ${total}` : '0 %');
    setStatus(total > 1 ? `Nahrávám album (${total} souborů)...` : 'Nahrávám...', 'info');

    try {
        for (let i = 0; i < batch.length; i += 1) {
            const entry = batch[i];
            const progressHandler = (filePct) => {
                const overallPct = ((i + filePct / 100) / total) * 100;
                const label = total > 1 ? `${i + 1}/${total} · ${Math.round(filePct)} %` : `${Math.round(filePct)} %`;
                setProgress(overallPct, label);
            };

            if (!projectId) {
                const created = await uploadFileRequest(
                    '/api/projects',
                    entry.file,
                    {
                        'X-Title': encodeURIComponent(title),
                        'X-Tag': encodeURIComponent(tag),
                        'X-Description': encodeURIComponent(description),
                        'X-Wide': wide ? '1' : '0',
                    },
                    progressHandler
                );
                projectId = created.id;
            } else {
                await uploadFileRequest(
                    `/api/projects/${encodeURIComponent(projectId)}/items`,
                    entry.file,
                    {},
                    progressHandler
                );
            }
            uploadedOk += 1;
            removeQueueItem(entry.id);
        }

        setProgress(100, total > 1 ? `${total}/${total}` : '100 %');
        setStatus(
            total === 1
                ? 'Hotovo! Projekt se přidal do záložky Nafocené projekty.'
                : `Hotovo! Album s ${uploadedOk} položkami se přidalo do záložky Nafocené projekty.`,
            'info'
        );
        uploadForm.reset();
        renderPreviewTiles();
    } catch (error) {
        setStatus(error.message || 'Nahrávání se nezdařilo.', 'error');
    } finally {
        await loadProjects();
        isUploading = false;
        submitBtn.disabled = false;
        resetBtn.disabled = false;
        if (previewClearBtn) previewClearBtn.disabled = false;
        setTimeout(() => {
            progressWrap.hidden = true;
        }, 900);
    }
});

// --- Lightbox ---
function renderLightboxSlide() {
    if (!currentLightboxProject || !currentLightboxProject.items.length) return;
    const items = currentLightboxProject.items;
    const item = items[currentLightboxIndex];

    lightboxTitle.textContent = currentLightboxProject.title || 'Bez názvu';
    lightboxCounter.textContent = items.length > 1 ? `${currentLightboxIndex + 1} / ${items.length}` : '';
    lightboxDesc.textContent = currentLightboxProject.description || '';
    lightboxPrevBtn.hidden = items.length <= 1;
    lightboxNextBtn.hidden = items.length <= 1;

    lightboxMedia.replaceChildren();
    if (item.kind === 'video') {
        const video = document.createElement('video');
        video.src = item.url;
        video.controls = true;
        video.playsInline = true;
        video.autoplay = true;
        lightboxMedia.appendChild(video);
    } else {
        const img = document.createElement('img');
        img.src = item.url;
        img.alt = currentLightboxProject.title || 'Fotka';
        lightboxMedia.appendChild(img);
    }
}

function openLightbox(project, startIndex = 0) {
    if (!lightboxDialog || !project?.items?.length) return;
    currentLightboxProject = project;
    currentLightboxIndex = Math.max(0, Math.min(startIndex, project.items.length - 1));
    renderLightboxSlide();
    if (!lightboxDialog.open) {
        lightboxDialog.showModal();
    }
}

function closeLightbox() {
    if (!lightboxDialog?.open) return;
    const activeVideo = lightboxMedia.querySelector('video');
    if (activeVideo) activeVideo.pause();
    lightboxDialog.close();
}

function stepLightbox(delta) {
    if (!currentLightboxProject?.items?.length) return;
    const len = currentLightboxProject.items.length;
    currentLightboxIndex = (currentLightboxIndex + delta + len) % len;
    renderLightboxSlide();
}

if (lightboxCloseBtn) lightboxCloseBtn.addEventListener('click', closeLightbox);
if (lightboxPrevBtn) lightboxPrevBtn.addEventListener('click', () => stepLightbox(-1));
if (lightboxNextBtn) lightboxNextBtn.addEventListener('click', () => stepLightbox(1));

if (lightboxDialog) {
    lightboxDialog.addEventListener('cancel', () => {
        const activeVideo = lightboxMedia.querySelector('video');
        if (activeVideo) activeVideo.pause();
    });
    if (!('closedBy' in HTMLDialogElement.prototype)) {
        lightboxDialog.addEventListener('click', (event) => {
            if (event.target === lightboxDialog) closeLightbox();
        });
    }
    lightboxDialog.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowLeft') stepLightbox(-1);
        if (event.key === 'ArrowRight') stepLightbox(1);
    });
}

if (lightboxDeleteBtn) {
    lightboxDeleteBtn.addEventListener('click', async () => {
        if (!currentLightboxProject?.items?.length) return;
        const item = currentLightboxProject.items[currentLightboxIndex];
        if (!window.confirm('Opravdu smazat tuto fotku/video?')) return;
        lightboxDeleteBtn.disabled = true;
        try {
            const response = await fetch(
                `/api/projects/${encodeURIComponent(currentLightboxProject.id)}/items/${encodeURIComponent(item.id)}`,
                { method: 'DELETE' }
            );
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(data.error || 'Nepodařilo se smazat položku.');
            }
            currentLightboxProject.items.splice(currentLightboxIndex, 1);
            if (currentLightboxProject.items.length === 0) {
                closeLightbox();
            } else {
                currentLightboxIndex = Math.min(currentLightboxIndex, currentLightboxProject.items.length - 1);
                renderLightboxSlide();
            }
            setStatus('Položka byla smazána.', 'info');
            await loadProjects();
        } catch (error) {
            setStatus(error.message || 'Nepodařilo se smazat položku.', 'error');
        } finally {
            lightboxDeleteBtn.disabled = false;
        }
    });
}

// --- Úprava projektu ---
// Změny se provedou až po „Uložit změny“, „Zrušit“ je zahodí
const editDialog = document.getElementById('edit-dialog');
const editForm = document.getElementById('edit-form');
const editTitleInput = document.getElementById('edit-project-title');
const editTagInput = document.getElementById('edit-project-tag');
const editDescInput = document.getElementById('edit-project-description');
const editItemsEl = document.getElementById('edit-items');
const editFilesInput = document.getElementById('edit-files');
const editDropzone = document.getElementById('edit-dropzone');
const editCountEl = document.getElementById('edit-count');
const editWideInput = document.getElementById('edit-project-wide');
const editStatusEl = document.getElementById('edit-status');
const editSaveBtn = document.getElementById('edit-save-btn');
const editCloseBtn = document.getElementById('edit-close-btn');
const editCancelBtn = document.getElementById('edit-cancel-btn');

let editProject = null;
let editRemovedIds = new Set();
let editNewFiles = [];
let isSavingEdit = false;

function setEditStatus(message, type = '') {
    editStatusEl.textContent = message;
    editStatusEl.className = type ? `form-status ${type}` : 'form-status';
}

function renderEditItems() {
    editItemsEl.replaceChildren();
    editProject.items.forEach((item) => {
        const removed = editRemovedIds.has(item.id);
        editItemsEl.appendChild(createPreviewTile({
            isVideo: item.kind === 'video',
            src: item.url,
            name: item.originalName || item.filename || 'Soubor',
            size: item.size,
            removed,
            onRemove: () => {
                if (isSavingEdit) return;
                if (removed) {
                    editRemovedIds.delete(item.id);
                } else {
                    editRemovedIds.add(item.id);
                }
                renderEditItems();
            },
        }));
    });
    editNewFiles.forEach((entry) => {
        editItemsEl.appendChild(createPreviewTile({
            isVideo: entry.isVideo,
            src: entry.url,
            name: entry.file.name,
            size: entry.file.size,
            onRemove: () => {
                if (isSavingEdit) return;
                URL.revokeObjectURL(entry.url);
                editNewFiles = editNewFiles.filter((other) => other !== entry);
                renderEditItems();
            },
        }));
    });
    const total = editProject.items.length - editRemovedIds.size + editNewFiles.length;
    editCountEl.textContent = `Po uložení v albu: ${total}`;
}

function addEditFiles(fileList) {
    if (isSavingEdit) return;
    const oversized = [];
    Array.from(fileList || []).forEach((file) => {
        if (file.size > MAX_BYTES) {
            oversized.push(file.name);
            return;
        }
        editNewFiles.push({
            file,
            url: URL.createObjectURL(file),
            isVideo: file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(file.name),
        });
    });
    editFilesInput.value = '';
    setEditStatus(
        oversized.length ? `Soubory přesahují 500 MB a nebyly přidány: ${oversized.join(', ')}.` : '',
        oversized.length ? 'error' : ''
    );
    renderEditItems();
}

editFilesInput.addEventListener('change', () => addEditFiles(editFilesInput.files));
editDropzone.addEventListener('dragover', (event) => {
    event.preventDefault();
    editDropzone.classList.add('is-dragover');
});
editDropzone.addEventListener('dragleave', () => editDropzone.classList.remove('is-dragover'));
editDropzone.addEventListener('drop', (event) => {
    event.preventDefault();
    editDropzone.classList.remove('is-dragover');
    addEditFiles(event.dataTransfer?.files);
});
editDropzone.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        editFilesInput.click();
    }
});
editDialog.addEventListener('close', () => {
    editNewFiles.forEach((entry) => URL.revokeObjectURL(entry.url));
    editNewFiles = [];
});

function openEditDialog(project) {
    editProject = { ...project, items: [...project.items] };
    editRemovedIds = new Set();
    editNewFiles = [];
    editForm.reset();
    editTitleInput.value = project.title || '';
    editTagInput.value = project.tag || '';
    editDescInput.value = project.description || '';
    editWideInput.checked = Boolean(project.wide);
    setEditStatus('');
    renderEditItems();
    editDialog.showModal();
    editDialog.scrollTop = 0;
}

function closeEditDialog() {
    if (!isSavingEdit) editDialog.close();
}

editCloseBtn.addEventListener('click', closeEditDialog);
editCancelBtn.addEventListener('click', closeEditDialog);
editDialog.addEventListener('cancel', (event) => {
    if (isSavingEdit) event.preventDefault();
});

async function requestJson(url, options) {
    const response = await fetch(url, options);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(data.error || `Chyba (HTTP ${response.status}).`);
    }
    return data;
}

editForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isSavingEdit) return;

    const title = editTitleInput.value.trim();
    const files = editNewFiles.map((entry) => entry.file);
    if (!title) {
        setEditStatus('Vyplň prosím název projektu.', 'error');
        return;
    }
    if (editProject.items.length - editRemovedIds.size + files.length === 0) {
        setEditStatus('V projektu musí zůstat aspoň jeden soubor. Celý projekt smažeš tlačítkem „Smazat album“.', 'error');
        return;
    }

    const base = `/api/projects/${encodeURIComponent(editProject.id)}`;
    isSavingEdit = true;
    editSaveBtn.disabled = true;
    setEditStatus('Ukládám...', 'info');

    try {
        await requestJson(base, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                title,
                tag: editTagInput.value.trim(),
                description: editDescInput.value.trim(),
                wide: editWideInput.checked,
            }),
        });

        // Nejdřív nahrát nové, až pak mazat — album tak nikdy nezůstane prázdné
        for (let i = 0; i < files.length; i += 1) {
            const updated = await uploadFileRequest(`${base}/items`, files[i], {}, (pct) => {
                setEditStatus(`Nahrávám ${i + 1}/${files.length} · ${Math.round(pct)} %`, 'info');
            });
            editProject.items.push(updated.items[updated.items.length - 1]);
            // Už nahraný soubor se při opakovaném uložení neposílá znovu
            URL.revokeObjectURL(editNewFiles.shift().url);
        }

        for (const itemId of Array.from(editRemovedIds)) {
            await requestJson(`${base}/items/${encodeURIComponent(itemId)}`, { method: 'DELETE' });
            editRemovedIds.delete(itemId);
            editProject.items = editProject.items.filter((item) => item.id !== itemId);
        }

        editDialog.close();
        setStatus('Změny byly uloženy.', 'info');
    } catch (error) {
        setEditStatus(error.message || 'Nepodařilo se uložit změny.', 'error');
        renderEditItems();
    } finally {
        isSavingEdit = false;
        editSaveBtn.disabled = false;
        await loadProjects();
    }
});

function createAlbumBlock(project) {
    const items = Array.isArray(project.items) ? project.items : [];
    const block = document.createElement('article');
    block.className = 'album-block';

    const header = document.createElement('div');
    header.className = 'album-header';

    const info = document.createElement('div');
    info.className = 'album-header-info';

    const titleRow = document.createElement('div');
    titleRow.className = 'album-title-row';

    const title = document.createElement('h3');
    title.className = 'album-title';
    title.textContent = project.title || 'Bez názvu';

    const tag = document.createElement('span');
    tag.className = 'ledger-tag';
    tag.textContent = project.tag || 'Projekt';

    titleRow.append(title, tag);
    info.appendChild(titleRow);

    if (project.description) {
        const desc = document.createElement('p');
        desc.className = 'album-desc';
        desc.textContent = project.description;
        info.appendChild(desc);
    }

    const meta = document.createElement('p');
    meta.className = 'album-meta';
    meta.textContent = [formatAlbumCount(items), formatDate(project.createdAt)].filter(Boolean).join(' • ');
    info.appendChild(meta);

    const actions = document.createElement('div');
    actions.className = 'album-header-actions';

    const openLink = document.createElement('a');
    openLink.className = 'uploaded-open-link';
    openLink.href = '/index.html#fotky';
    openLink.textContent = 'Galerie →';

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn-danger-outline';
    deleteBtn.textContent = 'Smazat album';
    deleteBtn.addEventListener('click', async () => {
        if (!window.confirm(`Opravdu smazat celé album „${project.title || 'Bez názvu'}“?`)) {
            return;
        }
        deleteBtn.disabled = true;
        try {
            const response = await fetch(`/api/projects/${encodeURIComponent(project.id)}`, {
                method: 'DELETE',
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(data.error || 'Nepodařilo se smazat album.');
            }
            setStatus('Album bylo smazáno.', 'info');
            await loadProjects();
        } catch (error) {
            deleteBtn.disabled = false;
            setStatus(error.message || 'Nepodařilo se smazat album.', 'error');
        }
    });

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn-edit-outline';
    editBtn.textContent = 'Edit';
    editBtn.addEventListener('click', () => openEditDialog(project));

    actions.append(openLink, editBtn, deleteBtn);
    header.append(info, actions);
    block.appendChild(header);

    const grid = document.createElement('div');
    grid.className = 'mosaic-grid';

    items.forEach((item, index) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = index === 0 && (items.length === 1 || items.length % 3 === 2)
            ? 'mosaic-tile mosaic-tile-wide'
            : 'mosaic-tile';
        btn.setAttribute('aria-label', `${project.title || 'Projekt'} — položka ${index + 1}`);

        if (item.kind === 'video') {
            const video = document.createElement('video');
            video.muted = true;
            video.playsInline = true;
            video.preload = 'auto';
            video.src = item.url.includes('#') ? item.url : `${item.url}#t=0.1`;
            video.addEventListener('loadedmetadata', () => {
                try {
                    if (video.duration && video.currentTime < 0.05) {
                        video.currentTime = Math.min(0.1, video.duration / 2);
                    }
                } catch {
                    // Seek není podporován před načtením dat
                }
            }, { once: true });
            btn.appendChild(video);

            const badge = document.createElement('span');
            badge.className = 'mosaic-video-badge';
            badge.textContent = '▶ VIDEO';
            btn.appendChild(badge);
        } else {
            const img = document.createElement('img');
            img.src = item.url;
            img.alt = project.title || 'Fotka';
            img.loading = 'lazy';
            btn.appendChild(img);
        }

        btn.addEventListener('click', () => openLightbox(project, index));
        grid.appendChild(btn);
    });

    block.appendChild(grid);
    return block;
}

async function loadProjects() {
    try {
        const response = await fetch('/api/projects', { cache: 'no-store' });
        if (!response.ok) {
            throw new Error('Nepodařilo se načíst položky.');
        }
        const projects = await response.json();
        uploadedList.replaceChildren();

        if (!Array.isArray(projects) || projects.length === 0) {
            uploadedEmpty.hidden = false;
            uploadedCount.textContent = '0 alb';
            return;
        }

        uploadedEmpty.hidden = true;
        uploadedCount.textContent =
            projects.length === 1
                ? '1 album'
                : projects.length < 5
                    ? `${projects.length} alba`
                    : `${projects.length} alb`;

        projects.forEach((project) => {
            uploadedList.appendChild(createAlbumBlock(project));
        });
    } catch {
        setStatus('Nepodařilo se načíst seznam nahraných alb.', 'error');
    }
}

loadProjects();
