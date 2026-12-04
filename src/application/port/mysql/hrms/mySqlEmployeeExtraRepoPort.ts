import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

export type TEmployeeExtraInput = Partial<
  Pick<
    Employee,
    | 'facebook_url'
    | 'twitter_url'
    | 'linkedin_url'
    | 'instagram_url'
    | 'title'
    | 'employee_tags'
    | 'corporate_health_benefits'
    | 'pay_group'
    | 'send_login_details'
    | 'remarks'
    | 'partner_employee_id'
  >
> & { updated_by?: number }

export type mySqlEmployeeExtraRepoPort<T> = {
  getByEmployee: (employeeId: number, transaction: T) => Promise<Employee | null>
  upsert: (employeeId: number, input: TEmployeeExtraInput, transaction: T) => Promise<void>
}
