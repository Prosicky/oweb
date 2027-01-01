const dialog = document.getElementById('auth-dialog');
const dialogTitle = document.getElementById('auth-dialog-title');
const closeBtn = document.getElementById('close-auth-btn');
const topAuthBtn = document.getElementById('open-auth-btn');
const loginView = document.getElementById('auth-login-view');
const sectionsView = document.getElementById('auth-sections-view');
const authMessage = document.getElementById('auth-message');
const authWelcome = document.getElementById('auth-welcome');
const sectionList = document.getElementById('auth-section-list');
const logoutBtn = document.getElementById('auth-logout-btn');
const contactDialog = document.getElementById('contact-dialog');
const openContactBtn = document.getElementById('open-contact-btn');
const closeContactBtn = document.getElementById('close-contact-btn');
const contactEmailValue = document.getElementById('contact-email-value');
const copyEmailBtn = document.getElementById('copy-email-btn');
const copyEmailStatus = document.getElementById('copy-email-status');
const viewPanels = Array.from(document.querySelectorAll('[data-view]'));
const viewLinks = Array.from(document.querySelectorAll('[data-view-link]'));
const navLinks = Array.from(document.querySelectorAll('.site-nav [data-view-link]'));
const validViews = new Set(viewPanels.map((panel) => panel.dataset.view));

let currentSession = null;
let copyStatusTimer = null;

function setActiveView(viewName, { updateHash = false, scrollTop = false } = {}) {
    const targetView = validViews.has(viewName) ? viewName : 'uvod';

    viewPanels.forEach((panel) => {
        panel.hidden = panel.dataset.view !== targetView;
    });

    navLinks.forEach((link) => {
        if (link.dataset.viewLink === targetView) {
            link.setAttribute('aria-current', 'page');
        } else {
            link.removeAttribute('aria-current');
        }
    });

    if (updateHash) {
        const nextHash = `#${targetView}`;
        if (window.location.hash !== nextHash) {
            history.pushState(null, '', nextHash);
        }
    }

    if (scrollTop) {
        window.scrollTo({ top: 0, behavior: 'auto' });
    }
}

viewLinks.forEach((link) => {
    link.addEventListener('click', (event) => {
        const targetView = link.dataset.viewLink;
        if (!validViews.has(targetView)) return;
        event.preventDefault();
        setActiveView(targetView, { updateHash: true, scrollTop: true });
    });
});

window.addEventListener('hashchange', () => {
    const hashView = window.location.hash.replace(/^#/, '');
    if (hashView === 'kontakt') return;
    setActiveView(hashView, { scrollTop: true });
});

setActiveView(window.location.hash.replace(/^#/, ''));

// --- Top-layer exit fallback for Firefox / Safari ---
let supportsDisplayTransition;
function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
        return false;
    }
    const probe = document.createElement('div');
    probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = 'none';
    supportsDisplayTransition = getComputedStyle(probe).display === 'block';
    probe.remove();
    return supportsDisplayTransition;
}

function supportsTopLayerExit() {
    return window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay();
}

async function closeDialog(target) {
    if (!target || !target.open) return;
    if (!supportsTopLayerExit()) {
        target.setAttribute('data-closing', '');
        const animations = target.getAnimations({ subtree: true });
        if (animations.length > 0) {
            await Promise.race([
                Promise.allSettled(animations.map((a) => a.finished)),
                new Promise((resolve) => setTimeout(resolve, 600)),
            ]);
        }
        if (!target.hasAttribute('data-closing')) return;
        target.removeAttribute('data-closing');
    }
    target.close();
}

function setupDialogDismiss(target) {
    if (!target) return;
    // Route Esc and native light-dismiss through animated close helper
    target.addEventListener('cancel', (event) => {
        event.preventDefault();
        closeDialog(target);
    });

    // Fallback for browsers without <dialog closedby="any"> (e.g. Safari)
    if (!('closedBy' in HTMLDialogElement.prototype)) {
        target.addEventListener('click', (event) => {
            if (event.target !== target) return;
            const rect = target.getBoundingClientRect();
            const isInside =
                rect.top <= event.clientY &&
                event.clientY <= rect.top + rect.height &&
                rect.left <= event.clientX &&
                event.clientX <= rect.left + rect.width;
            if (!isInside) {
                closeDialog(target);
            }
        });
    }
}

setupDialogDismiss(dialog);
setupDialogDismiss(contactDialog);

function resetCopyStatus() {
    if (copyStatusTimer) {
        clearTimeout(copyStatusTimer);
        copyStatusTimer = null;
    }
    if (copyEmailStatus) {
        copyEmailStatus.textContent = '';
        copyEmailStatus.className = 'form-status';
    }
}

function openContactDialog() {
    if (!contactDialog) return;
    resetCopyStatus();
    if (!contactDialog.open) {
        contactDialog.showModal();
    }
    if (copyEmailBtn) {
        copyEmailBtn.focus();
    }
}

async function copyEmail() {
    const email = contactEmailValue ? contactEmailValue.textContent.trim() : '';
    if (!email) return;

    resetCopyStatus();

    let copied = false;
    if (navigator.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(email);
            copied = true;
        } catch {
            // Fallback below
        }
    }

    if (!copied) {
        const temp = document.createElement('textarea');
        temp.value = email;
        temp.setAttribute('readonly', '');
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        (contactDialog || document.body).appendChild(temp);
        temp.select();
        try {
            copied = document.execCommand('copy');
        } catch {
            copied = false;
        }
        temp.remove();
    }

    if (!copyEmailStatus) return;

    if (copied) {
        copyEmailStatus.textContent = 'E-mail zkopírován.';
        copyEmailStatus.className = 'form-status info centered';
        copyStatusTimer = setTimeout(() => {
            resetCopyStatus();
        }, 2500);
    } else {
        copyEmailStatus.textContent = 'Nepodařilo se zkopírovat automaticky, označ e-mail a stiskni Ctrl+C.';
        copyEmailStatus.className = 'form-status error';
    }
}

if (openContactBtn) {
    openContactBtn.addEventListener('click', openContactDialog);
}
if (closeContactBtn) {
    closeContactBtn.addEventListener('click', () => closeDialog(contactDialog));
}
if (copyEmailBtn) {
    copyEmailBtn.addEventListener('click', copyEmail);
}

function showLoginView() {
    dialogTitle.textContent = 'Přihlášení';
    loginView.hidden = false;
    sectionsView.hidden = true;
    authMessage.textContent = '';
    authMessage.className = 'form-status';
}

function showSectionsView(sections, username) {
    dialogTitle.textContent = 'Vyber sekci';
    loginView.hidden = true;
    sectionsView.hidden = false;
    authWelcome.textContent = `Přihlášeno jako ${username || '—'}`;
    sectionList.replaceChildren();

    sections.forEach((section) => {
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = 'section-tile';

        const textWrap = document.createElement('span');
        const title = document.createElement('span');
        title.className = 'section-tile-title';
        title.textContent = section.name;
        const desc = document.createElement('span');
        desc.className = 'section-tile-desc';
        desc.textContent = section.page;
        textWrap.append(title, desc);

        const arrow = document.createElement('span');
        arrow.setAttribute('aria-hidden', 'true');
        arrow.textContent = '→';

        tile.append(textWrap, arrow);
        tile.addEventListener('click', () => {
            window.location.href = section.page;
        });
        sectionList.appendChild(tile);
    });

    // Otevření aplikace v původním režimu / stažení přidat až po přihlášení
    const classicLink = document.createElement('a');
    classicLink.className = 'btn-secondary btn-full';
    classicLink.href = '/pages/puvodni.html';
    classicLink.textContent = 'Otevřít hlavní přehled';
    sectionList.appendChild(classicLink);
}

function openAuthDialog() {
    if (!dialog) return;
    if (currentSession) {
        showSectionsView(currentSession.sections, currentSession.username);
    } else {
        showLoginView();
    }
    if (!dialog.open) {
        dialog.showModal();
    }
    if (!currentSession) {
        const usernameInput = document.getElementById('auth-username');
        if (usernameInput) usernameInput.focus();
    }
}

// Připojení tlačítek otevírajících přihlašovací okno
if (topAuthBtn) {
    topAuthBtn.addEventListener('click', openAuthDialog);
}
document.querySelectorAll('[data-open-auth]').forEach((btn) => {
    btn.addEventListener('click', openAuthDialog);
});
if (closeBtn) {
    closeBtn.addEventListener('click', () => closeDialog(dialog));
}

// Tichá kontrola existující session (stránka zůstává čistá, jen změní popisek tlačítka)
async function checkSession() {
    try {
        const response = await fetch('/api/me', { cache: 'no-store' });
        if (!response.ok) return;
        const data = await response.json();
        if (data.username && Array.isArray(data.sections) && data.sections.length > 0) {
            currentSession = {
                username: data.username,
                sections: data.sections,
            };
            if (topAuthBtn) {
                topAuthBtn.textContent = data.username;
            }
        }
    } catch {
        // Server nedostupný nebo offline
    }
}

checkSession();

const heroMediaStage = document.getElementById('hero-media-stage');
const heroPlaceholder = document.getElementById('hero-drone-placeholder');
const heroProgress = document.getElementById('hero-progress');
const heroProgressBar = document.getElementById('hero-progress-bar');
const fotkyGallery = document.getElementById('fotky-gallery');

const HERO_IMAGE_DURATION_MS = 6000;
const HERO_VIDEO_FALLBACK_MS = 20000;

let heroSlides = [];
let heroIndex = 0;
let heroTimer = null;
let heroReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function resetHeroProgress() {
    if (!heroProgressBar) return;
    heroProgressBar.style.transition = 'none';
    heroProgressBar.style.width = '0%';
}

function animateHeroProgress(durationMs) {
    if (!heroProgress || !heroProgressBar) return;
    if (heroSlides.length <= 1 || document.hidden || heroReducedMotion) {
        heroProgress.hidden = true;
        resetHeroProgress();
        return;
    }
    heroProgress.hidden = false;
    resetHeroProgress();
    void heroProgressBar.offsetWidth;
    heroProgressBar.style.transition = `width ${durationMs}ms linear`;
    heroProgressBar.style.width = '100%';
}

function updateHeroVideoProgress(video) {
    if (!heroProgress || !heroProgressBar) return;
    if (heroSlides.length <= 1 || document.hidden || heroReducedMotion) {
        heroProgress.hidden = true;
        return;
    }
    if (!video || !Number.isFinite(video.duration) || video.duration <= 0) return;
    heroProgress.hidden = false;
    const pct = Math.max(0, Math.min(100, (video.currentTime / video.duration) * 100));
    heroProgressBar.style.transition = 'width 120ms linear';
    heroProgressBar.style.width = `${pct}%`;
}

function clearHeroTimer() {
    if (heroTimer) {
        clearTimeout(heroTimer);
        heroTimer = null;
    }
}

function scheduleNextHeroSlide(delayMs) {
    clearHeroTimer();
    if (heroSlides.length <= 1 || document.hidden || heroReducedMotion) {
        if (heroProgress) heroProgress.hidden = true;
        return;
    }
    heroTimer = setTimeout(() => {
        showHeroSlide((heroIndex + 1) % heroSlides.length);
    }, delayMs);
}

function showHeroSlide(nextIndex) {
    if (heroSlides.length === 0) return;
    clearHeroTimer();

    const prevSlide = heroSlides[heroIndex];
    if (prevSlide && prevSlide !== heroSlides[nextIndex]) {
        prevSlide.classList.remove('is-active');
        if (prevSlide.tagName === 'VIDEO') {
            prevSlide.pause();
        }
    }

    heroIndex = nextIndex;
    const currentSlide = heroSlides[heroIndex];
    currentSlide.classList.add('is-active');

    if (currentSlide.tagName === 'VIDEO') {
        currentSlide.loop = heroSlides.length === 1;
        try {
            currentSlide.currentTime = 0;
        } catch {
            // Video ještě není připravené
        }
        resetHeroProgress();
        if (heroProgress) heroProgress.hidden = heroSlides.length <= 1 || heroReducedMotion;
        const playPromise = currentSlide.play?.();
        if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
                // Autoplay zablokován — po chvíli přejdi dál
                animateHeroProgress(HERO_IMAGE_DURATION_MS);
                scheduleNextHeroSlide(HERO_IMAGE_DURATION_MS);
            });
        }
        if (heroSlides.length > 1) {
            scheduleNextHeroSlide(HERO_VIDEO_FALLBACK_MS);
        }
    } else {
        animateHeroProgress(HERO_IMAGE_DURATION_MS);
        scheduleNextHeroSlide(HERO_IMAGE_DURATION_MS);
    }
}

function startHeroSlideshow(items) {
    if (!heroMediaStage || !Array.isArray(items) || items.length === 0) return;

    clearHeroTimer();
    heroMediaStage.replaceChildren();
    heroSlides = [];
    heroIndex = 0;

    items.forEach((item) => {
        let el;
        if (item.kind === 'video') {
            el = document.createElement('video');
            el.src = item.url;
            el.muted = true;
            el.playsInline = true;
            el.preload = 'metadata';
            el.addEventListener('timeupdate', () => {
                if (heroSlides[heroIndex] === el) {
                    updateHeroVideoProgress(el);
                }
            });
            el.addEventListener('ended', () => {
                if (heroSlides[heroIndex] === el && heroSlides.length > 1 && !document.hidden) {
                    showHeroSlide((heroIndex + 1) % heroSlides.length);
                }
            });
        } else {
            el = document.createElement('img');
            el.src = item.url;
            el.alt = '';
            el.decoding = 'async';
        }
        el.className = 'hero-media-slide';
        heroMediaStage.appendChild(el);
        heroSlides.push(el);
    });

    if (heroPlaceholder) heroPlaceholder.hidden = true;
    heroMediaStage.hidden = false;
    showHeroSlide(0);
}

document.addEventListener('visibilitychange', () => {
    if (heroSlides.length === 0) return;
    const currentSlide = heroSlides[heroIndex];
    if (document.hidden) {
        clearHeroTimer();
        resetHeroProgress();
        if (currentSlide?.tagName === 'VIDEO') {
            currentSlide.pause();
        }
    } else if (currentSlide) {
        if (currentSlide.tagName === 'VIDEO') {
            currentSlide.play?.().catch(() => {});
            updateHeroVideoProgress(currentSlide);
            scheduleNextHeroSlide(HERO_VIDEO_FALLBACK_MS);
        } else {
            animateHeroProgress(HERO_IMAGE_DURATION_MS);
            scheduleNextHeroSlide(HERO_IMAGE_DURATION_MS);
        }
    }
});

const galleryLightbox = document.getElementById('gallery-lightbox');
const galleryLightboxTitle = document.getElementById('gallery-lightbox-title');
const galleryLightboxCounter = document.getElementById('gallery-lightbox-counter');
const galleryLightboxMedia = document.getElementById('gallery-lightbox-media');
const galleryLightboxDesc = document.getElementById('gallery-lightbox-desc');
const galleryLightboxClose = document.getElementById('gallery-lightbox-close');
const galleryLightboxPrev = document.getElementById('gallery-lightbox-prev');
const galleryLightboxNext = document.getElementById('gallery-lightbox-next');

let currentGalleryAlbum = null;
let currentGalleryIndex = 0;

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
    return parts.join(' • ');
}

function renderGalleryLightbox() {
    if (!currentGalleryAlbum?.items?.length) return;
    const items = currentGalleryAlbum.items;
    const item = items[currentGalleryIndex];

    galleryLightboxTitle.textContent = currentGalleryAlbum.title || 'Bez názvu';
    galleryLightboxCounter.textContent = items.length > 1 ? `${currentGalleryIndex + 1} / ${items.length}` : '';
    galleryLightboxDesc.textContent = currentGalleryAlbum.description || '';
    galleryLightboxPrev.hidden = items.length <= 1;
    galleryLightboxNext.hidden = items.length <= 1;

    galleryLightboxMedia.replaceChildren();
    if (item.kind === 'video') {
        const video = document.createElement('video');
        video.src = item.url;
        video.controls = true;
        video.playsInline = true;
        video.autoplay = true;
        galleryLightboxMedia.appendChild(video);
    } else {
        const img = document.createElement('img');
        img.src = item.url;
        img.alt = currentGalleryAlbum.title || 'Nafocený projekt';
        galleryLightboxMedia.appendChild(img);
    }
}

function openGalleryLightbox(album, startIndex = 0) {
    if (!galleryLightbox || !album?.items?.length) return;
    currentGalleryAlbum = album;
    currentGalleryIndex = Math.max(0, Math.min(startIndex, album.items.length - 1));
    renderGalleryLightbox();
    if (!galleryLightbox.open) {
        galleryLightbox.showModal();
    }
}

function closeGalleryLightbox() {
    if (!galleryLightbox?.open) return;
    const activeVideo = galleryLightboxMedia.querySelector('video');
    if (activeVideo) activeVideo.pause();
    galleryLightbox.close();
}

function stepGalleryLightbox(delta) {
    if (!currentGalleryAlbum?.items?.length) return;
    const len = currentGalleryAlbum.items.length;
    currentGalleryIndex = (currentGalleryIndex + delta + len) % len;
    renderGalleryLightbox();
}

if (galleryLightboxClose) galleryLightboxClose.addEventListener('click', closeGalleryLightbox);
if (galleryLightboxPrev) galleryLightboxPrev.addEventListener('click', () => stepGalleryLightbox(-1));
if (galleryLightboxNext) galleryLightboxNext.addEventListener('click', () => stepGalleryLightbox(1));

if (galleryLightbox) {
    galleryLightbox.addEventListener('cancel', () => {
        const activeVideo = galleryLightboxMedia.querySelector('video');
        if (activeVideo) activeVideo.pause();
    });
    if (!('closedBy' in HTMLDialogElement.prototype)) {
        galleryLightbox.addEventListener('click', (event) => {
            if (event.target === galleryLightbox) closeGalleryLightbox();
        });
    }
    galleryLightbox.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowLeft') stepGalleryLightbox(-1);
        if (event.key === 'ArrowRight') stepGalleryLightbox(1);
    });
}

async function loadFotkyGallery() {
    if (!fotkyGallery && !heroMediaStage) return;
    try {
        const response = await fetch('/api/projects', { cache: 'no-store' });
        if (!response.ok) return;
        const projects = await response.json();
        if (!Array.isArray(projects) || projects.length === 0) return;

        // Normalizace pro případ starších jednopolozkových záznamů
        const albums = projects.map((proj) => {
            if (Array.isArray(proj.items)) return proj;
            return {
                id: proj.id,
                title: proj.title || 'Bez názvu',
                tag: proj.tag || (proj.kind === 'video' ? 'Video' : 'Fotka'),
                description: proj.description || '',
                items: proj.url ? [{ kind: proj.kind || 'image', url: proj.url }] : [],
            };
        }).filter((album) => album.items.length > 0);

        if (albums.length === 0) return;

        // Pro úvodní sekci zploštíme všechna média ze všech alb
        const allMedia = albums.flatMap((album) => album.items);
        startHeroSlideshow(allMedia);

        if (!fotkyGallery) return;
        fotkyGallery.classList.add('is-albums');
        fotkyGallery.replaceChildren();

        albums.forEach((album) => {
            const block = document.createElement('article');
            block.className = 'gallery-album';

            const head = document.createElement('div');
            head.className = 'gallery-album-head';

            const titleRow = document.createElement('div');
            titleRow.className = 'gallery-album-title-row';

            const heading = document.createElement('h3');
            heading.className = 'gallery-album-title';
            heading.textContent = album.title || 'Bez názvu';

            const tags = document.createElement('div');
            tags.className = 'gallery-album-tags';

            const countText = formatAlbumCount(album.items);
            if (countText) {
                const count = document.createElement('span');
                count.className = 'gallery-album-count';
                count.textContent = countText;
                tags.appendChild(count);
            }

            const tag = document.createElement('span');
            tag.className = 'ledger-tag';
            tag.textContent = album.tag || 'Projekt';
            tags.appendChild(tag);

            titleRow.append(heading, tags);
            head.appendChild(titleRow);

            if (album.description) {
                const desc = document.createElement('p');
                desc.className = 'gallery-album-desc';
                desc.textContent = album.description;
                head.appendChild(desc);
            }

            block.appendChild(head);

            const grid = document.createElement('div');
            grid.className = 'mosaic-grid';

            album.items.forEach((item, index) => {
                const tileBtn = document.createElement('button');
                tileBtn.type = 'button';
                if (album.items.length === 1) {
                    tileBtn.className = 'mosaic-tile mosaic-tile-single';
                } else if (index === 0 && album.items.length % 3 === 2) {
                    tileBtn.className = 'mosaic-tile mosaic-tile-wide';
                } else {
                    tileBtn.className = 'mosaic-tile';
                }
                tileBtn.setAttribute('aria-label', `${album.title || 'Projekt'} — otevřít položku ${index + 1}`);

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
                    tileBtn.appendChild(video);

                    const badge = document.createElement('span');
                    badge.className = 'mosaic-video-badge';
                    badge.textContent = '▶ VIDEO';
                    tileBtn.appendChild(badge);
                } else {
                    const img = document.createElement('img');
                    img.src = item.url;
                    img.alt = album.title || 'Nafocený projekt';
                    img.loading = 'lazy';
                    tileBtn.appendChild(img);
                }

                tileBtn.addEventListener('click', () => openGalleryLightbox(album, index));
                grid.appendChild(tileBtn);
            });

            block.appendChild(grid);
            fotkyGallery.appendChild(block);
        });
    } catch {
        // Server nedostupný nebo offline — ponechají se zástupné karty
    }
}

loadFotkyGallery();

if (loginView) {
    loginView.addEventListener('submit', async (event) => {
        event.preventDefault();

        const username = document.getElementById('auth-username').value.trim();
        const password = document.getElementById('auth-password').value;

        authMessage.className = 'form-status';
        authMessage.textContent = '';

        if (!username || !password) {
            authMessage.textContent = 'Vyplň prosím jméno a heslo.';
            authMessage.classList.add('error');
            return;
        }

        try {
            const response = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password }),
            });

            let data = {};
            try {
                data = await response.json();
            } catch {
                // Ne-JSON odpověď
            }

            if (!response.ok) {
                authMessage.textContent = data.error || `Chyba přihlášení (HTTP ${response.status}).`;
                authMessage.classList.add('error');
                return;
            }

            const sections = Array.isArray(data.sections) ? data.sections : [];
            currentSession = {
                username: data.username || username,
                sections,
            };
            if (topAuthBtn) {
                topAuthBtn.textContent = currentSession.username;
            }
            loginView.reset();
            showSectionsView(sections, currentSession.username);
        } catch {
            authMessage.textContent = 'Nepodařilo se spojit se serverem.';
            authMessage.classList.add('error');
        }
    });
}

if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
        try {
            await fetch('/api/logout', { method: 'POST' });
        } finally {
            currentSession = null;
            if (topAuthBtn) {
                topAuthBtn.textContent = 'Přihlásit se';
            }
            showLoginView();
        }
    });
}
