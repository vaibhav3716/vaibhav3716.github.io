(function () {
  'use strict';

  if (!document.currentScript || typeof Audio !== 'function') return;

  var player = new Audio();
  player.preload = 'auto';
  player.src = new URL('../audio/ui-click.wav', document.currentScript.src).href;

  function playClick() {
    var ready = player.readyState >= 2;
    if (ready) player.currentTime = 0;
    var started = player.play();
    if (started) started.catch(function () {});
    return ready;
  }

  var clickable = 'a[href], button, summary, input:not([type="hidden"]), select, textarea, ' +
    '[role="button"], [role="tab"], [role="switch"], [role="menuitem"], .facts-js .fact';
  var readyClicks = new WeakSet();
  var navigationTimer;
  document.addEventListener('click', function (event) {
    if (!event.isTrusted || event.button !== 0) return;
    var target = event.target;
    var control = target.closest && target.closest(clickable);
    var isLightboxBackdrop = target.id === 'lightbox';
    if ((!control && !isLightboxBackdrop) ||
        (control && control.closest(':disabled, [aria-disabled="true"], [inert]'))) return;
    if (playClick()) readyClicks.add(event);
  }, true);

  document.addEventListener('click', function (event) {
    if (!readyClicks.has(event)) return;

    // Give the click audio a brief head start before same-tab page changes.
    // Modified clicks, downloads, hashes and script-handled links stay native.
    var control = event.target.closest('a[href]');
    if (!control || event.defaultPrevented ||
        event.metaKey || event.ctrlKey || event.altKey || event.shiftKey ||
        control.hasAttribute('download') || (control.target && control.target !== '_self')) return;
    var next = new URL(control.href, window.location.href);
    if (next.origin !== window.location.origin || !/(?:\.html|\/)$/i.test(next.pathname) ||
        (next.pathname === window.location.pathname && next.search === window.location.search)) return;

    event.preventDefault();
    clearTimeout(navigationTimer);
    navigationTimer = setTimeout(function () { window.location.assign(next.href); }, 65);
  });

  document.addEventListener('auxclick', function (event) {
    if (event.isTrusted && event.button === 1 && event.target.closest &&
        event.target.closest('a[href]')) playClick();
  });

  document.addEventListener('sky-object-activate', playClick);
})();
