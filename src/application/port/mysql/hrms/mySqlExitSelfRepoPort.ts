import type { AssignHrAttachment } from '@/infrastructure/orm/sqlize/models/AssignHrAttachment'
import type { ExitRequest } from '@/infrastructure/orm/sqlize/models/ExitRequest'
import type { ExitRequestActivity } from '@/infrastructure/orm/sqlize/models/ExitRequestActivity'

/** The employee's own exit (Self Service): applications, resignation letter and the clearance tasks assigned to them */
export type mySqlExitSelfRepoPort<T> = {
  /** The exit applications the employee started themselves, with the mode and the reasons, newest first */
  findMyApplications: (employeeId: number, transaction: T) => Promise<ExitRequest[]>
  findMyApplication: (id: number, employeeId: number, transaction: T) => Promise<ExitRequest | null>
  /** The attached letters of the requests, newest first */
  findAttachments: (entityType: string, entityIds: number[], purpose: string, transaction: T) => Promise<AssignHrAttachment[]>
  createAttachment: (data: Record<string, unknown>, transaction: T) => Promise<void>
  /** The tasks assigned to the employee on exits that are not closed, with the exit and the activity */
  findMyTasks: (assigneeId: number, closedRequestStatuses: string[], transaction: T) => Promise<ExitRequestActivity[]>
  findMyTask: (id: number, assigneeId: number, transaction: T) => Promise<ExitRequestActivity | null>
  /** The activities a given activity waits for */
  findDependencyIds: (activityId: number, transaction: T) => Promise<number[]>
  /** How many of the tasks of the activities in the exit are still not finished */
  countUnfinishedTasks: (exitRequestId: number, activityIds: number[], finishedStatuses: string[], transaction: T) => Promise<number>
}
