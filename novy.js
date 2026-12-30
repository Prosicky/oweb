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
const installBtn = document.getElementById('install-pwa-btn');

let currentSession = null;
let deferredInstallPrompt = null;

// --- Standard cross-browser PWA install prompt (when offered by browser) ---
window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    if (installBtn) installBtn.hidden = false;
});

if (installBtn) {
    installBtn.addEventListener('click', async () => {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        installBtn.hidden = true;
    });
}

window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    if (installBtn) installBtn.hidden = true;
});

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

async function closeAuthDialog() {
    if (!dialog || !dialog.open) return;
    if (!supportsTopLayerExit()) {
        dialog.setAttribute('data-closing', '');
        const animations = dialog.getAnimations({ subtree: true });
        if (animations.length > 0) {
            await Promise.race([
                Promise.allSettled(animations.map((a) => a.finished)),
                new Promise((resolve) => setTimeout(resolve, 600)),
            ]);
        }
        if (!dialog.hasAttribute('data-closing')) return;
        dialog.removeAttribute('data-closing');
    }
    dialog.close();
}

if (dialog) {
    // Route Esc and native light-dismiss through animated close helper
    dialog.addEventListener('cancel', (event) => {
        event.preventDefault();
        closeAuthDialog();
    });

    // Fallback for browsers without <dialog closedby="any"> (e.g. Safari)
    if (!('closedBy' in HTMLDialogElement.prototype)) {
        dialog.addEventListener('click', (event) => {
            if (event.target !== dialog) return;
            const rect = dialog.getBoundingClientRect();
            const isInside =
                rect.top <= event.clientY &&
                event.clientY <= rect.top + rect.height &&
                rect.left <= event.clientX &&
                event.clientX <= rect.left + rect.width;
            if (!isInside) {
                closeAuthDialog();
            }
        });
    }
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
    closeBtn.addEventListener('click', closeAuthDialog);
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
