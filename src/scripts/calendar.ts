import {
  datesFrom,
  dayLabel,
  dayPath,
  emptyCopy,
  homeDayLabel,
  MAX_CHIPS,
  MAX_DOTS,
  rangeLabel,
  startMonthKey,
  weekdayName,
  weekendRange,
  MONTHS,
  type TimedEvent,
} from '../lib/calendar.ts';
import { cityToday, clockTime, hasEnded, isPastEvent } from '../lib/format.ts';

function watchFrames(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>('[data-frame]').forEach((frame) => {
    const img = frame.querySelector<HTMLImageElement>('[data-poster]');
    if (!img || img.dataset.watched === 'true') return;
    img.dataset.watched = 'true';
    const fail = () => {
      if (!img.isConnected) return;
      const logo = frame.dataset.logo || '';
      if (frame.dataset.mode === 'poster' && logo) {
        frame.dataset.mode = 'logo';
        img.alt = frame.dataset.logoAlt || '';
        img.src = logo;
        return;
      }
      img.remove();
      frame.dataset.mode = 'tile';
    };
    img.addEventListener('error', fail);
    if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) fail();
  });
}

function poolEvents(root: HTMLElement): TimedEvent[] {
  const template = root.querySelector<HTMLTemplateElement>('#calendar-card-pool');
  const nodes = template
    ? [...template.content.querySelectorAll<HTMLElement>('[data-card-id]')]
    : [...root.querySelectorAll<HTMLElement>('[data-card-id]')];
  const seen = new Set<string>();
  const events: TimedEvent[] = [];
  for (const card of nodes) {
    const id = card.dataset.cardId || '';
    if (!id || seen.has(id)) continue;
    seen.add(id);
    events.push({
      id,
      date: card.dataset.date || '',
      start_time: card.dataset.start || '',
      end_time: card.dataset.end || '',
      status: card.dataset.status === 'cancelled' ? 'cancelled' : 'published',
    });
  }
  return events;
}

function namedDays(root: HTMLElement): Map<string, string> {
  const names = new Map<string, string>();
  root.querySelectorAll<HTMLElement>('[data-named-days] li').forEach((item) => {
    const date = item.dataset.date || '';
    const name = item.textContent?.trim() || '';
    if (!date || !name) return;
    const current = names.get(date);
    names.set(date, current ? `${current}, ${name}` : name);
  });
  return names;
}

function cloneCard(root: HTMLElement, id: string): HTMLElement | null {
  const template = root.querySelector<HTMLTemplateElement>('#calendar-card-pool');
  const source = template?.content.querySelector<HTMLElement>(`[data-card-id="${CSS.escape(id)}"]`);
  if (!source) return null;
  const copy = source.cloneNode(true) as HTMLElement;
  watchFrames(copy);
  return copy;
}

function onDate(events: TimedEvent[], iso: string): TimedEvent[] {
  return events
    .filter((event) => event.date === iso)
    .sort((a, b) => (a.start_time || '99:99').localeCompare(b.start_time || '99:99') || a.id.localeCompare(b.id));
}

function fillTime(body: HTMLElement, root: HTMLElement, list: TimedEvent[]): void {
  body.replaceChildren();
  const groups = new Map<string, TimedEvent[]>();
  const order: string[] = [];
  for (const event of list) {
    const time = clockTime(event.start_time) || 'Time to be confirmed';
    if (!groups.has(time)) {
      groups.set(time, []);
      order.push(time);
    }
    groups.get(time)?.push(event);
  }
  for (const time of order) {
    const items = groups.get(time) ?? [];
    const section = document.createElement('section');
    section.className = 'time-row';
    section.dataset.timeGroup = '';
    const label = document.createElement('div');
    label.className = 'time-row__label';
    const untimed = time === 'Time to be confirmed';
    const heading = document.createElement(untimed ? 'p' : 'h2');
    heading.className = untimed ? 'time-row__quiet' : 'time-row__clock';
    heading.dataset.timeHeading = '';
    heading.dataset.time = time;
    heading.textContent = time;
    const count = document.createElement('p');
    count.className = 'time-row__count';
    count.dataset.timeCount = '';
    count.hidden = items.length < 2;
    count.textContent = `${items.length} events`;
    label.append(heading, count);
    const listEl = document.createElement('ul');
    listEl.className = 'time-row__cards';
    for (const event of items) {
      const card = cloneCard(root, event.id);
      if (!card) continue;
      const item = document.createElement('li');
      item.append(card);
      listEl.append(item);
    }
    section.append(label, listEl);
    body.append(section);
  }
}

function fillDays(
  body: HTMLElement,
  root: HTMLElement,
  from: string,
  to: string,
  today: string,
  names: Map<string, string>,
  events: TimedEvent[],
): void {
  body.replaceChildren();
  for (const iso of datesFrom(from, to)) {
    const list = onDate(events, iso);
    const item = document.createElement('li');
    item.className = `agenda-day${iso === today ? ' agenda-day--today' : ''}${list.length ? '' : ' agenda-day--quiet'}`;
    item.dataset.dayGroup = '';
    item.dataset.weekDay = '';
    item.dataset.date = iso;
    const label = dayLabel(iso, today);
    const heading = document.createElement('h2');
    heading.className = 'day-heading';
    heading.dataset.dayHeading = '';
    heading.dataset.label = label;
    const text = list.length === 0 ? label : `${label} · ${list.length === 1 ? '1 event' : `${list.length} events`}`;
    if (list.length > 0) {
      const link = document.createElement('a');
      link.href = dayPath(iso);
      link.textContent = text;
      heading.append(link);
    } else heading.textContent = text;
    item.append(heading);
    const name = names.get(iso);
    if (name) {
      const line = document.createElement('p');
      line.className = 'day-names';
      line.textContent = name;
      item.append(line);
    }
    const listEl = document.createElement('ul');
    listEl.className = 'event-list';
    listEl.dataset.eventList = '';
    listEl.hidden = list.length === 0;
    for (const event of list) {
      const card = cloneCard(root, event.id);
      if (!card) continue;
      const wrap = document.createElement('li');
      wrap.append(card);
      listEl.append(wrap);
    }
    const quiet = document.createElement('p');
    quiet.className = 'quiet-line';
    quiet.dataset.quiet = '';
    quiet.hidden = list.length > 0;
    quiet.textContent = 'No events listed';
    item.append(listEl, quiet);
    body.append(item);
  }
}

function viewBody(view: HTMLElement, tag: 'ol' | 'div'): HTMLElement {
  const current = view.querySelector<HTMLElement>('[data-view-body]');
  if (current && current.tagName.toLowerCase() === tag) return current;
  const next = document.createElement(tag);
  next.dataset.viewBody = '';
  next.className = tag === 'ol' ? 'agenda-days' : '';
  if (current) current.replaceWith(next);
  else view.querySelector('[data-view-empty]')?.before(next);
  return next;
}

function rebuildWeekend(root: HTMLElement, today: string): void {
  const events = poolEvents(root);
  const names = namedDays(root);
  const weekend = weekendRange(today);
  const weekendView = root.querySelector<HTMLElement>('[data-view-weekend]');
  if (!weekendView) return;
  const range = weekendView.querySelector('[data-range]');
  if (range) range.textContent = rangeLabel(weekend.from, weekend.to);
  if (weekend.from === weekend.to) {
    weekendView.removeAttribute('data-span-days');
    fillTime(viewBody(weekendView, 'div'), root, onDate(events, weekend.from));
  } else {
    weekendView.setAttribute('data-span-days', '');
    fillDays(viewBody(weekendView, 'ol'), root, weekend.from, weekend.to, today, names, events);
  }
}

function splitSchedule(root: HTMLElement, timeZone: string, now: Date): void {
  root.querySelectorAll<HTMLElement>('[data-schedule]').forEach((schedule) => {
    const upcoming = schedule.querySelector<HTMLElement>('[data-upcoming-list]');
    const past = schedule.querySelector<HTMLElement>('[data-past-list]');
    if (!upcoming || !past) return;
    const cards = [...schedule.querySelectorAll<HTMLElement>('[data-event]')];
    const up: HTMLElement[] = [];
    const down: HTMLElement[] = [];
    for (const card of cards) {
      const pastEvent = isPastEvent(
        {
          status: card.dataset.status === 'cancelled' ? 'cancelled' : 'published',
          date: card.dataset.date || '',
          start_time: card.dataset.start || '',
          end_time: card.dataset.end || '',
        },
        timeZone,
        now,
      );
      (pastEvent ? down : up).push(card);
    }
    const key = (card: HTMLElement) =>
      `${card.dataset.date || ''} ${card.dataset.start || '99:99'} ${card.dataset.cardId || ''}`;
    up.sort((a, b) => key(a).localeCompare(key(b)));
    down.sort((a, b) => key(b).localeCompare(key(a)));
    const fill = (list: HTMLElement, items: HTMLElement[]) => {
      list.replaceChildren();
      for (const card of items) {
        const item = document.createElement('li');
        item.append(card);
        list.append(item);
      }
    };
    fill(upcoming, up);
    fill(past, down);
    const upEmpty = schedule.querySelector<HTMLElement>('[data-upcoming-empty]');
    const pastEmpty = schedule.querySelector<HTMLElement>('[data-past-empty]');
    const upSection = schedule.querySelector<HTMLElement>('[data-upcoming-section]');
    const pastSection = schedule.querySelector<HTMLElement>('[data-past-section]');
    if (upEmpty) upEmpty.hidden = up.length > 0;
    if (pastEmpty) pastEmpty.hidden = down.length > 0;
    if (upSection) upSection.hidden = false;
    if (pastSection) pastSection.hidden = false;
  });
}

function rebuildQuick(root: HTMLElement, today: string): void {
  const events = poolEvents(root);
  const names = namedDays(root);
  const todayView = root.querySelector<HTMLElement>('[data-view-today]');
  if (todayView) {
    const range = todayView.querySelector('[data-range]');
    if (range) range.textContent = rangeLabel(today, today);
    fillTime(viewBody(todayView, 'div'), root, onDate(events, today));
  }
  rebuildWeekend(root, today);
  const weekView = root.querySelector<HTMLElement>('[data-view-week]');
  if (weekView) {
    const from = today;
    const to = datesFrom(today, today).length ? addSix(today) : today;
    const range = weekView.querySelector('[data-range]');
    if (range) range.textContent = rangeLabel(from, to);
    fillDays(viewBody(weekView, 'ol'), root, from, to, today, names, events);
  }
}

function addSix(today: string): string {
  return datesFrom(today, '9999-12-31')[6] || today;
}

function markDays(root: HTMLElement, today: string): void {
  root.querySelectorAll<HTMLElement>('[data-day]').forEach((cell) => {
    const iso = cell.dataset.date || '';
    const isToday = iso === today;
    cell.classList.toggle('day--today', isToday);
    cell.classList.toggle('day--past', iso !== '' && iso < today);
    if (isToday) cell.setAttribute('aria-current', 'date');
    else cell.removeAttribute('aria-current');
    const flag = cell.querySelector<HTMLElement>('[data-today-flag]');
    if (flag) flag.hidden = !isToday;
  });
  root.querySelectorAll<HTMLElement>('.agenda-day').forEach((group) => {
    group.classList.toggle('agenda-day--today', group.dataset.date === today);
  });
}

function writeHeading(heading: HTMLElement, text: string): void {
  const link = heading.querySelector('a');
  if (link) link.textContent = text;
  else heading.textContent = text;
}

function retitleAgenda(root: HTMLElement, today: string): void {
  root.querySelectorAll<HTMLElement>('[data-day-group]').forEach((group) => {
    const iso = group.dataset.date || '';
    const heading = group.querySelector<HTMLElement>('[data-day-heading]');
    if (!heading || !iso) return;
    const label = dayLabel(iso, today);
    heading.dataset.label = label;
    if (group.hasAttribute('data-named-only')) writeHeading(heading, label);
  });
}

function splitEarlier(root: HTMLElement, today: string): void {
  root.querySelectorAll<HTMLElement>('[data-month-panel]').forEach((panel) => {
    const key = panel.dataset.month || '';
    const earlierList = panel.querySelector('[data-earlier-list]');
    const laterList = panel.querySelector('[data-later-list]');
    const details = panel.querySelector<HTMLElement>('[data-earlier]');
    if (!earlierList || !laterList || !details) return;
    const groups = [...panel.querySelectorAll<HTMLElement>('[data-agenda-day]')].sort((a, b) =>
      (a.dataset.date || '').localeCompare(b.dataset.date || ''),
    );
    const current = today.startsWith(key);
    for (const group of groups) {
      const iso = group.dataset.date || '';
      if (current && iso < today) earlierList.append(group);
      else laterList.append(group);
    }
    details.hidden = earlierList.childElementCount === 0;
  });
}

function monthLabel(key: string): string {
  const month = Number(key.slice(5, 7));
  const year = key.slice(0, 4);
  return `${MONTHS[month - 1] ?? ''} ${year}`.trim();
}

function showMonth(root: HTMLElement, key: string): void {
  root.querySelectorAll<HTMLElement>('[data-month-panel]').forEach((panel) => {
    panel.hidden = panel.dataset.month !== key;
  });
  const name = root.querySelector('[data-month-name]');
  const year = root.querySelector('[data-year-name]');
  if (name) name.textContent = MONTHS[Number(key.slice(5, 7)) - 1] ?? '';
  if (year) year.textContent = key.slice(0, 4);
  const bandMonth = root.querySelector('[data-band-month]');
  const bandCount = root.querySelector('[data-band-count]');
  const panel = root.querySelector<HTMLElement>(`[data-month-panel][data-month="${key}"]`);
  if (bandMonth) bandMonth.textContent = MONTHS[Number(key.slice(5, 7)) - 1] ?? '';
  if (bandCount && panel) {
    const total = Number(panel.dataset.eventCount || '0');
    bandCount.textContent = total === 1 ? '1 event' : `${total} events`;
  }
  const follow = root.querySelector<HTMLElement>('[data-home-follow]');
  const homeToday = root.dataset.homeToday || root.dataset.builtToday || '';
  if (follow) follow.hidden = !homeToday.startsWith(key);
  const months = (root.dataset.months || '').split(',').filter(Boolean);
  const index = months.indexOf(key);
  setArrow(root, 'prev', index > 0 ? months[index - 1] ?? null : null);
  setArrow(root, 'next', index >= 0 && index < months.length - 1 ? months[index + 1] ?? null : null);
  paintResult(root);
}

function setArrow(root: HTMLElement, dir: 'prev' | 'next', key: string | null): void {
  const link = root.querySelector<HTMLAnchorElement>(`[data-${dir}]`);
  const off = root.querySelector<HTMLElement>(`[data-${dir}-off]`);
  if (!link || !off) return;
  if (key) {
    link.href = `/calendar/${key}/`;
    link.hidden = false;
    link.setAttribute('aria-label', `${dir === 'prev' ? 'Previous' : 'Next'} month, ${monthLabel(key)}`);
    off.hidden = true;
  } else {
    link.hidden = true;
    off.hidden = false;
  }
}

function syncEnded(root: HTMLElement, timeZone: string, now: Date): void {
  root.querySelectorAll<HTMLElement>('[data-card-id]').forEach((card) => {
    const ended = hasEnded({
      status: card.dataset.status === 'cancelled' ? 'cancelled' : 'published',
      date: card.dataset.date || '',
      start_time: card.dataset.start || '',
      end_time: card.dataset.end || '',
    }, timeZone, now);
    const label = card.querySelector<HTMLElement>('[data-ended]');
    if (label) label.hidden = !ended;
  });
}

function draft(root: HTMLElement): { cats: Set<string>; freeOnly: boolean } {
  const cats = new Set<string>();
  root.querySelectorAll<HTMLInputElement>('[data-filter-cat]').forEach((box) => {
    if (box.checked && box.dataset.filterCat) cats.add(box.dataset.filterCat);
  });
  const freeOnly = root.querySelector('[data-free-only]')?.getAttribute('aria-pressed') === 'true';
  return { cats, freeOnly };
}

function paintChrome(root: HTMLElement, cats: Set<string>, freeOnly: boolean): void {
  root.querySelector('[data-free-only]')?.setAttribute('aria-pressed', freeOnly ? 'true' : 'false');
  const count = root.querySelector('[data-filter-count]');
  if (count) count.textContent = cats.size > 0 ? ` (${cats.size})` : '';
  renderChips(root, cats);
}

function countScope(root: HTMLElement): ParentNode {
  if (root.dataset.home !== 'true') return root;
  const picked = root.querySelector<HTMLInputElement>('input[name="cal-view"]:checked');
  if (picked?.id === 'cal-view-month') return root.querySelector('[data-month-panel]:not([hidden])') ?? root;
  if (picked?.id === 'cal-view-today') return root.querySelector('[data-view-today]') ?? root;
  if (picked?.id === 'cal-view-weekend') return root.querySelector('[data-view-weekend]') ?? root;
  if (picked?.id === 'cal-view-week') return root.querySelector('[data-view-week]') ?? root;
  return root;
}

function countNodes(root: HTMLElement): HTMLElement[] {
  const scope = countScope(root);
  const items = [...scope.querySelectorAll<HTMLElement>('[data-filter-item]')];
  if (items.length > 0) return items;
  if (root.dataset.home === 'true' && scope instanceof Element && scope.hasAttribute('data-month-panel')) {
    const chips = [...scope.querySelectorAll<HTMLElement>('.day__chip')];
    if (chips.length > 0) return chips;
  }
  const cards = [...scope.querySelectorAll<HTMLElement>('[data-card-id]')];
  if (cards.length > 0) return cards;
  return [...scope.querySelectorAll<HTMLElement>('.day__chip')];
}

function paintResult(root: HTMLElement): void {
  const button = root.querySelector<HTMLButtonElement>('[data-filters-apply]');
  const panel = root.querySelector<HTMLElement>('[data-filter-panel]');
  if (!button || !panel) return;
  const { cats, freeOnly } = draft(root);
  const n = countNodes(root).filter((el) => matches(el, cats, freeOnly)).length;
  const noun = panel.dataset.filterNoun || 'event';
  const plural = n === 1 ? noun : noun === 'community' ? 'communities' : `${noun}s`;
  button.textContent = `Show ${n} ${plural}`;
}

function renderChips(root: HTMLElement, cats: Set<string>): void {
  const box = root.querySelector<HTMLElement>('[data-filter-chips]');
  if (!box) return;
  box.replaceChildren();
  if (cats.size === 0) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  for (const name of cats) {
    const chip = document.createElement('span');
    chip.className = 'filter-chip';
    const label = document.createElement('span');
    label.textContent = name;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'filter-chip__x';
    remove.dataset.filterClear = name;
    remove.setAttribute('aria-label', `Remove ${name}`);
    remove.textContent = '✕';
    chip.append(label, remove);
    box.append(chip);
  }
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.className = 'filter-clear';
  clear.dataset.filterClearAll = '';
  clear.textContent = 'Clear all';
  box.append(clear);
}

function matches(el: HTMLElement, cats: Set<string>, freeOnly: boolean): boolean {
  if (freeOnly && el.dataset.price !== 'free') return false;
  if (cats.size > 0 && !cats.has(el.dataset.category || '')) return false;
  return true;
}

function applyFilters(root: HTMLElement, selection = draft(root)): void {
  const { cats, freeOnly } = selection;
  paintChrome(root, cats, freeOnly);
  const filtering = cats.size > 0 || freeOnly;

  root.querySelectorAll<HTMLElement>('[data-event], [data-filter-item]').forEach((el) => {
    if (el.classList.contains('day__chip')) return;
    el.hidden = !matches(el, cats, freeOnly);
  });

  root.querySelectorAll<HTMLElement>('[data-day]').forEach((cell) => {
    let matched = 0;
    let shown = 0;
    cell.querySelectorAll<HTMLElement>('.day__chip').forEach((chip) => {
      if (!matches(chip, cats, freeOnly)) {
        chip.hidden = true;
        return;
      }
      matched += 1;
      chip.hidden = shown >= MAX_CHIPS;
      if (shown < MAX_CHIPS) shown += 1;
    });
    const more = cell.querySelector<HTMLElement>('[data-more]');
    if (more) {
      more.hidden = matched <= MAX_CHIPS;
      more.textContent = `+${Math.max(0, matched - MAX_CHIPS)} more`;
    }
    let dots = 0;
    cell.querySelectorAll<HTMLElement>('[data-dot]').forEach((dot) => {
      if (!matches(dot, cats, freeOnly)) {
        dot.hidden = true;
        return;
      }
      dot.hidden = dots >= MAX_DOTS;
      if (dots < MAX_DOTS) dots += 1;
    });
    cell.classList.toggle('day--has-events', matched > 0);
    const count = cell.querySelector('[data-day-count]');
    if (count) count.textContent = matched === 0 ? 'no events' : matched === 1 ? '1 event' : `${matched} events`;
  });

  root.querySelectorAll<HTMLElement>('[data-time-group]').forEach((group) => {
    const visible = [...group.querySelectorAll<HTMLElement>('[data-event]')].filter((card) => !card.hidden).length;
    group.hidden = visible === 0;
    const heading = group.querySelector<HTMLElement>('[data-time-heading]');
    const time = heading?.dataset.time || '';
    if (heading && visible > 0) heading.textContent = time;
    const count = group.querySelector<HTMLElement>('[data-time-count]');
    if (count) {
      count.hidden = visible < 2;
      count.textContent = `${visible} events`;
    }
  });

  root.querySelectorAll<HTMLElement>('[data-earlier]').forEach((details) => {
    const visible = [...details.querySelectorAll<HTMLElement>('[data-event]')].filter((card) => !card.hidden).length;
    const summary = details.querySelector('[data-earlier-summary]');
    const month = details.dataset.monthName || '';
    if (summary) summary.textContent = `Earlier in ${month} · ${visible === 1 ? '1 event' : `${visible} events`}`;
    details.hidden = visible === 0;
  });

  root.querySelectorAll<HTMLElement>('[data-day-group]').forEach((group) => {
    if (group.hasAttribute('data-named-only')) {
      group.hidden = filtering;
      return;
    }
    const visible = [...group.querySelectorAll<HTMLElement>('[data-event]')].filter((card) => !card.hidden).length;
    const heading = group.querySelector<HTMLElement>('[data-day-heading]');
    const label = heading?.dataset.label || '';
    if (heading) {
      writeHeading(heading, visible > 0 ? `${label} · ${visible === 1 ? '1 event' : `${visible} events`}` : label);
    }
    if (group.hasAttribute('data-week-day')) {
      group.hidden = false;
      const list = group.querySelector<HTMLElement>('[data-event-list]');
      const quiet = group.querySelector<HTMLElement>('[data-quiet]');
      if (list) list.hidden = visible === 0;
      if (quiet) quiet.hidden = visible !== 0;
      return;
    }
    if (group.hasAttribute('data-agenda-day')) group.hidden = visible === 0;
  });

  root.querySelectorAll<HTMLElement>('[data-schedule]').forEach((schedule) => {
    for (const side of ['upcoming', 'past']) {
      const list = schedule.querySelector<HTMLElement>(`[data-${side}-list]`);
      const section = schedule.querySelector<HTMLElement>(`[data-${side}-section]`);
      const empty = schedule.querySelector<HTMLElement>(`[data-${side}-empty]`);
      const count = list
        ? [...list.querySelectorAll<HTMLElement>('[data-event]')].filter((card) => !card.hidden).length
        : 0;
      if (empty) empty.hidden = filtering || count > 0;
      if (section) section.hidden = filtering && count === 0;
    }
  });

  root.querySelectorAll<HTMLElement>('[data-view]').forEach((view) => {
    const empty = view.querySelector<HTMLElement>('[data-view-empty]');
    if (!empty) return;
    if (view.hasAttribute('data-span-days')) {
      empty.hidden = true;
      return;
    }
    if (view.querySelector('[data-schedule]')) {
      const visible = [...view.querySelectorAll<HTMLElement>('[data-schedule] [data-event]')].some((card) => !card.hidden);
      empty.hidden = visible || !filtering;
      if (!empty.hidden) empty.textContent = emptyCopy(view.dataset.emptyScope || 'for today', cats.size > 0, freeOnly);
      return;
    }
    if (view.querySelector('[data-filter-item]')) {
      empty.hidden = !!view.querySelector('[data-filter-item]:not([hidden])');
      if (!empty.hidden) empty.textContent = emptyCopy(view.dataset.emptyScope || 'here', cats.size > 0, freeOnly);
      return;
    }
    const visible = view.querySelector('[data-time-group]:not([hidden])');
    empty.hidden = !!visible;
    if (!empty.hidden) empty.textContent = emptyCopy(view.dataset.emptyScope || 'for today', cats.size > 0, freeOnly);
  });

  root.querySelectorAll<HTMLElement>('[data-month-panel]').forEach((panel) => {
    const note = panel.querySelector<HTMLElement>('[data-month-empty]');
    if (!note) return;
    const any = panel.querySelector('.day__chip:not([hidden])');
    note.hidden = !filtering || !!any;
    const month = note.dataset.monthLabel || 'this month';
    if (!note.hidden) {
      if (freeOnly && cats.size > 0) note.textContent = `No free events in the selected categories in ${month}.`;
      else if (freeOnly) note.textContent = `No free events in ${month}.`;
      else note.textContent = `No events in the selected categories in ${month}.`;
    }
  });
}

function writeUrl(root: HTMLElement, selection: { cats: Set<string>; freeOnly: boolean }): void {
  const params = new URLSearchParams();
  root.querySelectorAll<HTMLInputElement>('[data-filter-cat]').forEach((box) => {
    const name = box.dataset.filterCat || '';
    if (name && selection.cats.has(name)) params.append('cat', name);
  });
  if (selection.freeOnly) params.set('free', '1');
  const query = params.toString();
  const next = `${location.pathname}${query ? `?${query}` : ''}${location.hash}`;
  history.replaceState(null, '', next);
}

function readUrl(root: HTMLElement): void {
  const params = new URLSearchParams(location.search);
  const wanted = new Set(params.getAll('cat'));
  root.querySelectorAll<HTMLInputElement>('[data-filter-cat]').forEach((box) => {
    box.checked = wanted.has(box.dataset.filterCat || '');
  });
  const freeOnly = params.get('free') === '1';
  root.querySelector('[data-free-only]')?.setAttribute('aria-pressed', freeOnly ? 'true' : 'false');
}

function bindFilters(root: HTMLElement): void {
  let applied = draft(root);
  const boxes = () => [...root.querySelectorAll<HTMLInputElement>('[data-filter-cat]')];
  const commit = () => {
    applied = draft(root);
    applyFilters(root, applied);
    writeUrl(root, applied);
    paintResult(root);
  };
  root.querySelector('[data-filter-panel]')?.addEventListener('change', (event) => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.hasAttribute('data-filter-cat')) paintResult(root);
  });
  root.querySelector('[data-filter-chips]')?.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest('[data-filter-clear-all]')) {
      boxes().forEach((box) => { box.checked = false; });
      commit();
      return;
    }
    const remove = target.closest<HTMLButtonElement>('[data-filter-clear]');
    if (!remove) return;
    const name = remove.dataset.filterClear || '';
    const match = boxes().find((box) => box.dataset.filterCat === name);
    if (match) match.checked = false;
    commit();
  });
  root.querySelector('[data-free-only]')?.addEventListener('click', () => {
    const button = root.querySelector('[data-free-only]');
    const pressed = button?.getAttribute('aria-pressed') === 'true';
    applied = { cats: applied.cats, freeOnly: !pressed };
    applyFilters(root, applied);
    writeUrl(root, applied);
    paintResult(root);
  });
  root.querySelectorAll('input[name="cal-view"]').forEach((input) => {
    input.addEventListener('change', () => paintResult(root));
  });
  bindPanel(root, commit);
  paintResult(root);
}

function bindPanel(root: HTMLElement, commit: () => void): void {
  const panel = root.querySelector<HTMLElement>('[data-filter-panel]');
  const openBtn = root.querySelector<HTMLButtonElement>('[data-filters-open]');
  const sheet = panel?.querySelector<HTMLElement>('.filter-panel__sheet');
  if (!panel || !openBtn) return;
  const phone = window.matchMedia('(max-width: 639px)');
  const setOpen = (open: boolean) => {
    if (!open && !panel.hidden) commit();
    if (open) paintResult(root);
    panel.hidden = !open;
    openBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    document.body.classList.toggle('filter-sheet-open', open && phone.matches);
    if (open) sheet?.focus({ preventScroll: true });
    else openBtn.focus();
  };
  openBtn.addEventListener('click', () => setOpen(panel.hidden));
  panel.querySelectorAll('[data-filters-close]').forEach((button) => {
    button.addEventListener('click', () => setOpen(false));
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.hidden) setOpen(false);
  });
  phone.addEventListener('change', () => {
    document.body.classList.toggle('filter-sheet-open', !panel.hidden && phone.matches);
  });
}

function fillCards(list: HTMLElement, root: HTMLElement, events: TimedEvent[]): void {
  list.replaceChildren();
  for (const event of events) {
    const card = cloneCard(root, event.id);
    if (!card) continue;
    const item = document.createElement('li');
    item.append(card);
    list.append(item);
  }
}

function eventPhrase(count: number): string {
  return count === 1 ? '1 event' : `${count} events`;
}

function rebuildHome(root: HTMLElement, today: string): void {
  root.dataset.homeToday = today;
  const events = poolEvents(root);
  const todayEvents = onDate(events, today);
  const following = events.map((event) => event.date).filter((date) => date > today).sort()[0] || '';
  const nextEvents = following ? onDate(events, following) : [];
  const todayHeading = `${homeDayLabel(today, today)} · ${eventPhrase(todayEvents.length)}`;
  const nextHeading = following ? `${homeDayLabel(following, today)} · ${eventPhrase(nextEvents.length)}` : '';
  const bandToday = root.querySelector('[data-band-today]');
  if (bandToday) bandToday.textContent = String(todayEvents.length);

  const follow = root.querySelector('[data-home-follow]');
  if (follow) {
    const empty = follow.querySelector<HTMLElement>('[data-today-empty]');
    const todayBlock = follow.querySelector<HTMLElement>('[data-today-block]');
    const todayHead = follow.querySelector('[data-today-heading]');
    const todayList = follow.querySelector<HTMLElement>('[data-today-list]');
    const nextBlock = follow.querySelector<HTMLElement>('[data-next-block]');
    const nextHead = follow.querySelector<HTMLAnchorElement>('[data-next-heading]');
    const nextList = follow.querySelector<HTMLElement>('[data-next-list]');
    const moreWrap = follow.querySelector<HTMLElement>('[data-next-more-wrap]');
    const more = follow.querySelector<HTMLAnchorElement>('[data-next-more]');
    if (empty) empty.hidden = todayEvents.length > 0;
    if (todayBlock) todayBlock.hidden = todayEvents.length === 0;
    if (todayHead) todayHead.textContent = todayHeading;
    if (todayList) fillCards(todayList, root, todayEvents);
    if (nextBlock) nextBlock.hidden = !following;
    if (nextHead && following) {
      nextHead.textContent = nextHeading;
      nextHead.href = dayPath(following);
    }
    if (nextList) fillCards(nextList, root, todayEvents.length > 0 ? nextEvents.slice(0, 1) : nextEvents);
    const seeAll = todayEvents.length > 0 && nextEvents.length > 1;
    if (moreWrap) moreWrap.hidden = !seeAll;
    if (more && following && seeAll) {
      more.href = dayPath(following);
      more.textContent = `See all ${nextEvents.length} events on ${weekdayName(following)}`;
    }
  }

  const aside = root.querySelector('[data-home-aside]');
  if (aside) {
    const empty = aside.querySelector<HTMLElement>('[data-today-empty]');
    const lead = aside.querySelector<HTMLElement>('[data-lead-block]');
    const heading = aside.querySelector<HTMLAnchorElement>('[data-lead-heading]');
    const list = aside.querySelector<HTMLElement>('[data-lead-list]');
    const nextWrap = aside.querySelector<HTMLElement>('[data-aside-next-wrap]');
    const nextLink = aside.querySelector<HTMLAnchorElement>('[data-aside-next]');
    const leadEvents = todayEvents.length > 0 ? todayEvents : nextEvents;
    const leadDate = todayEvents.length > 0 ? today : following;
    if (empty) empty.hidden = todayEvents.length > 0;
    if (lead) lead.hidden = leadEvents.length === 0;
    if (heading && leadDate) {
      heading.textContent = todayEvents.length > 0 ? todayHeading : nextHeading;
      heading.href = dayPath(leadDate);
    }
    if (list) fillCards(list, root, leadEvents);
    const showNext = todayEvents.length > 0 && Boolean(following);
    if (nextWrap) nextWrap.hidden = !showNext;
    if (nextLink && following && showNext) {
      nextLink.href = dayPath(following);
      nextLink.textContent = `${nextHeading} →`;
    }
  }
}

export function startCalendar(): void {
  const root = document.querySelector<HTMLElement>('[data-calendar]');
  if (!root || root.dataset.ready === 'true') return;
  root.dataset.ready = 'true';
  const timeZone = root.dataset.timezone || 'Asia/Kolkata';
  const now = new Date();
  const today = cityToday(timeZone, now);
  const builtToday = root.dataset.builtToday || today;

  if (today !== builtToday) {
    markDays(root, today);
    retitleAgenda(root, today);
    splitEarlier(root, today);
    if (root.dataset.home === 'true') {
      rebuildQuick(root, today);
      rebuildHome(root, today);
    }
    if (root.dataset.weekendPage === 'true') rebuildWeekend(root, today);
  }

  splitSchedule(root, timeZone, now);

  if (root.dataset.home === 'true') {
    const months = (root.dataset.months || '').split(',').filter(Boolean);
    const start = startMonthKey(poolEvents(root), months, timeZone, now);
    if (start && start !== root.dataset.builtMonth) showMonth(root, start);
  }

  syncEnded(root, timeZone, now);
  readUrl(root);
  applyFilters(root);
  bindFilters(root);
  watchFrames(root);
}
