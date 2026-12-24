import { Op, Transaction } from 'sequelize'
import { searchSortAndPaginate } from '@/application/utils/common/searchSortAndPaginate'
import { getKenyaTime } from '@/application/utils/common/date'
import {
  SearchParams,
  TModelsArray,
  TModuleIncluded,
  TSort,
  TWhereClause,
} from '@/domain/types/globalTypes'
import {
  PostApiV1HrmsAnnouncementsBody,
  PostApiV1HrmsAnnouncementsBodyAction,
  PostApiV1HrmsAnnouncementsBodyAudienceType,
  PostApiV1HrmsAnnouncementsBodyParticipantsItem,
  PostApiV1HrmsAnnouncementsBodyParticipantsItemFilterType,
  PutApiV1HrmsAnnouncementsIdBody,
} from '@/domain/types/models/api.schemas'
import { mySqlAnnouncementRepoPort } from '@/application/port/mysql/hrms/mySqlAnnouncementRepoPort'
import { mySqlAnnouncementParticipantRepoPort } from '@/application/port/mysql/hrms/mySqlAnnouncementParticipantRepoPort'
import { mySqlAnnouncementDataRepository as announcementData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlAnnouncementDataRepository'
import { sendHrNotification } from '@/application/useCase/hrms/hrNotificationUseCase'
import { MySqlHrNotificationRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlHrNotificationRepository'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'

const badRequest = (tag: string) =>
  new HttpError({ statusCode: StatusCodes.BAD_REQUEST, message: { tag }, description: tag })

const ensureAnnouncementExists = async (
  id: number,
  announcementRepo: Pick<mySqlAnnouncementRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
  include: TModuleIncluded<TModelsArray> = [],
) => {
  const announcement = Number.isInteger(id) && id > 0 ? await announcementRepo.getSingle(id, include, transaction) : null
  if (!announcement) {
    throw new HttpError({
      statusCode: StatusCodes.NOT_FOUND,
      message: { tag: 'Announcement not found' },
      description: `Announcement ${id} not found`,
    })
  }
  return announcement
}

/**
 * Picks the announcement columns from the request body and applies defaults so that
 * only values consistent with the selected action / audience are persisted.
 */
const normalizeAnnouncement = (input: PostApiV1HrmsAnnouncementsBody | PutApiV1HrmsAnnouncementsIdBody) => {
  const action = input.action ?? PostApiV1HrmsAnnouncementsBodyAction.none
  const audienceType = input.audience_type ?? PostApiV1HrmsAnnouncementsBodyAudienceType.all_staff

  const data: Omit<PostApiV1HrmsAnnouncementsBody, 'participants'> = {
    title: input.title.trim(),
    summary: input.summary.trim(),
    content: input.content,
    action,
    external_link: action === PostApiV1HrmsAnnouncementsBodyAction.external_link ? input.external_link?.trim() ?? null : null,
    audience_type: audienceType,
    is_published: input.is_published ?? 1,
    receive_email_notification: input.receive_email_notification ?? 1,
    receive_in_app_notification: input.receive_in_app_notification ?? 1,
    expiry_date: input.expiry_date,
    is_active: input.is_active ?? 1,
  }

  let participants: PostApiV1HrmsAnnouncementsBodyParticipantsItem[] = []
  if (audienceType === PostApiV1HrmsAnnouncementsBodyAudienceType.category) {
    participants = uniqueParticipants(input.participants ?? [])
    if (!participants.length) {
      throw badRequest('Select at least one staff category when the announcement is for a category of staff')
    }
  }

  return { data, participants }
}

const uniqueParticipants = (participants: PostApiV1HrmsAnnouncementsBodyParticipantsItem[]) => {
  const seen = new Set<string>()
  return participants.filter((p) => {
    const key = `${p.filter_type}:${p.reference_id}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

const groupIdsByFilterType = (participants: { filter_type: string; reference_id: number }[]) => {
  const idsByType = new Map<PostApiV1HrmsAnnouncementsBodyParticipantsItemFilterType, number[]>()
  for (const p of participants) {
    const filterType = p.filter_type as PostApiV1HrmsAnnouncementsBodyParticipantsItemFilterType
    idsByType.set(filterType, [...(idsByType.get(filterType) ?? []), p.reference_id])
  }
  return idsByType
}

const ensureParticipantsExist = async (
  participants: PostApiV1HrmsAnnouncementsBodyParticipantsItem[],
  participantRepo: Pick<mySqlAnnouncementParticipantRepoPort<Transaction>, 'findReferences'>,
  transaction: Transaction,
) => {
  for (const [filterType, ids] of groupIdsByFilterType(participants)) {
    const existing = new Set((await participantRepo.findReferences(filterType, ids, transaction)).map((r) => r.id))
    const missing = ids.filter((referenceId) => !existing.has(referenceId))
    if (missing.length) {
      throw badRequest(`Invalid ${filterType} id(s): ${missing.join(', ')}`)
    }
  }
}

/**
 * Loads the announcement participants with the display name of the employee /
 * department / location / region each one refers to.
 */
const listParticipantsWithNames = async (
  announcementId: number,
  participantRepo: Pick<mySqlAnnouncementParticipantRepoPort<Transaction>, 'listByAnnouncement' | 'findReferences'>,
  transaction: Transaction,
) => {
  const participants = await participantRepo.listByAnnouncement(announcementId, transaction)
  const names = new Map<string, string>()
  for (const [filterType, ids] of groupIdsByFilterType(participants)) {
    for (const ref of await participantRepo.findReferences(filterType, ids, transaction)) {
      names.set(`${filterType}:${ref.id}`, ref.name)
    }
  }
  return participants.map((p) => ({
    ...p.toJSON(),
    reference_name: names.get(`${p.filter_type}:${p.reference_id}`) ?? null,
  }))
}

/** An announcement is expired from the day after its expiry date */
const isExpired = (expiryDate: string | null | undefined) => Boolean(expiryDate) && String(expiryDate) < getKenyaTime().slice(0, 10)

/** In-app notification to the audience when the announcement is published (skipped when the notification option is off) */
const notifyPublished = async (
  announcementId: number,
  data: { title: string; summary: string; audience_type?: string; receive_in_app_notification?: number; expiry_date?: string | null },
  participants: { filter_type: string; reference_id: number }[],
  actorId: number | undefined,
  participantRepo: Pick<mySqlAnnouncementParticipantRepoPort<Transaction>, 'findAudienceEmployeeIds'>,
  transaction: Transaction,
) => {
  if (!actorId || Number(data.receive_in_app_notification) !== 1) return
  const recipients = (await participantRepo.findAudienceEmployeeIds(data.audience_type ?? 'all_staff', participants, transaction)).filter((id) => id !== actorId)
  await sendHrNotification(
    {
      eventKey: 'announcement.published',
      recipientIds: recipients,
      entityId: announcementId,
      subjectName: data.title,
      modulePath: '/hrms/announcements',
      createdBy: actorId,
      replacements: { '#Title': data.title, '#Summary': data.summary, '#ExpiryDate': data.expiry_date },
    },
    MySqlHrNotificationRepository,
    transaction,
  )
}

export const announcementCreateUseCase = async (
  input: PostApiV1HrmsAnnouncementsBody,
  announcementRepo: Pick<mySqlAnnouncementRepoPort<Transaction>, 'create'>,
  participantRepo: Pick<mySqlAnnouncementParticipantRepoPort<Transaction>, 'replace' | 'findReferences' | 'findAudienceEmployeeIds'>,
  transaction: Transaction,
) => {
  const { data, participants } = normalizeAnnouncement(input)
  if (data.expiry_date < getKenyaTime().slice(0, 10)) {
    throw badRequest('Expiry date must be today or a future date')
  }
  await ensureParticipantsExist(participants, participantRepo, transaction)

  const announcement = await announcementRepo.create(
    {
      ...data,
      published_at: data.is_published ? new Date() : null,
      created_by: input.created_by,
    },
    transaction,
  )
  await participantRepo.replace(announcement.id, participants, input.created_by, transaction)
  if (data.is_published && data.is_active) await notifyPublished(announcement.id, data, participants, input.created_by, participantRepo, transaction)
  return { success: true, id: announcement.id }
}

export const announcementEditUseCase = async (
  id: number,
  input: PutApiV1HrmsAnnouncementsIdBody,
  announcementRepo: Pick<mySqlAnnouncementRepoPort<Transaction>, 'edit' | 'getSingle'>,
  participantRepo: Pick<mySqlAnnouncementParticipantRepoPort<Transaction>, 'replace' | 'findReferences' | 'findAudienceEmployeeIds'>,
  transaction: Transaction,
) => {
  const existing = await ensureAnnouncementExists(id, announcementRepo, transaction)
  const { data, participants } = normalizeAnnouncement(input)
  await ensureParticipantsExist(participants, participantRepo, transaction)

  // Keep the first publish time; clear it when the announcement goes back to draft
  let publishedAt: Date | null = null
  if (data.is_published) {
    publishedAt = existing.is_published && existing.published_at ? existing.published_at : new Date()
  }

  await announcementRepo.edit(
    id,
    { ...data, published_at: publishedAt, updated_by: input.updated_by },
    transaction,
  )
  await participantRepo.replace(id, participants, input.updated_by, transaction)
  // only the first publish notifies: editing a published announcement does not tell everyone again
  if (data.is_published && data.is_active && !existing.is_published && !isExpired(data.expiry_date)) {
    await notifyPublished(id, data, participants, input.updated_by, participantRepo, transaction)
  }
  return { success: true }
}

/**
 * Announcements of the logged-in employee:
 * - announcements created by the employee (any status, so drafts and expired ones can be managed), and
 * - published, active and not expired announcements for all staff or matching the employee,
 *   their department, location, region or employee group.
 * With manage = true (admin list) every announcement is returned.
 */
export const announcementListUseCase = async (
  employeeId: number,
  page: number,
  pageSize: number,
  searchQueryByColumn: string,
  sortDirection: string,
  announcementRepo: Pick<mySqlAnnouncementRepoPort<Transaction>, 'list'>,
  participantRepo: Pick<mySqlAnnouncementParticipantRepoPort<Transaction>, 'findAnnouncementIdsForEmployee'>,
  transaction: Transaction,
  start_date: string,
  end_date: string,
  manage = false,
) => {
  const date_field = 'created_at'
  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []

  if (searchQueryByColumn) {
    parsedSearch = JSON.parse(searchQueryByColumn)
  }
  if (sortDirection) {
    multipleSort = JSON.parse(sortDirection)
  }

  // Content can be large, it is returned by the single announcement API only
  const updatedList: string[] = Object.keys(announcementData.announcement.getAttributes()).filter((column) => column !== 'content')

  const include: TModuleIncluded<TModelsArray> = []
  include.push({
    model: announcementData.employee,
    as: 'employee',
    attributes: ['id', 'employee_name'],
  })
  const announcementIds = manage ? [] : await participantRepo.findAnnouncementIdsForEmployee(employeeId, transaction)
  const today = getKenyaTime().slice(0, 10)
  // the admin list (scope=manage) shows every announcement, drafts / deactivated / expired included
  const whereClause: TWhereClause = manage ? { [Op.and]: [] } : {
    [Op.and]: [
      {
        [Op.or]: [
          { created_by: employeeId },
          {
            is_active: 1,
            is_published: 1,
            [Op.and]: [
              { [Op.or]: [{ expiry_date: null }, { expiry_date: { [Op.gte]: today } }] },
              {
                [Op.or]: [
                  { audience_type: PostApiV1HrmsAnnouncementsBodyAudienceType.all_staff },
                  { id: { [Op.in]: announcementIds } },
                ],
              },
            ],
          },
        ],
      },
    ],
  }

  // Newest first unless the client asks for another order
  if (!multipleSort.length) {
    multipleSort = [['created_at', 'DESC']]
  }

  const result = await searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    announcementRepo,
    transaction,
    include,
    start_date,
    end_date,
    date_field,
    whereClause,
  )
  // each row says where it stands: draft, inactive, expired or published
  const rows = (result.rows as { toJSON: () => Record<string, unknown> }[]).map((row) => {
    const json = row.toJSON()
    const status = !json['is_active'] ? 'inactive' : !json['is_published'] ? 'draft' : isExpired(json['expiry_date'] as string | null) ? 'expired' : 'published'
    return { ...json, status }
  })
  return { ...result, rows }
}

export const getSingleAnnouncementUseCase = async (
  id: number,
  announcementRepo: Pick<mySqlAnnouncementRepoPort<Transaction>, 'getSingle'>,
  participantRepo: Pick<mySqlAnnouncementParticipantRepoPort<Transaction>, 'listByAnnouncement' | 'findReferences'>,
  transaction: Transaction,
) => {
  const include: TModuleIncluded<TModelsArray> = [
    { model: announcementData.employee, as: 'employee', attributes: ['id', 'employee_name'] },
  ]
  const announcement = await ensureAnnouncementExists(id, announcementRepo, transaction, include)
  const participants = await listParticipantsWithNames(id, participantRepo, transaction)
  return { ...announcement.toJSON(), participants }
}

