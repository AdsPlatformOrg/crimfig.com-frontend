// Browser parts the shared modals need, taken from a test's own page.
exports.modalBrowser = window => Object.fromEntries(['NodeFilter', 'MutationObserver', 'CustomEvent', 'Event', 'KeyboardEvent', 'MouseEvent', 'HTMLInputElement', 'requestAnimationFrame', 'cancelAnimationFrame']
  .map(name => [name, /AnimationFrame$/.test(name) ? window[name].bind(window) : window[name]]));
// A closing modal finishes just after React does. Wait before removing the page.
exports.modalClosed = () => new Promise(done => setTimeout(done, 5));
