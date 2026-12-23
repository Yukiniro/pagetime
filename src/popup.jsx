import { useEffect, useState } from 'react';
import { CaretRight } from '@phosphor-icons/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { Button } from '@app/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@app/components/ui/alert';
import { Skeleton } from '@app/components/ui/skeleton';
import { command, isExtension } from './data.js';
import { duration } from './i18n.js';
import { hoursBetween, openLedger, readDomains, readHead } from './ledger.mjs';
import { dateKey } from './model.mjs';
import { DEFAULT_SETTINGS, IGNORED_LIMIT } from './settings.mjs';
import { activeRecordableHost, listAction, openDashboardPage, popupSiteHours, popupStatus, toggleListedHost } from './popup-model.mjs';
import { SiteIcon } from './site-icon.jsx';
import { timelineSwatchesFor } from './theme.mjs';
import { RecordDot } from './ui-kit.jsx';
import { usePopupQuery } from './use-popup.js';
import { useDocumentTheme } from './use-theme.js';

const EMPTY_HOURS = Array.from({ length: 24 }, () => 0);

async function readActiveHost() {
  const { browser } = await import('wxt/browser');
  return activeRecordableHost(query => browser.tabs.query(query));
}

let hoursDb;

function useSiteHours(host, enabled) {
  const result = useLiveQuery(async () => {
    if (!isExtension || !host) return EMPTY_HOURS;
    try {
      hoursDb ??= openLedger();
      const { browser } = await import('wxt/browser');
      const now = Date.now();
      const key = dateKey(now);
      const [domains, head, stored, hours] = await Promise.all([
        readDomains(hoursDb),
        readHead(hoursDb),
        browser.storage.session.get('session'),
        hoursBetween(hoursDb, key, key),
      ]);
      const cursor = head.cursor?.session === stored.session ? head.cursor : null;
      return popupSiteHours({
        host,
        domains,
        hours,
        cursor,
        lastEnd: head.lastEnd,
        now,
        enabled: enabled ?? (head.state?.enabled ?? true),
      });
    } catch (error) {
      console.error('PageTime could not read today\'s hours', error);
      return EMPTY_HOURS;
    }
  }, [host, enabled]);
  return Array.isArray(result) && result.length === 24 ? result : EMPTY_HOURS;
}

function sparkPaths(values) {
  const max = Math.max(1, ...values);
  const pts = values.map((value, hour) => ({
    x: (hour / 23) * 128 + 2,
    y: 40 - (value / max) * 34,
  }));
  const line = pts.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ');
  return { line, area: `${line} L130 44 L2 44 Z`, last: pts[pts.length - 1] };
}

function HourSpark({ hours, dark, label }) {
  const { line, area, last } = sparkPaths(hours);
  return <svg className="popup-spark" width="132" height="44" viewBox="0 0 132 44" role="img" aria-label={label}>
    <defs>
      <linearGradient id="popupSparkLine" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stopColor="#34D399" />
        <stop offset="1" stopColor="#38BDF8" />
      </linearGradient>
      <linearGradient id="popupSparkFill" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#34D399" stopOpacity={dark ? 0.35 : 0.28} />
        <stop offset="1" stopColor="#38BDF8" stopOpacity="0" />
      </linearGradient>
    </defs>
    <path d={area} fill="url(#popupSparkFill)" />
    <path d={line} fill="none" stroke="url(#popupSparkLine)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx={last.x} cy={last.y} r="6" fill="#38BDF8" opacity="0.22" />
    <circle cx={last.x} cy={last.y} r="3" fill={dark ? '#E0F2FE' : '#38BDF8'} />
  </svg>;
}

function recordDotState(status) {
  if (status === 'paused') return 'paused';
  if (status === 'siteIgnored' || status === 'siteNotAllowed') return 'hollow';
  return 'live';
}

function PopupSkeleton() {
  const { t } = useTranslation();
  return <main className="popup popup-skeleton" data-status="loading" aria-busy="true" aria-live="polite" aria-label={t('loading')}>
    <div className="popup-brand">
      <Skeleton className="popup-skel-brand" />
      <Skeleton className="popup-skel-note" />
    </div>
    <Skeleton className="popup-skel-card" />
    <Skeleton className="popup-skel-line" />
    <div className="popup-actions">
      <Skeleton className="popup-skel-button" />
      <Skeleton className="popup-skel-button" />
      <Skeleton className="popup-skel-button" />
    </div>
  </main>;
}

export function Popup() {
  const { t } = useTranslation();
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [host, setHost] = useState(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const query = usePopupQuery(host);
  const isDark = useDocumentTheme(settings.theme, true);
  const hours = useSiteHours(host, query.figures?.enabled);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        await command('snapshot');
        const next = await command('settings');
        const current = isExtension ? await readActiveHost() : null;
        if (!live) return;
        setSettings(next);
        setHost(current);
        setError('');
        setReady(true);
      } catch (cause) {
        if (live) setError(cause instanceof Error && cause.message ? cause.message : 'connect');
      }
    })();
    return () => { live = false; };
  }, [attempt]);

  const figures = query.figures;
  const settled = Boolean(ready && figures && !figures.error && figures.hostKey === (host ?? ''));
  const problem = error || query.error || figures?.error || '';
  const action = settled && host ? listAction(settings, host) : null;
  async function run(task) {
    setBusy(true);
    try {
      await task();
      setError('');
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : 'save');
    } finally {
      setBusy(false);
    }
  }
  const onList = () => run(async () => {
    if (!action || action.disabled) return;
    const current = await command('settings');
    const list = toggleListedHost(current[action.field], action.host);
    if (list === current[action.field]) return;
    setSettings(await command('settings', { settings: { ...current, [action.field]: list } }));
  });
  const onBadge = () => run(async () => {
    const current = await command('settings');
    setSettings(await command('settings', { settings: { ...current, badge: !current.badge } }));
  });
  const onPause = () => run(() => command('toggle'));
  const onOpen = () => run(async () => {
    const { browser } = await import('wxt/browser');
    await openDashboardPage(browser);
  });
  const openSite = site => run(async () => {
    const { browser } = await import('wxt/browser');
    await openDashboardPage(browser, site);
  });
  const onOpenSite = () => {
    if (figures?.site && figures.siteMs > 0) openSite(figures.site);
  };

  if (!settled) {
    if (!problem) return <PopupSkeleton />;
    return <main className="popup" data-status="error" data-theme={isDark ? 'dark' : 'light'}>
      <Alert variant="destructive">
        <AlertTitle>{t('error.title')}</AlertTitle>
        <AlertDescription>{t([`error.${problem}`, 'error.connect'])}<Button variant="link" size="sm" onClick={() => setAttempt(value => value + 1)}>{t('error.retry')}</Button></AlertDescription>
      </Alert>
    </main>;
  }

  const enabled = figures.enabled !== false;
  const primary = duration(figures.site ? figures.siteMs : figures.total);
  const total = duration(figures.total);
  const top = figures.top ?? [];
  const status = popupStatus(enabled, settings, host);
  const swatches = timelineSwatchesFor(isDark);
  const lead = top[0]?.ms || 1;
  return <main className="popup" data-status="ready" data-paused={enabled ? 'false' : 'true'} data-status-kind={status} data-theme={isDark ? 'dark' : 'light'} data-total-ms={figures.total}>
    <header className="popup-brand">
      <span className="popup-brand-mark"><img src="/icon/48.png" alt="" aria-hidden="true" width="18" height="18" /><span>PageTime</span></span>
      <span className="popup-local">{t('localNote')}</span>
    </header>
    <section className="popup-site-card">
      <div className="popup-site-head">
        <h1 className="popup-host">
          <RecordDot state={recordDotState(status)} size={9} />
          {figures.site ? <span className="popup-host-icon" aria-hidden="true"><SiteIcon domain={host} site={figures.site} /></span> : null}
          {figures.site && figures.siteMs > 0
            ? <Button variant="link" className="popup-host-link h-auto min-h-0 shrink min-w-0 max-w-full justify-start gap-0.5 px-0 font-semibold" aria-label={t('popup.viewSite', { site: figures.site })} disabled={busy} onClick={onOpenSite}><span>{figures.site}</span><CaretRight aria-hidden="true" weight="bold" /></Button>
            : <span className="popup-host-name">{figures.site ?? t('popup.totalOnly')}</span>}
        </h1>
        <p className="popup-status">{t(`status.${status}`)}</p>
      </div>
      <div className="popup-site-figures">
        <div className="popup-site-lead">
          <p className="popup-kicker">{figures.site ? t('popup.siteTodayLabel') : t('popup.totalOnly')}</p>
          <p className="popup-figure" data-figure={figures.site ? 'site' : 'total'} data-site-ms={figures.site ? figures.siteMs : undefined} aria-label={t('popup.siteToday', { duration: primary })}>{primary}</p>
        </div>
        {figures.site ? <HourSpark hours={hours} dark={isDark} label={t('popup.hours')} /> : null}
      </div>
    </section>
    {figures.site && <div className="popup-total-row">
      <span>{t('popup.totalOnly')}</span>
      <span className="popup-total">{total}</span>
    </div>}
    {top.length > 0 && <section className="popup-top" aria-labelledby="popup-top-title">
      <h2 id="popup-top-title">{t('popup.topSites')}</h2>
      <ol>
        {top.map((row, index) => {
          const time = duration(row.ms);
          const color = swatches.ranks[index] ?? swatches.other;
          return <li key={row.site}>
            <Button variant="ghost" className="popup-top-row" aria-label={t('popup.openTopSite', { site: row.site, duration: time })} disabled={busy} onClick={() => openSite(row.site)}>
              <span className="popup-top-main">
                <span className="popup-top-label">
                  <span className="popup-top-dot" style={{ background: color, color }} aria-hidden="true" />
                  <span className="popup-top-name">{row.site}</span>
                </span>
                <span className="popup-top-track" aria-hidden="true"><span className="popup-top-bar" style={{ width: `${Math.max(4, (row.ms / lead) * 100)}%`, background: color }} /></span>
              </span>
              <span className="popup-top-time">{time}</span>
            </Button>
          </li>;
        })}
      </ol>
    </section>}
    {problem && <Alert variant="destructive"><AlertTitle>{t('error.title')}</AlertTitle><AlertDescription>{t([`error.${problem}`, 'error.connect'])}</AlertDescription></Alert>}
    <div className="popup-actions">
      {action && <Button variant="ghost" className="action-button" disabled={busy || action.disabled} title={action.disabled ? t(`settings.${action.field}.limit`, { count: IGNORED_LIMIT }) : undefined} data-list-state={action.covered ? 'covered' : action.listed ? 'listed' : 'open'} onClick={onList}>{t(`popup.${action.label}`, { host: action.host })}</Button>}
      <Button variant="ghost" className="action-button" disabled={busy} onClick={onPause}>{enabled ? t('popup.pause') : t('popup.resume')}</Button>
      <button type="button" className="action-button popup-badge" role="switch" aria-checked={settings.badge ? 'true' : 'false'} aria-label={t('settings.badge.title')} disabled={busy} onClick={onBadge}>{t('settings.badge.title')}</button>
    </div>
    <Button variant="link" className="popup-open" disabled={busy} onClick={onOpen}>{t('popup.open')}</Button>
  </main>;
}
