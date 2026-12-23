type Umami = { track: (name: string, data?: Record<string, string>) => void };

declare global {
  interface Window {
    umami?: Umami;
  }
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

let deferred: BeforeInstallPromptEvent | null = null;

function track(name: string, data?: Record<string, string>): void {
  const send = () => {
    try {
      window.umami?.track(name, data);
    } catch {
      /* Umami blocked or missing */
    }
  };
  try {
    if (window.umami) {
      send();
      return;
    }
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      if (window.umami) {
        window.clearInterval(timer);
        send();
      } else if (tries >= 40) {
        window.clearInterval(timer);
      }
    }, 150);
  } catch {
    /* ignore */
  }
}

function standalone(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches
    || ('standalone' in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
}

function platform(): 'android' | 'ios' | 'desktop' {
  const ua = navigator.userAgent;
  if (/android/i.test(ua)) return 'android';
  if (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
  return 'desktop';
}

function inAppBrowser(): boolean {
  return /Instagram|FBAN|FBAV|FB_IAB|FBIOS|FBSS/i.test(navigator.userAgent);
}

function iosInAppBrowser(): boolean {
  const ua = navigator.userAgent;
  if (/GSA\//.test(ua)) return true;
  if (inAppBrowser()) return true;
  if (/Line\/|Twitter|LinkedInApp|Snapchat|Pinterest|WhatsApp|MicroMessenger|Bytedance|musical_ly|TikTok|FBAV|FBAN/i.test(ua)) {
    return true;
  }
  if (/CriOS|EdgiOS|FxiOS|OPiOS/i.test(ua)) return false;
  return !/Safari/i.test(ua);
}

function iosBrowser(): 'safari' | 'other' | 'inapp' {
  if (iosInAppBrowser()) return 'inapp';
  if (/CriOS|EdgiOS|FxiOS|OPiOS/i.test(navigator.userAgent)) return 'other';
  return 'safari';
}

function appInstallUrl(): string {
  return document.querySelector('[data-app-url]')?.getAttribute('data-app-url')
    || `${location.origin}/app/`;
}

function roots(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('[data-install-root]')];
}

function hideInstall(): void {
  roots().forEach((root) => {
    root.hidden = true;
  });
}

function setNote(text: string, copy: boolean): void {
  roots().forEach((root) => {
    const note = root.querySelector<HTMLElement>('[data-install-note]');
    const copyBtn = root.querySelector<HTMLButtonElement>('[data-copy-link]');
    if (note) {
      note.hidden = !text;
      note.textContent = text;
    }
    if (copyBtn) copyBtn.hidden = !copy;
  });
}

function paintIosHelp(kind: 'safari' | 'other' | 'inapp'): void {
  document.querySelectorAll<HTMLElement>('[data-ios-help]').forEach((help) => {
    const safari = help.querySelector<HTMLElement>('[data-ios-safari]');
    const inapp = help.querySelector<HTMLElement>('[data-ios-inapp]');
    const safariOnly = help.querySelector<HTMLElement>('[data-ios-safari-only]');
    const other = help.querySelector<HTMLElement>('[data-ios-other-browser]');
    if (safari) safari.hidden = kind === 'inapp';
    if (inapp) inapp.hidden = kind !== 'inapp';
    if (safariOnly) safariOnly.hidden = kind !== 'safari';
    if (other) other.hidden = kind !== 'other';
  });
}

function labelIosButtons(): void {
  document.querySelectorAll<HTMLElement>('[data-install-label]').forEach((label) => {
    label.textContent = 'Add to Home Screen';
  });
}

function showSheet(): void {
  const sheet = document.querySelector<HTMLElement>('[data-install-sheet]');
  if (!sheet) return;
  sheet.hidden = false;
  track('ios_install_help');
}

function hideSheet(): void {
  const sheet = document.querySelector<HTMLElement>('[data-install-sheet]');
  if (sheet) sheet.hidden = true;
}

async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

async function copyLink(): Promise<void> {
  const iosInApp = platform() === 'ios' && iosBrowser() === 'inapp';
  const value = iosInApp ? appInstallUrl() : location.href;
  const copied = await writeClipboard(value);
  if (iosInApp) {
    setNote(copied ? 'Link copied. Open it in Safari to install.' : `Copy ${value}, then open it in Safari to install.`, true);
    return;
  }
  setNote(
    copied ? 'Link copied. Open it in Chrome or Safari to install.' : 'Copy this page address, then open it in Chrome or Safari to install.',
    true,
  );
}

async function copyAppLink(button: HTMLButtonElement): Promise<void> {
  const value = appInstallUrl();
  const copied = await writeClipboard(value);
  const status = button.parentElement?.querySelector<HTMLElement>('[data-copy-app-status]');
  if (status) {
    status.hidden = false;
    status.textContent = copied ? 'Link copied. Open it in Safari to install.' : `Copy ${value}, then open it in Safari.`;
  }
}

async function onInstallClick(event: Event): Promise<void> {
  const link = event.currentTarget as HTMLAnchorElement;
  track('install_click');

  if (platform() === 'ios' && iosBrowser() === 'inapp') {
    event.preventDefault();
    setNote('Open this page in Safari to install', true);
    return;
  }

  if (inAppBrowser()) {
    event.preventDefault();
    setNote('Open this page in Chrome or Safari to install', true);
    return;
  }

  if (platform() === 'ios') {
    event.preventDefault();
    showSheet();
    return;
  }

  if (deferred) {
    event.preventDefault();
    const promptEvent = deferred;
    deferred = null;
    await promptEvent.prompt();
    return;
  }

  if (location.pathname === '/app/' || location.pathname === '/app') {
    event.preventDefault();
  }
}

export function startInstall(): void {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferred = event as BeforeInstallPromptEvent;
  });

  window.addEventListener('appinstalled', () => {
    track('app_installed');
    hideInstall();
  });

  if (standalone()) {
    hideInstall();
    try {
      if (!sessionStorage.getItem('nh-app-open')) {
        sessionStorage.setItem('nh-app-open', '1');
        track('app_open', { platform: platform() });
      }
    } catch {
      track('app_open', { platform: platform() });
    }
  } else if (platform() === 'ios') {
    const kind = iosBrowser();
    labelIosButtons();
    paintIosHelp(kind);
    if (kind === 'inapp') setNote('Open this page in Safari to install', true);
  } else if (inAppBrowser()) {
    setNote('Open this page in Chrome or Safari to install', true);
  }

  document.querySelectorAll<HTMLAnchorElement>('[data-install]').forEach((link) => {
    link.addEventListener('click', (event) => {
      void onInstallClick(event);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-copy-link]').forEach((button) => {
    button.addEventListener('click', () => {
      void copyLink();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-copy-app-link]').forEach((button) => {
    button.addEventListener('click', () => {
      void copyAppLink(button);
    });
  });

  document.querySelector('[data-install-close]')?.addEventListener('click', hideSheet);
  document.querySelector('[data-install-sheet]')?.addEventListener('click', (event) => {
    if (event.target === event.currentTarget) hideSheet();
  });
}
