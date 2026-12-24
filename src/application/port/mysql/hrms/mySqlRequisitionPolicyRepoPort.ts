import { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import { HrExpensePolicyDetail } from '@/infrastructure/orm/sqlize/models/HrExpensePolicyDetail'
import { HrServicePolicyDetail } from '@/infrastructure/orm/sqlize/models/HrServicePolicyDetail'

export type TRequisitionPolicyType = 'expense' | 'overtime' | 'service'

/** hr_policies columns written by the requisition policy forms */
export type TRequisitionPolicyHeader = Pick<
  HrPolicy,
  | 'policy_type'
  | 'title'
  | 'description'
  | 'employee_category'
  | 'approval_workflow_id'
  | 'is_visible_to_all'
  | 'require_proof'
  | 'is_splittable'
  | 'is_accrued'
  | 'is_prorated'
  | 'apply_all_paygrades'
  | 'apply_all_departments'
  | 'is_active'
> & { organization_id?: number | null }

export type TRequisitionPolicyChildren = {
  paygrades: {
    designation_id: number
    amount: number | null
    min_amount: number | null
    max_amount: number | null
  }[]
  department_ids: number[]
  currency_ids: number[]
  metadata: { meta_key: string; meta_value: string | null }[]
  custom_fields: {
    label: string
    field_type: string
    options: string[] | null
    is_required: number
  }[]
  expense: Partial<Omit<HrExpensePolicyDetail, 'policy_id'>> | null
  service: Partial<Omit<HrServicePolicyDetail, 'policy_id'>> | null
}

export type TRequisitionLookupReference =
  | 'paygrade'
  | 'department'
  | 'currency'
  | 'workflow'

/** employee fields that decide which policies are available */
export type TPolicyAudience = {
  designation_id: number | null
  department_id: number | null
  employment_status: 'confirmed' | 'unconfirmed' | null
  organization_id?: number | null
}

export type mySqlRequisitionPolicyRepoPort<T> = {
  list: (
    params: {
      policy_type: TRequisitionPolicyType
      page: number
      pageSize: number
      search?: string
      is_active?: number
    },
    transaction: T,
  ) => Promise<{ rows: HrPolicy[]; count: number }>
  /** header with paygrades, departments, currencies, metadata, custom fields, type details and workflow */
  getSingle: (id: number, transaction: T) => Promise<HrPolicy | null>
  findByTitle: (
    policyType: TRequisitionPolicyType,
    title: string,
    transaction: T,
    excludeId?: number,
  ) => Promise<HrPolicy | null>
  create: (
    header: TRequisitionPolicyHeader,
    userId: number | undefined,
    transaction: T,
  ) => Promise<HrPolicy>
  edit: (
    id: number,
    header: TRequisitionPolicyHeader,
    userId: number | undefined,
    transaction: T,
  ) => Promise<void>
  setCode: (id: number, code: string, transaction: T) => Promise<void>
  /** replaces every child row of the policy */
  saveChildren: (
    policyId: number,
    children: TRequisitionPolicyChildren,
    userId: number | undefined,
    transaction: T,
  ) => Promise<void>
  findExistingIds: (
    reference: TRequisitionLookupReference,
    ids: number[],
    transaction: T,
  ) => Promise<number[]>
  countRequests: (id: number, transaction: T) => Promise<number>
  deactivate: (
    id: number,
    userId: number | undefined,
    transaction: T,
  ) => Promise<void>
  delete: (id: number, transaction: T) => Promise<void>
  lookups: (transaction: T) => Promise<{
    paygrades: { id: number; name: string }[]
    departments: { id: number; name: string }[]
    currencies: {
      id: number
      currency_code: string
      currency_name: string
      symbol: string
    }[]
    workflows: { id: number; name: string }[]
  }>
  /** active policies of a type that the audience can raise */
  listAvailable: (
    policyType: TRequisitionPolicyType,
    audience: TPolicyAudience,
    transaction: T,
  ) => Promise<HrPolicy[]>
}
