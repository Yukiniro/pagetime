import React from 'react';
import { CaretDown } from '@phosphor-icons/react';
import { Button } from '@app/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@app/components/ui/dropdown-menu';
import { useTranslation } from 'react-i18next';
import { duration, formatDate, timeLabel } from './i18n.js';
import { dateKey } from './model.mjs';
import { SiteIcon } from './site-icon.jsx';
import { shareColor } from './site-share.mjs';
import { timelineSwatchesFor } from './theme.mjs';
import { groupVisitsByDay } from './visit-days.mjs';
import './pages.css';

export function visitHourLabel(hour, t) {
  const from = new Date(2000, 0, 1, hour, 0, 0, 0);
  return t('detail.hours.slot', { from: timeLabel(from), to: timeLabel(from.getTime() + 3_600_000) });
}

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

export function VisitHourMenu({ hour, onHour }) {
  const { t } = useTranslation();
  const current = Number.isInteger(hour) && hour >= 0 && hour <= 23 ? hour : null;
  const selected = current === null ? t('records.allHours') : visitHourLabel(current, t);
  const choose = value => {
    if (value === 'all') onHour(null);
    else {
      const next = Number(value);
      if (Number.isInteger(next) && next >= 0 && next <= 23) onHour(next);
    }
  };
  return <DropdownMenu>
    <DropdownMenuTrigger render={<Button variant="outline" size="lg" className="records-hour-menu" />} aria-label={t('records.hourLabel', { hour: selected })}>{t('records.hour')}<CaretDown /></DropdownMenuTrigger>
    <DropdownMenuContent align="start" className="max-h-80 w-auto min-w-44">
      <DropdownMenuRadioGroup value={current === null ? 'all' : String(current)} onValueChange={choose}>
        <DropdownMenuRadioItem closeOnClick value="all">{t('records.allHours')}</DropdownMenuRadioItem>
        {HOURS.map(item => <DropdownMenuRadioItem closeOnClick key={item} value={String(item)}>{visitHourLabel(item, t)}</DropdownMenuRadioItem>)}
      </DropdownMenuRadioGroup>
    </DropdownMenuContent>
  </DropdownMenu>;
}

export function VisitSiteFilter({ sites, selected, onSelect }) {
  const { t } = useTranslation();
  const names = [...new Set((sites ?? []).filter(Boolean))];
  return <div className="records-sites" role="group" aria-label={t('records.sites')}>
    <button type="button" className="records-site" aria-pressed={!selected} onClick={() => onSelect('')}>{t('records.allSites')}</button>
    {names.map(name => <button type="button" key={name} className="records-site" aria-pressed={selected === name} onClick={() => onSelect(selected === name ? '' : name)}>{name}</button>)}
  </div>;
}

function hourLabel(hour) {
  return timeLabel(new Date(2000, 0, 1, hour, 0, 0, 0).getTime());
}

function groupVisitsByHour(visits) {
  const groups = [];
  for (const visit of visits ?? []) {
    const hour = new Date(visit.at).getHours();
    const last = groups.at(-1);
    if (last && last.hour === hour) last.visits.push(visit);
    else groups.push({ hour, visits: [visit] });
  }
  return groups;
}

function hourTotal(hourRows, date, hour, visits) {
  const sites = new Set((visits ?? []).map(visit => visit.site ?? visit.domain));
  return (hourRows ?? []).reduce((sum, row) => {
    if (row?.date !== date || row?.hour !== hour) return sum;
    if (sites.size && row.site && !sites.has(row.site)) return sum;
    return sum + (row.ms || 0);
  }, 0);
}

export function VisitDayTable({ visits, onOpen, hourRows = [], isDark = false }) {
  const { t } = useTranslation();
  const groups = groupVisitsByDay(visits);
  if (!groups.length) return null;
  const swatches = timelineSwatchesFor(isDark);
  return <div className="records-list">
    <p className="sr-only">{t('ranking.site')} · {t('records.visitedAt')} · {t('records.details')}</p>
    {groups.map(group => <section key={group.date} className="records-day" data-day={group.date}>
      <h2 className="records-day-title" id={`visit-day-${group.date}`}>{formatDate(group.at)}</h2>
      {groupVisitsByHour(group.visits).map(block => {
        const total = hourTotal(hourRows, group.date, block.hour, block.visits);
        return <div key={`${group.date}-${block.hour}`} className="records-hour-block" data-hour={block.hour}>
          <div className="records-hour-head">
            <span className="records-hour-label">{hourLabel(block.hour)}</span>
            <span className="records-hour-rule" aria-hidden="true" />
            <span className="records-hour-total">{duration(total)}</span>
          </div>
          {block.visits.map((visit, index) => {
            const key = visit.site ?? visit.domain;
            return <button type="button" key={`${group.date}-${visit.at}-${visit.domain}-${index}`} className="records-row ui-row" onClick={event => onOpen(key, event)}>
              <span className="records-row-time">{timeLabel(visit.at)}</span>
              <span className="site-link">
                <i className="records-dot" style={{ background: shareColor(key, swatches) }} aria-hidden="true" />
                <SiteIcon domain={visit.domain} site={visit.site} />
                <span>{visit.domain}</span>
              </span>
              <span className="records-row-duration">{t('records.view')}</span>
            </button>;
          })}
        </div>;
      })}
    </section>)}
  </div>;
}
