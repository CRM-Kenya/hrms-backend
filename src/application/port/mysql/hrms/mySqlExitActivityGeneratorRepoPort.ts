import type { ExitActivity } from '@/infrastructure/orm/sqlize/models/ExitActivity'

export type TExitTaskRow = { exit_request_id: number; exit_activity_id: number; assignee_id: number | null; due_date: string; status: 'not_started'; created_by: number }

/** The clearance tasks of an approved exit */
export type mySqlExitActivityGeneratorRepoPort<T> = {
  countTasksOfRequest: (exitRequestId: number, transaction: T) => Promise<number>
  /** Ids of the activities linked to the exit mode */
  findActivityIdsOfMode: (exitModeId: number, transaction: T) => Promise<number[]>
  findActiveActivities: (ids: number[], transaction: T) => Promise<ExitActivity[]>
  createTasks: (rows: TExitTaskRow[], transaction: T) => Promise<void>
}
