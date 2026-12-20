import { Icon, PageHeader } from './Shared'

export default function ModuleShell({ eyebrow, title, description, icon, stats, children, actions }) {
  return (
    <div className="page module-page">
      <PageHeader
        eyebrow={eyebrow}
        title={title}
        aside={<div className="module-heading-icon"><Icon name={icon} size={22} /></div>}
      />
      <div className="module-intro">
        <p>{description}</p>
        <div className="module-stats">
          {stats.map((stat) => <span key={stat.label}><b>{stat.value}</b> {stat.label}</span>)}
        </div>
      </div>
      {actions}
      {children}
    </div>
  )
}

export function SegmentedTabs({ items, value, onChange, label }) {
  return (
    <div className="segmented-tabs" role="tablist" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={value === item.id}
          className={value === item.id ? 'active' : ''}
          onClick={() => onChange(item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}

export function SearchInput({ value, onChange, placeholder = 'Search topics' }) {
  return (
    <label className="search-box module-search">
      <Icon name="search" size={17} />
      <span className="sr-only">{placeholder}</span>
      <input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
    </label>
  )
}

export function readStored(key, fallback) {
  try {
    const stored = JSON.parse(localStorage.getItem(key))
    return stored ?? fallback
  } catch {
    return fallback
  }
}

export function saveProgress() {
  const now = new Date()
  const today = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5)
  const days = readStored('dc-done', [])
  if (Array.isArray(days) && !days.includes(today)) localStorage.setItem('dc-done', JSON.stringify([...days, today]))
  window.dispatchEvent(new Event('devforge:progress'))
}
