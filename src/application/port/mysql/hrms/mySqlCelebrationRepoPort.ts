export type TCelebrant = { id: number; name: string; supervisor_id: number | null; department_id: number | null; join_date: string | null }

export type mySqlCelebrationRepoPort<T> = {
  /** Active employees born on this month and day */
  findBirthdays: (month: number, day: number, transaction: T) => Promise<TCelebrant[]>
  /** Active employees who joined on this month and day, before the given year */
  findAnniversaries: (month: number, day: number, beforeYear: number, transaction: T) => Promise<TCelebrant[]>
  /** Whether this event was already notified for the employee since the given time (a job run twice in a day must not repeat) */
  wasNotifiedSince: (eventKey: string, employeeId: number, since: Date, transaction: T) => Promise<boolean>
}
