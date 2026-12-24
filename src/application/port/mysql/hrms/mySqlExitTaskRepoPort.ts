import type { ExitRequestActivity } from '@/infrastructure/orm/sqlize/models/ExitRequestActivity'

export type TExitTaskFilter = {
  /** Every list must contain the status of the task (lists are ANDed) */
  statusIn: string[][]
  dueBefore?: string
  assigneeId?: number
  /** Employee name or staff ID of the exiting employee */
  search?: string
}
export type TExitTaskPaging = { page: number; pageSize: number }
export type TExitPersonName = { id: number; employee_name: string }

/** The clearance tasks of the running exits: the reminder job and the HR list */
export type mySqlExitTaskRepoPort<T> = {
  /** Open tasks with a due date whose exit is running and whose activity reminds */
  findTasksToRemind: (openStatuses: string[], runningRequestStatuses: string[], transaction: T) => Promise<ExitRequestActivity[]>
  /** Names of the employees, also of those the admin cannot see */
  findEmployeeNames: (ids: number[], transaction: T) => Promise<TExitPersonName[]>
  updateTask: (task: ExitRequestActivity, patch: Record<string, unknown>, transaction: T) => Promise<void>
  /** The tasks of the exits that are not closed, with the exit, the employee and the activity */
  listTasks: (filter: TExitTaskFilter, closedRequestStatuses: string[], paging: TExitTaskPaging, transaction: T) => Promise<{ count: number; rows: ExitRequestActivity[] }>
  countTasks: (filter: { statusIn?: string[]; dueBefore?: string }, closedRequestStatuses: string[], transaction: T) => Promise<number>
  findTask: (id: number, transaction: T) => Promise<ExitRequestActivity | null>
  employeeExists: (id: number, transaction: T) => Promise<boolean>
}
