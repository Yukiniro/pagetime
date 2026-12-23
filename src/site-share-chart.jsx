import { useState } from 'react';
import { Button } from '@app/components/ui/button';
import { useTranslation } from 'react-i18next';
import { duration } from './i18n.js';
import { reducedMotion } from './retarget-motion.mjs';
import { siteShareParts } from './site-share.mjs';
import { timelineSwatchesFor } from './theme.mjs';

export function SiteShareChart({ rows, total, focusSite = '', rangeLabel = '', isDark = false, onOpenSite, hoverSite = '', onHoverSite }) {
  const { t } = useTranslation();
  const model = siteShareParts(rows, total, { focus: focusSite, swatches: timelineSwatchesFor(isDark) });
  const filtered = Boolean(focusSite);
  const [tip, setTip] = useState('');
  function openLedger() {
    const ledger = document.getElementById('site-ledger');
    if (!ledger) return;
    ledger.scrollIntoView?.({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
    const field = ledger.querySelector('input') || ledger;
    field.focus?.();
  }
  function activate(part, event) {
    if (part.kind === 'site') onOpenSite?.(part.domain, event);
    else openLedger();
  }
  const nameOf = part => (part.kind === 'site' ? part.domain : part.kind === 'rest' ? t('share.rest') : t('timeline.other'));
  const activeKey = hoverSite || '';
  return <div className="site-share">
    <p className="chart-caption">{rangeLabel}{filtered && <><span>·</span>{t('share.ofAll')}</>}</p>
    {model.parts.length ? <>
      <div className="share-bar" aria-hidden="true">
        {model.parts.filter(part => part.width > 0).map(part => {
          const hot = activeKey && (part.domain === activeKey || part.key === activeKey);
          const dim = Boolean(activeKey) && !hot;
          return <button
            key={part.key}
            type="button"
            tabIndex={-1}
            className={`share-segment${hot ? ' is-hot' : ''}${dim ? ' is-dim' : ''}`}
            data-key={part.key}
            style={{ width: `${part.width}%`, flexGrow: part.width, background: part.color }}
            onMouseEnter={() => { setTip(part.key); onHoverSite?.(part.kind === 'site' ? part.domain : part.key); }}
            onMouseLeave={() => { setTip(''); onHoverSite?.(''); }}
            onClick={event => activate(part, event)}
          >
            {tip === part.key ? <span className="share-tip">{nameOf(part)} · {duration(part.ms)} · {part.label}</span> : null}
          </button>;
        })}
      </div>
      <ul className="share-list">
        {model.parts.map(part => {
          const name = nameOf(part);
          const hot = activeKey && (part.domain === activeKey || part.key === activeKey);
          return <li key={part.key} data-kind={part.kind} className={hot ? 'is-hot' : undefined} onMouseEnter={() => onHoverSite?.(part.kind === 'site' ? part.domain : part.key)} onMouseLeave={() => onHoverSite?.('')}>
            <Button variant="ghost" className="share-line" onClick={event => activate(part, event)}>
              <i className="share-swatch" style={{ background: part.color }} aria-hidden="true" />
              <span className="share-name">{name}</span>
              <span className="share-metrics"><span>{duration(part.ms)}</span><span className="share-percent">{part.label}</span></span>
              {part.kind !== 'site' && <span className="share-jump">{t('share.viewAllLabel')}</span>}
            </Button>
          </li>;
        })}
      </ul>
    </> : <p className="share-empty">{t('share.empty')}</p>}
  </div>;
}
