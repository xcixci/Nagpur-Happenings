import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const MAX_GALLERY = 6;

export interface CommunityPhoto {
  src: string;
  stem: string;
  width: number;
  height: number;
}

export interface CommunityPhotos {
  cover: CommunityPhoto | null;
  gallery: CommunityPhoto[];
}

function webpSize(path: string): { width: number; height: number } {
  const buf = readFileSync(path);
  const kind = buf.toString('ascii', 12, 16);
  if (kind === 'VP8X' && buf.length >= 30) {
    return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
  }
  if (kind === 'VP8 ' && buf.length >= 30) {
    return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  }
  if (kind === 'VP8L' && buf.length >= 25) {
    const bits = buf.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  return { width: 0, height: 0 };
}

function photo(id: string, stem: string): CommunityPhoto | null {
  const file = resolve(process.cwd(), 'public', 'community-photos', id, `${stem}.webp`);
  if (!existsSync(file)) return null;
  const size = webpSize(file);
  return { src: `/community-photos/${id}/${stem}.webp`, stem, width: size.width, height: size.height };
}

export function communityPhotos(id: string): CommunityPhotos {
  if (!/^[\w-]+$/.test(id)) return { cover: null, gallery: [] };
  const cover = photo(id, 'cover');
  const gallery: CommunityPhoto[] = [];
  for (let n = 1; n <= MAX_GALLERY; n += 1) {
    const item = photo(id, String(n));
    if (!item) break;
    gallery.push(item);
  }
  return { cover, gallery };
}
