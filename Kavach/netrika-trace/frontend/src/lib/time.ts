/** The API stores UTC without a zone suffix. Without this, the browser reads "2026-12-23T09:40:43"
 *  as local time and every timestamp is shifted by the viewer's UTC offset. */
export function parseTimestamp(value: string): Date {
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)
  return new Date(hasZone ? value : `${value}Z`)
}
