import { FileSearch } from 'lucide-react'
import type { Decision, Snippet } from '../types/incident'
import Card from './ui/Card'

interface Props {
  snippets: Snippet[]
  decision: Decision
}

/** Where the sensitive data was in the message. Values are masked before they are ever stored. */
export default function EvidenceSnippets({ snippets, decision }: Props) {
  if (decision === 'ALLOW') return null

  return (
    <Card className="overflow-hidden p-0">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
        <div className="flex items-center gap-2">
          <FileSearch className="h-4 w-4 text-accent" aria-hidden="true" />
          <h2 className="text-base font-semibold text-fg">Where the sensitive data was</h2>
        </div>
        <span className="text-xs text-muted">Values are masked. Only a short preview is kept, never the full text.</span>
      </div>

      {snippets.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted">
          No exact positions are available for this incident, so there is nothing to show here. The types and counts above still apply.
        </p>
      ) : (
        <ol className="divide-y divide-line">
          {snippets.map((s, i) => (
            <li key={i} className="px-5 py-4">
              <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                <span className="w-4 font-medium tabular-nums text-faint">{i + 1}</span>
                <span className="font-semibold text-fg">{s.label}</span>
                <span className="text-muted">Line {s.line}</span>
                <span className="text-muted">· {Math.round(s.confidence * 100)}% confidence</span>
              </div>
              <pre className="whitespace-pre-wrap break-words rounded-xl bg-subtle px-4 py-3 font-mono text-[13px] leading-relaxed text-fg">
                {s.before_cut && <span className="text-faint">…</span>}
                {s.segments.map((seg, j) =>
                  seg.t === 'hit' ? (
                    <mark
                      key={j}
                      title={seg.label}
                      className={
                        seg.main
                          ? 'rounded bg-danger-soft px-1 py-0.5 font-semibold text-danger-fg'
                          : 'rounded bg-line px-1 py-0.5 text-muted'
                      }
                    >
                      {seg.v}
                    </mark>
                  ) : (
                    <span key={j}>{seg.v}</span>
                  ),
                )}
                {s.after_cut && <span className="text-faint">…</span>}
              </pre>
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}
