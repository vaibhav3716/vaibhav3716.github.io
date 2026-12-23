/* ------------------------------------------------------------------
   Day or night in Mumbai.

   The theme follows the Sun: the paper theme while it is up in Mumbai,
   the dark theme after sunset. It is decided before the page is drawn,
   so there is no flash of the wrong theme. "See the sky above you"
   makes it follow the visitor's own location instead, until they leave
   the page. That location never leaves the browser.

   Choosing a theme with the switch overrides this until the tab is
   closed. Otherwise the theme changes by itself at sunrise and sunset.
------------------------------------------------------------------- */
(function () {
  'use strict';

  var D2R = Math.PI / 180;
  var root = document.documentElement;
  var place = { lat: 19.076, lon: 72.878 }, chosen = null, listeners = [];

  // Altitude of the Sun in degrees (low-precision solar position, good to a few arcminutes)
  function sunAltitude(lat, lon, ms) {
    var d = ms / 86400000 - 10957.5;                       // days since J2000.0
    var g = (357.529 + 0.98560028 * d) * D2R;              // mean anomaly
    var L = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * D2R;
    var e = (23.439 - 0.00000036 * d) * D2R;               // obliquity of the ecliptic
    var ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
    var dec = Math.asin(Math.sin(e) * Math.sin(L));
    var ha = (280.46061837 + 360.98564736629 * d + lon) * D2R - ra;
    var phi = lat * D2R;
    return Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(ha)) / D2R;
  }

  // Day from sunrise to sunset (the Sun's upper edge on the horizon)
  function themeNow() {
    return sunAltitude(place.lat, place.lon, Date.now()) > -0.833 ? 'light' : 'dark';
  }

  function paint(theme) {
    root.dataset.theme = theme;
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < metas.length; i++) metas[i].setAttribute('content', theme === 'dark' ? '#000000' : '#F3ECDA');
  }

  function check(source) {
    if (chosen) return;
    var next = themeNow();
    if (next === root.dataset.theme) return;
    if (listeners.length) listeners.forEach(function (fn) { fn(next, source); });
    else { paint(next); if (window.Sky) window.Sky.set(next, false); }
  }

  try {
    chosen = sessionStorage.getItem('theme');
    localStorage.removeItem('theme');      // an older version of the site remembered the switch forever
  } catch (e) {}
  paint(chosen || themeNow());

  setInterval(check, 60000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) check(); });

  window.DayNight = {
    paint: paint,
    // The visitor picked a theme with the switch: keep it until the tab is closed
    choose: function (theme) {
      chosen = theme;
      try { sessionStorage.setItem('theme', theme); } catch (e) {}
    },
    // "See the sky above you": follow day or night at the visitor's real location,
    // even over a theme they picked with the switch
    // (source: the button pressed, so the theme can spread out from it)
    follow: function (lat, lon, source) {
      place = { lat: lat, lon: lon }; chosen = null;
      try { sessionStorage.removeItem('theme'); } catch (e) {}
      check(source);
    },
    onChange: function (fn) { listeners.push(fn); },
    sunAltitude: sunAltitude
  };
})();
