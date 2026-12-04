import { Transaction } from 'sequelize'
import { mySqlEmployeeExtraRepoPort, TEmployeeExtraInput } from '@/application/port/mysql/hrms/mySqlEmployeeExtraRepoPort'
import { mySqlEmployeeProfileRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeProfileRepoPort'
import { badRequestError, ensureEmployeeExists } from './employeeCommon'

export const EXTRA_TITLES = ['Mr', 'Mrs', 'Ms', 'Miss', 'Dr', 'Prof'] as const
export const EXTRA_URL_FIELDS = ['facebook_url', 'twitter_url', 'linkedin_url', 'instagram_url'] as const
const MAX_TAGS = 10

type TExtraBody = Partial<{
  facebook_url: string | null
  twitter_url: string | null
  linkedin_url: string | null
  instagram_url: string | null
  title: string | null
  employee_tags: string[] | null
  corporate_health_benefits: number
  pay_group: string | null
  send_login_details: number
  remarks: string | null
  updated_by: number
}>

const EMPTY = {
  facebook_url: null,
  twitter_url: null,
  linkedin_url: null,
  instagram_url: null,
  title: null,
  employee_tags: [] as string[],
  corporate_health_benefits: 0,
  pay_group: null,
  send_login_details: 0,
  remarks: null,
}

const blank = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null)

/** A social profile link must be a web address */
export const normaliseUrl = (value: unknown, field: string) => {
  const text = blank(value)
  if (!text) return null
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`)
    if (!url.hostname.includes('.')) throw new Error('host')
    return url.toString()
  } catch {
    throw badRequestError(`${field} must be a valid web address`, `${field}: ${text}`)
  }
}

/** Tags are trimmed, de-duplicated (ignoring case) and limited */
export const normaliseTags = (value: unknown) => {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const tags: string[] = []
  for (const raw of value) {
    const tag = blank(raw)
    if (tag && !seen.has(tag.toLowerCase())) {
      seen.add(tag.toLowerCase())
      tags.push(tag.slice(0, 40))
    }
  }
  if (tags.length > MAX_TAGS) throw badRequestError(`At most ${MAX_TAGS} tags are allowed`, `${tags.length} tags`)
  return tags
}

type Repos = {
  extraRepo: mySqlEmployeeExtraRepoPort<Transaction>
  profileRepo: Pick<mySqlEmployeeProfileRepoPort<Transaction>, 'getEmployee'>
}

export const employeeExtraGetUseCase = async (employeeId: number, repos: Repos, transaction: Transaction) => {
  await ensureEmployeeExists(employeeId, repos.profileRepo, transaction)
  const row = await repos.extraRepo.getByEmployee(employeeId, transaction)
  if (!row) return { employee_id: employeeId, ...EMPTY }
  return {
    employee_id: employeeId,
    facebook_url: row.facebook_url,
    twitter_url: row.twitter_url,
    linkedin_url: row.linkedin_url,
    instagram_url: row.instagram_url,
    title: row.title,
    employee_tags: row.employee_tags ?? [],
    corporate_health_benefits: Number(row.corporate_health_benefits),
    pay_group: row.pay_group,
    send_login_details: Number(row.send_login_details),
    remarks: row.remarks,
  }
}

/** Saves only the fields that are sent */
export const employeeExtraSaveUseCase = async (employeeId: number, input: TExtraBody, repos: Repos, transaction: Transaction) => {
  await ensureEmployeeExists(employeeId, repos.profileRepo, transaction)
  const data: TEmployeeExtraInput = { updated_by: input.updated_by }
  for (const field of EXTRA_URL_FIELDS) {
    if (input[field] !== undefined) data[field] = normaliseUrl(input[field], field)
  }
  if (input.title !== undefined) {
    const title = blank(input.title)
    if (title && !(EXTRA_TITLES as readonly string[]).includes(title)) {
      throw badRequestError(`Title must be one of: ${EXTRA_TITLES.join(', ')}`, `title: ${title}`)
    }
    data.title = title
  }
  if (input.employee_tags !== undefined) data.employee_tags = normaliseTags(input.employee_tags)
  if (input.corporate_health_benefits !== undefined) data.corporate_health_benefits = Number(input.corporate_health_benefits) ? 1 : 0
  if (input.send_login_details !== undefined) data.send_login_details = Number(input.send_login_details) ? 1 : 0
  if (input.pay_group !== undefined) data.pay_group = blank(input.pay_group)?.slice(0, 100) ?? null
  if (input.remarks !== undefined) data.remarks = blank(input.remarks)
  await repos.extraRepo.upsert(employeeId, data, transaction)
  return employeeExtraGetUseCase(employeeId, repos, transaction)
}
