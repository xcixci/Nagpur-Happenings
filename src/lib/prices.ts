import type { EventPrice, EventRecord } from './sheet-map.ts';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function eventPrices(event: Pick<EventRecord, 'prices'>): EventPrice[] {
  return Array.isArray(event.prices) ? event.prices : [];
}

export function priceOpen(price: EventPrice, today: string): boolean {
  return !price.last_date || price.last_date >= today;
}

export function availablePrices(event: Pick<EventRecord, 'prices'>, today: string): EventPrice[] {
  return eventPrices(event).filter((price) => priceOpen(price, today));
}

export function lowestAmount(prices: EventPrice[]): number | null {
  if (prices.length === 0) return null;
  return Math.min(...prices.map((price) => price.amount));
}

export function formatInrAmount(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function cardPriceLabel(
  event: Pick<EventRecord, 'prices' | 'price_type' | 'ticket_price'>,
  today: string,
): { badge: string; badgeKind: 'free' | 'paid' | ''; free: boolean } {
  const listed = eventPrices(event);
  if (listed.length === 0) {
    if (event.price_type === 'free') return { badge: 'Free entry', badgeKind: 'free', free: true };
    if (event.price_type === 'paid') {
      return {
        badge: event.ticket_price != null ? formatInrAmount(event.ticket_price) : 'Paid',
        badgeKind: 'paid',
        free: false,
      };
    }
    return { badge: '', badgeKind: '', free: false };
  }

  const open = availablePrices(event, today);
  const pool = open.length > 0 ? open : listed;
  const lowest = lowestAmount(pool);
  const free = open.length > 0 && open.every((price) => price.amount === 0);
  if (lowest == null) return { badge: '', badgeKind: '', free: false };
  if (pool.length === 1) {
    if (lowest === 0) return { badge: 'Free entry', badgeKind: 'free', free: true };
    return { badge: formatInrAmount(lowest), badgeKind: 'paid', free: false };
  }
  if (lowest === 0) return { badge: 'From Free', badgeKind: 'free', free };
  return { badge: `From ${formatInrAmount(lowest)}`, badgeKind: 'paid', free };
}

export function isFreeEvent(
  event: Pick<EventRecord, 'prices' | 'price_type'>,
  today: string,
): boolean {
  const listed = eventPrices(event);
  if (listed.length === 0) return event.price_type === 'free';
  const open = availablePrices(event, today);
  return open.length > 0 && open.every((price) => price.amount === 0);
}

export function tillLabel(iso: string, today: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match?.[1] || !match[2] || !match[3]) return '';
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const label = `${day} ${MONTHS_SHORT[month - 1] ?? ''}`.trim();
  if (String(year) !== today.slice(0, 4)) return `${label} ${year}`;
  return label;
}

export function priceAmountLabel(amount: number): string {
  return amount === 0 ? 'Free' : formatInrAmount(amount);
}
