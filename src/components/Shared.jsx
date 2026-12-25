import React from 'react'

const iconPaths = {
  dashboard: <><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></>,
  code: <><path d="m8 9-4 3 4 3M16 9l4 3-4 3M14 5l-4 14"/></>,
  database: <><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/></>,
  network: <><rect x="9" y="3" width="6" height="5" rx="1"/><rect x="3" y="16" width="6" height="5" rx="1"/><rect x="15" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M6 16v-4h12v4"/></>,
  boxes: <><path d="m12 3 8 4v10l-8 4-8-4V7l8-4Z"/><path d="m4 7 8 4 8-4M12 11v10"/></>,
  bookmark: <path d="M6 3h12v18l-6-4-6 4V3Z"/>,
  moon: <path d="M20 15.5A8.5 8.5 0 0 1 8.5 4a8.5 8.5 0 1 0 11.5 11.5Z"/>,
  sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></>,
  search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
  flame: <path d="M12 22c4.4 0 8-3.1 8-7.5 0-3.1-1.7-6.1-5-8.5.1 3-1.3 4.5-2.5 5.2.2-3.8-2-6.7-4-8.2.4 4.6-4.5 7.5-4.5 11.5C4 18.9 7.6 22 12 22Z"/>,
  chat: <><path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v8Z"/><path d="M8 9h8M8 13h5"/></>,
}

export function Icon({ name, size = 20 }) {
  return <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{iconPaths[name]}</svg>
}

export function Progress({ value, label }) {
  return <div className="progress-wrap" aria-label={label || `${value}% complete`}>
    <div className="progress-track"><span style={{ width: `${value}%` }} /></div>
  </div>
}

export function PageHeader({ eyebrow, title, aside }) {
  return <header className="page-header">
    <div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1></div>
    {aside}
  </header>
}

export function Card({ className = '', children, ...props }) {
  return <article className={`panel ${className}`.trim()} {...props}>{children}</article>
}

export function Button({ variant = 'ghost-button', className = '', children, ...props }) {
  return <button className={`button ${variant} ${className}`.trim()} {...props}>{children}</button>
}
