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
    previous.forEach(function (animation) { animation.cancel(); });
  }

  function playIntro(sky) {
    var hero = sky.closest('.hero');
    var meteor = hero.querySelector('.sky-meteor');
    var impact = hero.querySelector('.sky-impact');
    var rect = hero.getBoundingClientRect();
    var dx = Math.min(620, rect.width * .55);
    var dy = -Math.min(470, rect.height * .48);
    meteor.style.setProperty('--trail-angle', Math.atan2(dy, dx) + 'rad');

    var words = hero.querySelectorAll('.hero-name-word');
    var nameDuration = 560;
    var nameStagger = 125;
    var launch = nameDuration + Math.max(0, words.length - 1) * nameStagger + 70;
    var flight = 385;
    var land = launch + flight;
    var current = motion = [];
    function animate(element, frames, options) {
      var animation = element.animate(frames, Object.assign({ fill: 'both' }, options));
      current.push(animation);
      // Cancelling the intro rejects unfinished animations.
      animation.finished.catch(function () {});
      return animation;
    }

    words.forEach(function (word, index) {
      animate(word, [
        { opacity: 0, transform: 'translateY(85%) rotate(5deg)' },
        { opacity: 1, transform: 'translateY(0) rotate(0deg)' }
      ], { delay: index * nameStagger, duration: nameDuration, easing: 'cubic-bezier(.16,1,.3,1)' });
    });

    var comet = animate(meteor, [
      { opacity: 0, transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(.55)' },
      { opacity: .92, transform: 'translate(' + dx * .89 + 'px, ' + dy * .89 + 'px) scale(.72)', offset: .22 },
      { opacity: 1, transform: 'translate(0, 0) scale(1)', offset: .97 },
      { opacity: 0, transform: 'translate(0, 0) scale(.85)' }
    ], { delay: launch, duration: flight, easing: 'cubic-bezier(.42,.04,.88,.62)' });

    animate(impact, [
      { opacity: 0, transform: 'translate(-50%, -50%) scale(.08)' },
      { opacity: .56, transform: 'translate(-50%, -50%) scale(.31)', offset: .22 },
      { opacity: 0, transform: 'translate(-50%, -50%) scale(1.4)' }
    ], { delay: land, duration: 640, easing: 'cubic-bezier(.2,.7,.2,1)' });

    animate(hero.querySelector('.hero-details'), [
      { opacity: 0, transform: 'translateY(7px)' }, { opacity: 1, transform: 'translateY(0)' }
    ], { delay: land + 120, duration: 520, easing: 'cubic-bezier(.16,1,.3,1)' });
    var finish = animate(sky, [
      { clipPath: 'circle(0% at 50% 50%)' },
      { clipPath: 'circle(31% at 50% 50%)', offset: .46 },
      { clipPath: 'circle(74% at 50% 50%)' }
    ], { delay: land, duration: 870, easing: 'cubic-bezier(.22,.82,.28,1)' });

    comet.finished.then(function () {
      if (motion === current && window.Sky) window.Sky.lookIn();
    }, function () {});
    finish.finished.then(function () { if (motion === current) stop(); }, function () {});
  }

  window.HomeSky = { cancelIntro: stop };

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
      playIntro(sky);
    } else {
      root.classList.remove('sky-entrance');
    }
    revealRows();
  });

  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); });
  if (reduced.addEventListener) reduced.addEventListener('change', function () { if (reduced.matches) stop(); });
})();
