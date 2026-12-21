// Installing the game as an app. Kept apart from the rest: without this file (and sw.js, and the
// manifest line in index.html) the game is the same page as before.
//   - registers the offline store (sw.js)
//   - shows an "Install app" button when the browser offers installing
//   - on an iPhone, where the browser offers nothing, says where the menu entry is
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
const state = { secure: isSecureContext, standalone, canInstall: false, offlineReady: false, note: '' }
window.APP = state

const btn = document.createElement('button'); btn.id = 'install'; btn.textContent = 'Install app'; btn.hidden = true
document.getElementById('sound')?.after(btn)
const say = (text) => { state.note = text; const r = document.getElementById('report'); if (r && text) { r.className = ''; r.textContent = text } }

if (!isSecureContext) state.note = 'Installing needs an https address (or this device itself); this page was opened over plain http.'
else if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register(new URL('../sw.js', import.meta.url)).then(() => navigator.serviceWorker.ready).then(() => { state.offlineReady = true }).catch((e) => { state.note = 'offline store failed: ' + e.message })
}
let offer = null
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; state.canInstall = true; btn.hidden = standalone })
addEventListener('appinstalled', () => { btn.hidden = true; state.canInstall = false; say('Installed. Open it from your home screen.') })
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) && !standalone
if (ios && isSecureContext) btn.hidden = false
btn.onclick = async () => {
  if (offer) { offer.prompt(); await offer.userChoice; offer = null; btn.hidden = true }
  else if (ios) say('On an iPhone: tap the Share button, then "Add to Home Screen".')
}
