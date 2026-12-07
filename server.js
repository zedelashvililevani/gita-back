const { createServer } = require('node:http');

const port = process.env.PORT ?? 3000;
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

const server = createServer((request, response) => {
  const path = request.url.split('?', 1)[0];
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
