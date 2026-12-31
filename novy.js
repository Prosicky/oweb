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

let currentSession = null;
let copyStatusTimer = null;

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
