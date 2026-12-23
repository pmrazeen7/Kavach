export type Decision = 'ALLOW' | 'WARN' | 'BLOCK'

export interface EntityDetection {
  entity_type: string
  entity_count: number
  confidence_score: number | null
  detector_source: string
}

/** Value-free explanation of a decision (built by utils/block_reasons.py). */
export interface BlockExplanation {
  decision: Decision
  headline: string
  summary: string
  rule: string
  rule_label: string
  rule_detail: string
  risk_score: number
  block_threshold: number
  warn_threshold: number
  found: Array<{ type: string; label: string; count: number; why: string }>
  scanner: Array<{ label: string; category: string; confidence: number; action: string; points: string[] }>
  risk_factors: Array<{ label: string; detail: string }>
  advice: string
  /** True when rebuilt in the browser for an incident stored before reasons were saved. */
  legacy?: boolean
}

export interface Snippet {
  label: string
  category: string
  confidence: number
  line: number
  before_cut: boolean
  after_cut: boolean
  segments: Array<{ t: 'text' | 'hit'; v: string; label?: string; main?: boolean }>
}

export interface Incident {
  id: string
  timestamp: string
  user_ip: string
  target_host: string
  target_url: string
  http_method: string
  risk_score: number
  decision: Decision
  intent_label: string
  entities_json: string
  /** One-sentence reason, set when the incident was warned or blocked. */
  block_reason?: string | null
  /** Full explanation, only on the detail endpoint. Null for older incidents. */
  reasons?: BlockExplanation | null
  /** Masked evidence: where the sensitive data was. Empty for incidents recorded before this existed. */
  snippets?: Snippet[]
  code_detected: boolean
  payload_size_bytes: number
  simulation_html: string
  reviewed?: boolean
  reviewed_by?: string
  notes?: string
  entity_detections?: EntityDetection[]
}

export interface IncidentStats {
  total: number
  blocked: number
  warned: number
  allowed: number
  /** Blocked or warned requests nobody has reviewed yet. */
  pending_review?: number
}

export interface HourlyData {
  hour: number
  timestamp: string
  BLOCK: number
  WARN: number
  ALLOW: number
}

export interface StatsResponse {
  stats: IncidentStats
  hourly: HourlyData[]
  entity_breakdown: Record<string, number>
  window: '1h' | '24h' | '7d' | '30d'
}

export interface EndpointInfo {
  id: number
  hostname: string
  display_name: string
  is_active: boolean
}

export interface PolicyConfig {
  block_threshold: number
  warn_threshold: number
  enable_code: boolean
  enable_secrets: boolean
  enable_pii: boolean
  enable_semantic: boolean
  enable_local_llm: boolean
}

export interface EndpointStat {
  hostname: string
  total: number
  blocked: number
  warned: number
}
