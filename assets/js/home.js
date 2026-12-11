(function () {
  'use strict';

  var root = document.documentElement;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var canAnimate = typeof Element.prototype.animate === 'function';
  var opening = canAnimate && !reduced.matches && (!location.hash || location.hash === '#home')
    && !document.hidden && window.scrollY === 0;

  if (opening) root.classList.add('sky-entrance');
  var motion;

  function stop() {
    root.classList.remove('sky-entrance');
    if (!motion) return;
    var previous = motion;
    motion = null;
    previous.animations.forEach(function (animation) { animation.cancel(); });
    if (previous.snapshot) previous.snapshot.remove();
  }

  function snapshotSky(sky) {
    var snapshot = document.createElement('canvas');
    snapshot.className = 'sky-previous';
    snapshot.setAttribute('aria-hidden', 'true');
    var width = snapshot.width = sky.width;
    var height = snapshot.height = sky.height;
    var ctx = snapshot.getContext('2d');
    if (!ctx || !width || !height) return null;

    // A second switch can interrupt the reveal. Capture the circle the visitor is actually seeing.
    var circle = getComputedStyle(sky).clipPath.match(/circle\(([\d.]+)%/);
    if (circle) {
      var under = motion && motion.snapshot;
      if (under) ctx.drawImage(under, 0, 0, width, height);
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, Number(circle[1]) * Math.hypot(width, height) / (100 * Math.SQRT2), 0, 2 * Math.PI);
      ctx.clip();
    }
    ctx.drawImage(sky, 0, 0, width, height);
    return snapshot;
  }

  function play(sky, snapshot, intro) {
    var hero = sky.closest('.hero');
    var meteor = hero.querySelector('.sky-meteor');
    var impact = hero.querySelector('.sky-impact');
    var rect = hero.getBoundingClientRect();
    var dx = Math.min(460, rect.width * .47);
    var dy = -Math.min(340, rect.height * .42);
    meteor.style.setProperty('--trail-angle', Math.atan2(dy, dx) + 'rad');
    if (snapshot) sky.before(snapshot);

    var wait = intro ? 190 : 0;
    var flight = 470;
    var land = wait + flight;
    var current = motion = { snapshot: snapshot, animations: [] };
    function animate(element, frames, options) {
      var animation = element.animate(frames, Object.assign({ fill: 'both' }, options));
      current.animations.push(animation);
      return animation;
    }

    animate(meteor, [
      { opacity: 0, transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(.55)', offset: 0 },
      { opacity: 1, offset: .24 },
      { opacity: 1, transform: 'translate(0, 0) scale(1)', offset: .98 },
      { opacity: 0, transform: 'translate(0, 0) scale(.85)' }
    ], { delay: wait, duration: flight, easing: 'cubic-bezier(.36,.02,.72,.46)' });

    animate(impact, [
      { opacity: 0, transform: 'translate(-50%, -50%) scale(.08)' },
      { opacity: .66, transform: 'translate(-50%, -50%) scale(.24)', offset: .25 },
      { opacity: 0, transform: 'translate(-50%, -50%) scale(1.4)' }
    ], { delay: land - 25, duration: 640, easing: 'cubic-bezier(.2,.7,.2,1)' });

    if (intro) {
      animate(hero.querySelector('.hero-details'), [
        { opacity: 0, transform: 'translateY(7px)' }, { opacity: 1, transform: 'translateY(0)' }
      ], { delay: land + 120, duration: 470, easing: 'cubic-bezier(.2,.75,.25,1)' });
    }

    var reveal = animate(sky, [
      { clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(72% at 50% 50%)' }
    ], { delay: land, duration: 900, easing: 'cubic-bezier(.24,.67,.24,1)' });
    reveal.finished.then(function () { if (motion === current) stop(); }, function () {});
  }

  window.HomeSky = {
    transition: function (apply) {
      var sky = document.querySelector('.hero .sky');
      if (!sky || !canAnimate || reduced.matches || document.hidden) return false;
      var bounds = sky.getBoundingClientRect();
      var center = bounds.top + bounds.height / 2;
      if (center < 0 || center > window.innerHeight || !sky.width || !sky.height) return false;

      var snapshot = snapshotSky(sky);
      stop();
      apply();
      play(sky, snapshot, false);
      return true;
    }
  };

  function revealRows() {
    if (reduced.matches || !('IntersectionObserver' in window)) return;
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var card = entry.target;
        var image = card.querySelector('.destination-image');
        observer.unobserve(card);

        function showCard() { card.classList.remove('awaiting-reveal'); }
        if (image.complete) { showCard(); return; }

        card.classList.add('image-pending');
        var timeout = window.setTimeout(showCard, 420);
        function finish() {
          window.clearTimeout(timeout);
          image.removeEventListener('load', finish);
          image.removeEventListener('error', finish);
          card.classList.remove('image-pending');
          showCard();
        }
        image.addEventListener('load', finish);
        image.addEventListener('error', finish);
      });
    }, { threshold: .12 });

    document.querySelectorAll('.destination-card').forEach(function (card) {
      card.classList.add('awaiting-reveal');
      observer.observe(card);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var sky = document.querySelector('.hero .sky');
    if (opening && root.classList.contains('sky-entrance') && sky && window.scrollY < 12 && !reduced.matches && !document.hidden) {
      play(sky, null, true);
    } else {
      root.classList.remove('sky-entrance');
    }
    revealRows();
  });

  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); });
  if (reduced.addEventListener) reduced.addEventListener('change', function () { if (reduced.matches) stop(); });
})();
