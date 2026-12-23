import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Laptop, RefreshCw } from 'lucide-react'
import { useDevices } from '../hooks/useWorkspace'
import PageHeader from '../components/ui/PageHeader'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'
import Badge from '../components/ui/Badge'
import Skeleton from '../components/ui/Skeleton'
import EmptyState from '../components/ui/EmptyState'
import { parseTimestamp } from '../lib/time'

const ONLINE_MS = 15 * 60 * 1000
const STALE_MS = 7 * 24 * 60 * 60 * 1000

function ago(ms: number): string {
  const m = Math.floor(ms / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`
  const d = Math.floor(h / 24)
  return `${d} day${d === 1 ? '' : 's'} ago`
}

export default function Devices() {
  const { data: all = [], isLoading, isError, error, refetch, isFetching } = useDevices()

  const [showOlder, setShowOlder] = useState(false)
  const now = Date.now()
  const rows = useMemo(
    () =>
      all
        .map((d) => ({ d, age: d.last_seen ? now - parseTimestamp(d.last_seen).getTime() : Infinity }))
        .sort((a, b) => a.age - b.age),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [all],
  )
  const devices = showOlder ? rows : rows.filter((r) => r.age < STALE_MS)
  const hidden = rows.length - devices.length

  return (
    <div className="space-y-5">
      <PageHeader
        title="Devices"
        subtitle="Browser extension installations reporting in across the organization."
        action={
          <Button onClick={() => void refetch()}>
            <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        }
      />

      {isError && (
        <Card>
          <EmptyState kind="error" title="Unable to load devices" description={error instanceof Error ? error.message : undefined} action={<Button variant="primary" onClick={() => void refetch()}>Retry</Button>} />
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {isLoading && Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-3xl" />)}
        {devices.map(({ d: dev, age }, i) => (
          <motion.div key={dev.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.04 }}>
            <Card className="flex items-start gap-4 rounded-3xl p-5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent-fg">
                <Laptop className="h-6 w-6" strokeWidth={1.75} />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-sm font-semibold text-fg" title={dev.device_uuid}>{dev.device_uuid}</span>
                  <span className="inline-flex shrink-0 items-center gap-2 text-sm font-medium text-fg">
                    <span aria-hidden="true" className={`h-2 w-2 rounded-full ${age < ONLINE_MS ? 'bg-success' : 'bg-faint'}`} />
                    {age < ONLINE_MS ? 'Online' : 'Offline'}
                  </span>
                </div>
                <p className="text-xs text-muted">{Number.isFinite(age) ? `Last seen ${ago(age)}` : 'Never seen'} · User {dev.user_id}</p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Badge>OS: {dev.os}</Badge>
                  <Badge>Browser: {dev.browser}</Badge>
                  <Badge>Extension: {dev.ext_version}</Badge>
                </div>
              </div>
            </Card>
          </motion.div>
        ))}
      </div>
      {hidden > 0 && !showOlder && (
        <button type="button" onClick={() => setShowOlder(true)} className="text-sm font-medium text-accent hover:underline">
          Show {hidden} older device{hidden === 1 ? '' : 's'} (not seen for over 7 days)
        </button>
      )}
      {!isLoading && !isError && devices.length === 0 && (
        <Card>
          <EmptyState title="No registered devices" description="Install the browser extension and sign in from its popup to see devices here." mascot="wave" />
        </Card>
      )}
    </div>
  )
}
