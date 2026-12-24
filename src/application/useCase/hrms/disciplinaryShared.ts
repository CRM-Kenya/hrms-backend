import { Op, Transaction } from 'sequelize'
import { mySqlDisciplinarySharedDataRepository as disciplinarySharedData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlDisciplinarySharedDataRepository'

export type TPerson = { id: number; code: string; employee_name: string; designation: string | null; department: string | null }

/** Name, staff id, job role and department of several employees with one query */
export const peopleByIds = async (ids: (number | null | undefined)[], transaction?: Transaction) => {
  const unique = [...new Set(ids.filter((id): id is number => Boolean(id)))]
  const rows = unique.length
    ? await disciplinarySharedData.employee.findAll({
        where: { id: { [Op.in]: unique } },
        attributes: ['id', 'code', 'employee_name', 'emp_department_id', 'emp_designation_id'],
        include: [
          { model: disciplinarySharedData.designation, as: 'empDesignation', attributes: ['id', 'name'] },
          { model: disciplinarySharedData.department, as: 'empDepartment', attributes: ['id', 'name'] },
        ],
        transaction,
      })
    : []
  return new Map<number, TPerson>(
    rows.map((e) => [
      e.id,
      {
        id: e.id,
        code: e.code,
        employee_name: e.employee_name,
        designation: e.empDesignation?.name ?? null,
        department: e.empDepartment?.name ?? null,
      },
    ]),
  )
}

/** Values the letter placeholders of one employee stand for */
export const placeholderValues = async (employeeId: number, senderId: number, transaction: Transaction) => {
  const attributes = [
    'id',
    'code',
    'employee_name',
    'emp_department_id',
    'emp_designation_id',
    'emp_direct_supervisor_name_id',
    'emp_comm_personal_email',
    'office_id',
  ]
  const include = [
    { model: disciplinarySharedData.designation, as: 'empDesignation', attributes: ['id', 'name'] },
    { model: disciplinarySharedData.department, as: 'empDepartment', attributes: ['id', 'name'] },
    { model: disciplinarySharedData.employee, as: 'empSupervisorName', attributes: ['id', 'employee_name'] },
    { model: disciplinarySharedData.mOffices, as: 'office', attributes: ['id', 'name'] },
  ]
  const employee = await disciplinarySharedData.employee.findByPk(employeeId, { attributes, include, transaction })
  if (!employee) return null
  const sender = (await peopleByIds([senderId], transaction)).get(senderId)
  const [first = '', ...rest] = (employee.employee_name ?? '').split(' ')
  return {
    'Full Name of Employee': employee.employee_name,
    'First Name of Employee': first,
    'Last Name of Employee': rest.join(' '),
    'Employee Code': employee.code,
    'Department of Employee': employee.empDepartment?.name,
    'Designation of Employee': employee.empDesignation?.name,
    'Name of Supervisor': employee.empSupervisorName?.employee_name,
    'Alternate Email': employee.emp_comm_personal_email,
    Location: (employee.office as { name?: string } | undefined)?.name,
    'Signature of Sender': sender?.employee_name,
    'Designation of Sender': sender?.designation,
  } as Record<string, string | null | undefined>
}

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Replaces [Placeholder] markers; unknown ones are left as they are */
export const fillPlaceholders = (text: string, values: Record<string, string | null | undefined>) =>
  text.replace(/\[([A-Za-z ]+)\]/g, (match, key: string) => (key in values ? escapeHtml(values[key] || '-') : match))
