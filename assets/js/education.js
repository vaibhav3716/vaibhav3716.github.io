(function () {
  'use strict';

  var list = document.querySelector('.education-tabs');
  if (!list) return;
  var tabs = Array.from(list.querySelectorAll('[role="tab"]'));
  var panels = tabs.map(function (tab) {
    var panel = document.getElementById(tab.getAttribute('aria-controls'));
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;
    return panel;
  });

  function select(index, updateURL) {
    tabs.forEach(function (tab, i) {
      var active = i === index;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      panels[i].hidden = !active;
    });
    if (updateURL) {
      var url = new URL(location.href);
      if (index === 1) url.hash = '#coursework';
      else if (url.hash === '#coursework') url.hash = '';
      history.replaceState(history.state, '', url);
    }
  }

  function fromURL() { select(location.hash === '#coursework' ? 1 : 0, false); }
  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { select(i, true); });
    tab.addEventListener('keydown', function (event) {
      var next = i;
      if (event.key === 'ArrowRight') next = (i + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') next = (i + tabs.length - 1) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else return;
      event.preventDefault();
      select(next, true);
      tabs[next].focus();
    });
  });

  fromURL();
  list.hidden = false;
  window.addEventListener('hashchange', fromURL);
})();
