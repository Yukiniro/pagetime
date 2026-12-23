import { useState } from 'react';
import { CaretDown } from '@phosphor-icons/react';
import { Button } from '@app/components/ui/button';
import { useTranslation } from 'react-i18next';
import { duration, timeLabel } from './i18n.js';
import { formatSiteShare } from './site-ledger.mjs';
import { formatSharePoints } from './site-period-share.mjs';
import './pages.css';

function PeriodColumns({ share }) {
  const { t } = useTranslation();
  const column = (key, side) => <div data-period-share={key}>
    <span className="period-share-label">{t(key === 'previous' ? 'detail.compare.previous' : 'detail.compare.current')}</span>
    <strong>{duration(side.ms)}</strong>
    <strong data-period-share={`${key}-share`}>{formatSiteShare(side.ms, side.total)}</strong>
  </div>;
  return <div className="period-share-cols">
    {column('previous', share.previous)}
    {column('current', share.current)}
  </div>;
}

function ShareBody({ periodShare }) {
  const { t } = useTranslation();
  const { window, share } = periodShare;
  const comparable = share.status === 'ready';
  const measured = share.previous && share.current;
  return <>
    {window.cutoff != null && <p className="period-share-asof" data-period-share="as-of">{t('detail.compare.asOf', { time: timeLabel(window.cutoff) })}</p>}
    {measured && <PeriodColumns share={share} />}
    {comparable ? <>
      <p className="period-share-caption">{t('share.ofAll')}</p>
      <p className="period-share-change" data-period-share="change">{t('detail.compare.shift', {
        previous: formatSiteShare(share.previous.ms, share.previous.total),
        current: formatSiteShare(share.current.ms, share.current.total),
      })}</p>
      <p className="period-share-points" data-period-share="points">{t('detail.compare.points', { points: formatSharePoints(share.points) })}</p>
    </> : <>
      <p className="period-share-change" data-period-share="change">—</p>
      <p className="period-share-reason" data-period-share="reason">{t(share.status === 'since' ? 'detail.compare.since' : 'detail.compare.empty')}</p>
    </>}
  </>;
}

// Collapsed until opened. The first-screen share stays the live range; this block uses the comparison window.
export function SitePeriodShare({ siteKey, periodShare }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [shownSite, setShownSite] = useState(siteKey);
  if (shownSite !== siteKey) {
    setShownSite(siteKey);
    setOpen(false);
  }
  if (!periodShare) return null;
  return <section className="period-share" aria-labelledby="period-share-title">
    <Button variant="ghost" className="period-share-toggle" aria-expanded={open} aria-controls="period-share-panel" onClick={() => setOpen(value => !value)}>
      <span id="period-share-title">{t('detail.compare.title')}</span>
      <CaretDown className={open ? 'period-share-caret open' : 'period-share-caret'} aria-hidden="true" />
    </Button>
    {open && <div id="period-share-panel" className="period-share-panel"><ShareBody periodShare={periodShare} /></div>}
  </section>;
}
