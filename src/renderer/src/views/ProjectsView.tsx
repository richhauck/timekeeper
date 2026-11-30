import { useEffect, useMemo, useState } from 'react'
import { projectLabel } from '@shared/reports'
import { roundForSettings } from '@shared/rounding'
import { addMonths, entrySeconds, formatHM, startOfMonth } from '@shared/time'
import type { Entry, Project } from '@shared/types'
import { errorMessage, useData } from '../data'
import { ColorPicker, PRESETS } from '../components/ColorPicker'
import { ArchiveIcon, CloseIcon, PencilIcon, RestoreIcon, TrashIcon } from '../components/Icons'
import { SearchInput } from '../components/SearchInput'
import { useToast } from '../components/Toast'

type Tab = 'projects' | 'clients' | 'tags'

export function ProjectsView() {
  const { catalog, version, settings } = useData()
  const [tab, setTab] = useState<Tab>('projects')
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(0)
  const [monthEntries, setMonthEntries] = useState<Entry[]>([])
  const [tagCounts, setTagCounts] = useState<Record<number, number>>({})

  useEffect(() => {
    const from = startOfMonth(new Date())
    const q = { from: from.toISOString(), to: addMonths(from, 1).toISOString() }
    window.api.listEntries(q).then(setMonthEntries)
    window.api.tagUsage(q).then(setTagCounts)
  }, [version])

  const hoursByProject = useMemo(() => {
    const m = new Map<number, number>()
    for (const e of monthEntries) m.set(e.projectId, (m.get(e.projectId) ?? 0) + roundForSettings(entrySeconds(e.start, e.end), settings))
    return m
  }, [monthEntries, settings])

  const tabs: { id: Tab; label: string; count: number; add: string; search: string }[] = [
    { id: 'projects', label: 'Projects', count: catalog.projects.length, add: '+ New project', search: 'Search projects' },
    { id: 'clients', label: 'Clients', count: catalog.clients.length, add: '+ New client', search: 'Search clients' },
    { id: 'tags', label: 'Tags', count: catalog.tags.length, add: '+ New tag', search: 'Search tags' }
  ]
  const current = tabs.find((t) => t.id === tab)!

  return (
    <main className="page" style={{ gap: 16 }}>
      <header style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div className="segmented" role="tablist" aria-label="Manage">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => {
                setTab(t.id)
                setQuery('')
                // Each tab reads this on mount; a leftover count would open a new row unasked.
                setAdding(0)
              }}
            >
              {t.label}
              <span className="muted" style={{ fontSize: 12, fontWeight: 400 }}>
                ({t.count})
              </span>
            </button>
          ))}
        </div>
        <button type="button" className="btn primary" style={{ height: 36 }} onClick={() => setAdding((n) => n + 1)}>
          {current.add}
        </button>
      </header>

      {tab === 'projects' && <ProjectsTab query={query} setQuery={setQuery} hours={hoursByProject} addSignal={adding} />}
      {tab === 'clients' && (
        <>
          <SearchInput value={query} onChange={setQuery} placeholder={current.search} />
          <ClientsTab query={query} hours={hoursByProject} addSignal={adding} />
        </>
      )}
      {tab === 'tags' && (
        <>
          <SearchInput value={query} onChange={setQuery} placeholder={current.search} />
          <TagsTab query={query} counts={tagCounts} addSignal={adding} />
        </>
      )}
    </main>
  )
}

// ---------------------------------------------------------------- projects

interface Draft {
  code: string
  name: string
  clientId: number | null
  color: string
}

function ProjectsTab({ query, setQuery, hours, addSignal }: { query: string; setQuery(q: string): void; hours: Map<number, number>; addSignal: number }) {
  const { catalog, clientById } = useData()
  const toast = useToast()
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const [draft, setDraft] = useState<Draft>({ code: '', name: '', clientId: null, color: PRESETS[0][0] })
  // The project whose color the modal edits; 'draft' edits the row being edited instead of saving.
  const [coloring, setColoring] = useState<Project | 'draft' | null>(null)

  const list = catalog.projects.filter((p) => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    const client = p.clientId != null ? clientById.get(p.clientId)?.name ?? '' : ''
    return `${p.code} ${p.name} ${client}`.toLowerCase().includes(q)
  })

  const startNew = () => {
    const used = new Set(catalog.projects.map((p) => p.color))
    setDraft({ code: '', name: '', clientId: null, color: PRESETS.find(([c]) => !used.has(c))?.[0] ?? PRESETS[0][0] })
    setEditing('new')
  }

  useEffect(() => {
    if (addSignal) startNew()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addSignal])

  const startEdit = (p: Project) => {
    setDraft({ code: p.code, name: p.name, clientId: p.clientId, color: p.color })
    setEditing(p.id)
  }

  const cancel = () => setEditing(null)

  const commit = async () => {
    if (!draft.name.trim()) return
    try {
      if (editing === 'new') {
        const p = await window.api.createProject(draft)
        toast(`Created ${projectLabel(p.code, p.name)}`)
      } else if (editing != null) {
        await window.api.updateProject(editing, draft)
      }
      setEditing(null)
    } catch (err) {
      toast(errorMessage(err), { error: true })
    }
  }

  const update = async (p: Project, patch: Partial<Draft>) => {
    try {
      await window.api.updateProject(p.id, patch)
    } catch (err) {
      toast(errorMessage(err), { error: true })
    }
  }

  const archive = async (p: Project) => {
    try {
      await window.api.updateProject(p.id, { archived: !p.archived })
      toast(p.archived ? 'Project restored' : 'Project archived. It stays in reports but leaves the timer.')
    } catch (err) {
      toast(errorMessage(err), { error: true })
    }
  }

  const remove = async (p: Project) => {
    try {
      if (await window.api.deleteProject(p.id)) {
        if (editing === p.id) setEditing(null)
        toast('Project deleted')
      }
    } catch (err) {
      toast(errorMessage(err), { error: true })
    }
  }

  const cols = '52px 110px minmax(0, 1fr) 150px 80px 84px 150px'
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') commit()
    if (e.key === 'Escape') cancel()
  }

  const colorButton = (color: string, label: string, onClick: () => void) => (
    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <button type="button" className="dot-btn" aria-label={label} title="Change color" onClick={onClick}>
        <span className="dot" style={{ background: color }} />
      </button>
    </span>
  )

  // The row's code, name and client cells as inputs, with Cancel/Save in place of the actions.
  const editCells = (isNew: boolean) => (
    <>
      {colorButton(draft.color, isNew ? 'Color for new project' : `Change color for ${draft.name || 'project'}`, () => setColoring('draft'))}
      <input className="input" aria-label="Code" placeholder="ACM-101" value={draft.code} style={{ height: 34 }} onChange={(e) => setDraft({ ...draft, code: e.target.value })} onKeyDown={keys} />
      <input
        className="input"
        autoFocus
        aria-label="Name"
        placeholder="Website redesign"
        value={draft.name}
        style={{ height: 34 }}
        onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        onKeyDown={keys}
      />
      <select
        className="select"
        aria-label="Client"
        value={draft.clientId ?? ''}
        style={{ height: 34, fontSize: 13 }}
        onChange={(e) => setDraft({ ...draft, clientId: e.target.value ? Number(e.target.value) : null })}
        onKeyDown={(e) => e.key === 'Escape' && cancel()}
      >
        <option value="">No client</option>
        {catalog.clients
          .filter((c) => !c.archived || c.id === draft.clientId)
          .map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
      </select>
    </>
  )

  const editActions = (isNew: boolean) => (
    <span style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
      <button type="button" className="btn sm" onClick={cancel}>
        Cancel
      </button>
      <button type="button" className="btn sm primary" disabled={!draft.name.trim()} onClick={commit}>
        {isNew ? 'Add project' : 'Save'}
      </button>
    </span>
  )

  return (
    <>
      <SearchInput value={query} onChange={setQuery} placeholder="Search projects" />
      <section aria-label="Projects" className="card" style={{ overflow: 'hidden' }}>
        <div className="table-head" style={{ gridTemplateColumns: cols, gap: 12, padding: '8px 16px' }}>
          <span style={{ textAlign: 'center' }}>Color</span>
          <span>Code</span>
          <span>Name</span>
          <span>Client</span>
          <span>Status</span>
          <span style={{ textAlign: 'right' }}>This month</span>
          <span />
        </div>
        {editing === 'new' && (
          <div className="table-row" style={{ gridTemplateColumns: cols, gap: 12, padding: '6px 16px' }}>
            {editCells(true)}
            <span />
            <span />
            {editActions(true)}
          </div>
        )}
        {list.map((p) =>
          editing === p.id ? (
            <div key={p.id} className="table-row" style={{ gridTemplateColumns: cols, gap: 12, padding: '6px 16px', minHeight: 46 }}>
              {editCells(false)}
              <span className="muted" style={{ fontSize: 12 }}>
                {p.archived ? 'Archived' : 'Active'}
              </span>
              <span className="mono" style={{ textAlign: 'right', fontSize: 13, fontWeight: 500 }}>
                {formatHM(hours.get(p.id) ?? 0)}
              </span>
              {editActions(false)}
            </div>
          ) : (
            <div key={p.id} className="table-row" style={{ gridTemplateColumns: cols, gap: 12, padding: '6px 16px', minHeight: 46 }}>
              {colorButton(p.color, `Change color for ${p.name}`, () => setColoring(p))}
              <strong className="ellipsis" style={{ fontWeight: 600, color: p.archived ? 'var(--muted)' : undefined }}>
                {p.code || <span className="muted">—</span>}
              </strong>
              <span className="ellipsis" style={{ fontWeight: 500, color: p.archived ? 'var(--muted)' : undefined }}>
                {p.name}
              </span>
              <span className="ellipsis" style={{ fontSize: 13, color: 'var(--text-2)' }}>
                {p.clientId != null ? clientById.get(p.clientId)?.name : 'No client'}
              </span>
              <span className="muted" style={{ fontSize: 12 }}>
                {p.archived ? 'Archived' : 'Active'}
              </span>
              <span className="mono" style={{ textAlign: 'right', fontSize: 13, fontWeight: 500 }}>
                {formatHM(hours.get(p.id) ?? 0)}
              </span>
              <span style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                <button type="button" className="icon-btn" aria-label={`Edit ${p.name}`} title="Edit" onClick={() => startEdit(p)}>
                  <PencilIcon size={16} strokeWidth={2} />
                </button>
                <button type="button" className="icon-btn" aria-label={`${p.archived ? 'Restore' : 'Archive'} ${p.name}`} title={p.archived ? 'Restore' : 'Archive'} onClick={() => archive(p)}>
                  {p.archived ? <RestoreIcon /> : <ArchiveIcon />}
                </button>
                <button type="button" className="icon-btn del" aria-label={`Delete ${p.name}`} title="Delete" onClick={() => remove(p)}>
                  <TrashIcon size={16} strokeWidth={2} />
                </button>
              </span>
            </div>
          )
        )}
        {list.length === 0 && editing !== 'new' && <p className="empty">{catalog.projects.length ? 'No projects match your search.' : 'No projects yet. Use + New project to add one.'}</p>}
      </section>

      {coloring && (
        <ColorDialog
          title={coloring === 'draft' ? (editing === 'new' ? 'Color for new project' : `Color for ${projectLabel(draft.code, draft.name)}`) : `Color for ${projectLabel(coloring.code, coloring.name)}`}
          initial={coloring === 'draft' ? draft.color : coloring.color}
          onClose={() => setColoring(null)}
          onSave={async (color) => {
            if (coloring === 'draft') setDraft((d) => ({ ...d, color }))
            else if (color !== coloring.color) await update(coloring, { color })
            setColoring(null)
          }}
        />
      )}
    </>
  )
}

/** Modal color picker; nothing changes until Save. */
function ColorDialog({ title, initial, onClose, onSave }: { title: string; initial: string; onClose(): void; onSave(color: string): void }) {
  const [color, setColor] = useState(initial)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="color-h" style={{ width: 360, padding: 20, gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, margin: '-6px -6px 0 0' }}>
          <h2 id="color-h" className="ellipsis" style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>
            {title}
          </h2>
          <button type="button" className="icon-btn" aria-label="Close" title="Close" onClick={onClose}>
            <CloseIcon size={14} strokeWidth={2} />
          </button>
        </div>
        <ColorPicker value={color} onChange={setColor} />
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 12, borderTop: '1px solid var(--border-soft)' }}>
          <button type="button" className="btn" style={{ height: 36, fontSize: 13 }} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn primary" style={{ height: 36, fontSize: 13 }} onClick={() => onSave(color)}>
            Save
          </button>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- clients

function ClientsTab({ query, hours, addSignal }: { query: string; hours: Map<number, number>; addSignal: number }) {
  const { catalog } = useData()
  const toast = useToast()
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const [name, setName] = useState('')

  useEffect(() => {
    if (addSignal) {
      setEditing('new')
      setName('')
    }
  }, [addSignal])

  const list = catalog.clients.filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase()))
  const cols = 'minmax(0, 1fr) 110px 100px 140px'

  const commit = async () => {
    try {
      if (editing === 'new') {
        if (name.trim()) await window.api.createClient({ name })
      } else if (editing != null) {
        await window.api.updateClient(editing, { name })
      }
      setEditing(null)
    } catch (err) {
      toast(errorMessage(err), { error: true })
    }
  }

  const nameInput = (
    <input
      className="input"
      autoFocus
      aria-label="Client name"
      placeholder="Client name"
      value={name}
      style={{ height: 34 }}
      onChange={(e) => setName(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit()
        if (e.key === 'Escape') setEditing(null)
      }}
    />
  )

  return (
    <section aria-label="Clients" className="card" style={{ overflow: 'hidden' }}>
      <div className="table-head" style={{ gridTemplateColumns: cols, gap: 12, padding: '8px 16px' }}>
        <span>Client</span>
        <span>Projects</span>
        <span style={{ textAlign: 'right' }}>This month</span>
        <span />
      </div>
      {editing === 'new' && (
        <div className="table-row" style={{ gridTemplateColumns: cols, gap: 12, padding: '6px 16px' }}>
          {nameInput}
          <span />
          <span />
          <span style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
            <button type="button" className="btn sm" onClick={() => setEditing(null)}>
              Cancel
            </button>
            <button type="button" className="btn sm primary" disabled={!name.trim()} onClick={commit}>
              Add client
            </button>
          </span>
        </div>
      )}
      {list.map((c) => {
        const projects = catalog.projects.filter((p) => p.clientId === c.id)
        const secs = projects.reduce((s, p) => s + (hours.get(p.id) ?? 0), 0)
        return (
          <div key={c.id} className="table-row" style={{ gridTemplateColumns: cols, gap: 12, padding: '6px 16px', minHeight: 46 }}>
            {editing === c.id ? (
              nameInput
            ) : (
              <span className="ellipsis" style={{ fontWeight: 500, color: c.archived ? 'var(--muted)' : undefined }}>
                {c.name}
                {c.archived ? ' (archived)' : ''}
              </span>
            )}
            <span style={{ fontSize: 13, color: 'var(--text-2)' }}>
              {projects.length} {projects.length === 1 ? 'project' : 'projects'}
            </span>
            <span className="mono" style={{ textAlign: 'right', fontSize: 13, fontWeight: 500 }}>
              {formatHM(secs)}
            </span>
            <span style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
              {editing === c.id ? (
                <>
                  <button type="button" className="btn sm" onClick={() => setEditing(null)}>
                    Cancel
                  </button>
                  <button type="button" className="btn sm primary" onClick={commit}>
                    Save
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Rename ${c.name}`}
                    title="Rename"
                    onClick={() => {
                      setEditing(c.id)
                      setName(c.name)
                    }}
                  >
                    <PencilIcon size={16} strokeWidth={2} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`${c.archived ? 'Restore' : 'Archive'} ${c.name}`}
                    title={c.archived ? 'Restore' : 'Archive'}
                    onClick={() => window.api.updateClient(c.id, { archived: !c.archived }).catch((err) => toast(errorMessage(err), { error: true }))}
                  >
                    {c.archived ? <RestoreIcon /> : <ArchiveIcon />}
                  </button>
                  <button
                    type="button"
                    className="icon-btn del"
                    aria-label={`Delete ${c.name}`}
                    title="Delete"
                    onClick={() => window.api.deleteClient(c.id).catch((err) => toast(errorMessage(err), { error: true }))}
                  >
                    <TrashIcon size={16} strokeWidth={2} />
                  </button>
                </>
              )}
            </span>
          </div>
        )
      })}
      {list.length === 0 && editing !== 'new' && <p className="empty">{catalog.clients.length ? 'No clients match your search.' : 'No clients yet. Projects can belong to a client.'}</p>}
    </section>
  )
}

// ---------------------------------------------------------------- tags

function TagsTab({ query, counts, addSignal }: { query: string; counts: Record<number, number>; addSignal: number }) {
  const { catalog } = useData()
  const toast = useToast()
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const [name, setName] = useState('')

  useEffect(() => {
    if (addSignal) {
      setEditing('new')
      setName('')
    }
  }, [addSignal])

  const list = catalog.tags.filter((t) => t.name.toLowerCase().includes(query.trim().toLowerCase()))

  const commit = async () => {
    try {
      if (editing === 'new') {
        if (name.trim()) await window.api.createTag(name)
      } else if (editing != null) {
        await window.api.renameTag(editing, name)
      }
      setEditing(null)
    } catch (err) {
      toast(errorMessage(err), { error: true })
    }
  }

  const input = (
    <input
      className="input"
      autoFocus
      aria-label="Tag name"
      placeholder="Tag name"
      value={name}
      style={{ height: 30, width: 160, fontSize: 13 }}
      onChange={(e) => setName(e.target.value)}
      onBlur={() => (name.trim() ? commit() : setEditing(null))}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
        if (e.key === 'Escape') setEditing(null)
      }}
    />
  )

  return (
    <section aria-label="Tags" className="card pad" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {editing === 'new' && input}
        {list.map((t) =>
          editing === t.id ? (
            <span key={t.id}>{input}</span>
          ) : (
            <span key={t.id} className="chip" style={{ height: 30, paddingRight: 4 }}>
              {t.name} <span className="muted">{counts[t.id] ?? 0}</span>
              <button
                type="button"
                aria-label={`Rename tag ${t.name}`}
                onClick={() => {
                  setEditing(t.id)
                  setName(t.name)
                }}
              >
                <PencilIcon />
              </button>
              <button type="button" aria-label={`Delete tag ${t.name}`} onClick={() => window.api.deleteTag(t.id).catch((err) => toast(errorMessage(err), { error: true }))}>
                <CloseIcon size={10} />
              </button>
            </span>
          )
        )}
        {list.length === 0 && editing !== 'new' && <span className="muted">{catalog.tags.length ? 'No tags match your search.' : 'No tags yet. Add them from the timer or here.'}</span>}
      </div>
      <p className="muted" style={{ margin: 0, fontSize: 12 }}>
        Numbers show entries this month. Renaming a tag updates every past entry.
      </p>
    </section>
  )
}
