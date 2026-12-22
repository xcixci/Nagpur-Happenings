import { getCollection } from 'astro:content';
import { blogHasFiles, publishedPosts } from './blog.ts';
import { city } from './city.ts';
import {
  dayPath,
  monthPath,
  visibleDays,
  visibleMonths,
  visibleWeeks,
  weekPath,
} from './calendar.ts';
import { verifiedOrganisers } from './directory.ts';
import { cityToday } from './format.ts';
import { loadSnapshot } from './snapshot.ts';

/** Every public HTML path, with a trailing slash. Redirects and feeds are left out. */
export async function publicPaths(): Promise<string[]> {
  const snap = loadSnapshot();
  const today = cityToday(city.timezone);
  const paths = ['/', '/this-weekend/', '/communities/', '/venues/', '/about/', '/app/'];

  for (const organiser of verifiedOrganisers(snap.organisers)) {
    paths.push(`/communities/${organiser.slug}/`);
  }
  for (const venue of snap.venues) {
    if (venue.slug) paths.push(`/venues/${venue.slug}/`);
  }
  for (const event of snap.events) paths.push(`/events/${event.slug}/`);
  for (const ym of visibleMonths(snap.events, today)) paths.push(monthPath(ym));
  for (const day of visibleDays(snap.events, today)) paths.push(dayPath(day));
  for (const week of visibleWeeks(snap.events, today)) paths.push(weekPath(week));

  const posts = blogHasFiles() ? publishedPosts(await getCollection('blog'), today) : [];
  if (posts.length > 0) {
    paths.push('/blog/');
    for (const post of posts) paths.push(`/blog/${post.id}/`);
  }

  return paths;
}
