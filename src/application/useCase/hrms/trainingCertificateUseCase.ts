import { Transaction } from 'sequelize'
import dayjs from 'dayjs'
import type { TrainingProgram } from '@/infrastructure/orm/sqlize/models/TrainingProgram'
import type { PostApiV1HrmsTrainingProgramsIdCertificatesBody } from '@/domain/types/models/api.schemas'
import { badRequestError, notFoundError } from './employeeCommon'
import { TTrainingDeps } from './trainingUseCase'
import { activeLetterTemplate, commonValues, createLetter, findLetterTemplate, letterDocument, nameParts, render } from './onboarding/letterUseCase'
import { letterDate } from './onboarding/onboardingCommon'

/** a participant who attended can receive a certificate (the programme must be completed) */
const ATTENDED = ['attended', 'completed']
const CERTIFICATE = 'training_certificate'
const ENTITY = 'training_participant'
/** a certificate that was declined or cancelled can be made again */
const DEAD = ['cancelled', 'rejected', 'expired']

const num = (value: unknown) => Number(value) || 0

const trainingDates = (p: TrainingProgram) =>
  dayjs(p.start_date).isSame(dayjs(p.end_date), 'day') ? letterDate(p.start_date) : `${letterDate(p.start_date)} to ${letterDate(p.end_date)}`

/**
 * Makes the training certificate of every participant of a completed programme who attended and has none yet
 * (or only a cancelled one). It waits for approval or is ready to send, like any other HR letter.
 */
export const trainingCertificatesIssueUseCase = async (
  { trainingRepo }: TTrainingDeps,
  programId: number,
  input: PostApiV1HrmsTrainingProgramsIdCertificatesBody,
  actorId: number,
  transaction: Transaction,
) => {
  const program = await trainingRepo.findProgram(programId, transaction)
  if (!program) throw notFoundError('Training programme', programId)
  if (program.status !== 'completed') throw badRequestError('Certificates are issued once the programme is completed')
  // the organization's active template is found first, then read whole: its body and signatory are needed to print
  const templateId = input.template_id ?? (await activeLetterTemplate(CERTIFICATE, program.organization_id ?? null, transaction))?.template_id
  if (!templateId) throw badRequestError('Create a training certificate template first')
  const template = await findLetterTemplate(templateId, CERTIFICATE, transaction)
  if (!template.is_active) throw badRequestError('The certificate template is not active')

  const participants = (await trainingRepo.participantsOf(programId, transaction)).filter((p) => ATTENDED.includes(p.status))
  const chosen = input.participant_ids?.length ? participants.filter((p) => input.participant_ids!.includes(p.id)) : participants
  if (input.participant_ids?.length && chosen.length !== new Set(input.participant_ids).size) throw badRequestError('Choose participants of this programme who attended')
  if (!chosen.length) throw badRequestError('No participant attended this programme')
  const existing = await trainingRepo.certificateLetters(chosen.map((p) => p.certificate_letter_id).filter((v): v is number => Boolean(v)), transaction)
  const live = new Set(existing.filter((l) => !DEAD.includes(l.status)).map((l) => l.id))

  let issued = 0
  let skipped = 0
  for (const participant of chosen) {
    if (participant.certificate_letter_id && live.has(participant.certificate_letter_id)) {
      skipped += 1
      continue
    }
    const employee = await trainingRepo.employeeForCertificate(participant.employee_id, transaction)
    if (!employee) {
      skipped += 1
      continue
    }
    const common = await commonValues(template, employee.emp_doc_sponsor_id ?? program.organization_id ?? null, actorId, transaction)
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
        training_title: program.title,
        training_code: program.code,
        training_provider: program.provider,
        training_venue: program.venue,
        training_start_date: letterDate(program.start_date),
        training_end_date: letterDate(program.end_date),
        training_dates: trainingDates(program),
        cpd_hours: num(participant.cpd_hours_awarded || program.cpd_hours) ? String(num(participant.cpd_hours_awarded || program.cpd_hours)) : '',
      },
      common.html,
    )
    const letter = await createLetter(CERTIFICATE, template, { applicant_id: null, employee_id: employee.id, entity_type: ENTITY, entity_id: participant.id }, content, actorId, transaction)
    await participant.update({ certificate_letter_id: letter.id, updated_by: actorId }, { transaction })
    issued += 1
  }
  return { issued, skipped }
}

/** The certificates of an employee that were sent to them, for My training */
export const myCertificatesUseCase = async ({ trainingRepo }: TTrainingDeps, employeeId: number, transaction: Transaction) => {
  const participations = await trainingRepo.participationsWithCertificate(employeeId, transaction)
  const letters = await trainingRepo.certificateLetters(participations.map((p) => Number(p.certificate_letter_id)), transaction)
  const byId = new Map(letters.map((l) => [l.id, l]))
  return participations
    .map((p) => ({ p, letter: byId.get(Number(p.certificate_letter_id)) }))
    .filter(({ letter }) => letter?.status === 'sent')
    .map(({ p, letter }) => ({
      id: letter!.id,
      code: letter!.code,
      sent_at: letter!.sent_at,
      programme: { id: p.program.id, title: p.program.title, code: p.program.code, start_date: p.program.start_date, end_date: p.program.end_date },
      cpd_hours: num(p.cpd_hours_awarded || p.program.cpd_hours),
    }))
}

/** the printable certificate, only of the signed-in employee and only once it was sent */
export const myCertificatePreviewUseCase = async ({ trainingRepo }: TTrainingDeps, employeeId: number, id: number, transaction: Transaction) => {
  const letter = await trainingRepo.findCertificateLetter(id, transaction)
  if (!letter || letter.employee_id !== employeeId || letter.status !== 'sent') throw notFoundError('Certificate', id)
  const template = await trainingRepo.letterTemplateOf(letter.template_id, transaction)
  return letterDocument(letter.content ?? '', template, `Training certificate ${letter.code ?? ''}`)
}
