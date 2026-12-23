import { Gauge, Info, Lightbulb, ScanSearch, ShieldAlert, ShieldCheck, TriangleAlert } from 'lucide-react'
import type { BlockExplanation, Decision } from '../types/incident'
import Card from './ui/Card'
import { cn } from './ui/cn'

const tone: Record<Decision, { icon: typeof ShieldAlert; iconCls: string; dot: string }> = {
  BLOCK: { icon: ShieldAlert, iconCls: 'text-danger', dot: 'bg-danger' },
  WARN: { icon: TriangleAlert, iconCls: 'text-warn', dot: 'bg-warn' },
  ALLOW: { icon: ShieldCheck, iconCls: 'text-success', dot: 'bg-success' },
}

function RiskMeter({ score, warn, block }: { score: number; warn: number; block: number }) {
  const pct = Math.max(0, Math.min(100, score))
  const color = score >= block ? 'bg-danger' : score >= warn ? 'bg-warn' : 'bg-fg/40'
  return (
    <div>
      <div className="relative h-1.5 rounded-full bg-subtle" role="img" aria-label={`Risk score ${score} out of 100. Warning at ${warn}, block at ${block}.`}>
        <div className={cn('h-full rounded-full', color)} style={{ width: `${pct}%` }} />
        {[warn, block].map((t) => (
          <span key={t} aria-hidden="true" className="absolute top-[-4px] h-[14px] w-px bg-fg/40" style={{ left: `${t}%` }} />
        ))}
      </div>
      <div className="relative mt-1.5 h-4 text-[11px] text-muted" aria-hidden="true">
        <span className="absolute -translate-x-1/2" style={{ left: `${warn}%` }}>Warn {warn}</span>
        <span className="absolute -translate-x-1/2" style={{ left: `${block}%` }}>Block {block}</span>
      </div>
    </div>
  )
}

/** Full "why was this blocked" panel for the incident page. */
export default function BlockReason({ e }: { e: BlockExplanation }) {
  const t = tone[e.decision] ?? tone.BLOCK
  const Icon = t.icon
  const allowed = e.decision === 'ALLOW'
  return (
    <Card className="overflow-hidden" id="block-reason">
      <div className="flex items-start gap-3 border-b border-line px-5 py-4">
        <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', t.iconCls)} aria-hidden="true" />
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-fg">{allowed ? 'Why this was allowed' : e.decision === 'BLOCK' ? 'Why this was blocked' : 'Why this was flagged'}</h2>
          <p className="mt-0.5 text-sm text-muted">{e.headline}</p>
        </div>
      </div>

      <div className="space-y-6 p-5">
        <section aria-labelledby="br-rule">
          <h3 id="br-rule" className="mb-2 flex items-center gap-2 text-sm font-semibold text-fg"><Info className="h-4 w-4 text-muted" aria-hidden="true" /> Decided by</h3>
          <p className="text-sm font-medium text-fg">{e.rule_label}</p>
          <p className="mt-1 text-sm text-muted">{e.rule_detail}</p>
        </section>

        {e.found.length > 0 && (
          <section aria-labelledby="br-found">
            <h3 id="br-found" className="mb-2 flex items-center gap-2 text-sm font-semibold text-fg"><ScanSearch className="h-4 w-4 text-muted" aria-hidden="true" /> What was found</h3>
            <ul className="divide-y divide-line rounded-2xl border border-line">
              {e.found.map((f) => (
                <li key={f.type} className="flex flex-wrap items-start gap-x-3 gap-y-1 p-3">
                  <span className="inline-flex shrink-0 items-center gap-2 text-sm font-medium text-fg">
                    <span aria-hidden="true" className={cn('h-2 w-2 rounded-full', t.dot)} />
                    {f.label}
                    <span className="font-normal text-faint">×{f.count}</span>
                  </span>
                  <span className="min-w-0 flex-1 basis-64 text-sm text-muted">{f.why}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-faint">Only the type and count are stored. The values themselves are never saved.</p>
          </section>
        )}

        {e.scanner.length > 0 && (
          <section aria-labelledby="br-scan">
            <h3 id="br-scan" className="mb-2 text-sm font-semibold text-fg">How the scanner recognised it</h3>
            <ul className="space-y-3">
              {e.scanner.map((s, i) => (
                <li key={i} className="rounded-2xl border border-line p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-medium text-fg">{s.label}</span>
                    <span className="text-xs text-muted">{Math.round(s.confidence * 100)}% confident</span>
                  </div>
                  {s.points.length > 0 && (
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
                      {s.points.map((p) => <li key={p}>{p}</li>)}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="br-risk">
          <h3 id="br-risk" className="mb-3 flex items-center gap-2 text-sm font-semibold text-fg"><Gauge className="h-4 w-4 text-muted" aria-hidden="true" /> Risk score <span className="tabular-nums">{e.risk_score}/100</span></h3>
          <RiskMeter score={e.risk_score} warn={e.warn_threshold} block={e.block_threshold} />
          {e.risk_factors.length > 0 && (
            <ul className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
              {e.risk_factors.map((r) => (
                <li key={r.label} className="flex items-baseline justify-between gap-3 border-b border-line/70 py-2">
                  <span className="text-fg">{r.label}</span>
                  <span className="text-xs text-muted">{r.detail}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {e.advice && (
          <div className="flex items-start gap-3 rounded-2xl border border-line bg-subtle px-4 py-3 text-sm text-muted">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <div><b className="font-semibold text-fg">What to do next. </b>{e.advice}</div>
          </div>
        )}
        {e.legacy && <p className="text-xs text-faint">{e.rule_detail}</p>}
      </div>
    </Card>
  )
}

/** Compact version for chat bubbles: the rule plus one line per finding. */
export function BlockReasonList({ e }: { e: BlockExplanation }) {
  if (e.decision === 'ALLOW') return null
  return (
    <div className="mt-2 border-t border-line/70 pt-2 text-xs">
      <div className="font-medium text-fg">{e.rule_label}</div>
      <ul className="mt-1.5 space-y-1 text-muted">
        {e.found.slice(0, 5).map((f) => (
          <li key={f.type}><b className="font-medium text-fg">{f.count}× {f.label}.</b> {f.why}</li>
        ))}
        {e.scanner.filter((s) => !e.found.some((f) => f.label === s.label)).slice(0, 3).map((s, i) => (
          <li key={`s${i}`}><b className="font-medium text-fg">{s.label}.</b> {s.points.slice(0, 2).join(' ')}</li>
        ))}
      </ul>
      {e.advice && <p className="mt-1.5 text-faint">{e.advice}</p>}
    </div>
  )
}
