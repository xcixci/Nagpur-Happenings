import { verifiedOrganisers } from './directory.ts';
import { isPastEvent } from './format.ts';
import { withLocalLogos } from './logos.ts';
import type { EventRecord, OrganiserRecord, VenueRecord } from './sheet-map.ts';
import type { Snapshot } from './snapshot.ts';

export function feedJson(data: unknown): Response {
  return new Response(`${JSON.stringify(data)}\n`, {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

export function upcomingEvents(snapshot: Snapshot, timeZone: string): EventRecord[] {
  return snapshot.events.filter((event) => !isPastEvent(event, timeZone));
}

/** Verified organisers, public fields only. Local logo when the build saved one. */
export function publicOrganisers(snapshot: Snapshot): Record<string, unknown>[] {
  return withLocalLogos(verifiedOrganisers(snapshot.organisers)).map(publicOrganiser);
}

function publicOrganiser(organiser: OrganiserRecord): Record<string, unknown> {
  return {
    id: organiser.id,
    slug: organiser.slug,
    name: organiser.name,
    type: organiser.type,
    category: organiser.category,
    sub_category: organiser.sub_category,
    tagline: organiser.tagline,
    description: organiser.description,
    logo_url: organiser.logo_url,
    instagram_url: organiser.instagram_url,
    whatsapp_url: organiser.whatsapp_url,
    other_links: organiser.other_links,
    founded: organiser.founded,
    languages: organiser.languages,
    meeting_frequency: organiser.meeting_frequency,
    usual_time: organiser.usual_time,
    area: organiser.area,
    turnout: organiser.turnout,
    price_type: organiser.price_type,
    typical_price: organiser.typical_price,
    alcohol: organiser.alcohol,
    how_to_join: organiser.how_to_join,
    tags: organiser.tags,
    founders: organiser.founders,
    other_cities: organiser.other_cities,
    status: organiser.status,
    verified: organiser.verified,
  };
}

export function publicVenues(snapshot: Snapshot): Record<string, unknown>[] {
  return [...snapshot.venues]
    .filter((venue) => venue.slug)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(publicVenue);
}

function publicVenue(venue: VenueRecord): Record<string, unknown> {
  return {
    id: venue.id,
    slug: venue.slug,
    name: venue.name,
    area: venue.area,
    address: venue.address,
    maps_url: venue.maps_url,
    website_url: venue.website_url,
    instagram_url: venue.instagram_url,
  };
}
