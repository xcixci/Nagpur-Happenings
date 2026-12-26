import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const MAX_GALLERY = 6;

export interface CommunityPhotos {
  cover: string;
  gallery: string[];
}

export function communityPhotos(id: string): CommunityPhotos {
  if (!/^[\w-]+$/.test(id)) return { cover: '', gallery: [] };
  const dir = resolve(process.cwd(), 'public', 'community-photos', id);
  const coverFile = resolve(dir, 'cover.webp');
  const cover = existsSync(coverFile) ? `/community-photos/${id}/cover.webp` : '';
  const gallery: string[] = [];
  for (let n = 1; n <= MAX_GALLERY; n += 1) {
    const file = resolve(dir, `${n}.webp`);
    if (!existsSync(file)) break;
    gallery.push(`/community-photos/${id}/${n}.webp`);
  }
  return { cover, gallery };
}
