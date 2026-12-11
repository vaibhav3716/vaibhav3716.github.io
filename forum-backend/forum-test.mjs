import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import api from './worker.mjs';

const sql = new DatabaseSync(':memory:');
sql.exec(readFileSync(new URL('./drizzle/0000_forum.sql', import.meta.url), 'utf8'));
function wrapper(query, args = []) {
  const statement = sql.prepare(query);
  return {
    bind(...params) { return wrapper(query, params); },
    all() { return { results: statement.all(...args) }; },
    first() { return statement.get(...args) ?? null; },
    run() { return statement.run(...args); }
  };
}
const DB = { prepare: wrapper, batch: queries => {
  sql.exec('BEGIN');
  try { const result = queries.map(q => q.all()); sql.exec('COMMIT'); return result; }
  catch (error) { sql.exec('ROLLBACK'); throw error; }
}};
const origin = 'https://vaibhav3716.github.io';
const start = 'https://doubt-test.example/api/doubts';
const env = { DB, FORUM_SECRET: 'secret-for-unit-testing-not-a-production-credential' };
async function call(path = '', { method = 'GET', data, from = origin } = {}) {
  const response = await api.fetch(new Request(start + path, {
    method, headers: { Origin: from, 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.15' },
    ...(data ? { body: JSON.stringify(data) } : {})
  }), env);
  return { status: response.status, headers: response.headers, data: response.status === 204 ? undefined : await response.json() };
}
assert.equal((await call('', { from: 'https://other.example' })).status, 403);
const preflight = await call('', {method:'OPTIONS'});
assert.equal(preflight.status, 204);
assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), origin);
assert.deepEqual((await call()).data, { questions: [], next: null });

const { data: { token } } = await call('/token');
assert.ok(token);
const id = crypto.randomUUID();
const question = { name: 'Test Student', institute: 'Example Institute', email: 'student@example.test', id, token,
  title: 'Why do stars appear to twinkle?', body: 'Could this be caused by turbulence in Earth’s atmosphere?' };
assert.equal((await call('', { method: 'POST', data: { ...question, institute: '' } })).status, 400);
assert.equal((await call('', { method: 'POST', data: { ...question, token: 'bogus' } })).status, 403);
assert.equal((await call('', { method: 'POST', data: { ...question, body: 'é'.repeat(15000) } })).status, 413);
const posted = await call('', { method: 'POST', data: question });
assert.equal(posted.status, 201);
assert.equal(posted.data.title, question.title);
assert.equal(posted.data.email, undefined);
assert.equal(posted.data.institute, undefined);
assert.equal(sql.prepare('SELECT email FROM forum_questions WHERE id=?').get(id).email, question.email);
const retry = await call('', { method: 'POST', data: { ...question, title: 'A changed retry title' } });
assert.equal(retry.data.title, question.title);
assert.equal((await call()).data.questions.length, 1);

const answer = { id: crypto.randomUUID(), token, body: 'Turbulence changes the refractive index along the light path.' };
const answered = await call('/' + id, { method: 'POST', data: answer });
assert.equal(answered.status, 201);
assert.equal(answered.data.name, 'Guest');
assert.equal((await call('/' + id, { method: 'POST', data: answer })).status, 201);
assert.equal((await call()).data.questions[0].replies, 1);
const thread = await call('/' + id);
assert.equal(thread.data.replies.length, 1);
assert.equal(thread.data.question.email, undefined);

for (let i = 0; i < 9; i++) {
  assert.equal((await call('', { method: 'POST', data: { ...question, id: crypto.randomUUID() } })).status, 201);
}
assert.equal((await call('', { method: 'POST', data: { ...question, id: crypto.randomUUID() } })).status, 429);

const insert = sql.prepare('INSERT INTO forum_questions (id,name,institute,email,title,body,created_at) VALUES (?,?,?,?,?,?,?)');
for (let i = 0; i < 24; i++) insert.run(crypto.randomUUID(), 'Test', 'Private', 'a@b.test', 'Example question', 'Question body', new Date().toISOString());
const first = (await call()).data;
const second = (await call('?before=' + first.next)).data;
assert.equal(first.questions.length, 24);
assert.equal(second.questions.length, 10);
assert.ok(first.questions.every(post => !second.questions.some(next => next.id === post.id)));

sql.prepare('UPDATE forum_questions SET hidden=1 WHERE id=?').run(id);
assert.equal((await call('/' + id)).status, 404);
assert.equal((await call('/' + id, { method: 'POST', data: { ...answer, id: crypto.randomUUID() } })).status, 404);
console.log('Forum tests passed: private contact fields, cross-origin checks, idempotent public posts, replies, pagination, and hiding threads.');
