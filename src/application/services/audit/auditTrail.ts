import { NextFunction, Request, Response } from 'express'
import { HrAuditLog } from '@/infrastructure/orm/sqlize/models/HrAuditLog'
import { logger } from '@/infrastructure/helpers/logger'

const VERBS: Record<string, string> = {
  POST: 'Create',
  PUT: 'Update',
  PATCH: 'Update',
  DELETE: 'Delete',
}
/** Last path words that name the action better than the HTTP verb */
const ACTION_WORDS: Record<string, string> = {
  decision: 'Decide',
  approve: 'Approve',
  reject: 'Reject',
  cancel: 'Cancel',
  verify: 'Verify',
  'bulk-upload': 'Bulk Upload',
  'bulk-add': 'Bulk Add',
  import: 'Import',
  nudge: 'Nudge',
  'exit-employee': 'Exit',
  'phone-verification': 'Verify Phone',
  verification: 'Verify',
  'last-working-day': 'Set Last Working Day',
}
const SKIP_SEGMENTS = new Set(['api', 'v1', 'hrms'])
const SECRET_KEY = /pass|token|secret|otp|pin|authorization|cookie/i
const MAX_VALUE_LENGTH = 500
const NOT_AUDITED = [/\/audit-logs/, /\/health/]

const words = (text: string) =>
  text
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim()

const singular = (text: string) =>
  text.endsWith('ies')
    ? `${text.slice(0, -3)}y`
    : text.endsWith('sses')
    ? text.slice(0, -2)
    : text.endsWith('s') && !text.endsWith('ss')
    ? text.slice(0, -1)
    : text

export type TAuditDescriptor = {
  action: string
  module: string
  subjectEmployeeId: number | null
}

/** Works out the label, module and employee of a change from its HTTP method and path */
export const describeRequest = (
  method: string,
  path: string,
  params: Record<string, unknown> = {},
  body: Record<string, unknown> = {},
): TAuditDescriptor => {
  const segments = path
    .split('?')[0]!
    .split('/')
    .filter(Boolean)
    .filter((s) => !SKIP_SEGMENTS.has(s.toLowerCase()))
  const names = segments.filter((s) => !/^\d+$/.test(s))
  const last = names[names.length - 1] ?? ''
  const verb = VERBS[method.toUpperCase()] ?? words(method)
  const special = ACTION_WORDS[last]
  const resource = names
    .filter((s) => !ACTION_WORDS[s])
    .map((s) => words(singular(s)))
    .join(' ')
  const action = special
    ? `${special} ${resource}`.trim()
    : `${verb} ${resource}`.trim()

  let subject: number | null = null
  const fromParams = Number(params.employee_id ?? params.emp_id)
  const fromBody = Number(body.employee_id ?? body.emp_id)
  if (fromParams > 0) subject = fromParams
  else if (fromBody > 0) subject = fromBody
  else {
    const i = segments.findIndex((s) => s === 'employees' || s === 'employee')
    const next = Number(segments[i + 1])
    if (i >= 0 && next > 0) subject = next
  }

  return {
    action: action.slice(0, 120) || verb,
    module: (names[0] ?? 'hrms').slice(0, 60),
    subjectEmployeeId: subject,
  }
}

/** Removes secrets and cuts long values so the audit row stays small and safe */
export const sanitizeDetails = (
  value: unknown,
  depth = 0,
): Record<string, unknown> | null => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const out: Record<string, unknown> = {}
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (SECRET_KEY.test(key)) out[key] = '***'
    else if (typeof item === 'string')
      out[key] = item.length > MAX_VALUE_LENGTH ? `${item.slice(0, MAX_VALUE_LENGTH)}...` : item
    else if (Buffer.isBuffer(item)) out[key] = '[file]'
    else if (item && typeof item === 'object')
      out[key] =
        depth >= 2
          ? '[...]'
          : Array.isArray(item)
          ? item.slice(0, 20).map((i) => (typeof i === 'object' ? sanitizeDetails(i, depth + 1) : i))
          : sanitizeDetails(item, depth + 1)
    else out[key] = item
  }
  return out
}

export type TAuditInput = {
  initiator_id: number | null
  action: string
  module: string
  description?: string | null
  subject_employee_id?: number | null
  http_method: string
  request_path: string
  status_code: number
  details?: Record<string, unknown> | null
  ip_address?: string | null
}

/** Writes one audit row. Never throws: a failed audit must not fail the user's request. */
export const recordAudit = async (entry: TAuditInput): Promise<void> => {
  try {
    await HrAuditLog.create({ ...entry } as never)
  } catch (error) {
    logger.error(`Audit log could not be saved: ${(error as Error).message}`)
  }
}

/** True for a request that changed something and finished successfully */
export const shouldAudit = (method: string, statusCode: number, path: string) =>
  ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method.toUpperCase()) &&
  statusCode < 400 &&
  !NOT_AUDITED.some((rule) => rule.test(path))

/** Express middleware: after the response, stores who changed what */
export const auditTrailMiddleware = (req: Request, res: Response, next: NextFunction) => {
  res.on('finish', () => {
    const path = (req.originalUrl || req.url || '').split('?')[0] ?? ''
    if (!shouldAudit(req.method, res.statusCode, path)) return
    const initiator = Number(req.user?.employee_id)
    if (!initiator) return
    const body = (req.body ?? {}) as Record<string, unknown>
    const descriptor = describeRequest(req.method, path, req.params, body)
    void recordAudit({
      initiator_id: initiator,
      action: descriptor.action,
      module: descriptor.module,
      description: `${descriptor.action} (${req.method} ${path})`,
      subject_employee_id: descriptor.subjectEmployeeId,
      http_method: req.method.toUpperCase(),
      request_path: path.slice(0, 255),
      status_code: res.statusCode,
      details: sanitizeDetails(body),
      ip_address: (req.ip ?? '').slice(0, 64) || null,
    })
  })
  next()
}
