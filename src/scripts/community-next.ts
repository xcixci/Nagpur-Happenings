import {
  meetupPlace,
  meetupPrice,
  meetupWhen,
  nextListedMeetup,
  type ListedMeetup,
} from '../lib/community.ts';
import { cityToday, endedAt } from '../lib/format.ts';

const MAX_WAIT = 2_000_000_000;

function render(slot: HTMLElement, meetup: ListedMeetup | undefined, timeZone: string, now: Date, schedule: string): void {
  slot.replaceChildren();
  const kicker = document.createElement('p');
  kicker.className = 'community-next__kicker';
  kicker.textContent = 'Next meetup';

  if (!meetup) {
    const title = document.createElement('p');
    title.className = 'community-next__title';
    title.textContent = 'No meetup listed yet';
    slot.append(kicker, title);
    if (schedule) {
      const meta = document.createElement('p');
      meta.className = 'community-next__meta';
      meta.textContent = schedule;
      slot.append(meta);
    }
    return;
  }

  const link = document.createElement('a');
  link.className = 'community-next__link';
  link.href = `/events/${meetup.slug}/`;
  const title = document.createElement('p');
  title.className = 'community-next__title';
  title.textContent = meetup.title;
  const meta = document.createElement('p');
  meta.className = 'community-next__meta';
  const today = cityToday(timeZone, now);
  meta.textContent = [meetupWhen(meetup, timeZone, now), meetupPlace(meetup), meetupPrice(meetup, today)]
    .filter(Boolean)
    .join(' · ');
  link.append(kicker, title, meta);
  slot.append(link);

  if (!meetup.register_href) return;
  const row = document.createElement('p');
  row.className = 'community-next__register';
  const register = document.createElement('a');
  register.href = meetup.register_href;
  register.target = '_blank';
  register.rel = 'noopener noreferrer';
  register.textContent = 'Register for this meetup';
  row.append(register);
  slot.append(row);
}

export function startCommunityNext(): void {
  const root = document.querySelector<HTMLElement>('[data-community-next]');
  const slot = root?.querySelector<HTMLElement>('[data-community-next-live]');
  const data = root?.querySelector<HTMLScriptElement>('[data-community-meetups]');
  if (!root || !slot || !data || root.dataset.ready === 'true') return;
  root.dataset.ready = 'true';

  let meetups: ListedMeetup[] = [];
  try {
    const parsed = JSON.parse(data.textContent || '[]') as ListedMeetup[];
    if (Array.isArray(parsed)) meetups = parsed;
  } catch {
    meetups = [];
  }

  const timeZone = root.dataset.timezone || 'Asia/Kolkata';
  const schedule = root.dataset.schedule || '';
  let timer = 0;

  const paint = () => {
    window.clearTimeout(timer);
    const now = new Date();
    const meetup = nextListedMeetup(meetups, timeZone, now);
    render(slot, meetup, timeZone, now, schedule);
    if (!meetup) return;
    const delay = endedAt(meetup, timeZone).getTime() - now.getTime();
    if (delay <= 0) return;
    timer = window.setTimeout(paint, Math.min(delay, MAX_WAIT));
  };

  paint();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') paint();
  });
}
