import { useEffect, useState } from 'react'
import { projectLabel } from '@shared/reports'
import type { Project, ProjectInput } from '@shared/types'
import { errorMessage, useData } from '../data'
import { ColorPicker, PRESETS } from './ColorPicker'
import { CloseIcon } from './Icons'
import { useToast } from './Toast'

interface Props {
  onClose(): void
  onCreated(project: Project): void
}

/** Modal form for creating a project without leaving the current view. */
export function NewProjectDialog({ onClose, onCreated }: Props) {
  const { catalog, refresh } = useData()
  const toast = useToast()
  const [draft, setDraft] = useState<ProjectInput>(() => {
    const used = new Set(catalog.projects.map((p) => p.color))
    return { code: '', name: '', clientId: null, color: PRESETS.find(([c]) => !used.has(c))?.[0] ?? PRESETS[0][0] }
  })
  const [busy, setBusy] = useState(false)
  const valid = draft.name.trim().length > 0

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

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!valid || busy) return
    setBusy(true)
    try {
      const p = await window.api.createProject({ ...draft, code: draft.code.trim(), name: draft.name.trim() })
      // Load the new project into the catalog before it is selected anywhere.
      await refresh()
      toast(`Created ${projectLabel(p.code, p.name)}`)
      onCreated(p)
    } catch (err) {
      toast(errorMessage(err), { error: true })
      setBusy(false)
    }
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="dialog" role="dialog" aria-modal="true" aria-labelledby="new-project-h" style={{ width: 440, padding: 20, gap: 16 }} onSubmit={submit}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, margin: '-6px -6px 0 0' }}>
          <h2 id="new-project-h" style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>
            New project
          </h2>
          <button type="button" className="icon-btn" aria-label="Close" title="Close" onClick={onClose}>
            <CloseIcon size={14} strokeWidth={2} />
          </button>
        </div>
        <div className="field">
          <label className="label" htmlFor="new-project-name">
            Name
          </label>
          <input
            id="new-project-name"
            className="input"
            autoFocus
            placeholder="Website redesign"
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <div className="field" style={{ flex: '0 1 140px' }}>
            <label className="label" htmlFor="new-project-code">
              Code
            </label>
            <input id="new-project-code" className="input" placeholder="ACM-101" value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value })} />
          </div>
          <div className="field" style={{ flex: 1 }}>
            <label className="label" htmlFor="new-project-client">
              Client
            </label>
            <select
              id="new-project-client"
              className="select"
              value={draft.clientId ?? ''}
              onChange={(e) => setDraft({ ...draft, clientId: e.target.value ? Number(e.target.value) : null })}
            >
              <option value="">No client</option>
              {catalog.clients
                .filter((c) => !c.archived)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </div>
        </div>
        <div className="field">
          <span className="label">Color</span>
          <ColorPicker value={draft.color} onChange={(color) => setDraft((d) => ({ ...d, color }))} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 12, borderTop: '1px solid var(--border-soft)' }}>
          <button type="button" className="btn" style={{ height: 36, fontSize: 13 }} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn primary" style={{ height: 36, fontSize: 13 }} disabled={!valid || busy}>
            Add project
          </button>
        </div>
      </form>
    </div>
  )
}
