export function RecordDot({ state = 'live', size = 8 }) {
  return <span className={`status-dot record-dot is-${state}${state === 'paused' ? ' paused' : ''}${state === 'hollow' ? ' hollow' : ''}`} style={{ width: size, height: size }} aria-hidden="true" />;
}

export function Seg({ options, value, onChange, small = false, label, className = '' }) {
  const index = Math.max(0, options.findIndex(option => option.value === value));
  return <div className={`ui-seg${small ? ' is-small' : ''}${className ? ` ${className}` : ''}`} role="radiogroup" aria-label={label}>
    <span className="ui-seg-thumb" style={{ width: `calc((100% - 6px) / ${options.length})`, transform: `translateX(${index * 100}%)` }} />
    {options.map(option => <button key={option.value} type="button" role="radio" aria-checked={option.value === value} onClick={() => onChange(option.value)}>{option.label}</button>)}
  </div>;
}

export function IconButton({ label, disabled = false, className = '', children, ...props }) {
  return <button type="button" className={`ui-icon-btn${className ? ` ${className}` : ''}`} aria-label={label} disabled={disabled} {...props}>{children}</button>;
}
