import { Op } from 'sequelize'
import { Literal } from 'sequelize/types/utils'

export type RawSecrets<T> = Record<keyof T, string | undefined>

export type HttpSuccessResponse = {
  code: number
  message?: string
  data?: unknown
}

export type HttpErrorResponse = {
  status: number
  title?: string
  details?: string
}

export type SearchParams = {
  [key: string]: string
}

export type SortOrder = 'ASC' | 'DESC'

export type TSort = [string, SortOrder][]

export type TWhereCondition = {
  [key: string]:
  | string
  | number
  | { [Op.like]: string }
  | { [Op.between]: (string | number)[] }
  | { [Op.eq]: string | number | (string | number)[] }
  | { [Op.in]: (string | number)[] | Literal }
  | { [Op.or]: { [Op.eq]: null } | { [Op.ne]: null } }
}
export type TWhereClause = {
  [Op.and]: TWhereCondition[]
}
export type TModelsArray = { new(): any }

export type TModuleIncluded<T extends TModelsArray> = {
  model: T
  attributes: string[]
  as?: any
  where?: any
}[]

export type TModuleIncludedWithNested<T extends TModelsArray> = {
  model: T
  attributes: string[]
  as?: any
  where?: any
  required?: boolean
  order?: TSort
  limit?: number
  include?: {
    model: TModelsArray
    attributes: string[] | { include?: string[]; exclude?: string[] }
    as?: string
    where?: any
    required?: boolean
    include?: {
      model: TModelsArray
      attributes: string[] | { include?: string[]; exclude?: string[] }
      as?: string
      where?: any
      required?: boolean
      include?: any
    }[]
  }[]
}[]

export type TModuleIncludedWithExcluded<T extends TModelsArray> = {
  model: T
  attributes:
  | string[]
  | {
    include?: string[]
    exclude?: string[]
  }
  as?: any
  where?: any
  required?: boolean
  separate?: boolean
  include?: {
    model: TModelsArray
    attributes?: string[] | { include?: string[]; exclude?: string[] }
    as?: string
    where?: any
    include?: {
      model: TModelsArray
      attributes: string[] | { include?: string[]; exclude?: string[] }
      as?: string
      where?: any
    }[]
  }[]
}[]

export type SalaryDetail = {
  amount: number
  currency_id: number
  allowance_id: number
}

export type EmployeeDependentDetail = {
  dependent_name: string
  dep_dob?: string
  dep_relation?: string
  dep_gender?: 'male' | 'female'
  dep_nationality_id?: number
}

export type EmployeeLogin = {
  employee_id: number
  email: string
  code: string
  password: string
  is_active: number
}

export type TSalesLead = {
  lead_status_id: number | null
  totalBudget: number
  totalEntries: number
  salesLeadStatus: TSalesLeadStatus | null
}

export type TSalesLeadStatus = {
  name: string
}

export type GroupReportResult = {
  cust_group_id: number
  salesLeadCount: number
  jobEstimationCount: number
  proposalCount: number
  projectCount: number
  customerCount: number
  invoiceCount: number
  totalRemAmount: number
  totalPaidAmount: number
  totalBudget: number
}

export interface ServiceLineRevenue {
  service_line_id: number
  service_line_name: string
  chargeable_hours: string // because SEC_TO_TIME returns string like "120:00:00"
  actual_cost: number
  revenue: number
}

