import { Transaction } from 'sequelize'
import { logger } from '@/infrastructure/helpers/logger'
import type { EmployeePromotion } from '@/infrastructure/orm/sqlize/models/EmployeePromotion'
import { notFoundError } from './employeeCommon'
import { sendHrNotification } from './hrNotificationUseCase'
import { commonValues, createLetter, findLetterTemplate, letterPreviewUseCase, letterSendUseCase, nameParts, render } from './onboarding/letterUseCase'
import { letterDate, money } from './onboarding/onboardingCommon'
import type { TPromotionDeps } from './promotionUseCase'

const letterTypeOf = (promotion: Pick<EmployeePromotion, 'review_type'>) => (promotion.review_type === 'promotion' ? 'promotion_letter' : 'salary_review_letter')
const money2 = (value: unknown) => (value === null || value === undefined || value === '' ? '' : money(Number(value)))

/**
 * A promotion or salary review took effect and the employee is to be told (notify_employee): the letter of the chosen template is made
 * (no approval of its own, the promotion was approved already), sent to the employee by e-mail, or marked as handed over when there is
 * no usable address, and the employee gets a notification. Nothing here may stop the promotion from taking effect: a missing or
 * inactive template only means no letter, and the notification is still sent.
 */
export const issuePromotionLetter = async (promotionId: number, actorId: number, deps: TPromotionDeps, transaction: Transaction) => {
  const promotion = await deps.repo.getById(promotionId, transaction)
  if (!promotion || promotion.status !== 'effected' || !promotion.notify_employee) return { letter_id: null as number | null }
  const employee = await deps.repo.employeeForLetter(promotion.employee_id, transaction)
  if (!employee) return { letter_id: null }

  let letterId = promotion.letter_id
  if (!letterId && promotion.letter_template_id) {
    const letterType = letterTypeOf(promotion)
    try {
      const template = await findLetterTemplate(promotion.letter_template_id, letterType, transaction)
      if (!template.is_active) throw notFoundError('Letter template', promotion.letter_template_id)
      const common = await commonValues(template, employee.emp_doc_sponsor_id ?? null, actorId, transaction)
      const { first, last } = nameParts(employee.employee_name)
      const content = render(
        template.template.template ?? '',
        {
          ...common.values,
          full_name: employee.employee_name,
          first_name: first,
          surname: last,
          staff_id: employee.code,
          job_title: employee.empDesignation?.name,
          pay_grade: employee.empDesignation?.name,
          department: employee.empDepartment?.name,
          previous_pay_grade: promotion.current_designation?.name,
          new_pay_grade: promotion.new_designation?.name ?? promotion.current_designation?.name,
          previous_annual_gross: money2(promotion.current_annual_gross),
          new_annual_gross: money2(promotion.new_annual_gross ?? promotion.current_annual_gross),
          effective_date: letterDate(promotion.effective_date),
        },
        common.html,
      )
      const letter = await createLetter(letterType, template, { applicant_id: null, employee_id: employee.id, entity_type: 'employee_promotion', entity_id: promotion.id }, content, actorId, transaction, { skipApproval: true })
      letterId = letter.id
      await deps.repo.update(promotion.id, { letter_id: letter.id, updated_by: actorId }, transaction)
      try {
        await letterSendUseCase(letter.id, 'email', actorId, transaction)
      } catch (error) {
        // no e-mail address (or the mail failed): the letter is handed over by HR and the employee still reads it in Self Service
        logger.warn(`Promotion letter ${letter.id} not e-mailed: ${(error as Error).message}`)
        await letterSendUseCase(letter.id, 'manual', actorId, transaction)
      }
    } catch (error) {
      logger.warn(`No letter was made for promotion ${promotion.id}: ${(error as Error).message}`)
    }
  }

  await sendHrNotification(
    {
      eventKey: 'promotion.effected',
      recipientIds: [employee.id],
      entityId: promotion.id,
      code: promotion.code,
      createdBy: actorId,
      modulePath: '/self-services/promotions',
      replacements: { '#Type': promotion.review_type === 'promotion' ? 'promotion' : 'salary review', '#Date': letterDate(promotion.effective_date) },
    },
    deps.notificationRepo,
    transaction,
  )
  return { letter_id: letterId ?? null }
}

/** the printable letter of a promotion, for HRMS admins */
export const promotionLetterPreviewUseCase = async (id: number, deps: TPromotionDeps, transaction: Transaction) => {
  const promotion = await deps.repo.getById(id, transaction)
  if (!promotion?.letter_id) throw notFoundError('Promotion letter', id)
  return letterPreviewUseCase(promotion.letter_id, transaction)
}

/** the employee's own promotion letter, once it was sent */
export const myPromotionLetterUseCase = async (id: number, employeeId: number, deps: TPromotionDeps, transaction: Transaction) => {
  const promotion = await deps.repo.getById(id, transaction)
  if (!promotion || promotion.employee_id !== employeeId || !promotion.letter_id) throw notFoundError('Promotion letter', id)
  const letter = await deps.repo.findLetter(promotion.letter_id, transaction)
  if (!letter || letter.status !== 'sent') throw notFoundError('Promotion letter', id)
  return letterPreviewUseCase(promotion.letter_id, transaction)
}
