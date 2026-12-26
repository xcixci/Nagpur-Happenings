import { compareEvents } from './calendar.ts';
import { meetsLabel, taglineOf, usualLine } from './directory.ts';
import { httpUrl, isPastEvent, linkList, mediumDate, timeRange } from './format.ts';
import { cardPriceLabel } from './prices.ts';
import type { EventRecord, OrganiserRecord } from './sheet-map.ts';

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

export function communityPageDescription(organiser: OrganiserRecord): string {
  const tagline = taglineOf(organiser);
  const area = organiser.area.trim();
  if (tagline && area) return `${tagline} ${area}.`;
  return tagline || area;
}

export function communityJoin(organiser: OrganiserRecord): CommunityJoin | null {
  const how = organiser.how_to_join.toLowerCase();
  const whatsapp = httpUrl(organiser.whatsapp_url);
  const instagram = httpUrl(organiser.instagram_url);
  if (how.includes('whatsapp') && whatsapp) return { href: whatsapp, label: 'Join on WhatsApp' };
  if (how.includes('instagram') && instagram) return { href: instagram, label: 'RSVP on Instagram' };
  if (instagram) return { href: instagram, label: 'Instagram' };
  if (whatsapp) return { href: whatsapp, label: 'WhatsApp' };
  const other = linkList(organiser.other_links)[0];
  if (other) return { href: other, label: 'Website' };
  return null;
}

export function nextPublishedMeetup(
  events: EventRecord[],
  organiserId: string,
  timeZone: string,
  now = new Date(),
): EventRecord | undefined {
  return events
    .filter(
      (event) =>
        event.organiser_id === organiserId &&
        event.status === 'published' &&
        !isPastEvent(event, timeZone, now),
    )
    .sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return compareEvents(a, b);
    })[0];
}

export function meetupWhen(event: EventRecord, timeZone: string, now = new Date()): string {
  const date = mediumDate(event.date, timeZone, now);
  const time = timeRange(event.start_time, event.end_time) || 'Time to be confirmed';
  return [date, time].filter(Boolean).join(' · ');
}

export function meetupPlace(event: EventRecord): string {
  return [event.venue_name, event.area].filter(Boolean).join(', ');
}

export function meetupPrice(event: EventRecord, today: string): string {
  return cardPriceLabel(event, today).badge;
}

export function usualSchedule(organiser: OrganiserRecord): string {
  return [meetsLabel(organiser.meeting_frequency), usualLine(organiser.usual_time)].filter(Boolean).join(' · ');
}

export function photoAlt(name: string): string {
  return `${name.trim()} meetup photo`;
}

export function communityCardPath(id: string): string {
  return `/cards/${id}.jpg`;
}
