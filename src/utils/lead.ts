import siteConfig from '@generated/docusaurus.config';
import { getTurnstileToken } from './turnstile';

export type LeadSource = 'newsletter' | 'chatbot' | 'enterprise';

export interface LeadInput {
  name: string;
  email: string;
  phone?: string;
  company?: string;
  details: string;
  products: string;
  source: LeadSource;
  honeypot: string;
  formStartedAt: number;
}

const SUBMIT_TIMEOUT_MS = 10_000;
const TURNSTILE_SITE_KEY = String(
  siteConfig.customFields?.turnstileSiteKey ?? ''
);

export async function submitLead(input: LeadInput): Promise<void> {
  const turnstileToken = TURNSTILE_SITE_KEY
    ? await getTurnstileToken(TURNSTILE_SITE_KEY, 'lead')
    : undefined;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), SUBMIT_TIMEOUT_MS);

  try {
    const res = await fetch('/api/lead', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...input, turnstileToken }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Lead submission failed: ${res.status}`);
    }
  } finally {
    clearTimeout(timeout);
  }
}
