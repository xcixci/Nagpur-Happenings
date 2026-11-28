import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';

export interface DatedPost {
  id: string;
  data: { date: string };
}

export function blogHasFiles(): boolean {
  try {
    return readdirSync(resolve(process.cwd(), 'src', 'content', 'blog')).some((name) => name.endsWith('.md'));
  } catch {
    return false;
  }
}

/** Posts whose date is today or earlier in the city timezone. Newest first. */
export function publishedPosts<T extends DatedPost>(posts: T[], today: string): T[] {
  return posts
    .filter((post) => post.data.date <= today)
    .sort((a, b) => {
      if (a.data.date !== b.data.date) return a.data.date < b.data.date ? 1 : -1;
      return a.id.localeCompare(b.id);
    });
}
