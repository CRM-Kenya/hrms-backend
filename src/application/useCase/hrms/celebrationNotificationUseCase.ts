import { Transaction } from 'sequelize'
import dayjs from 'dayjs'
import { mySqlCelebrationRepoPort, TCelebrant } from '@/application/port/mysql/hrms/mySqlCelebrationRepoPort'
import { mySqlHrNotificationRepoPort } from '@/application/port/mysql/hrms/mySqlHrNotificationRepoPort'
import { mySqlApprovalRequestRepoPort } from '@/application/port/mysql/hrms/mySqlApprovalRequestRepoPort'
import { sendHrNotification } from './hrNotificationUseCase'

export const CELEBRATION_EVENTS = {
  birthday: 'employee.birthday',
  birthdayTeam: 'employee.birthday.team',
  anniversary: 'employee.anniversary',
  anniversaryTeam: 'employee.anniversary.team',
} as const

export type TCelebrationDeps = {
  celebrationRepo: mySqlCelebrationRepoPort<Transaction>
  notificationRepo: Pick<mySqlHrNotificationRepoPort<Transaction>, 'findTemplateByEventKey' | 'findSettings' | 'findEmployeeEmails'>
  approvalRepo: Pick<mySqlApprovalRequestRepoPort<Transaction>, 'findDepartmentHod'>
}

const isLeapYear = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0

const yearsText = (years: number) => `${years} ${years === 1 ? 'year' : 'years'}`

/**
 * B311 birthday and work-anniversary notifications. For every active employee whose birthday, or whose joining date's
 * day and month, is today: the employee gets a greeting, and the line manager and the head of the department are told.
 * Someone born on 29 February is greeted on 28 February in the years that have no 29th. An event is sent once per
 * employee per day, so running the job twice does no harm. Nobody is greeted on the day they joined.
 */
export const celebrationNotificationsUseCase = async (deps: TCelebrationDeps, transaction: Transaction, now = new Date()) => {
  const today = dayjs(now)
  const startOfDay = today.startOf('day').toDate()
  const days = [{ month: today.month() + 1, day: today.date() }]
  if (today.month() === 1 && today.date() === 28 && !isLeapYear(today.year())) days.push({ month: 2, day: 29 })

  let birthdays = 0
  let anniversaries = 0
  const send = async (event: string, teamEvent: string, person: TCelebrant, replacements: Record<string, string>) => {
    if (await deps.celebrationRepo.wasNotifiedSince(event, person.id, startOfDay, transaction)) return false
    const hod = person.department_id ? await deps.approvalRepo.findDepartmentHod(person.department_id, transaction) : null
    const base = { entityId: person.id, subjectName: person.name, modulePath: '/self-services/workspace', createdBy: person.id, replacements }
    await sendHrNotification({ ...base, eventKey: event, recipientIds: [person.id] }, deps.notificationRepo, transaction)
    const team = [person.supervisor_id, hod].filter((id): id is number => Boolean(id) && id !== person.id)
    await sendHrNotification({ ...base, eventKey: teamEvent, recipientIds: team }, deps.notificationRepo, transaction)
    return true
  }

  for (const { month, day } of days) {
    for (const person of await deps.celebrationRepo.findBirthdays(month, day, transaction)) {
      if (await send(CELEBRATION_EVENTS.birthday, CELEBRATION_EVENTS.birthdayTeam, person, { '#Name': person.name })) birthdays++
    }
    for (const person of await deps.celebrationRepo.findAnniversaries(month, day, today.year(), transaction)) {
      const years = today.year() - dayjs(person.join_date).year()
      if (await send(CELEBRATION_EVENTS.anniversary, CELEBRATION_EVENTS.anniversaryTeam, person, { '#Name': person.name, '#Years': yearsText(years) })) anniversaries++
    }
  }
  return { success: true, birthdays, anniversaries }
}
