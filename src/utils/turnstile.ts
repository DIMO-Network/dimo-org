const SCRIPT_SRC =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const TOKEN_TIMEOUT_MS = 60_000;

interface TurnstileOptions {
  sitekey: string;
  action: string;
  appearance: 'interaction-only';
  callback: (token: string) => void;
  'error-callback': () => void;
  'timeout-callback': () => void;
  'expired-callback': () => void;
}

interface TurnstileApi {
  render(container: HTMLElement, options: TurnstileOptions): string;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let scriptLoad: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!scriptLoad) {
    scriptLoad = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = SCRIPT_SRC;
      script.async = true;
      script.onload = () =>
        window.turnstile
          ? resolve(window.turnstile)
          : reject(new Error('Turnstile did not load'));
      script.onerror = () => {
        scriptLoad = null;
        script.remove();
        reject(new Error('Turnstile did not load'));
      };
      document.head.appendChild(script);
    });
  }
  return scriptLoad;
}

// Runs a Cloudflare Turnstile check and resolves with its one-time token.
// Most visitors never see it; when Cloudflare wants a click, the widget shows
// at the bottom of the screen until it is solved.
export async function getTurnstileToken(
  siteKey: string,
  action: string
): Promise<string> {
  const turnstile = await loadTurnstile();
  const container = document.createElement('div');
  Object.assign(container.style, {
    position: 'fixed',
    bottom: '16px',
    left: '50%',
    transform: 'translateX(-50%)',
    zIndex: '10000',
  });
  document.body.appendChild(container);

  let widgetId: string | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<string>((resolve, reject) => {
      const fail = () => reject(new Error('Turnstile check failed'));
      timer = setTimeout(fail, TOKEN_TIMEOUT_MS);
      widgetId = turnstile.render(container, {
        sitekey: siteKey,
        action,
        appearance: 'interaction-only',
        callback: resolve,
        'error-callback': fail,
        'timeout-callback': fail,
        'expired-callback': fail,
      });
    });
  } finally {
    clearTimeout(timer);
    if (widgetId) turnstile.remove(widgetId);
    container.remove();
  }
}
