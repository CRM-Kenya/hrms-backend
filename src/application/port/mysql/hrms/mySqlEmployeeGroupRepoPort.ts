export type TGroupRow = {
  id: number
  name: string
  description: string | null
  group_type: string | null
  department_id: number | null
  department: string | null
  supervisor_id: number | null
  supervisor: string | null
  group_leader_id: number | null
  group_leader: string | null
  is_active: number
  created_at: string | null
  employee_ids: number[]
}

export type TGroupInput = {
  name: string
  description: string | null
  group_type: string | null
  department_id: number | null
  supervisor_id: number | null
  group_leader_id: number | null
  is_active?: number
}

export type TGroupMember = { id: number; code: string; employee_name: string; designation: string | null; department: string | null }

export type mySqlEmployeeGroupRepoPort<T> = {
  list: (query: { search?: string; group_type?: string; page: number; pageSize: number }, transaction: T) => Promise<{ rows: TGroupRow[]; count: number }>
  getSingle: (id: number, transaction: T) => Promise<TGroupRow | null>
  members: (id: number, transaction: T) => Promise<TGroupMember[]>
  findByName: (name: string, transaction: T, excludeId?: number) => Promise<boolean>
  create: (input: TGroupInput, memberIds: number[], userId: number | undefined, transaction: T) => Promise<number>
  edit: (id: number, input: Partial<TGroupInput>, memberIds: number[] | undefined, userId: number | undefined, transaction: T) => Promise<void>
  delete: (id: number, transaction: T) => Promise<void>
  /** Activity that uses the group (announcements, surveys ...) */
  usageCount: (id: number, transaction: T) => Promise<number>
  /** Ids of active employees among the given ids */
  activeEmployeeIds: (ids: number[], transaction: T) => Promise<number[]>
  departmentExists: (id: number, transaction: T) => Promise<boolean>
}
