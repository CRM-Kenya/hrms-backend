import { Transaction } from 'sequelize'
import { mySqlEmployeeExtraRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeExtraRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

const EXTRA_FIELDS = [
  'facebook_url', 'twitter_url', 'linkedin_url', 'instagram_url', 'title', 'employee_tags',
  'corporate_health_benefits', 'pay_group', 'send_login_details', 'remarks', 'partner_employee_id',
]

/** The extra profile fields are columns of the CRM employees table */
export const MySqlEmployeeExtraRepository: mySqlEmployeeExtraRepoPort<Transaction> = {
  getByEmployee: (employeeId, transaction) =>
    Employee.findOne({ where: { id: employeeId }, attributes: ['id', ...EXTRA_FIELDS], transaction }),

  upsert: async (employeeId, input, transaction) => {
    await Employee.update({ ...input } as never, { where: { id: employeeId }, transaction })
  },
}
