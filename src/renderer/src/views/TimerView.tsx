import { useEffect, useMemo, useRef, useState } from 'react'
import { roundForSettings } from '@shared/rounding'
import { addDays, dateKey, entrySeconds, formatClock, formatHM, parseDateKey, parseDuration, timesFromInputs, toTimeInput } from '@shared/time'
import type { Entry } from '@shared/types'
import { errorMessage, tagIdsForNames, useData, useNow } from '../data'
import { ChevronDown, GripIcon, PauseIcon, PlayIcon, StopIcon, TrashIcon } from '../components/Icons'
import { ProjectSelect } from '../components/ProjectSelect'
import { NewProjectDialog } from '../components/NewProjectDialog'
import { TagInput } from '../components/TagInput'
import { AutoTextarea, DescriptionField } from '../components/DescriptionInput'
import { useToast } from '../components/Toast'

export function TimerView({ onGoToProjects }: { onGoToProjects(): void }) {
  const { catalog } = useData()
  const hasProjects = catalog.projects.some((p) => !p.archived)
  return (
    <main className="page">
      {hasProjects ? (
        <TimerBar />
      ) : (
        <section className="card pad" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <div>
            <h2>Create a project to start tracking</h2>
            <p className="muted" style={{ margin: '4px 0 0' }}>Time is always tracked against a project. Add one with a name, a code and a color.</p>
          </div>
          <button type="button" className="btn primary" onClick={onGoToProjects}>
            Go to Projects
          </button>
        </section>
      )}
      <EntriesSection />
    </main>
  )
}

// ---------------------------------------------------------------- timer bar

function TimerBar() {
  const { running, pause, catalog, tagById } = useData()
  const { paused } = pause
  const toast = useToast()
  const now = useNow(1000, !!running)
  const [projectId, setProjectId] = useState<number | null>(null)
  const [description, setDescription] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [addingProject, setAddingProject] = useState(false)
  const runningId = running?.id ?? null

  // Mirror the running or paused entry, and clear its details once it stops, wherever
  // it was stopped from. When idle, default to the most recently used project.
  useEffect(() => {
    const current = running ?? paused
    if (current) {
      setProjectId(current.projectId)
      setDescription(current.description)
      setTags(current.tagIds.map((id) => tagById.get(id)?.name).filter((n): n is string => !!n))
    } else {
      setDescription('')
      setTags([])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runningId, running?.projectId, running?.description, running?.tagIds.join(','), paused?.entryId])

  useEffect(() => {
    if (projectId == null || !catalog.projects.some((p) => p.id === projectId && !p.archived)) {
      if (running || (paused && projectId == null)) return
      window.api
        .listEntries({ from: addDays(new Date(), -60).toISOString(), to: addDays(new Date(), 1).toISOString() })
        .then((list) => {
          const recent = list.find((e) => catalog.projects.some((p) => p.id === e.projectId && !p.archived))
          setProjectId(recent?.projectId ?? catalog.projects.find((p) => !p.archived)?.id ?? null)
        })
    }
  }, [catalog.projects, projectId, running, paused])

  const update = async (patch: { projectId?: number; description?: string; tagIds?: number[] }) => {
    if (!running) return
    try {
      await window.api.updateRunning(patch)
    } catch (err) {
      toast(errorMessage(err), { error: true })
    }
  }

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await action()
    } catch (err) {
      toast(errorMessage(err), { error: true })
    } finally {
      setBusy(false)
    }
  }

  // Starts a new timer, or resumes the paused one.
  const start = () =>
    run(async () => {
      if (projectId == null) return
      const tagIds = await tagIdsForNames(tags, catalog.tags)
      await window.api.startTimer({ projectId, description, tagIds, resume: !!paused })
    })

  const stop = () => run(() => window.api.stopTimer())

  const elapsed = pause.carriedSeconds + (running ? entrySeconds(running.start, null, now) : 0)
  const project = projectId != null ? catalog.projects.find((p) => p.id === projectId) : undefined
  const client = project?.clientId != null ? catalog.clients.find((c) => c.id === project.clientId)?.name : undefined

  return (
    <section aria-label="Timer" className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-end' }}>
        <div className="field" style={{ flex: '0 1 320px' }}>
          <label className="label" htmlFor="timer-project">
            Project{client ? ` · ${client}` : ''}
          </label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="dot" style={{ background: project?.color ?? 'var(--border)' }} />
            <ProjectSelect
              id="timer-project"
              value={projectId}
              className="select"
              style={{ flex: 1, height: 44 }}
              onChange={(id) => {
                setProjectId(id)
                update({ projectId: id })
              }}
              onAddNew={() => setAddingProject(true)}
            />
          </div>
        </div>
        <div className="field" style={{ flex: '1 1 320px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
            <label className="label" htmlFor="timer-desc">
              What are you working on?
            </label>
            <span id="timer-desc-hint" className="muted" style={{ fontSize: 12 }}>
              Markdown · Shift+Enter for a new line
            </span>
          </div>
          <AutoTextarea
            id="timer-desc"
            className="input lg textarea"
            placeholder="Describe the work"
            aria-describedby="timer-desc-hint"
            value={description}
            onChange={setDescription}
            onBlur={() => running && description !== running.description && update({ description })}
            onSubmit={() => {
              if (running) update({ description })
              else start()
            }}
          />
        </div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
        <TagInput
          value={tags}
          onChange={async (names) => {
            setTags(names)
            if (running) {
              try {
                await update({ tagIds: await tagIdsForNames(names, catalog.tags) })
              } catch (err) {
                toast(errorMessage(err), { error: true })
              }
            }
          }}
        />
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <div style={{ textAlign: 'right' }}>
            <p className="mono" aria-live="off" style={{ margin: 0, fontSize: 36, fontWeight: 500, letterSpacing: -0.5, color: running ? 'var(--text)' : 'var(--muted)' }}>
              {formatClock(elapsed)}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            {running ? (
              <button type="button" className="btn timer-btn" disabled={busy} onClick={() => run(() => window.api.pauseTimer())}>
                <PauseIcon />
                Pause
              </button>
            ) : (
              <button type="button" className="btn timer-btn start" disabled={busy || projectId == null} onClick={start}>
                <PlayIcon />
                {paused ? 'Resume' : 'Start'}
              </button>
            )}
            {(running || paused) && (
              <button type="button" className="btn timer-btn stop" disabled={busy} onClick={stop}>
                <StopIcon />
                Stop
              </button>
            )}
          </div>
        </div>
      </div>
      {addingProject && (
        <NewProjectDialog
          onClose={() => setAddingProject(false)}
          onCreated={(p) => {
            setAddingProject(false)
            setProjectId(p.id)
            update({ projectId: p.id })
          }}
        />
      )}
    </section>
  )
}

// ---------------------------------------------------------------- entries

type ColKey = 'date' | 'time' | 'project' | 'desc' | 'dur'

const PAGE_SIZE = 50
const EARLIEST = new Date(0).toISOString()
const LATEST = '9999-12-31T00:00:00.000Z'

// `base` is the default width in px; columns with `flex` grow from it to fill the row.
// `min` is how narrow a column can be resized.
const COLS: Record<ColKey, { label: string; base: number; min: number; flex?: number; right?: boolean; firstDir: SortDir }> = {
  date: { label: 'Date', base: 150, min: 110, firstDir: 'desc' },
  time: { label: 'Time', base: 260, min: 200, firstDir: 'asc' },
  project: { label: 'Project', base: 200, min: 120, flex: 1.1, firstDir: 'asc' },
  desc: { label: 'Description and tags', base: 240, min: 140, flex: 2, firstDir: 'asc' },
  dur: { label: 'Duration', base: 96, min: 72, right: true, firstDir: 'desc' }
}
const ALL_COLS = Object.keys(COLS) as ColKey[]

type SortDir = 'asc' | 'desc'
type Sort = { key: ColKey; dir: SortDir }
type Layout = { order: ColKey[]; widths: Partial<Record<ColKey, number>>; sort: Sort }

const LAYOUT_KEY = 'timekeeper.entries.layout'
const DEFAULT_LAYOUT: Layout = { order: ['date', 'time', 'project', 'desc', 'dur'], widths: {}, sort: { key: 'date', dir: 'desc' } }

function loadLayout(): Layout {
  try {
    const raw = JSON.parse(localStorage.getItem(LAYOUT_KEY) ?? 'null') as Partial<Layout> | null
    if (!raw) return DEFAULT_LAYOUT
    const order =
      Array.isArray(raw.order) && raw.order.length === ALL_COLS.length && ALL_COLS.every((k) => raw.order!.includes(k)) ? raw.order : DEFAULT_LAYOUT.order
    const widths: Layout['widths'] = {}
    for (const k of ALL_COLS) {
      const w = raw.widths?.[k]
      if (typeof w === 'number' && Number.isFinite(w)) widths[k] = Math.max(COLS[k].min, Math.round(w))
    }
    const sort = raw.sort && ALL_COLS.includes(raw.sort.key) && (raw.sort.dir === 'asc' || raw.sort.dir === 'desc') ? raw.sort : DEFAULT_LAYOUT.sort
    return { order, widths, sort }
  } catch {
    return DEFAULT_LAYOUT
  }
}

const minutesOfDay = (iso: string) => {
  const d = new Date(iso)
  return d.getHours() * 60 + d.getMinutes()
}

function sortLabel(k: ColKey, dir: SortDir): string {
  if (k === 'date') return dir === 'desc' ? 'newest first' : 'oldest first'
  if (k === 'time') return dir === 'asc' ? 'earliest first' : 'latest first'
  if (k === 'dur') return dir === 'desc' ? 'longest first' : 'shortest first'
  return dir === 'asc' ? 'A to Z' : 'Z to A'
}

function EntriesSection() {
  const { version, settings, running, catalog, projectById } = useData()
  const toast = useToast()
  const [limit, setLimit] = useState(PAGE_SIZE)
  const [entries, setEntries] = useState<Entry[]>([])
  const [layout, setLayout] = useState<Layout>(loadLayout)
  const { order, widths, sort } = layout
  const setOrder = (next: ColKey[]) => setLayout((l) => ({ ...l, order: next }))
  const [dragging, setDragging] = useState<ColKey | null>(null)
  const [over, setOver] = useState<ColKey | null>(null)

  useEffect(() => {
    let cancelled = false
    // Fetch one extra so the running entry (filtered out below) doesn't shrink the page.
    window.api.listEntries({ from: EARLIEST, to: LATEST, limit: limit + 1 }).then((list) => {
      if (!cancelled) setEntries(list)
    })
    return () => {
      cancelled = true
    }
  }, [limit, version])

  const finished = useMemo(() => entries.filter((e) => e.end !== null && e.id !== running?.id).slice(0, limit), [entries, running?.id, limit])
  const hasMore = entries.length > limit

  useEffect(() => {
    try {
      localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout))
    } catch {
      // Storage full or unavailable: the layout just won't persist.
    }
  }, [layout])

  const sorted = useMemo(() => {
    const value = (e: Entry): number | string => {
      switch (sort.key) {
        case 'date':
          return Date.parse(e.start)
        case 'time':
          return minutesOfDay(e.start)
        case 'project':
          return projectById.get(e.projectId)?.name.toLocaleLowerCase() ?? ''
        case 'desc':
          return e.description.trim().toLocaleLowerCase()
        case 'dur':
          return roundForSettings(entrySeconds(e.start, e.end), settings)
      }
    }
    const sign = sort.dir === 'asc' ? 1 : -1
    return finished
      .map((e) => ({ e, v: value(e) }))
      .sort((a, b) => {
        const c = typeof a.v === 'number' && typeof b.v === 'number' ? a.v - b.v : String(a.v).localeCompare(String(b.v))
        // Ties fall back to newest first.
        return c !== 0 ? c * sign : Date.parse(b.e.start) - Date.parse(a.e.start)
      })
      .map((x) => x.e)
  }, [finished, sort, projectById, settings])

  const toggleSort = (k: ColKey) =>
    setLayout((l) => ({
      ...l,
      sort: l.sort.key === k ? { key: k, dir: l.sort.dir === 'asc' ? 'desc' : 'asc' } : { key: k, dir: COLS[k].firstDir }
    }))

  const setWidth = (k: ColKey, w: number | undefined) =>
    setLayout((l) => {
      const next = { ...l.widths }
      if (w === undefined) delete next[k]
      else next[k] = Math.max(COLS[k].min, Math.round(w))
      return { ...l, widths: next }
    })

  // Resizing: drag the edge of a header cell. Columns start out at their
  // default (some flexible); once resized a column keeps a fixed width.
  const headRefs = useRef<Partial<Record<ColKey, HTMLDivElement | null>>>({})
  const startResize = (k: ColKey, ev: React.PointerEvent<HTMLDivElement>) => {
    if (ev.button !== 0) return
    ev.preventDefault()
    const handle = ev.currentTarget
    handle.setPointerCapture(ev.pointerId)
    const startX = ev.clientX
    const startW = headRefs.current[k]?.getBoundingClientRect().width ?? widths[k] ?? COLS[k].base
    const onMove = (e: PointerEvent) => setWidth(k, startW + e.clientX - startX)
    const onUp = () => {
      handle.removeEventListener('pointermove', onMove)
      handle.removeEventListener('pointerup', onUp)
      handle.removeEventListener('pointercancel', onUp)
      document.body.classList.remove('col-resizing')
    }
    handle.addEventListener('pointermove', onMove)
    handle.addEventListener('pointerup', onUp)
    handle.addEventListener('pointercancel', onUp)
    document.body.classList.add('col-resizing')
  }

  const move = (from: number, to: number) => {
    const next = order.slice()
    const [k] = next.splice(from, 1)
    next.splice(to, 0, k)
    setOrder(next)
  }

  const remove = async (e: Entry) => {
    try {
      const removed = await window.api.deleteEntry(e.id)
      if (!removed) return
      toast('Entry deleted', {
        action: {
          label: 'Undo',
          run: () => window.api.restoreEntry(removed).catch((err) => toast(errorMessage(err), { error: true }))
        }
      })
    } catch (err) {
      toast(errorMessage(err), { error: true })
    }
  }

  const resume = async (e: Entry) => {
    try {
      await window.api.continueEntry(e.id)
    } catch (err) {
      toast(errorMessage(err), { error: true })
    }
  }

  const stop = async () => {
    try {
      await window.api.stopTimer()
    } catch (err) {
      toast(errorMessage(err), { error: true })
    }
  }

  const addManual = async () => {
    const projectId = finished[0]?.projectId ?? running?.projectId ?? catalog.projects.find((p) => !p.archived)?.id
    if (projectId == null) {
      toast('Create a project first.', { error: true })
      return
    }
    const end = new Date()
    end.setSeconds(0, 0)
    const start = new Date(end.getTime() - 30 * 60000)
    try {
      await window.api.createEntry({ projectId, description: '', start: start.toISOString(), end: end.toISOString(), tagIds: [] })
    } catch (err) {
      toast(errorMessage(err), { error: true })
    }
  }

  const colWidth = (k: ColKey) => {
    const c = COLS[k]
    const w = widths[k]
    if (w !== undefined) return `${w}px`
    return c.flex ? `minmax(${c.base}px, ${c.flex}fr)` : `${c.base}px`
  }
  const gridCols = order.map(colWidth).join(' ') + ' 36px 44px'
  // Row padding (20 + 20), a 16px gap after each column, and the 36px play and 44px delete columns.
  const minWidth = order.reduce((sum, k) => sum + (widths[k] ?? COLS[k].base) + 16, 40 + 36 + 16 + 44)

  return (
    <section aria-labelledby="entries-h" className="card" style={{ overflow: 'hidden' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '12px 20px', borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <h2 id="entries-h" className="h2">
            Latest entries
          </h2>
        </div>
        <button type="button" className="btn" style={{ height: 36, fontSize: 13 }} onClick={addManual}>
          + Add entry manually
        </button>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <div style={{ minWidth }}>
          <div className="table-head" style={{ gridTemplateColumns: gridCols }}>
            {order.map((k, i) => {
              const from = dragging ? order.indexOf(dragging) : -1
              const cls = ['col-handle']
              if (dragging === k) cls.push('dragging')
              if (dragging && dragging !== k && over === k) cls.push(from < i ? 'drop-after' : 'drop-before')
              const sortedBy = sort.key === k
              const w = widths[k]
              return (
                <div key={k} ref={(el) => void (headRefs.current[k] = el)} className="col-head">
                  <button
                    type="button"
                    draggable
                    className={cls.join(' ')}
                    style={{ justifyContent: COLS[k].right ? 'flex-end' : 'flex-start' }}
                    title="Click to sort, drag to reorder"
                    aria-label={`${COLS[k].label} column${sortedBy ? `, sorted ${sortLabel(k, sort.dir)}` : ''}. Press Enter to sort${
                      sortedBy ? ` ${sortLabel(k, sort.dir === 'asc' ? 'desc' : 'asc')}` : ''
                    }. Position ${i + 1} of ${order.length}: drag, or press the left and right arrow keys, to move it.`}
                    onClick={() => toggleSort(k)}
                    onDragStart={(ev) => {
                      ev.dataTransfer.setData('text/plain', k)
                      ev.dataTransfer.effectAllowed = 'move'
                      setDragging(k)
                    }}
                    onDragOver={(ev) => {
                      ev.preventDefault()
                      if (over !== k) setOver(k)
                    }}
                    onDrop={(ev) => {
                      ev.preventDefault()
                      if (dragging && from !== i) move(from, i)
                      setDragging(null)
                      setOver(null)
                    }}
                    onDragEnd={() => {
                      setDragging(null)
                      setOver(null)
                    }}
                    onKeyDown={(ev) => {
                      if (ev.key === 'ArrowLeft' && i > 0) {
                        ev.preventDefault()
                        move(i, i - 1)
                      }
                      if (ev.key === 'ArrowRight' && i < order.length - 1) {
                        ev.preventDefault()
                        move(i, i + 1)
                      }
                    }}
                  >
                    <GripIcon />
                    <span className="col-label">{COLS[k].label}</span>
                    <span className={`sort-ind${sortedBy ? ' on' : ''}${sortedBy && sort.dir === 'asc' ? ' asc' : ''}`} aria-hidden="true">
                      <ChevronDown size={12} />
                    </span>
                  </button>
                  <div
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={`Resize ${COLS[k].label} column`}
                    aria-valuemin={COLS[k].min}
                    aria-valuenow={Math.round(w ?? headRefs.current[k]?.getBoundingClientRect().width ?? COLS[k].base)}
                    tabIndex={0}
                    className="col-resize"
                    title="Drag to resize, double-click to reset"
                    onPointerDown={(ev) => startResize(k, ev)}
                    onDoubleClick={() => setWidth(k, undefined)}
                    onKeyDown={(ev) => {
                      if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return
                      ev.preventDefault()
                      const cur = w ?? headRefs.current[k]?.getBoundingClientRect().width ?? COLS[k].base
                      setWidth(k, cur + (ev.key === 'ArrowRight' ? 1 : -1) * (ev.shiftKey ? 40 : 10))
                    }}
                  />
                </div>
              )
            })}
            <span />
            <span />
          </div>
          {sorted.map((e) => (
            <EntryRow
              key={e.id}
              entry={e}
              order={order}
              gridCols={gridCols}
              active={running?.continuesId === e.id}
              onResume={() => resume(e)}
              onStop={stop}
              onDelete={() => remove(e)}
            />
          ))}
          {finished.length === 0 && (
            <p className="empty" style={{ margin: 0 }}>
              No entries yet. Start the timer or add one manually.
            </p>
          )}
          {hasMore && (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 12 }}>
              <button type="button" className="btn sm" onClick={() => setLimit((n) => n + PAGE_SIZE)}>
                Show more
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

type EntryRowProps = {
  entry: Entry
  order: ColKey[]
  gridCols: string
  /** The running timer is adding time to this entry. */
  active: boolean
  onResume(): void
  onStop(): void
  onDelete(): void
}

function EntryRow({ entry, order, gridCols, active, onResume, onStop, onDelete }: EntryRowProps) {
  const { settings, catalog, tagById, projectById, clientById } = useData()
  const toast = useToast()
  const [date, setDate] = useState(dateKey(new Date(entry.start)))
  const [start, setStart] = useState(toTimeInput(entry.start))
  const [end, setEnd] = useState(toTimeInput(entry.end!))
  // Pick up saved changes, including ones made elsewhere.
  useEffect(() => {
    setDate(dateKey(new Date(entry.start)))
    setStart(toTimeInput(entry.start))
    setEnd(toTimeInput(entry.end!))
  }, [entry.updatedAt, entry.description, entry.start, entry.end])

  const save = async (patch: Parameters<typeof window.api.updateEntry>[1]) => {
    try {
      await window.api.updateEntry(entry.id, patch)
    } catch (err) {
      toast(errorMessage(err), { error: true })
      setDate(dateKey(new Date(entry.start)))
      setStart(toTimeInput(entry.start))
      setEnd(toTimeInput(entry.end!))
    }
  }

  const saveTimes = (nextDate: string, nextStart: string, nextEnd: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) {
      setDate(dateKey(new Date(entry.start)))
      return
    }
    const times = timesFromInputs(parseDateKey(nextDate).toISOString(), nextStart, nextEnd)
    if (!times) return
    if (times.start === entry.start && times.end === entry.end) return
    save(times)
  }

  // A typed duration is rounded like any other entry, then the end time moves
  // to match; the start stays put.
  const saveDuration = (typed: number) => {
    const rounded = roundForSettings(typed, settings)
    const nextEnd = new Date(Date.parse(entry.start) + rounded * 1000).toISOString()
    if (nextEnd === entry.end) return
    save({ end: nextEnd })
  }

  const project = projectById.get(entry.projectId)
  const client = project?.clientId != null ? clientById.get(project.clientId)?.name : 'No client'
  const tags = entry.tagIds.map((id) => tagById.get(id)?.name).filter((n): n is string => !!n)
  const seconds = entrySeconds(entry.start, entry.end)

  const cell = (k: ColKey) => {
    switch (k) {
      case 'date':
        return (
          <input
            type="date"
            className="inl mono"
            aria-label="Date"
            value={date}
            style={{ width: '100%', maxWidth: 140, height: 32, padding: '0 4px', fontSize: 13, color: 'var(--text-2)' }}
            onChange={(e) => setDate(e.target.value)}
            onBlur={() => saveTimes(date, start, end)}
          />
        )
      case 'time':
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <input
              type="time"
              className="inl mono"
              aria-label="Start time"
              value={start}
              style={{ flex: '0 1 120px', minWidth: 0, height: 32, padding: '0 4px', fontSize: 13, color: 'var(--text-2)' }}
              onChange={(e) => setStart(e.target.value)}
              onBlur={() => saveTimes(date, start, end)}
            />
            <span aria-hidden="true" className="muted">
              –
            </span>
            <input
              type="time"
              className="inl mono"
              aria-label="End time"
              value={end}
              style={{ flex: '0 1 120px', minWidth: 0, height: 32, padding: '0 4px', fontSize: 13, color: 'var(--text-2)' }}
              onChange={(e) => setEnd(e.target.value)}
              onBlur={() => saveTimes(date, start, end)}
            />
          </div>
        )
      case 'project':
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <span className="dot" style={{ background: project?.color ?? 'var(--border)' }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <ProjectSelect
                className="inl"
                ariaLabel="Project"
                value={entry.projectId}
                style={{ width: '100%', height: 30, padding: '0 30px 0 4px', fontSize: 14, fontWeight: 600 }}
                onChange={(id) => save({ projectId: id })}
              />
              <div className="muted" style={{ fontSize: 12, paddingLeft: 5 }}>
                {client}
              </div>
            </div>
          </div>
        )
      case 'desc':
        return (
          <div style={{ minWidth: 0 }}>
            <DescriptionField ariaLabel="Description" placeholder="Add a description" value={entry.description} onSave={(description) => save({ description })} />
            <div style={{ paddingLeft: 2 }}>
              <TagInput compact value={tags} onChange={async (names) => save({ tagIds: await tagIdsForNames(names, catalog.tags) })} />
            </div>
          </div>
        )
      case 'dur':
        return <DurationInput seconds={roundForSettings(seconds, settings)} onSave={saveDuration} />
    }
  }

  return (
    <div className="table-row" style={{ gridTemplateColumns: gridCols }}>
      {order.map((k) => (
        <div key={k} style={{ minWidth: 0, textAlign: COLS[k].right ? 'right' : 'left' }}>
          {cell(k)}
        </div>
      ))}
      <button
        type="button"
        className={`icon-btn ${active ? 'stop' : 'play'}`}
        aria-label={active ? 'Stop timer' : 'Resume entry'}
        title={active ? 'Stop timer' : 'Resume entry'}
        onClick={active ? onStop : onResume}
      >
        {active ? <StopIcon /> : <PlayIcon />}
      </button>
      <button type="button" className="icon-btn del" aria-label="Delete entry" title="Delete entry" onClick={onDelete}>
        <TrashIcon />
      </button>
    </div>
  )
}

function DurationInput({ seconds, onSave }: { seconds: number; onSave(seconds: number): void }) {
  const toast = useToast()
  const shown = formatHM(seconds)
  const [draft, setDraft] = useState(shown)
  const cancelled = useRef(false)
  useEffect(() => setDraft(shown), [shown])

  return (
    <input
      type="text"
      inputMode="decimal"
      className="inl mono"
      aria-label="Duration"
      title="Type a duration such as 1:30, 1.5 or 90m. It is rounded, and the end time moves to match."
      value={draft}
      spellCheck={false}
      style={{ width: '100%', maxWidth: 88, height: 32, padding: '0 4px', fontSize: 15, fontWeight: 500, textAlign: 'right' }}
      onFocus={(e) => {
        cancelled.current = false
        e.currentTarget.select()
      }}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') {
          cancelled.current = true
          e.currentTarget.blur()
        }
      }}
      onBlur={() => {
        if (cancelled.current || draft.trim() === shown) {
          setDraft(shown)
          return
        }
        const parsed = parseDuration(draft)
        setDraft(shown)
        if (parsed == null) {
          toast('Enter a duration such as 1:30, 1.5 or 90m.', { error: true })
          return
        }
        onSave(parsed)
      }}
    />
  )
}
