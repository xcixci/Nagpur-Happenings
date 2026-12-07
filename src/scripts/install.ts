// "Add to home screen" box in the footer.
// Android (Chrome, Edge, Samsung Internet): the browser's own install prompt.
// iPhone, or when the browser has no prompt to offer: the box opens with the steps.

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

let deferred: InstallPrompt | null = null;

function track(name: string): void {
  const umami = (window as unknown as { umami?: { track?: (event: string) => void } }).umami;
  try {
    umami?.track?.(name);
  } catch {
    // Analytics must never break the page.
  }
}

function isInstalled(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function startInstall(): void {
  const boxes = document.querySelectorAll<HTMLDetailsElement>('[data-install]');
  if (!boxes.length) return;
  if (isInstalled()) {
    boxes.forEach((box) => (box.hidden = true));
    return;
  }

  // Keep the browser's own prompt (no preventDefault), and remember the event so
  // the button can open it too.
  window.addEventListener('beforeinstallprompt', (event) => {
    deferred = event as InstallPrompt;
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    track('app_installed');
    boxes.forEach((box) => (box.hidden = true));
  });

  boxes.forEach((box) => {
    if (box.dataset.ready === 'true') return;
    box.dataset.ready = 'true';
    const summary = box.querySelector('summary');
    summary?.addEventListener('click', async (event) => {
      if (box.open) return;
      track('install_click');
      if (!deferred) return;
      event.preventDefault();
      const prompt = deferred;
      deferred = null;
      try {
        await prompt.prompt();
        const choice = await prompt.userChoice;
        if (choice.outcome !== 'accepted') box.open = true;
      } catch {
        box.open = true;
      }
    });
  });
}
