import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.TWENTY_API_KEY = 'test-twenty-key';
process.env.TURNSTILE_SECRET_KEY = 'test-turnstile-secret';

type Call = { url: string; init: RequestInit };
const calls: Call[] = [];
let turnstileOutcome: Record<string, unknown> = {};

globalThis.fetch = (async (url: string | URL, init: RequestInit = {}) => {
  const href = String(url);
  calls.push({ url: href, init });
  const json = (body: unknown) =>
    new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  if (href.includes('challenges.cloudflare.com')) return json(turnstileOutcome);
  if (href.includes('/people?')) return json({ data: { people: [] } });
  if (href.includes('/companies?')) return json({ data: { companies: [] } });
  if (href.endsWith('/people'))
    return json({ data: { createPerson: { id: 'p1' } } });
  if (href.endsWith('/companies'))
    return json({ data: { createCompany: { id: 'c1' } } });
  if (href.endsWith('/opportunities'))
    return json({ data: { createOpportunity: { id: 'o1' } } });
  if (href.endsWith('/notes'))
    return json({ data: { createNote: { id: 'n1' } } });
  return json({ data: {} });
}) as typeof fetch;

const {
  default: handler,
  normalizePayload,
  sanitizeCompanyName,
} = await import('./lead.ts');

function validBody(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    company: 'Analytical Engines',
    details: 'Fleet of 20',
    products: 'Telemetry',
    source: 'enterprise',
    honeypot: '',
    formStartedAt: Date.now() - 10_000,
    turnstileToken: 'token-from-widget',
    ...overrides,
  };
}

async function submit(body: unknown) {
  calls.length = 0;
  let statusCode = 0;
  let payload: unknown;
  const res = {
    setHeader() {},
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(value: unknown) {
      payload = value;
      return res;
    },
  };
  await handler({ method: 'POST', body } as any, res as any);
  return { statusCode, payload };
}

const twentyWrites = () =>
  calls.filter(c => c.url.includes('twenty') && c.init.method === 'POST');

test('a submission with a valid Turnstile token reaches Twenty', async () => {
  turnstileOutcome = { success: true, action: 'lead', hostname: 'dimo.org' };
  const { statusCode } = await submit(validBody());
  assert.equal(statusCode, 200);
  assert.ok(twentyWrites().length > 0);
});

test('a submission without a Turnstile token writes nothing', async () => {
  turnstileOutcome = { success: true, action: 'lead', hostname: 'dimo.org' };
  const { statusCode } = await submit(validBody({ turnstileToken: undefined }));
  assert.equal(statusCode, 400);
  assert.equal(calls.length, 0);
});

test('a failed Turnstile check writes nothing', async () => {
  turnstileOutcome = { success: false };
  const { statusCode } = await submit(validBody());
  assert.equal(statusCode, 400);
  assert.equal(twentyWrites().length, 0);
});

test('a token issued for another site or action writes nothing', async () => {
  for (const outcome of [
    { success: true, action: 'lead', hostname: 'evil.example' },
    { success: true, action: 'login', hostname: 'dimo.org' },
  ]) {
    turnstileOutcome = outcome;
    const { statusCode } = await submit(validBody());
    assert.equal(statusCode, 400);
    assert.equal(twentyWrites().length, 0);
  }
});

test('the forged fill-time bypass alone no longer gets through', async () => {
  turnstileOutcome = { success: false };
  const { statusCode } = await submit(
    validBody({ formStartedAt: 1, turnstileToken: 'made-up' })
  );
  assert.equal(statusCode, 400);
  assert.equal(twentyWrites().length, 0);
});

test('malformed and oversized submissions are rejected', () => {
  assert.equal(normalizePayload(null), null);
  assert.equal(normalizePayload([validBody()]), null);
  assert.equal(normalizePayload(validBody({ name: 42 })), null);
  assert.equal(normalizePayload(validBody({ details: { a: 1 } })), null);
  assert.equal(normalizePayload(validBody({ name: 'x'.repeat(121) })), null);
  assert.equal(normalizePayload(validBody({ company: 'x'.repeat(121) })), null);
});

test('long free text is cut short, not rejected', () => {
  const payload = normalizePayload(validBody({ details: 'x'.repeat(9000) }));
  assert.equal(payload?.details.length, 5000);
});

test('addresses with filter syntax characters are rejected', async () => {
  turnstileOutcome = { success: true, action: 'lead', hostname: 'dimo.org' };
  for (const email of [
    'a,b@example.com',
    'a"b@example.com',
    'a@exa(mple).com',
    'a@example.com,emails.primaryEmail[neq]:x',
  ]) {
    const { statusCode } = await submit(validBody({ email }));
    assert.equal(statusCode, 400, email);
    assert.equal(calls.length, 0, email);
  }
});

test('company names cannot break out of the quoted filter value', async () => {
  assert.equal(
    sanitizeCompanyName('Acme" , name[neq]:"x'),
    'Acme , name[neq]:x'
  );
  assert.equal(sanitizeCompanyName('Back\\slash\u0000Co'), 'BackslashCo');
  turnstileOutcome = { success: true, action: 'lead', hostname: 'dimo.org' };
  await submit(validBody({ company: 'Acme"),or(name[neq]:"' }));
  const lookup = calls.find(c => c.url.includes('/companies?'));
  const filter = decodeURIComponent(lookup!.url.split('filter=')[1]);
  assert.equal(filter, 'name[eq]:"Acme),or(name[neq]:"');
});
