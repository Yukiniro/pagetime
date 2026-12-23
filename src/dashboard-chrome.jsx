import { Button } from '@app/components/ui/button';
import { useTranslation } from 'react-i18next';
import { formatDate } from './i18n.js';
import { RecordDot } from './ui-kit.jsx';

const PAGES = ['overview', 'records', 'settings'];

export function DashboardChrome({ page, onPage, headingRef, enabled, recordingSince, busy, shown, onToggle, children }) {
  const { t } = useTranslation();
  const recordState = enabled ? 'live' : 'paused';
  const status = enabled ? t('status.recordingShort') : t('status.pausedShort');
  const action = enabled ? t('actions.pause') : t('actions.resume');
  const since = t('status.since', { date: formatDate(recordingSince) });
  return <div className="app-shell">
    <header className="masthead">
      <div className="masthead-lead">
        <div className="brand"><img src="/icon/48.png" alt="" aria-hidden="true" width="22" height="22" /><span>PageTime</span></div>
        <nav aria-label={t('nav.label')}>
          {PAGES.map(key => <Button key={key} type="button" variant="ghost" className="nav-item" aria-current={page === key ? 'page' : undefined} onClick={() => onPage(key)}><span>{t(`nav.${key}`)}</span></Button>)}
        </nav>
        <h1 ref={headingRef} tabIndex={-1} className="masthead-title">{t(`pages.${page}.title`)}</h1>
      </div>
      <p className="local-note">{t('localNote')}</p>
      <div className="masthead-actions">
        <button type="button" className="record-status" data-record-state={recordState} disabled={busy || !shown} title={`${status} · ${since}`} aria-label={action} onClick={onToggle}>
          <RecordDot state={recordState} />
          <span>{status}</span>
        </button>
      </div>
    </header>
    <div className="workspace">{children}</div>
  </div>;
}
