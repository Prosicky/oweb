if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/PWA/sw.js', { scope: '/' }).catch(() => {
            // Registrace SW není kritická (např. při nepodporovaném kontextu)
        });
    });
}
