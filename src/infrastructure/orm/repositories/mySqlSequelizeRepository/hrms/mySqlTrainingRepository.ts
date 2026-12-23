import { col, fn, Op, Transaction, WhereOptions } from 'sequelize'
import { mySqlTrainingRepoPort, TTrainingStatusTotal } from '@/application/port/mysql/hrms/mySqlTrainingRepoPort'
import { departmentInclude, designationInclude, employeeOrganizationCondition, organizationCondition } from '@/application/useCase/hrms/onboarding/onboardingCommon'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { TrainingParticipant } from '@/infrastructure/orm/sqlize/models/TrainingParticipant'
import { EmployeeCpdAllocation } from '@/infrastructure/orm/sqlize/models/EmployeeCpdAllocation'
import { HrGeneratedLetter } from '@/infrastructure/orm/sqlize/models/HrGeneratedLetter'
import { HrLetterTemplate } from '@/infrastructure/orm/sqlize/models/HrLetterTemplate'
import { SurveyQuestionAssignment } from '@/infrastructure/orm/sqlize/models/SurveyQuestionAssignment'
import { TrainingMaterial } from '@/infrastructure/orm/sqlize/models/TrainingMaterial'
import { TrainingNeed } from '@/infrastructure/orm/sqlize/models/TrainingNeed'
import { TrainingProgram } from '@/infrastructure/orm/sqlize/models/TrainingProgram'
import { TrainingRequest } from '@/infrastructure/orm/sqlize/models/TrainingRequest'

const like = (search: string) => `%${search.trim().replace(/[%_]/g, '\\$&')}%`
const LIVE = { [Op.in]: [1] as number[] }
const employeeRef = { model: Employee, as: 'employee', attributes: ['id', 'code', 'employee_name', 'emp_department_id', 'emp_designation_id'], required: true }

export const MySqlTrainingRepository: mySqlTrainingRepoPort<Transaction> = {
  programPage: async (filters, transaction) => {
    const and: WhereOptions[] = [{ is_active: LIVE }, organizationCondition()]
    if (filters.search) and.push({ [Op.or]: [{ title: { [Op.like]: like(filters.search) } }, { code: { [Op.like]: like(filters.search) } }, { provider: { [Op.like]: like(filters.search) } }] })
    if (filters.status) and.push({ status: filters.status })
    if (filters.calendar_year) and.push({ calendar_year: filters.calendar_year })
    if (filters.category) and.push({ category: filters.category })
    // a programme overlaps the window when it starts before the window ends and ends after the window starts
    if (filters.to) and.push({ start_date: { [Op.lte]: filters.to } })
    if (filters.from) and.push({ end_date: { [Op.gte]: filters.from } })
    const { rows, count } = await TrainingProgram.findAndCountAll({
      where: { [Op.and]: and },
      order: [['start_date', 'ASC'], ['id', 'ASC']],
      offset: (filters.page - 1) * filters.pageSize,
      limit: filters.pageSize,
      transaction,
    })
    return { rows, count }
  },
  findProgram: (id, transaction) => TrainingProgram.findOne({ where: { [Op.and]: [{ id, is_active: LIVE }, organizationCondition()] }, transaction }),
  findProgramByTitle: (title, calendarYear, exceptId, transaction) =>
    TrainingProgram.findOne({
      where: { title, calendar_year: calendarYear, is_active: LIVE, ...(exceptId ? { id: { [Op.ne]: exceptId } } : {}) },
      attributes: ['id'],
      transaction,
    }),
  createProgram: (values, transaction) => TrainingProgram.create(values as never, { transaction }),
  statusTotals: async (transaction) =>
    (await TrainingProgram.findAll({
      where: { [Op.and]: [{ is_active: LIVE }, organizationCondition()] },
      attributes: ['status', [fn('COUNT', col('id')), 'n']],
      group: ['status'],
      raw: true,
      transaction,
    })) as unknown as TTrainingStatusTotal[],
  participantCounts: async (programIds, transaction) => {
    const counts = new Map<number, number>()
    if (!programIds.length) return counts
    const rows = (await TrainingParticipant.findAll({
      where: { training_program_id: { [Op.in]: programIds }, status: { [Op.ne]: 'withdrawn' } },
      attributes: ['training_program_id', [fn('COUNT', col('id')), 'n']],
      group: ['training_program_id'],
      raw: true,
      transaction,
    })) as unknown as { training_program_id: number; n: number }[]
    for (const row of rows) counts.set(Number(row.training_program_id), Number(row.n))
    return counts
  },
  participantsOf: (programId, transaction) =>
    TrainingParticipant.findAll({ where: { training_program_id: programId }, include: [employeeRef], order: [['id', 'ASC']], transaction }),
  findParticipant: (id, transaction) => TrainingParticipant.findOne({ where: { id }, include: [employeeRef], transaction }),
  employeesInScope: (ids, transaction) =>
    Employee.findAll({ where: { id: { [Op.in]: ids }, is_active: 1, ...employeeOrganizationCondition() }, attributes: ['id', 'code', 'employee_name'], limit: ids.length, transaction }),
  participantEmployeeIds: async (programId, employeeIds, transaction) =>
    (await TrainingParticipant.findAll({ where: { training_program_id: programId, employee_id: { [Op.in]: employeeIds } }, attributes: ['employee_id'], raw: true, transaction })).map(
      (row) => Number((row as unknown as { employee_id: number }).employee_id),
    ),
  createParticipants: async (rows, transaction) => {
    await TrainingParticipant.bulkCreate(rows as never, { transaction })
  },
  createRequest: (values, transaction) => TrainingRequest.create(values as never, { transaction }),
  findRequest: (id, transaction) =>
    TrainingRequest.findOne({ where: { id, is_active: LIVE }, include: [{ ...employeeRef, as: 'employee' }, { model: TrainingProgram, as: 'program', attributes: ['id', 'title', 'start_date', 'end_date', 'status'], required: false }], transaction }),
  requestPage: async (filters, transaction) => {
    const and: WhereOptions[] = [{ is_active: LIVE }]
    if (filters.employeeId) and.push({ employee_id: filters.employeeId })
    if (filters.status) and.push({ status: filters.status })
    if (filters.search) {
      and.push({ [Op.or]: [{ code: { [Op.like]: like(filters.search) } }, { requested_title: { [Op.like]: like(filters.search) } }, { '$employee.employee_name$': { [Op.like]: like(filters.search) } }, { '$program.title$': { [Op.like]: like(filters.search) } }] })
    }
    return TrainingRequest.findAndCountAll({
      where: { [Op.and]: and },
      include: [{ ...employeeRef, as: 'employee' }, { model: TrainingProgram, as: 'program', attributes: ['id', 'title', 'start_date', 'end_date', 'status'], required: false }],
      order: [['id', 'DESC']],
      offset: (filters.page - 1) * filters.pageSize,
      limit: filters.pageSize,
      distinct: true,
      subQuery: false,
      transaction,
    })
  },
  hasLiveRequest: async (employeeId, programId, transaction) =>
    (await TrainingRequest.count({ where: { employee_id: employeeId, training_program_id: programId, status: { [Op.in]: ['pending', 'approved'] }, is_active: LIVE }, transaction })) > 0,
  findEmployee: (id, transaction) => Employee.findByPk(id, { attributes: ['id', 'code', 'employee_name', 'is_active', 'emp_doc_sponsor_id'], transaction }),
  openPrograms: (organizationId, today, transaction) =>
    TrainingProgram.findAll({
      where: { is_active: LIVE, status: { [Op.in]: ['planned', 'open'] }, end_date: { [Op.gte]: today }, [Op.or]: [{ organization_id: null }, { organization_id: organizationId ?? 0 }] },
      order: [['start_date', 'ASC']],
      transaction,
    }),
  needPage: async (filters, transaction) => {
    const and: WhereOptions[] = [{ is_active: LIVE }]
    if (filters.employeeId) and.push({ employee_id: filters.employeeId })
    if (filters.status) and.push({ status: filters.status })
    if (filters.priority) and.push({ priority: filters.priority })
    if (filters.search) and.push({ [Op.or]: [{ need_title: { [Op.like]: like(filters.search) } }, { '$employee.employee_name$': { [Op.like]: like(filters.search) } }] })
    return TrainingNeed.findAndCountAll({
      where: { [Op.and]: and },
      include: [{ ...employeeRef, as: 'employee' }, { model: TrainingProgram, as: 'program', attributes: ['id', 'title', 'start_date', 'end_date', 'status'], required: false }],
      order: [['id', 'DESC']],
      offset: (filters.page - 1) * filters.pageSize,
      limit: filters.pageSize,
      distinct: true,
      subQuery: false,
      transaction,
    })
  },
  findNeed: (id, transaction) =>
    TrainingNeed.findOne({ where: { id, is_active: LIVE }, include: [{ ...employeeRef, as: 'employee' }, { model: TrainingProgram, as: 'program', attributes: ['id', 'title', 'start_date', 'end_date', 'status'], required: false }], transaction }),
  createNeed: (values, transaction) => TrainingNeed.create(values as never, { transaction }),
  cpdPage: async (filters, transaction) => {
    const and: WhereOptions[] = [{ year: filters.year }]
    if (filters.search) and.push({ [Op.or]: [{ '$employee.employee_name$': { [Op.like]: like(filters.search) } }, { '$employee.code$': { [Op.like]: like(filters.search) } }] })
    return EmployeeCpdAllocation.findAndCountAll({
      where: { [Op.and]: and },
      include: [{ ...employeeRef, as: 'employee' }],
      order: [[{ model: Employee, as: 'employee' }, 'employee_name', 'ASC']],
      offset: (filters.page - 1) * filters.pageSize,
      limit: filters.pageSize,
      distinct: true,
      subQuery: false,
      transaction,
    })
  },
  findCpd: (id, transaction) => EmployeeCpdAllocation.findOne({ where: { id }, include: [{ ...employeeRef, as: 'employee' }], transaction }),
  findCpdOf: (employeeId, year, transaction) => EmployeeCpdAllocation.findOne({ where: { employee_id: employeeId, year }, transaction }),
  createCpd: (values, transaction) => EmployeeCpdAllocation.create(values as never, { transaction }),
  cpdParticipations: async (employeeId, year, transaction) => {
    const rows = await TrainingParticipant.findAll({
      where: { employee_id: employeeId, status: 'completed' },
      include: [{ model: TrainingProgram, as: 'program', attributes: ['id', 'title', 'start_date', 'end_date', 'calendar_year'], required: true }],
      transaction,
    })
    return rows
      .filter((r) => (r.program.calendar_year ?? new Date(r.program.start_date).getFullYear()) === year)
      .map((r) => ({ programme_id: r.program.id, title: r.program.title, start_date: r.program.start_date, end_date: r.program.end_date, hours: Number(r.cpd_hours_awarded) || 0 }))
  },
  activeEmployeeIds: async (transaction) =>
    (await Employee.findAll({ where: { is_active: 1, ...employeeOrganizationCondition() }, attributes: ['id'], raw: true, transaction })).map((r) => Number((r as unknown as { id: number }).id)),
  searchEmployees: (search, transaction) =>
    Employee.findAll({
      where: { is_active: 1, ...employeeOrganizationCondition(), [Op.or]: [{ employee_name: { [Op.like]: like(search) } }, { code: { [Op.like]: like(search) } }] },
      attributes: ['id', 'code', 'employee_name'],
      order: [['employee_name', 'ASC']],
      limit: 20,
      transaction,
    }),
  employeeForCertificate: (id, transaction) => Employee.findByPk(id, { include: [designationInclude, departmentInclude] as never[], transaction }),
  certificateLetters: (ids, transaction) =>
    ids.length ? HrGeneratedLetter.findAll({ where: { id: { [Op.in]: ids }, letter_type: 'training_certificate' }, attributes: { exclude: ['content'] }, transaction }) : Promise.resolve([]),
  participationsWithCertificate: (employeeId, transaction) =>
    TrainingParticipant.findAll({
      where: { employee_id: employeeId, certificate_letter_id: { [Op.ne]: null } },
      include: [{ model: TrainingProgram, as: 'program', attributes: ['id', 'title', 'code', 'start_date', 'end_date', 'cpd_hours'], required: true }],
      order: [['id', 'DESC']],
      transaction,
    }),
  surveyQuestionCount: (surveyId, transaction) => SurveyQuestionAssignment.count({ where: { survey_id: surveyId }, transaction }),
  feedbackParticipations: (employeeId, transaction) =>
    TrainingParticipant.findAll({
      where: { employee_id: employeeId, status: { [Op.in]: ['attended', 'completed'] } },
      include: [{ model: TrainingProgram, as: 'program', attributes: ['id', 'title', 'code', 'start_date', 'end_date', 'feedback_survey_id', 'feedback_administration_id'], where: { feedback_administration_id: { [Op.ne]: null } }, required: true }],
      order: [['id', 'DESC']],
      transaction,
    }),
  materialsOf: (programId, transaction) => TrainingMaterial.findAll({ where: { training_program_id: programId, is_active: LIVE }, order: [['id', 'ASC']], transaction }),
  findMaterial: (id, transaction) => TrainingMaterial.findOne({ where: { id, is_active: LIVE }, include: [{ model: TrainingProgram, as: 'program', attributes: ['id', 'title', 'code', 'organization_id'], required: true }], transaction }),
  createMaterial: (values, transaction) => TrainingMaterial.create(values as never, { transaction }),
  materialsForEmployee: async (employeeId, transaction) => {
    const rows = await TrainingParticipant.findAll({ where: { employee_id: employeeId, status: { [Op.ne]: 'withdrawn' } }, attributes: ['training_program_id'], raw: true, transaction })
    const programIds = rows.map((r) => Number((r as unknown as { training_program_id: number }).training_program_id))
    if (!programIds.length) return []
    return TrainingMaterial.findAll({
      where: { training_program_id: { [Op.in]: programIds }, is_active: LIVE },
      include: [{ model: TrainingProgram, as: 'program', attributes: ['id', 'title', 'code', 'start_date', 'end_date'], where: { is_active: LIVE }, required: true }],
      order: [['id', 'DESC']],
      transaction,
    })
  },
  findCertificateLetter: (id, transaction) => HrGeneratedLetter.findOne({ where: { id, letter_type: 'training_certificate' }, transaction }),
  letterTemplateOf: (templateId, transaction) => HrLetterTemplate.findOne({ where: { template_id: templateId }, transaction }),
}
