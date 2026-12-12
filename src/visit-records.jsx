import React, { Fragment } from 'react';
import { ArrowRight, CaretDown } from '@phosphor-icons/react';
import { Button } from '@app/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@app/components/ui/dropdown-menu';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@app/components/ui/table';
import { useTranslation } from 'react-i18next';
import { formatDate, timeLabel } from './i18n.js';
import { SiteIcon } from './site-icon.jsx';
import { groupVisitsByDay } from './visit-days.mjs';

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

export function VisitDayTable({ visits, onOpen }) {
  const { t } = useTranslation();
  const groups = groupVisitsByDay(visits);
  if (!groups.length) return null;
  return <Table>
    <TableHeader><TableRow><TableHead>{t('ranking.site')}</TableHead><TableHead>{t('records.visitedAt')}</TableHead><TableHead>{t('records.details')}</TableHead></TableRow></TableHeader>
    <TableBody>
      {groups.map(group => <Fragment key={group.date}>
        <TableRow className="records-day" data-day={group.date}><TableCell colSpan={3}><h2 className="records-day-title" id={`visit-day-${group.date}`}>{formatDate(group.at)}</h2></TableCell></TableRow>
        {group.visits.map((visit, index) => <TableRow key={`${group.date}-${visit.at}-${visit.domain}-${index}`}><TableCell><div className="site-link"><SiteIcon domain={visit.domain} site={visit.site} /><span>{visit.domain}</span></div></TableCell><TableCell>{formatDate(visit.at)} {timeLabel(visit.at)}</TableCell><TableCell><Button variant="link" className="px-0" onClick={event => onOpen(visit.site ?? visit.domain, event)}>{t('records.view')}<ArrowRight /></Button></TableCell></TableRow>)}
      </Fragment>)}
    </TableBody>
  </Table>;
}
