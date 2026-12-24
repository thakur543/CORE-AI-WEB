(() => {
  const button = document.getElementById('coreInstallApp');
  const dialog = document.getElementById('coreInstallDialog');
  const status = document.getElementById('coreInstallStatus');
  if (!button || !dialog || !status) return;
  let deferredPrompt = null;
  const nativeContainer = ['core-ai.local','appassets.androidplatform.net'].includes(location.hostname);
  let installed = nativeContainer || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const render = () => {
    button.textContent = installed ? 'App installed' : 'Install CORE AI';
    button.setAttribute('aria-label', button.textContent);
  };
  render();
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredPrompt = event;
    render();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null; installed = true; render();
    if (dialog.open) dialog.close();
  });
  button.addEventListener('click', async () => {
    if (deferredPrompt && !installed) {
      const prompt = deferredPrompt; deferredPrompt = null;
      try { await prompt.prompt(); await prompt.userChoice; }
      catch (_) { dialog.showModal(); }
    } else { dialog.showModal(); }
  });
  dialog.querySelector('[data-close-install]').addEventListener('click', () => dialog.close());
  // Avoid registering on the privileged native observation preview. PWA is a browser-only client.
  if (!nativeContainer && window.isSecureContext && 'serviceWorker' in navigator && location.port !== '39328') {
    navigator.serviceWorker.register('./core-app-sw.js', {scope: './'}).then(async () => {
      await navigator.serviceWorker.ready;
      status.textContent = 'Offline app assets cached. Your encrypted profiles remain on this device.';
    }).catch(() => { status.textContent = 'App installation is available through your browser; offline caching is unavailable.'; });
  } else if(nativeContainer) { status.textContent = 'Native preview includes the approved CORE-LM and local workspace assets.'; } else { status.textContent = 'Use this browser online. Native device access is not part of the installed web app.'; }
})();
