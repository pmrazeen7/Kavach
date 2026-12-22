import type { BlockExplanation, Incident } from '../types/incident'

/** Friendly names and one-line "why it matters" for entity types. Mirrors utils/block_reasons.py. */
export const ENTITY_INFO: Record<string, { label: string; why: string }> = {
  AADHAAR: { label: 'Aadhaar number', why: 'A 12-digit number in the format of an Indian Aadhaar national ID. Real Aadhaar numbers identify a person and are protected under the DPDP Act.' },
  PAN: { label: 'PAN card number', why: 'An Indian tax ID (5 letters, 4 digits, 1 letter). It is a financial identifier tied to one person.' },
  UPI_ID: { label: 'UPI ID', why: 'A payment address (name@bank). It can be used to request money from the owner.' },
  IFSC: { label: 'IFSC bank code', why: 'A bank branch code that appears together with account details.' },
  EMAIL_ADDRESS: { label: 'E-mail address', why: 'Personal contact data. Policy does not allow contact details to leave the organisation.' },
  PHONE_NUMBER: { label: 'Phone number', why: 'Personal contact data. Policy does not allow contact details to leave the organisation.' },
  CREDIT_CARD: { label: 'Card number', why: 'A payment card number that passes the Luhn check, so it is a real card number.' },
  IBAN: { label: 'IBAN', why: 'An international bank account number with a valid check digit.' },
  US_SSN: { label: 'US social security number', why: 'A government identifier for a person.' },
  GSTIN: { label: 'GST number', why: 'A business tax registration number with a valid checksum.' },
  SENSITIVE_AWS_KEY: { label: 'AWS access key', why: 'A cloud access key. Anyone holding it can use your AWS account.' },
  SENSITIVE_PRIVATE_KEY: { label: 'Private key', why: 'A cryptographic private key. It must never be shared.' },
  SENSITIVE_DATABASE_CRED: { label: 'Database credential', why: 'A connection string or login with a password for a database.' },
  SENSITIVE_SECRET_KEY: { label: 'API key or secret', why: 'A credential or token that gives access to a service.' },
  SUSPICIOUS_TOKEN: { label: 'Secret-looking token', why: 'A random-looking string that is very unlikely to be a normal word, name or identifier.' },
  KNOWN_SECRET: { label: 'Registered secret', why: 'It matches a secret from your own environment files. This is the strongest signal.' },
  CANARY_TOKEN: { label: 'Canary token', why: 'A planted tripwire value. Seeing it anywhere is treated as an incident.' },
}

export function entityLabel(type: string): string {
  const key = type.toUpperCase().replace(/\s+/g, '_')
  return ENTITY_INFO[key]?.label ?? key.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase())
}

export function parseEntities(json?: string): Record<string, number> {
  try {
    const v = JSON.parse(json || '{}')
    return v && typeof v === 'object' ? (v as Record<string, number>) : {}
  } catch {
    return {}
  }
}

/** Short "what was found" text for a table row, e.g. "2× Aadhaar number, PAN card number". */
export function foundSummary(incident: Pick<Incident, 'entities_json'>, max = 2): string {
  const entries = Object.entries(parseEntities(incident.entities_json))
  if (!entries.length) return ''
  const shown = entries.slice(0, max).map(([t, n]) => (n > 1 ? `${n}× ${entityLabel(t)}` : entityLabel(t)))
  const rest = entries.length - shown.length
  return shown.join(', ') + (rest > 0 ? ` +${rest} more` : '')
}

/**
 * Incidents recorded before detailed reasons were stored still get an honest
 * explanation: what was found, and the risk score. It claims no rule.
 */
export function fallbackExplanation(incident: Incident): BlockExplanation {
  const entries = Object.entries(parseEntities(incident.entities_json))
  const found = entries.map(([type, count]) => ({
    type,
    label: entityLabel(type),
    count,
    why: ENTITY_INFO[type.toUpperCase()]?.why ?? 'It matched a sensitive-data rule.',
  }))
  const what = found.slice(0, 4).map((f) => `${f.count}× ${f.label}`).join(', ')
  const verb = incident.decision === 'BLOCK' ? 'Blocked' : incident.decision === 'WARN' ? 'Warning' : 'Allowed'
  return {
    decision: incident.decision,
    headline: incident.decision === 'ALLOW' ? 'Allowed: nothing sensitive found' : `${verb}${what ? `: ${what}` : `: risk score ${incident.risk_score}`}`,
    summary: incident.block_reason || '',
    rule: 'unknown',
    rule_label: `Risk score ${incident.risk_score}/100`,
    rule_detail: 'This incident was recorded before the detailed reasons were stored, so only what was found and the risk score are available.',
    risk_score: incident.risk_score,
    block_threshold: 70,
    warn_threshold: 40,
    found,
    scanner: [],
    risk_factors: incident.code_detected ? [{ label: 'Source code in the text', detail: 'Adds up to 20 points' }] : [],
    advice: incident.decision === 'BLOCK' ? 'Remove or replace the sensitive data and send the request again. If you believe this is a mistake, ask an administrator to review the incident.' : '',
    legacy: true,
  }
}
