import { test } from 'node:test';
import assert from 'node:assert/strict';
import handler, { isBatch, MAX_QUERY_LENGTH } from './mcp.ts';

test('JSON-RPC batches are detected', () => {
  assert.equal(
    isBatch([{ jsonrpc: '2.0', method: 'tools/call', id: 1 }]),
    true
  );
  assert.equal(isBatch('  [{"jsonrpc":"2.0"}]'), true);
  assert.equal(isBatch({ jsonrpc: '2.0', method: 'tools/call', id: 1 }), false);
  assert.equal(isBatch(undefined), false);
});

test('a batch request is refused before any tool runs', async () => {
  let statusCode = 0;
  let body = '';
  const res = {
    set statusCode(code: number) {
      statusCode = code;
    },
    get statusCode() {
      return statusCode;
    },
    setHeader() {},
    end(chunk: string) {
      body = chunk;
    },
    on() {},
  };
  const call = {
    jsonrpc: '2.0',
    method: 'tools/call',
    params: { name: 'search_docs', arguments: { query: 'x' } },
  };
  await handler({ method: 'POST', body: [call, call] } as any, res as any);
  assert.equal(statusCode, 400);
  assert.match(body, /Batch requests are not supported/);
});

test('search queries are capped at a search-sized length', () => {
  assert.equal(MAX_QUERY_LENGTH, 500);
});

test('an oversized query is refused before any embeddings call', async () => {
  const { createServer } = await import('node:http');
  delete process.env.OPENAI_API_KEY;
  const server = createServer((req, res) => {
    let raw = '';
    req.on('data', chunk => (raw += chunk));
    req.on('end', () => {
      handler(Object.assign(req, { body: JSON.parse(raw) }) as any, res);
    });
  });
  await new Promise<void>(resolve => server.listen(0, resolve));
  const { port } = server.address() as { port: number };
  const call = (query: string) =>
    fetch(`http://127.0.0.1:${port}/api/mcp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'search_docs', arguments: { query } },
      }),
    }).then(r => r.text());
  try {
    const tooLong = await call('x'.repeat(MAX_QUERY_LENGTH + 1));
    assert.doesNotMatch(tooLong, /search_docs failed/);
    assert.match(tooLong, /500|too_big|too big/i);
    // A normal query passes validation and reaches the embeddings step,
    // which fails here only because no OpenAI key is set.
    assert.match(
      await call('how do I get a vehicle JWT'),
      /search_docs failed/
    );
  } finally {
    server.close();
  }
});
