import { compareEvents } from './calendar.ts';
import { meetsLabel, taglineOf, usualLine } from './directory.ts';
import { httpUrl, isPastEvent, linkList, mediumDate, timeRange } from './format.ts';
import { cardPriceLabel } from './prices.ts';
import type { EventPrice, EventRecord, OrganiserRecord } from './sheet-map.ts';

export interface ListedMeetup {
  slug: string;
  title: string;
  date: string;
  start_time: string;
  end_time: string;
  status: 'published' | 'cancelled';
  venue_name: string;
  area: string;
  price_type: 'free' | 'paid' | '';
  ticket_price: number | null;
  prices: EventPrice[];
  register_href: string;
}

export interface CommunityJoin {
  href: string;
  label: string;
}

export function communityPageTitle(name: string, cityName: string): string {
  const trimmed = name.trim();
  if (trimmed.toLowerCase().includes(cityName.trim().toLowerCase())) {
    return `${trimmed}: meetups and events`;
  }
  return `${trimmed}: meetups and events in ${cityName}`;
}

function endsWithStop(text: string): boolean {
  return /(?:[!?.…]|\p{Extended_Pictographic}\uFE0F?)$/u.test(text);
}

function finishSentence(text: string): string {
  const trimmed = text.trim();
  if (!trimmed || endsWithStop(trimmed)) return trimmed;
  return `${trimmed}.`;
}

/** `summary` replaces the tagline when a community has its own search copy. */
export function communityPageDescription(organiser: OrganiserRecord, cityName: string, summary = ''): string {
  const tagline = finishSentence(summary || taglineOf(organiser));
  const area = organiser.area.trim();
  const place = area && area.toLowerCase() !== 'varies' ? `Meets in ${area}, ${cityName}.` : '';
  return [tagline, place].filter(Boolean).join(' ');
}

export function communityJoin(organiser: OrganiserRecord): CommunityJoin | null {
  const how = organiser.how_to_join.toLowerCase();
  const whatsapp = httpUrl(organiser.whatsapp_url);
  const instagram = httpUrl(organiser.instagram_url);
  if (how.includes('whatsapp') && whatsapp) return { href: whatsapp, label: 'Join on WhatsApp' };
  if (/\bdm\b/.test(how) && how.includes('instagram') && instagram) {
    return { href: instagram, label: 'Message on Instagram' };
  }
  if (how.includes('instagram') && instagram) return { href: instagram, label: 'RSVP on Instagram' };
  if (instagram) return { href: instagram, label: 'Follow on Instagram' };
  if (whatsapp) return { href: whatsapp, label: 'WhatsApp' };
  const other = linkList(organiser.other_links)[0];
  if (other) return { href: other, label: 'Website' };
  return null;
}

export function listedMeetups(events: EventRecord[]): ListedMeetup[] {
  return events
    .filter((event) => event.status === 'published')
    .map((event) => ({
      slug: event.slug,
      title: event.title,
      date: event.date,
      start_time: event.start_time,
      end_time: event.end_time,
      status: event.status,
      venue_name: event.venue_name,
      area: event.area,
      price_type: event.price_type,
      ticket_price: event.ticket_price,
      prices: event.prices ?? [],
      register_href: httpUrl(event.registration_url),
    }));
}

export function nextListedMeetup(
  events: ListedMeetup[],
  timeZone: string,
  now = new Date(),
): ListedMeetup | undefined {
  return [...events]
    .filter((event) => event.status === 'published' && !isPastEvent(event, timeZone, now))
    .sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return compareEvents(a, b);
    })[0];
}

export function meetupWhen(
  event: Pick<EventRecord, 'date' | 'start_time' | 'end_time'>,
  timeZone: string,
  now = new Date(),
): string {
  const date = mediumDate(event.date, timeZone, now);
  const time = timeRange(event.start_time, event.end_time) || 'Time to be confirmed';
  return [date, time].filter(Boolean).join(' · ');
}

export function meetupPlace(event: Pick<EventRecord, 'venue_name' | 'area'>): string {
  return [event.venue_name, event.area].filter(Boolean).join(', ');
}

export function meetupPrice(event: Pick<EventRecord, 'prices' | 'price_type' | 'ticket_price'>, today: string): string {
  return cardPriceLabel(event, today).badge;
}

export function usualSchedule(organiser: OrganiserRecord): string {
  return [meetsLabel(organiser.meeting_frequency), usualLine(organiser.usual_time)].filter(Boolean).join(' · ');
}

const PHOTO_ALTS: Record<string, Record<string, string>> = {
  'ORG-012': {
    cover: 'Versaara members at a meetup in a bookshop',
    '1': 'Versaara members holding up Versaara cards',
    '2': 'Versaara members in festive clothes at a meetup',
    '3': 'People writing at a table during a Versaara meetup',
    '4': 'Someone reading to the group at a Versaara meetup',
  },
  'ORG-022': {
    cover: 'Swapbook Nagpur members at a Christmas meetup in a bookshop',
    '1': 'Swapbook members holding up the books they brought',
    '2': 'Swapbook members at a book swap meetup',
    '3': 'Group photo at a Swapbook meetup',
    '4': 'A smiling reader holding a tall stack of books',
  },
};

export function photoAlt(name: string, id = '', stem = ''): string {
  const specific = PHOTO_ALTS[id]?.[stem];
  if (specific) return specific;
  return `${name.trim()} meetup photo`;
}

export function communityCardPath(id: string): string {
  return `/cards/${id}.jpg`;
}
