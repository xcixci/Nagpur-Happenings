import { cityToday } from '../lib/format.ts';
import { cardPriceLabel, isFreeEvent, priceOpen } from '../lib/prices.ts';
import type { EventPrice } from '../lib/sheet-map.ts';

function readPrices(value: string | undefined): EventPrice[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value) as EventPrice[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function refreshPrices(timeZone: string, now = new Date()): void {
  const today = cityToday(timeZone, now);
  document.querySelectorAll<HTMLElement>('[data-prices]').forEach((el) => {
    const prices = readPrices(el.dataset.prices);
    if (prices.length === 0) return;
    const event = {
      prices,
      price_type: (el.dataset.priceFallback === 'free' || el.dataset.priceFallback === 'paid' ? el.dataset.priceFallback : '') as '' | 'free' | 'paid',
      ticket_price: null,
    };
    el.dataset.price = isFreeEvent(event, today) ? 'free' : 'paid';
    const label = el.querySelector<HTMLElement>('[data-price-label]');
    if (label) label.textContent = cardPriceLabel(event, today).badge;
  });

  document.querySelectorAll<HTMLElement>('[data-price-row]').forEach((row) => {
    const last = row.dataset.lastDate || '';
    const ended = Boolean(last) && !priceOpen({ label: '', amount: 0, last_date: last }, today);
    row.classList.toggle('price-list__ended', ended);
    const till = row.querySelector<HTMLElement>('.price-list__till');
    const endedLabel = row.querySelector<HTMLElement>('[data-ended-label], .price-list__ended-label');
    if (till) till.hidden = ended;
    if (endedLabel) endedLabel.hidden = !ended;
  });
}

export function watchPriceMidnight(timeZone: string, onChange: () => void): void {
  let seen = cityToday(timeZone);
  const tick = () => {
    const current = cityToday(timeZone);
    if (current !== seen) {
      seen = current;
      onChange();
    }
    window.setTimeout(tick, 30 * 1000);
  };
  window.setTimeout(tick, 30 * 1000);
}
