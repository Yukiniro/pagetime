import { Pause, Play, ShieldCheck } from '@phosphor-icons/react';
import { Button } from '@app/components/ui/button';
import { useTranslation } from 'react-i18next';
import { formatDate } from './i18n.js';
import { RecordDot } from './ui-kit.jsx';

const PAGES = ['overview', 'records', 'settings'];

export function DashboardChrome({ page, onPage, headingRef, enabled, recordingSince, busy, shown, onToggle, children }) {
  const { t } = useTranslation();
  const recordState = enabled ? 'live' : 'paused';
  return <div className="app-shell">
    <header className="masthead">
      <div className="masthead-lead">
        <div className="brand"><img src="/icon/48.png" alt="" aria-hidden="true" width="22" height="22" /><span>PageTime</span></div>
        <nav aria-label={t('nav.label')}>
          {PAGES.map(key => <Button key={key} type="button" variant="ghost" className="nav-item" aria-current={page === key ? 'page' : undefined} onClick={() => onPage(key)}><span>{t(`nav.${key}`)}</span></Button>)}
        </nav>
        <h1 ref={headingRef} tabIndex={-1} className="masthead-title">{t(`pages.${page}.title`)}</h1>
      </div>
      <p className="local-note"><ShieldCheck size={16} aria-hidden="true" /><span>{t('localNote')}</span></p>
      <div className="masthead-actions">
        <div className="record-status" data-record-state={recordState}>
          <RecordDot state={recordState} />
          <div><strong>{enabled ? t('status.recording') : t('status.paused')}</strong><small>{t('status.since', { date: formatDate(recordingSince) })}</small></div>
        </div>
        <Button type="button" variant="outline" className="action-button" disabled={busy || !shown} onClick={onToggle}>{enabled ? <Pause weight="fill" /> : <Play weight="fill" />}{enabled ? t('actions.pause') : t('actions.resume')}</Button>
      </div>
    </header>
    <div className="workspace">{children}</div>
  </div>;
}
