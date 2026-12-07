import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { APIRoute } from 'astro';

const files: Record<string, string> = {
  'icon-192': 'nh-icon-192.png',
  'icon-512': 'nh-icon-512.png',
  'icon-maskable-192': 'nh-icon-maskable-192.png',
  'icon-maskable-512': 'nh-icon-maskable-512.png',
};

export function getStaticPaths() {
  return Object.keys(files).map((file) => ({ params: { file } }));
}

export const GET: APIRoute = ({ params }) => {
  const name = files[params.file ?? ''];
  if (!name) return new Response('Not found', { status: 404 });
  const bytes = readFileSync(resolve(process.cwd(), 'brand', 'logo', name));
  return new Response(bytes, {
    headers: { 'Content-Type': 'image/png' },
  });
};
