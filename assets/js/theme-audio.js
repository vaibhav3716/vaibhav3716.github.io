(function () {
  'use strict';

  var button = document.querySelector('.theme-toggle');
  if (!button || !document.currentScript || typeof Audio !== 'function') return;

  var audioDirectory = new URL('../audio/', document.currentScript.src);
  var player;

  // Capture the current theme before the button's normal handler switches it.
  button.addEventListener('click', function () {
    var current = document.documentElement.dataset.theme ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    if (!player) player = new Audio();
    player.pause();
    player.src = new URL(current === 'dark' ? 'theme-day.wav' : 'theme-night.wav', audioDirectory).href;
    var started = player.play();
    if (started) started.catch(function () {});
  }, { capture: true });
})();
