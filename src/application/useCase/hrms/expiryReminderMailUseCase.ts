import { Transaction } from 'sequelize'
import dayjs from 'dayjs'
import {
  mySqlExpiryReminderMailRepoPort,
  TExpiringEmployee,
  TPerson,
} from '@/application/port/mysql/hrms/mySqlExpiryReminderMailRepoPort'
import { badRequestError, notFoundError } from './employeeCommon'

type Repo = mySqlExpiryReminderMailRepoPort<Transaction>

/** Sends one mail. Returns a text instead of nothing when the mail service is switched off (non production). */
export type TSendMail = (to: string[], subject: string, html: string) => Promise<string | void>

type TNotification = {
  id: number
  notify_type: 'admin' | 'reporting_line' | 'employee'
  reporting_line: 'first' | 'second' | 'third' | null
  days_before: number
  time_of_day: string
  format: 'one_per_contract' | 'summary'
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)

const fmtDate = (date: string) => dayjs(date).format('DD MMM YYYY')

export type TReminderContract = { code: string; name: string; contract_type: string | null; contract_end_date: string }

/** Subject and HTML body of one reminder mail (one contract, or the summary of several) */
export const buildReminderEmail = (opts: {
  reminderTitle: string
  recipientName: string
  daysBefore: number
  contracts: TReminderContract[]
  audience: 'admin' | 'reporting_line' | 'employee'
  test?: boolean
}) => {
  const { contracts } = opts
  const first = contracts[0]!
  const subject = `${opts.test ? '[TEST] ' : ''}${
    contracts.length === 1
      ? opts.audience === 'employee'
        ? `Your contract ends on ${fmtDate(first.contract_end_date)}`
        : `Contract expiry: ${first.name} (${first.code}) ends on ${fmtDate(first.contract_end_date)}`
      : `${contracts.length} contracts end in ${opts.daysBefore} day${opts.daysBefore === 1 ? '' : 's'}`
  }`
  const days = opts.daysBefore
  const dayText = `${days} day${days === 1 ? '' : 's'}`
  // Urgency colour: red within a week, amber within a month, brand purple otherwise
  const accent = days <= 7 ? '#d4380d' : days <= 30 ? '#d48806' : '#5b2c91'
  const accentBg = days <= 7 ? '#fff2e8' : days <= 30 ? '#fffbe6' : '#f4eefb'
  const cell = 'padding:12px 14px;border-bottom:1px solid #eceaf1;font-size:14px;color:#2b2b33;'
  const head = 'padding:10px 14px;background:#f6f4fa;font-size:11px;letter-spacing:.6px;text-transform:uppercase;color:#6b6780;text-align:left;font-weight:700;'
  const rows = contracts
    .map(
      (c) =>
        `<tr><td style="${cell}font-weight:600">${escapeHtml(c.name)}</td><td style="${cell}">${escapeHtml(c.code)}</td><td style="${cell}">${escapeHtml(c.contract_type ?? '-')}</td><td style="${cell}font-weight:600;color:${accent}">${fmtDate(c.contract_end_date)}</td></tr>`,
    )
    .join('')
  const intro =
    opts.audience === 'employee'
      ? `Your contract is due to end soon. Please speak to HR about the next steps so there is no gap in your employment.`
      : `The ${contracts.length === 1 ? 'contract below ends' : `${contracts.length} contracts below end`} soon. Please review ${contracts.length === 1 ? 'it' : 'them'} and agree the next step with HR.`
  const name = opts.recipientName.includes('@') ? 'there' : opts.recipientName
  const html = `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#f3f2f7;font-family:Segoe UI,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f2f7;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:10px;overflow:hidden;border:1px solid #e6e3ee">
<tr><td style="background:#5b2c91;padding:22px 28px;color:#ffffff"><div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;opacity:.8">Aspire HRMS</div><div style="font-size:20px;font-weight:700;margin-top:4px">Contract expiry reminder</div></td></tr>
${opts.test ? '<tr><td style="background:#fff7e6;border-bottom:1px solid #ffd591;padding:10px 28px;font-size:13px;color:#8a5a00"><strong>Test e-mail.</strong> No real notification was sent.</td></tr>' : ''}
<tr><td style="padding:28px 28px 8px">
<p style="margin:0 0 16px;font-size:15px;color:#2b2b33">Hello ${escapeHtml(name)},</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${accentBg};border-left:4px solid ${accent};border-radius:6px"><tr><td style="padding:14px 18px"><span style="font-size:26px;font-weight:700;color:${accent}">${days}</span> <span style="font-size:15px;font-weight:600;color:${accent}">${days === 1 ? 'day' : 'days'} to contract end</span></td></tr></table>
<p style="margin:18px 0 20px;font-size:14px;line-height:1.6;color:#4a4860">${intro}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #eceaf1;border-radius:6px;border-collapse:separate;overflow:hidden"><thead><tr><th style="${head}">Employee</th><th style="${head}">Staff ID</th><th style="${head}">Contract type</th><th style="${head}">Ends on</th></tr></thead><tbody>${rows}</tbody></table>
</td></tr>
<tr><td style="padding:20px 28px 26px"><p style="margin:0;font-size:12px;color:#8b88a0;line-height:1.6">Reminder: ${escapeHtml(opts.reminderTitle)} &middot; due ${escapeHtml(dayText)} before the contract ends.<br>This is an automated message from Aspire HRMS. Please do not reply.</p></td></tr>
</table></td></tr></table></body></html>`
  return { subject, html }
}

const supervisorChain = async (employees: TExpiringEmployee[], repo: Repo, transaction: Transaction) => {
  // employee id -> [first, second, third] manager
  const chains = new Map<number, (TPerson | null)[]>(employees.map((e) => [e.id, [null, null, null]]))
  const cursor = new Map<number, number | null>(employees.map((e) => [e.id, e.supervisor_id]))
  for (let level = 0; level < 3; level++) {
    const ids = [...new Set([...cursor.values()].filter((id): id is number => Boolean(id)))]
    const people = new Map((await repo.getPeople(ids, transaction)).map((p) => [p.id, p]))
    for (const [employeeId, supervisorId] of cursor) {
      const boss = supervisorId ? people.get(supervisorId) ?? null : null
      chains.get(employeeId)![level] = boss
      cursor.set(employeeId, boss?.supervisor_id ?? null)
    }
  }
  return chains
}

type TRecipient = { name: string; email: string; contracts: TExpiringEmployee[] }

/** Who is told about which contracts for one notification block */
export const resolveRecipients = async (
  notification: Pick<TNotification, 'notify_type' | 'reporting_line'>,
  expiring: TExpiringEmployee[],
  repo: Repo,
  transaction: Transaction,
) => {
  const byEmail = new Map<string, TRecipient>()
  const add = (person: { name: string; email: string | null } | null | undefined, contract: TExpiringEmployee) => {
    if (!person?.email) return
    const key = person.email.toLowerCase()
    const entry = byEmail.get(key) ?? { name: person.name, email: person.email, contracts: [] }
    entry.contracts.push(contract)
    byEmail.set(key, entry)
  }
  const missing: string[] = []
  if (notification.notify_type === 'admin') {
    const admins = await repo.listHrAdmins(transaction)
    for (const contract of expiring) admins.forEach((admin) => add(admin, contract))
  } else if (notification.notify_type === 'employee') {
    for (const contract of expiring) {
      if (contract.email) add(contract, contract)
      else missing.push(contract.name)
    }
  } else {
    const level = { first: 0, second: 1, third: 2 }[notification.reporting_line ?? 'first']
    const chains = await supervisorChain(expiring, repo, transaction)
    for (const contract of expiring) {
      const boss = chains.get(contract.id)![level]
      if (boss?.email) add(boss, contract)
      else missing.push(contract.name)
    }
  }
  return { recipients: [...byEmail.values()], withoutEmail: missing }
}

export type TReminderRunItem = {
  reminder: string
  notify_type: string
  days_before: number
  recipient: string
  contracts: number
  status: 'sent' | 'failed' | 'would_send' | 'duplicate'
  message?: string
}

/**
 * Sends the due expiry reminders. A notification block is due once its time of day has passed (Kenya time),
 * and each mail goes out once (see the log table). dryRun lists what would be sent without sending or logging.
 */
export const runExpiryRemindersUseCase = async (
  opts: { now: dayjs.Dayjs; dryRun: boolean; respectTime?: boolean; reminderId?: number },
  repo: Repo,
  send: TSendMail,
  transaction: Transaction,
) => {
  const today = opts.now.format('YYYY-MM-DD')
  const clock = opts.now.format('HH:mm')
  const items: TReminderRunItem[] = []
  const active = await repo.listActiveReminders(transaction)

  for (const { reminder, typeTitle, typeHasEndDate } of active) {
    if (opts.reminderId && reminder.id !== opts.reminderId) continue
    if (!typeHasEndDate) continue
    for (const raw of reminder.notifications ?? []) {
      const notification = raw as unknown as TNotification
      if (opts.respectTime !== false && notification.time_of_day > clock) continue

      const target = opts.now.add(notification.days_before, 'day').format('YYYY-MM-DD')
      const expiring = await repo.findExpiring(target, typeTitle, transaction)
      if (!expiring.length) continue
      const { recipients } = await resolveRecipients(notification, expiring, repo, transaction)

      // one mail per contract, or one summary per recipient
      const mails = recipients.flatMap((recipient) =>
        notification.format === 'summary'
          ? [{ recipient, contracts: recipient.contracts, key: `s:${today}:${recipient.email.toLowerCase()}` }]
          : recipient.contracts.map((contract) => ({
              recipient,
              contracts: [contract],
              key: `c:${contract.id}:${contract.contract_end_date}:${recipient.email.toLowerCase()}`,
            })),
      )
      const done = await repo.alreadySent(notification.id, mails.map((m) => m.key), transaction)

      for (const mail of mails) {
        const item: TReminderRunItem = {
          reminder: reminder.title,
          notify_type: notification.notify_type,
          days_before: notification.days_before,
          recipient: mail.recipient.email,
          contracts: mail.contracts.length,
          status: 'would_send',
        }
        if (done.has(mail.key)) {
          items.push({ ...item, status: 'duplicate' })
          continue
        }
        if (opts.dryRun) {
          items.push(item)
          continue
        }
        const { subject, html } = buildReminderEmail({
          reminderTitle: reminder.title,
          recipientName: mail.recipient.name,
          daysBefore: notification.days_before,
          contracts: mail.contracts.map((c) => ({ code: c.code, name: c.name, contract_type: c.contract_type, contract_end_date: c.contract_end_date })),
          audience: notification.notify_type,
        })
        try {
          const result = await send([mail.recipient.email], subject, html)
          if (typeof result === 'string') {
            // mail service is off: nothing was sent, so nothing is logged and it is tried again next time
            items.push({ ...item, status: 'failed', message: result })
            continue
          }
          await repo.logSend({ notification_id: notification.id, dedupe_key: mail.key, recipient_email: mail.recipient.email, subject, status: 'sent' }, transaction)
          items.push({ ...item, status: 'sent' })
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Unknown error'
          await repo.logSend({ notification_id: notification.id, dedupe_key: mail.key, recipient_email: mail.recipient.email, subject, status: 'failed', error: message }, transaction)
          items.push({ ...item, status: 'failed', message })
        }
      }
    }
  }
  const count = (status: TReminderRunItem['status']) => items.filter((i) => i.status === status).length
  return {
    dry_run: opts.dryRun,
    date: today,
    sent: count('sent'),
    failed: count('failed'),
    would_send: count('would_send'),
    duplicates: count('duplicate'),
    items,
  }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Sends a sample mail of one notification block to the address typed in the test form (nothing is logged) */
export const testExpiryReminderUseCase = async (
  reminderId: number,
  input: { email: string; notification_id?: number },
  deps: {
    now: dayjs.Dayjs
    getReminder: (id: number, transaction: Transaction) => Promise<{ title: string; contract_type_id: number; notifications?: unknown[] } | null>
    repo: Repo
    send: TSendMail
  },
  transaction: Transaction,
) => {
  const email = input.email?.trim()
  if (!email || !EMAIL_PATTERN.test(email)) throw badRequestError('Enter a valid e-mail address', `email: ${input.email}`)
  const reminder = await deps.getReminder(reminderId, transaction)
  if (!reminder) throw notFoundError('Expiry reminder', reminderId)
  const blocks = (reminder.notifications ?? []) as unknown as TNotification[]
  const block = input.notification_id ? blocks.find((n) => n.id === input.notification_id) : blocks[0]
  if (!block) throw badRequestError('This reminder has no notification to test', `reminder ${reminderId}`)

  // a real upcoming contract when there is one, otherwise a clearly marked sample
  const active = await deps.repo.listActiveReminders(transaction)
  const typeTitle = active.find((a) => a.reminder.id === reminderId)?.typeTitle
  const target = deps.now.add(block.days_before, 'day').format('YYYY-MM-DD')
  const real = typeTitle ? await deps.repo.findExpiring(target, typeTitle, transaction) : []
  const contracts: TReminderContract[] = real.length
    ? real.slice(0, 3).map((c) => ({ code: c.code, name: c.name, contract_type: c.contract_type, contract_end_date: c.contract_end_date }))
    : [{ code: 'SAMPLE-001', name: 'Sample Employee', contract_type: typeTitle ?? 'Contract', contract_end_date: target }]
  const { subject, html } = buildReminderEmail({
    reminderTitle: reminder.title,
    recipientName: email,
    daysBefore: block.days_before,
    contracts: block.format === 'summary' ? contracts : contracts.slice(0, 1),
    audience: block.notify_type,
    test: true,
  })
  const result = await deps.send([email], subject, html)
  if (typeof result === 'string') return { sent: false, message: result, subject }
  return { sent: true, message: `Test e-mail sent to ${email}`, subject, used_real_contract: real.length > 0 }
}
