import type { IncomingMessage, ServerResponse } from 'node:http';

// Vercel's Node.js runtime adds body parsing and the status()/json() helpers
// to every function in api/. These are the parts of @vercel/node's
// VercelRequest/VercelResponse used here, declared locally so the package
// (dev tooling that pins its own vulnerable undici) isn't installed for types.
type VercelRequest = IncomingMessage & { body: unknown };
type VercelResponse = ServerResponse & {
  status(statusCode: number): VercelResponse;
  json(body: unknown): VercelResponse;
};

const MIN_FILL_TIME_MS = 1500;
// Plain addresses only. Twenty's REST filter syntax gives meaning to commas,
// quotes, brackets and parentheses, so none of them may reach a filter.
const EMAIL_RE =
  /^[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
const TWENTY_API_URL =
  process.env.TWENTY_API_URL || 'https://api.twenty.com/rest';
const TWENTY_API_KEY = process.env.TWENTY_API_KEY;
const TURNSTILE_SECRET_KEY = process.env.TURNSTILE_SECRET_KEY;
const TURNSTILE_VERIFY_URL =
  'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const TURNSTILE_ACTION = 'lead';
const TURNSTILE_HOSTNAMES = new Set(['dimo.org', 'www.dimo.org']);

// Identity fields over these lengths are rejected; free text is cut short.
const MAX_LENGTHS = {
  name: 120,
  email: 254,
  phone: 40,
  company: 120,
  turnstileToken: 2048,
} as const;
const MAX_DETAILS_LENGTH = 5000;
const MAX_PRODUCTS_LENGTH = 500;

type LeadSource = 'newsletter' | 'chatbot' | 'enterprise';

interface LeadPayload {
  name: string;
  email: string;
  phone?: string;
  company?: string;
  details: string;
  products: string;
  source: LeadSource;
  honeypot: string;
  formStartedAt: number;
  turnstileToken?: string;
}

function isValidEmail(email: string): boolean {
  return email.length <= MAX_LENGTHS.email && EMAIL_RE.test(email);
}

const isOptionalString = (value: unknown) =>
  value === undefined || value === null || typeof value === 'string';

// Rejects anything that isn't the shape the site's forms send, then trims and
// caps the free-text fields. Returns null when the submission is malformed.
export function normalizePayload(raw: unknown): LeadPayload | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const p = raw as Record<string, unknown>;
  if (typeof p.name !== 'string' || typeof p.email !== 'string') return null;
  for (const key of [
    'phone',
    'company',
    'details',
    'products',
    'honeypot',
    'turnstileToken',
  ]) {
    if (!isOptionalString(p[key])) return null;
  }
  const str = (value: unknown) => (typeof value === 'string' ? value : '');
  const payload: LeadPayload = {
    name: p.name.trim(),
    email: p.email.trim().toLowerCase(),
    phone: str(p.phone).trim() || undefined,
    company: sanitizeCompanyName(str(p.company)) || undefined,
    details: str(p.details).slice(0, MAX_DETAILS_LENGTH),
    products: str(p.products).slice(0, MAX_PRODUCTS_LENGTH),
    source: p.source as LeadSource,
    honeypot: str(p.honeypot),
    formStartedAt: typeof p.formStartedAt === 'number' ? p.formStartedAt : 0,
    turnstileToken: str(p.turnstileToken) || undefined,
  };
  if (
    payload.name.length > MAX_LENGTHS.name ||
    (payload.phone?.length ?? 0) > MAX_LENGTHS.phone ||
    (payload.company?.length ?? 0) > MAX_LENGTHS.company ||
    (payload.turnstileToken?.length ?? 0) > MAX_LENGTHS.turnstileToken
  ) {
    return null;
  }
  return payload;
}

// Company names go into a quoted Twenty filter value: drop the characters
// that could close the quote or escape out of it, and control characters.
export function sanitizeCompanyName(name: string): string {
  // eslint-disable-next-line no-control-regex
  return name.replace(/["\\\u0000-\u001f\u007f]/g, '').trim();
}

// Cloudflare Turnstile. Required once TURNSTILE_SECRET_KEY is set; until then
// the endpoint keeps the honeypot and fill-time checks only.
export async function verifyTurnstile(token: string | undefined) {
  if (!TURNSTILE_SECRET_KEY) return true;
  if (!token) return false;
  try {
    const res = await fetch(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        secret: TURNSTILE_SECRET_KEY,
        response: token,
      }),
    });
    if (!res.ok) return false;
    const outcome = (await res.json()) as {
      success?: boolean;
      action?: string;
      hostname?: string;
    };
    return (
      outcome.success === true &&
      outcome.action === TURNSTILE_ACTION &&
      TURNSTILE_HOSTNAMES.has(outcome.hostname ?? '')
    );
  } catch (err) {
    console.error('Turnstile verification failed:', err);
    return false;
  }
}

async function twentyFetch(path: string, init: RequestInit) {
  const res = await fetch(`${TWENTY_API_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${TWENTY_API_KEY}`,
      'Content-Type': 'application/json',
      ...init.headers,
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Twenty API ${path} failed: ${res.status} ${body}`);
  }
  return res.json();
}

async function findPersonIdByEmail(email: string): Promise<string | null> {
  const filter = encodeURIComponent(`emails.primaryEmail[eq]:${email}`);
  const data = await twentyFetch(`/people?filter=${filter}`, {
    method: 'GET',
  });
  const person = data?.data?.people?.[0];
  return person?.id ?? null;
}

const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.co.uk',
  'outlook.com',
  'hotmail.com',
  'icloud.com',
  'aol.com',
  'protonmail.com',
  'live.com',
  'msn.com',
  'me.com',
]);

const MAIL_SUBDOMAIN_PREFIXES = new Set([
  'mail',
  'email',
  'smtp',
  'webmail',
  'mx',
]);

function inferCompanyNameFromEmail(email: string): string | null {
  const domain = email.split('@')[1]?.toLowerCase();
  if (!domain || FREE_EMAIL_DOMAINS.has(domain)) return null;
  const parts = domain.split('.');
  const base =
    parts.length > 2 && MAIL_SUBDOMAIN_PREFIXES.has(parts[0])
      ? parts[1]
      : parts[0];
  if (!base) return null;
  return base.charAt(0).toUpperCase() + base.slice(1);
}

function resolveCompanyName(
  email: string,
  payload: LeadPayload
): string | null {
  const explicit = payload.company?.trim();
  if (explicit) return explicit;
  return inferCompanyNameFromEmail(email);
}

async function findOrCreateCompanyIdByName(name: string): Promise<string> {
  const filter = encodeURIComponent(`name[eq]:"${name}"`);
  const data = await twentyFetch(`/companies?filter=${filter}`, {
    method: 'GET',
  });
  const existing = data?.data?.companies?.[0];
  if (existing) return existing.id;
  const created = await twentyFetch('/companies', {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
  return created.data.createCompany.id;
}

async function createPerson(
  email: string,
  payload: LeadPayload
): Promise<string> {
  const [firstName, ...rest] = payload.name.trim().split(/\s+/);
  const data = await twentyFetch('/people', {
    method: 'POST',
    body: JSON.stringify({
      name: {
        firstName: firstName || payload.name,
        lastName: rest.join(' '),
      },
      emails: { primaryEmail: email },
      ...(payload.phone
        ? { phones: { primaryPhoneNumber: payload.phone } }
        : {}),
    }),
  });
  return data.data.createPerson.id;
}

const SOURCE_LABELS: Record<LeadSource, string> = {
  newsletter: 'Newsletter Signup',
  chatbot: 'Chatbot Inquiry',
  enterprise: 'Enterprise Inquiry',
};

function detailsToBlocknote(text: string): string {
  const paragraphs = text.split('\n').map((line, i) => ({
    id: `block-${i}`,
    type: 'paragraph',
    props: {
      textColor: 'default',
      backgroundColor: 'default',
      textAlignment: 'left',
    },
    content: line ? [{ type: 'text', text: line, styles: {} }] : [],
    children: [],
  }));
  return JSON.stringify(paragraphs);
}

async function createOpportunity(
  personId: string,
  email: string,
  payload: LeadPayload,
  companyId: string | undefined,
  companyName: string | null
): Promise<void> {
  const label = companyName ?? email;
  const data = await twentyFetch('/opportunities', {
    method: 'POST',
    body: JSON.stringify({
      name: `${label} - ${SOURCE_LABELS[payload.source]}`,
      pointOfContactId: personId,
      ...(companyId ? { companyId } : {}),
    }),
  });
  const opportunityId = data.data.createOpportunity.id;

  const noteBody = [
    payload.products ? `Products: ${payload.products}` : null,
    payload.details ? `Details: ${payload.details}` : null,
  ]
    .filter(Boolean)
    .join('\n');
  if (!noteBody) return;

  const note = await twentyFetch('/notes', {
    method: 'POST',
    body: JSON.stringify({
      title: `${label} - ${SOURCE_LABELS[payload.source]}`,
      bodyV2: { blocknote: detailsToBlocknote(noteBody) },
    }),
  });
  const noteId = note.data.createNote.id;

  await twentyFetch('/noteTargets', {
    method: 'POST',
    body: JSON.stringify({
      noteId,
      targetOpportunityId: opportunityId,
    }),
  });
}

const VALID_SOURCES = new Set<LeadSource>([
  'newsletter',
  'chatbot',
  'enterprise',
]);

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const payload = normalizePayload(req.body);

  if (!payload) {
    res.status(400).json({ error: 'Invalid submission' });
    return;
  }

  if (!TWENTY_API_KEY) {
    console.error('TWENTY_API_KEY is not configured');
    res
      .status(500)
      .json({ error: 'Failed to submit. Please try again later.' });
    return;
  }

  if (payload.honeypot) {
    res.status(400).json({ error: 'Invalid submission' });
    return;
  }
  if (
    !payload.formStartedAt ||
    Date.now() - payload.formStartedAt < MIN_FILL_TIME_MS
  ) {
    res.status(400).json({ error: 'Invalid submission' });
    return;
  }
  if (!payload.email || !isValidEmail(payload.email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (!payload.name || !payload.source || !VALID_SOURCES.has(payload.source)) {
    res.status(400).json({ error: 'Missing required fields.' });
    return;
  }
  if (!(await verifyTurnstile(payload.turnstileToken))) {
    res.status(400).json({ error: 'Invalid submission' });
    return;
  }

  const email = payload.email;

  try {
    let personId = await findPersonIdByEmail(email);
    if (!personId) {
      personId = await createPerson(email, payload);
    }
    const companyName = resolveCompanyName(email, payload);
    const companyId = companyName
      ? await findOrCreateCompanyIdByName(companyName)
      : undefined;
    await createOpportunity(personId, email, payload, companyId, companyName);
    res.status(200).json({ ok: true });
  } catch (err) {
    console.error('Twenty CRM lead submission failed:', err);
    res
      .status(502)
      .json({ error: 'Failed to submit. Please try again later.' });
  }
}
