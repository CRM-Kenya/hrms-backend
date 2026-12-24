import { Op, Transaction } from 'sequelize'
import { mySqlExitRecordRepoPort } from '@/application/port/mysql/hrms/mySqlExitRecordRepoPort'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { ExitRequest } from '@/infrastructure/orm/sqlize/models/ExitRequest'
import { ExitRequestChangeLog } from '@/infrastructure/orm/sqlize/models/ExitRequestChangeLog'
import { HrExitPolicyDetail } from '@/infrastructure/orm/sqlize/models/HrExitPolicyDetail'
import { HrGeneratedLetter } from '@/infrastructure/orm/sqlize/models/HrGeneratedLetter'
import { HrLetterTemplate } from '@/infrastructure/orm/sqlize/models/HrLetterTemplate'
import { MSeparationMaster } from '@/infrastructure/orm/sqlize/models/MSeparationMaster'
import { Template } from '@/infrastructure/orm/sqlize/models/Template'

const designationInclude = { model: Designation, as: 'empDesignation', attributes: ['id', 'name'] }
const employeeInclude = [
  designationInclude,
  { model: Department, as: 'empDepartment', attributes: ['id', 'name'] },
  { model: Employee, as: 'empSupervisorName', attributes: ['id', 'employee_name'] },
]
const EMPLOYEE_ATTRIBUTES = [
  'id',
  'code',
  'employee_name',
  'emp_department_id',
  'emp_designation_id',
  'emp_direct_supervisor_name_id',
  'emp_join_date',
  'emp_comm_business_email',
  'emp_comm_personal_email',
  'is_active',
  'final_settlement_date',
  'separation_master_id',
]

export const MySqlExitRecordRepository: mySqlExitRecordRepoPort<Transaction> = {
  findEmployee: (id, transaction) => Employee.findByPk(id, { attributes: EMPLOYEE_ATTRIBUTES, include: employeeInclude, transaction }),

  findEmployeeByCode: (code, transaction) => Employee.findOne({ where: { code }, transaction }),

  findEmployeeNames: (ids, transaction) =>
    ids.length ? Employee.findAll({ where: { id: { [Op.in]: ids } }, attributes: ['id', 'employee_name'], transaction }) : Promise.resolve([]),

  reinstateEmployee: async (employeeId, actorId, transaction) => {
    await Employee.update({ is_active: 1, separation_master_id: null, final_settlement_date: null, updated_by: actorId } as never, { where: { id: employeeId }, transaction })
  },

  findCertificateTemplate: (templateId, certificateType, transaction) =>
    HrLetterTemplate.findOne({
      where: { template_id: templateId, letter_type: certificateType, is_active: 1 },
      include: [
        { model: Template, as: 'template' },
        { model: Employee, as: 'signatory_employee', attributes: ['id', 'employee_name'], include: [designationInclude] },
      ],
      transaction,
    }),

  listCertificateTemplates: (certificateType, page, transaction) =>
    HrLetterTemplate.findAndCountAll({
      where: { letter_type: certificateType, is_active: 1 },
      include: [{ model: Template, as: 'template', required: true, ...(page.search ? { where: { name: { [Op.like]: `%${page.search}%` } } } : {}) }],
      order: [['id', 'DESC']],
      distinct: true,
      offset: page.offset,
      limit: page.limit,
      transaction,
    }),

  createTemplate: (data, transaction) => Template.create(data as never, { transaction }),

  createLetterTemplate: (data, transaction) => HrLetterTemplate.create(data as never, { transaction }),

  listCertificates: (certificateType, page, transaction) =>
    HrGeneratedLetter.findAndCountAll({
      where: { letter_type: certificateType, ...(page.status ? { status: page.status } : {}) },
      include: [
        {
          model: Employee,
          as: 'employee',
          attributes: EMPLOYEE_ATTRIBUTES,
          include: employeeInclude,
          required: true,
          ...(page.search ? { where: { employee_name: { [Op.like]: `%${page.search}%` } } } : {}),
        },
        { model: Template, as: 'template', attributes: ['id', 'name'] },
      ],
      order: [['id', 'DESC']],
      distinct: true,
      offset: page.offset,
      limit: page.limit,
      transaction,
    }),

  findCertificate: (id, certificateType, transaction) => HrGeneratedLetter.findOne({ where: { id, letter_type: certificateType }, transaction }),

  createCertificate: (data, transaction) => HrGeneratedLetter.create(data as never, { transaction }),

  linkCertificateToExitedRequests: async (employeeId, letterId, transaction) => {
    await ExitRequest.update({ certificate_letter_id: letterId }, { where: { employee_id: employeeId, status: 'exited' }, transaction })
  },

  linkCertificateToRequest: async (requestId, letterId, transaction) => {
    await ExitRequest.update({ certificate_letter_id: letterId }, { where: { id: requestId }, transaction })
  },

  findPolicyCertificateDetail: (policyId, transaction) =>
    HrExitPolicyDetail.findOne({ where: { policy_id: policyId }, attributes: ['send_certificate_of_service', 'certificate_template_id'], transaction }),

  findLastExit: (employeeId, transaction) => ExitRequest.findOne({ where: { employee_id: employeeId, status: 'exited' }, order: [['id', 'DESC']], transaction }),

  findActiveExitMode: (id, transaction) => MSeparationMaster.findOne({ where: { id, is_active: 1 }, transaction }),

  findExitMode: (id, transaction) => MSeparationMaster.findByPk(id, { transaction }),

  listExitModes: (transaction) => MSeparationMaster.findAll({ transaction }),

  createChangeLog: (data, transaction) => ExitRequestChangeLog.create(data as never, { transaction }),

  listReinstated: (page, transaction) =>
    ExitRequest.findAndCountAll({
      where: { status: 'reinstated' },
      include: [
        {
          model: Employee,
          as: 'employee',
          attributes: EMPLOYEE_ATTRIBUTES,
          include: employeeInclude,
          required: true,
          ...(page.search ? { where: { employee_name: { [Op.like]: `%${page.search}%` } } } : {}),
        },
        { model: MSeparationMaster, as: 'exit_mode', attributes: ['id', 'name'] },
        { model: ExitRequestChangeLog, as: 'exit_request_change_logs', required: false, where: { change_type: 'reinstatement' } },
      ],
      order: [['id', 'DESC']],
      distinct: true,
      offset: page.offset,
      limit: page.limit,
      transaction,
    }),

  countOpenExitRequests: (employeeId, transaction) => ExitRequest.count({ where: { employee_id: employeeId, status: { [Op.in]: ['pending', 'approved', 'ongoing'] } }, transaction }),

  createExitRequest: (data, transaction) => ExitRequest.create(data as never, { transaction }),
}
