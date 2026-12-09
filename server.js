const { createServer } = require('node:http');
const { randomUUID } = require('node:crypto');

const port = process.env.PORT ?? 3000;
const profileFields = ['name', 'last_name', 'email', 'idea'];
const maxProfileBytes = 64 * 1024;
const routes = new Map([
  ['/', { message: 'Hello from the API!' }],
  ['/health', { status: 'ok' }],
]);

function sendJson(request, response, status, body, headers = {}) {
  const json = JSON.stringify(body);
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(json),
    ...headers,
  });
  response.end(request.method === 'HEAD' ? undefined : json);
}

async function submitProfile(request, response) {
  if (request.method !== 'POST') {
    return sendJson(request, response, 405, { error: 'Method not allowed' }, { Allow: 'POST' });
  }

  const contentType = request.headers['content-type']?.split(';', 1)[0].trim().toLowerCase();
  if (contentType !== 'application/json') {
    return sendJson(request, response, 415, { error: 'Expected application/json' });
  }

  const chunks = [];
  let bytes = 0;
  let input;
  try {
    for await (const chunk of request.iterator({ destroyOnReturn: false })) {
      bytes += chunk.length;
      if (bytes > maxProfileBytes) {
        request.resume();
        return sendJson(request, response, 413, { error: 'Profile exceeds 64 KiB' });
      }
      chunks.push(chunk);
    }
    input = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    if (!response.destroyed) {
      sendJson(request, response, 400, { error: 'Invalid JSON' });
    }
    return;
  }

  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return sendJson(request, response, 400, { error: 'Expected a JSON object' });
  }

  const profile = { profile_id: randomUUID() };
  for (const field of profileFields) {
    if (typeof input[field] !== 'string' || !input[field].trim()) {
      return sendJson(request, response, 400, { error: `${field} is required` });
    }
    profile[field] = input[field].trim();
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email)) {
    return sendJson(request, response, 400, { error: 'Invalid email address' });
  }

  sendJson(request, response, 200, profile);
}

const server = createServer((request, response) => {
  const path = request.url.split('?', 1)[0];
  if (path === '/profile') {
    return submitProfile(request, response);
  }

  const body = routes.get(path);

  if (!body) {
    return sendJson(request, response, 404, { error: 'Not found' });
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return sendJson(request, response, 405, { error: 'Method not allowed' }, {
      Allow: 'GET, HEAD',
    });
  }

  sendJson(request, response, 200, body);
});

server.listen(Number(port), '127.0.0.1', () => {
  console.log(`API listening at http://127.0.0.1:${server.address().port}`);
});
