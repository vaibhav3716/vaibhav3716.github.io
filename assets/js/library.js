(function () {
  'use strict';

  const search = document.getElementById('book-search');
  const subject = document.getElementById('subject');
  const count = document.getElementById('book-count');
  const clear = document.getElementById('clear-books');
  const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const books = Array.from(document.querySelectorAll('.shelf li'), item => ({
    item,
    text: normalize(item.querySelector('.book-copy').textContent + ' ' + item.dataset.subject)
  }));

  function filter() {
    const terms = normalize(search.value).split(' ');
    let visible = 0;
    for (const { item, text } of books) {
      const matches = (!subject.value || item.dataset.subject === subject.value)
        && terms.every(term => text.includes(term));
      item.hidden = !matches;
      if (matches) visible++;
    }
    count.textContent = visible ? visible + (visible === 1 ? ' book' : ' books') : 'No matching books';
    clear.hidden = !search.value && !subject.value;
    const url = new URL(location.href);
    for (const [key, value] of [['q', search.value], ['subject', subject.value]]) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    history.replaceState(null, '', url);
  }

  const params = new URLSearchParams(location.search);
  search.value = params.get('q') || '';
  subject.value = params.get('subject') || '';
  if (subject.selectedIndex < 0) subject.selectedIndex = 0;
  search.addEventListener('input', filter);
  subject.addEventListener('change', filter);
  clear.addEventListener('click', function () {
    search.value = subject.value = '';
    filter();
    search.focus();
  });
  document.querySelector('.library-tools').hidden = false;
  filter();
})();
