const DEFAULT_ORIGIN = 'https://vaibhav3716.github.io';
const TOKEN_TTL = 25 * 60;
const MAX_BODY_BYTES = 24000;
const PAGE_SIZE = 24;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const enc = new TextEncoder();

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(data, status, origin, extra = {}) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    Vary: 'Origin',
    ...extra
  };
  if (origin) headers['Access-Control-Allow-Origin'] = origin;
  return new Response(JSON.stringify(data), { status, headers });
}

function readString(data, key, { label, min = 0, max }) {
  const value = typeof data[key] === 'string' ? data[key].trim() : '';
  if (value.length < min || value.length > max) {
    throw new RequestError(400, label + ' must be ' + (min ? min + '–' + max : 'at most ' + max) + ' characters.');
  }
  return value;
}

async function readPayload(request) {
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new RequestError(415, 'The request must contain JSON.');
  }
  if (!request.body) throw new RequestError(400, 'The request is empty.');
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let input = '';
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new RequestError(413, 'The post is too long.');
    }
    input += decoder.decode(value, { stream: true });
  }

  try {
    const parsed = JSON.parse(input + decoder.decode());
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
    return parsed;
  } catch {
    throw new RequestError(400, 'The request could not be read.');
  }
}

function clientAddress(request) {
  return request.headers.get('CF-Connecting-IP') || 'unknown';
}

async function signature(env, value) {
  const key = await crypto.subtle.importKey('raw', enc.encode(env.FORUM_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(value)));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

async function issuePostToken(request, env) {
  const expires = Math.floor(Date.now() / 1000) + TOKEN_TTL;
  const nonce = crypto.randomUUID();
  const token = await signature(env, `post:${clientAddress(request)}:${expires}:${nonce}`);
  return `${expires}.${nonce}.${token}`;
}

async function verifyPostToken(request, env, token) {
  const [expires, nonce, proof, extra] = String(token || '').split('.');
  const now = Math.floor(Date.now() / 1000);
  if (extra !== undefined || !/^\d{10}$/.test(expires) || +expires < now || +expires > now + TOKEN_TTL ||
      !UUID.test(nonce) || !/^[0-9a-f]{64}$/.test(proof)) {
    throw new RequestError(403, 'Your posting session expired. Submit again to refresh it.');
  }

  const expected = await signature(env, `post:${clientAddress(request)}:${expires}:${nonce}`);
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) mismatch |= expected.charCodeAt(i) ^ proof.charCodeAt(i);
  if (mismatch) throw new RequestError(403, 'Your posting session expired. Submit again to refresh it.');
}

async function checkRate(request, env, kind, limit) {
  const window = Math.floor(Date.now() / 3_600_000);
  // Store a rotating digest for rate limits, rather than a visitor’s network address.
  const bucket = await signature(env, `rate:${kind}:${window}:${clientAddress(request)}`);
  const [result] = await env.DB.batch([
    env.DB.prepare(`INSERT INTO forum_rate (bucket, window, count) VALUES (?, ?, 1)
      ON CONFLICT(bucket) DO UPDATE SET count = count + 1 WHERE count < ?
      RETURNING count`).bind(bucket, window, limit),
    env.DB.prepare('DELETE FROM forum_rate WHERE window < ?').bind(window - 1)
  ]);
  if (!result.results.length) throw new RequestError(429, 'You reached the posting limit. Try again later.');
}

function cursorValue(url, key) {
  const value = url.searchParams.get(key);
  if (value === null) return null;
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) throw new RequestError(400, 'The page number is invalid.');
  return Number(value);
}

async function listQuestions(db, url) {
  const before = cursorValue(url, 'before') ?? Number.MAX_SAFE_INTEGER;
  const { results } = await db.prepare(`SELECT q.id, q.title, q.body, q.name, q.created_at AS postedAt, q.seq,
    (SELECT COUNT(*) FROM forum_replies r WHERE r.question_id = q.id AND r.hidden = 0) AS replies
    FROM forum_questions q WHERE q.hidden = 0 AND q.seq < ? ORDER BY q.seq DESC LIMIT ?`)
    .bind(before, PAGE_SIZE + 1).all();
  const questions = results.slice(0, PAGE_SIZE);
  return { questions, next: results.length > PAGE_SIZE ? questions.at(-1).seq : null };
}

async function getQuestion(db, id) {
  const question = await db.prepare(`SELECT id, title, body, name, created_at AS postedAt
    FROM forum_questions WHERE id = ? AND hidden = 0`).bind(id).first();
  if (!question) throw new RequestError(404, 'This question is unavailable.');
  return question;
}

async function getThread(db, id, url) {
  const after = cursorValue(url, 'after') ?? 0;
  const question = await getQuestion(db, id);
  const { results } = await db.prepare(`SELECT id, name, body, created_at AS postedAt, seq
    FROM forum_replies WHERE question_id = ? AND hidden = 0 AND seq > ? ORDER BY seq LIMIT ?`)
    .bind(id, after, PAGE_SIZE + 1).all();
  const replies = results.slice(0, PAGE_SIZE);
  return { question, replies, next: results.length > PAGE_SIZE ? replies.at(-1).seq : null };
}

async function postQuestion(request, env, data) {
  const name = readString(data, 'name', { label: 'Your name', min: 2, max: 100 });
  const institute = readString(data, 'institute', { label: 'Your institute', min: 2, max: 180 });
  const email = readString(data, 'email', { label: 'Your email', min: 5, max: 254 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new RequestError(400, 'Enter a valid email address.');
  const title = readString(data, 'title', { label: 'The title', min: 8, max: 140 });
  const body = readString(data, 'body', { label: 'The question', min: 15, max: 5000 });
  const existing = await env.DB.prepare('SELECT id FROM forum_questions WHERE id = ?').bind(data.id).first();
  if (!existing) {
    await checkRate(request, env, 'question', 10);
    await env.DB.prepare(`INSERT INTO forum_questions (id, name, institute, email, title, body, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING`)
      .bind(data.id, name, institute, email, title, body, new Date().toISOString()).run();
  }
  return getQuestion(env.DB, data.id);
}

async function postReply(request, env, id, data) {
  const name = readString(data, 'name', { label: 'Your display name', max: 100 }) || 'Guest';
  const body = readString(data, 'body', { label: 'The answer', min: 5, max: 5000 });
  await getQuestion(env.DB, id);
  const existing = await env.DB.prepare('SELECT id FROM forum_replies WHERE id = ? AND question_id = ?').bind(data.id, id).first();
  if (!existing) {
    await checkRate(request, env, 'reply', 35);
    await env.DB.prepare(`INSERT INTO forum_replies (id, question_id, name, body, created_at)
      SELECT ?, id, ?, ?, ? FROM forum_questions WHERE id = ? AND hidden = 0 ON CONFLICT(id) DO NOTHING`)
      .bind(data.id, name, body, new Date().toISOString(), id).run();
  }
  const reply = await env.DB.prepare(`SELECT id, name, body, created_at AS postedAt
    FROM forum_replies WHERE id = ? AND question_id = ? AND hidden = 0`).bind(data.id, id).first();
  if (!reply) throw new RequestError(404, 'The answer could not be posted.');
  return reply;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const allowed = env.PORTFOLIO_ORIGIN || DEFAULT_ORIGIN;
    const source = request.headers.get('Origin');
    const origin = source === allowed ? allowed : null;
    if (source && !origin) return json({ error: 'This origin cannot use the forum.' }, 403);
    if (request.method === 'OPTIONS') {
      if (!origin) return json({ error: 'This origin cannot use the forum.' }, 403);
      return new Response(null, { status: 204, headers: {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '600',
        Vary: 'Origin'
      } });
    }

    try {
      const base = '/api/doubts';
      const thread = url.pathname.startsWith(base + '/') ? url.pathname.slice(base.length + 1) : '';
      if (request.method === 'GET') {
        if (url.pathname === base) return json(await listQuestions(env.DB, url), 200, origin);
        if (thread === 'token') {
          if (!origin) throw new RequestError(403, 'Open the doubt box from the portfolio.');
          if (!env.FORUM_SECRET || env.FORUM_SECRET.length < 32) throw new RequestError(503, 'Posting is temporarily unavailable.');
          return json({ token: await issuePostToken(request, env) }, 200, origin);
        }
        if (UUID.test(thread)) return json(await getThread(env.DB, thread, url), 200, origin);
      }

      if (request.method === 'POST' && (url.pathname === base || UUID.test(thread))) {
        if (!origin) throw new RequestError(403, 'Open the doubt box from the portfolio.');
        if (!env.FORUM_SECRET || env.FORUM_SECRET.length < 32) throw new RequestError(503, 'Posting is temporarily unavailable.');
        const data = await readPayload(request);
        await verifyPostToken(request, env, data.token);
        if (typeof data.id !== 'string' || !UUID.test(data.id) || data.website) throw new RequestError(400, 'The post could not be submitted.');
        const result = thread ? await postReply(request, env, thread, data) : await postQuestion(request, env, data);
        return json(result, 201, origin);
      }

      return json({ error: 'This forum page does not exist.' }, 404, origin);
    } catch (error) {
      // Do not log submitted fields, tokens, or database errors with bound parameters.
      if (!(error instanceof RequestError)) return json({ error: 'The forum is temporarily unavailable.' }, 500, origin);
      return json({ error: error.message }, error.status, origin);
    }
  }
};
