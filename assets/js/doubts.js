(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const endpoint = document.querySelector('meta[name="doubt-box-api"]').content.replace(/\/$/, '');
  const validId = /^[0-9a-f-]{36}$/i;
  const ask = $('ask-question');
  const questionForm = $('question-form');
  const answerForm = $('answer-form');
  const status = $('forum-status');
  let questionId = null;
  let nextQuestion = null;
  let nextReply = null;
  let query;
  let token;
  const submissions = new WeakMap();

  if (!endpoint) {
    $('question-index').hidden = true;
    status.textContent = 'The doubt box is unavailable at the moment.';
    return;
  }
  ask.hidden = false;

  function node(tag, text, className) {
    const item = document.createElement(tag);
    if (className) item.className = className;
    item.textContent = text;
    return item;
  }

  async function request(path, options) {
    const response = await fetch(endpoint + path, { credentials: 'omit', ...options });
    const body = await response.json().catch(() => null);
    if (!response.ok || !body) {
      const error = new Error(body?.error || 'The discussion could not be reached. Please try again.');
      error.status = response.status;
      throw error;
    }
    return body;
  }

  function meta(post) {
    const date = new Date(post.postedAt);
    return post.name + ' · ' + (Number.isFinite(date.getTime()) ? date.toLocaleDateString() : '');
  }

  function displayQuestions(questions) {
    for (const question of questions) {
      if (!validId.test(question.id)) continue;
      const card = node('article', '', 'forum-question');
      const h = node('h3', '');
      const link = node('a', question.title);
      link.href = '#question-' + question.id;
      h.append(link);
      card.append(h, node('p', meta(question) + ' · ' + question.replies + (question.replies === 1 ? ' answer' : ' answers'), 'forum-meta'));
      $('question-list').append(card);
    }
  }

  function displayReply(reply) {
    const list = $('answer-list');
    const id = 'answer-' + reply.id;
    if ($(id)) return;
    list.querySelector('.empty-answers')?.remove();
    const card = node('article', '', 'forum-answer');
    card.id = id;
    card.append(node('p', meta(reply), 'forum-meta'), node('p', reply.body, 'forum-body'));
    list.append(card);
  }

  async function show(append, focus) {
    query?.abort();
    const controller = query = new AbortController();
    const selected = questionId;
    const index = $('question-index'), thread = $('question-thread');
    if (!append) {
      index.hidden = !!selected;
      thread.hidden = !selected;
      $('question-editor').hidden = true;
      $('load-answers').hidden = $('load-questions').hidden = true;
      if (selected) {
        $('thread-title').textContent = 'Question';
        $('thread-meta').textContent = $('thread-body').textContent = '';
        $('answer-list').replaceChildren();
        answerForm.hidden = true;
        answerForm.reset();
        answerForm.querySelector('[role="status"]').textContent = '';
      } else {
        $('question-list').replaceChildren();
      }
    }
    status.textContent = 'Loading…';

    try {
      if (selected) {
        const suffix = append ? '?after=' + nextReply : '';
        const result = await request('/' + selected + suffix, { signal: controller.signal });
        if (query !== controller) return;
        $('thread-title').textContent = result.question.title;
        $('thread-meta').textContent = meta(result.question);
        $('thread-body').textContent = result.question.body;
        if (!append && !result.replies.length) $('answer-list').append(node('p', 'Be the first to answer.', 'empty-answers'));
        result.replies.forEach(displayReply);
        nextReply = result.next;
        $('load-answers').hidden = nextReply === null;
        answerForm.hidden = false;
        if (focus) $('thread-title').focus();
      } else {
        const result = await request(append ? '?before=' + nextQuestion : '', { signal: controller.signal });
        if (query !== controller) return;
        displayQuestions(result.questions);
        if (!append && !result.questions.length) $('question-list').append(node('p', 'There are no questions yet.'));
        nextQuestion = result.next;
        $('load-questions').hidden = nextQuestion === null;
        if (focus) $('questions-h').focus();
      }
      status.textContent = '';
    } catch (error) {
      if (error.name === 'AbortError' || query !== controller) return;
      status.textContent = error.message;
    }
  }

  function followHash(focus) {
    const id = location.hash.slice('#question-'.length);
    questionId = location.hash.startsWith('#question-') && validId.test(id) ? id : null;
    show(false, focus);
  }

  function openEditor() {
    $('question-editor').hidden = false;
    $('ask-h').focus();
  }

  ask.addEventListener('click', openEditor);
  $('cancel-question').addEventListener('click', function () {
    $('question-editor').hidden = true;
    ask.focus();
  });
  $('load-questions').addEventListener('click', function () { show(true, false); });
  $('load-answers').addEventListener('click', function () { show(true, false); });

  async function send(payload, path) {
    for (let attempt = 0; attempt < 2; attempt++) {
      token ||= (await request('/token')).token;
      try {
        return await request(path, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payload, token })
        });
      } catch (error) {
        if (error.status !== 403 || attempt) throw error;
        token = null;
      }
    }
  }

  for (const form of [questionForm, answerForm]) {
    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      const selected = form === answerForm ? questionId : null;
      if (form === answerForm && !selected) return;
      const button = form.querySelector('button[type="submit"]');
      const message = form.querySelector('[role="status"]');
      if (button.disabled) return;
      let submission = submissions.get(form);
      if (!submission || submission.thread !== selected) {
        submission = { thread: selected, id: crypto.randomUUID() };
        submissions.set(form, submission);
      }

      button.disabled = true;
      message.textContent = 'Posting…';
      try {
        const data = Object.fromEntries(new FormData(form));
        const post = await send({ ...data, id: submission.id }, selected ? '/' + selected : '');
        if (submissions.get(form) !== submission) return;
        submissions.delete(form);
        if (selected && questionId !== selected) return;
        form.reset();
        message.textContent = selected ? 'Answer posted.' : '';
        if (selected) displayReply(post);
        else location.hash = 'question-' + post.id;
      } catch (error) {
        if (!selected || questionId === selected) message.textContent = error.message;
      } finally {
        button.disabled = false;
      }
    });
  }

  window.addEventListener('hashchange', function () { followHash(true); });
  followHash(false);
})();
