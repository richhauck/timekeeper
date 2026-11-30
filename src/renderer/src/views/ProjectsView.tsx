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
  const [selected, setSelected] = useState<number | 'new' | null>(null)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Draft>({ code: '', name: '', clientId: null, color: PRESETS[0][0] })
  const [coloring, setColoring] = useState<Project | null>(null)

  const list = catalog.projects.filter((p) => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    const client = p.clientId != null ? clientById.get(p.clientId)?.name ?? '' : ''
    return `${p.code} ${p.name} ${client}`.toLowerCase().includes(q)
  })

  const startNew = () => {
    setSelected('new')
    setOpen(true)
    const used = new Set(catalog.projects.map((p) => p.color))
    setDraft({ code: '', name: '', clientId: null, color: PRESETS.find(([c]) => !used.has(c))?.[0] ?? PRESETS[0][0] })
  }

  useEffect(() => {
    if (addSignal) startNew()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addSignal])

  // Load the selected project into the form. With no projects at all, open a new one.
  useEffect(() => {
    if (selected === 'new') return
    const p = selected != null ? catalog.projects.find((x) => x.id === selected) : undefined
    if (p) setDraft({ code: p.code, name: p.name, clientId: p.clientId, color: p.color })
    else if (!catalog.projects.length) startNew()
    else if (selected != null) {
      setOpen(false)
      setSelected(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, catalog.projects])

  const project: Project | undefined = typeof selected === 'number' ? catalog.projects.find((p) => p.id === selected) : undefined
  const dirty = selected === 'new' || (project && (project.code !== draft.code || project.name !== draft.name || project.clientId !== draft.clientId || project.color !== draft.color))

  const edit = (id: number) => {
    setSelected(id)
    setOpen(true)
  }

  // Closing discards unsaved changes; the panel keeps its content while it slides out.
  const close = () => {
    setOpen(false)
    if (selected === 'new') setSelected(null)
    else if (project) setDraft({ code: project.code, name: project.name, clientId: project.clientId, color: project.color })
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const save = async () => {
    try {
      if (selected === 'new') {
        const p = await window.api.createProject(draft)
        setSelected(p.id)
        toast(`Created ${projectLabel(p.code, p.name)}`)
      } else if (project) {
        await window.api.updateProject(project.id, draft)
        toast('Project saved')
      }
    } catch (err) {
      toast(errorMessage(err), { error: true })
    }
  }

  const cancel = () => {
    if (project) setDraft({ code: project.code, name: project.name, clientId: project.clientId, color: project.color })
    else close()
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
        if (selected === p.id) {
          setOpen(false)
          setSelected(null)
        }
        toast('Project deleted')
      }
    } catch (err) {
      toast(errorMessage(err), { error: true })
    }
  }

  const cols = '52px 110px minmax(0, 1fr) 150px 80px 84px 120px'

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'stretch' }}>
      <div style={{ flex: '999 1 520px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SearchInput value={query} onChange={setQuery} placeholder="Search projects" />
        <section aria-label="Projects" className="card" style={{ flex: 1, overflow: 'hidden' }}>
          <div className="table-head" style={{ gridTemplateColumns: cols, gap: 12, padding: '8px 16px' }}>
            <span style={{ textAlign: 'center' }}>Color</span>
            <span>Code</span>
            <span>Name</span>
            <span>Client</span>
            <span>Status</span>
            <span style={{ textAlign: 'right' }}>This month</span>
            <span />
          </div>
          {selected === 'new' && (
            <button
              type="button"
              className="list-row"
              style={{ gridTemplateColumns: cols }}
              aria-pressed
              aria-label="New project (unsaved)"
              onClick={() => document.getElementById('p-name')?.focus()}
            >
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span className="dot" style={{ background: draft.color }} />
              </span>
              <strong className="ellipsis" style={{ fontWeight: 600 }}>
                {draft.code.trim() || <span className="muted">—</span>}
              </strong>
              <span className="ellipsis">{draft.name.trim() ? draft.name : <span className="muted" style={{ fontStyle: 'italic' }}>New project</span>}</span>
              <span className="ellipsis" style={{ fontSize: 13, color: 'var(--text-2)' }}>
                {draft.clientId != null ? clientById.get(draft.clientId)?.name : 'No client'}
              </span>
              <span className="muted" style={{ fontSize: 12 }}>
                Unsaved
              </span>
              <span className="mono muted" style={{ textAlign: 'right', fontSize: 13, fontWeight: 500 }}>
                {formatHM(0)}
              </span>
              <span />
            </button>
          )}
          {list.map((p) => (
            <div key={p.id} className="list-row" style={{ gridTemplateColumns: cols }} data-selected={open && selected === p.id}>
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <button type="button" className="dot-btn" aria-label={`Change color for ${p.name}`} title="Change color" onClick={() => setColoring(p)}>
                  <span className="dot" style={{ background: p.color }} />
                </button>
              </span>
              <InlineText ariaLabel={`Code for ${p.name}`} placeholder="—" value={p.code} style={{ fontWeight: 600 }} onSave={(code) => update(p, { code })} />
              <InlineText ariaLabel={`Name for ${p.name}`} value={p.name} required onSave={(name) => update(p, { name })} />
              <select
                className="select inl"
                aria-label={`Client for ${p.name}`}
                value={p.clientId ?? ''}
                style={{ width: 'calc(100% + 7px)', height: 32, fontSize: 13, color: 'var(--text-2)' }}
                onChange={(e) => update(p, { clientId: e.target.value ? Number(e.target.value) : null })}
              >
                <option value="">No client</option>
                {catalog.clients
                  .filter((c) => !c.archived || c.id === p.clientId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
              <span className="muted" style={{ fontSize: 12 }}>
                {p.archived ? 'Archived' : 'Active'}
              </span>
              <span className="mono" style={{ textAlign: 'right', fontSize: 13, fontWeight: 500 }}>
                {formatHM(hours.get(p.id) ?? 0)}
              </span>
              <span style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                <button type="button" className="icon-btn" aria-label={`Edit ${p.name}`} title="Edit" onClick={() => edit(p.id)}>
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
          ))}
          {list.length === 0 && selected !== 'new' && <p className="empty">{catalog.projects.length ? 'No projects match your search.' : 'No projects yet. Use + New project to add one.'}</p>}
        </section>
      </div>

      <div className="edit-panel" data-open={open} inert={!open}>
        <section aria-labelledby="edit-h" className="card" style={{ height: '100%', padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, margin: '-6px -6px 0 0' }}>
            <h2 id="edit-h" style={{ fontSize: 15 }}>
              {selected === 'new' ? 'New project' : 'Edit project'}
            </h2>
            <button type="button" className="icon-btn" aria-label="Close editor" title="Close" onClick={close}>
              <CloseIcon size={14} strokeWidth={2} />
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '110px minmax(0, 1fr)', gap: 10 }}>
            <div className="field" style={{ gap: 4 }}>
              <label className="label" htmlFor="p-code">
                Code
              </label>
              <input id="p-code" className="input" placeholder="ACM-101" value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value })} />
            </div>
            <div className="field" style={{ gap: 4 }}>
              <label className="label" htmlFor="p-name">
                Name
              </label>
              <input id="p-name" className="input" placeholder="Website redesign" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </div>
          </div>
          <div className="field" style={{ gap: 4 }}>
            <label className="label" htmlFor="p-client">
              Client
            </label>
            <select
              id="p-client"
              className="select"
              value={draft.clientId ?? ''}
              onChange={(e) => setDraft({ ...draft, clientId: e.target.value ? Number(e.target.value) : null })}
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
          </div>
          <div className="field" style={{ gap: 8 }}>
            <span className="label">Color</span>
            <ColorPicker value={draft.color} onChange={(color) => setDraft((d) => ({ ...d, color }))} />
          </div>
          <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, paddingTop: 10, borderTop: '1px solid var(--border-soft)' }}>
            <button type="button" className="btn" style={{ height: 36, fontSize: 13 }} disabled={selected === 'new' ? !catalog.projects.length : !dirty} onClick={cancel}>
              Cancel
            </button>
            <button type="button" className="btn primary" style={{ height: 36, fontSize: 13 }} disabled={!dirty || !draft.name.trim()} onClick={save}>
              {selected === 'new' ? 'Create project' : 'Save'}
            </button>
          </div>
        </section>
      </div>
      {coloring && (
        <ColorDialog
          project={coloring}
          onClose={() => setColoring(null)}
          onSave={async (color) => {
            if (color !== coloring.color) await update(coloring, { color })
            setColoring(null)
          }}
        />
      )}
    </div>
  )
}

/** Modal color picker for a single project; nothing changes until Save. */
function ColorDialog({ project, onClose, onSave }: { project: Project; onClose(): void; onSave(color: string): void }) {
  const [color, setColor] = useState(project.color)

  useEffect(() => {
    // Registered on document so it runs before the edit panel's window listener and can stop it closing too.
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
            Color for {projectLabel(project.code, project.name)}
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

/** Text that becomes an input on hover, like the timer's entry fields. Saves on blur or Enter; Escape reverts. */
function InlineText({ value, onSave, ariaLabel, placeholder, required, style }: { value: string; onSave(v: string): void; ariaLabel: string; placeholder?: string; required?: boolean; style?: React.CSSProperties }) {
  const [text, setText] = useState(value)
  useEffect(() => setText(value), [value])

  const commit = () => {
    const v = text.trim()
    if (v === value || (required && !v)) setText(value)
    else onSave(v)
  }

  return (
    <input
      className="inl ellipsis"
      aria-label={ariaLabel}
      placeholder={placeholder}
      value={text}
      style={{ width: 'calc(100% + 7px)', height: 32, padding: '0 6px', marginLeft: -7, fontSize: 14, color: 'var(--text)', ...style }}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') {
          e.preventDefault()
          setText(value)
          requestAnimationFrame(() => e.currentTarget?.blur())
        }
      }}
    />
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
