export function startCommunityGallery(): void {
  const gallery = document.querySelector<HTMLElement>('[data-community-gallery]');
  const dialog = document.querySelector<HTMLDialogElement>('[data-community-lightbox]');
  if (!gallery || !dialog || gallery.dataset.ready === 'true') return;
  gallery.dataset.ready = 'true';
  const image = dialog.querySelector('img');
  if (!image) return;

  gallery.querySelectorAll<HTMLButtonElement>('[data-gallery-open]').forEach((button) => {
    button.addEventListener('click', () => {
      const src = button.dataset.galleryOpen || '';
      const alt = button.dataset.galleryAlt || '';
      if (!src) return;
      image.src = src;
      image.alt = alt;
      dialog.showModal();
    });
  });

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
}
