import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { TrainingParticipant } from '@/infrastructure/orm/sqlize/models/TrainingParticipant'
import type { EmployeeCpdAllocation } from '@/infrastructure/orm/sqlize/models/EmployeeCpdAllocation'
import type { HrGeneratedLetter } from '@/infrastructure/orm/sqlize/models/HrGeneratedLetter'
import type { HrLetterTemplate } from '@/infrastructure/orm/sqlize/models/HrLetterTemplate'
import type { TrainingMaterial } from '@/infrastructure/orm/sqlize/models/TrainingMaterial'
import type { TrainingNeed } from '@/infrastructure/orm/sqlize/models/TrainingNeed'
import type { TrainingProgram } from '@/infrastructure/orm/sqlize/models/TrainingProgram'
import type { TrainingRequest } from '@/infrastructure/orm/sqlize/models/TrainingRequest'

export type TTrainingFilters = { page: number; pageSize: number; search?: string; status?: string; calendar_year?: number; from?: string; to?: string; category?: string }
export type TTrainingRequestFilters = { page: number; pageSize: number; search?: string; status?: string; employeeId?: number }
export type TTrainingNeedFilters = { page: number; pageSize: number; search?: string; status?: string; priority?: string; employeeId?: number }
export type TCpdFilters = { page: number; pageSize: number; search?: string; year: number }
export type TCpdParticipation = { programme_id: number; title: string; start_date: string; end_date: string; hours: number }
export type TTrainingStatusTotal = { status: string; n: number }

/** B301 Training Management: the annual calendar (programmes) and who attends */
export type mySqlTrainingRepoPort<T> = {
  programPage: (filters: TTrainingFilters, transaction: T) => Promise<{ rows: TrainingProgram[]; count: number }>
  findProgram: (id: number, transaction: T) => Promise<TrainingProgram | null>
  findProgramByTitle: (title: string, calendarYear: number | null, exceptId: number | null, transaction: T) => Promise<TrainingProgram | null>
  createProgram: (values: Partial<TrainingProgram>, transaction: T) => Promise<TrainingProgram>
  statusTotals: (transaction: T) => Promise<TTrainingStatusTotal[]>
  /** number of live (not withdrawn) participants per programme */
  participantCounts: (programIds: number[], transaction: T) => Promise<Map<number, number>>
  participantsOf: (programId: number, transaction: T) => Promise<TrainingParticipant[]>
  findParticipant: (id: number, transaction: T) => Promise<TrainingParticipant | null>
  /** employees of the given ids inside the signed-in admin's organizations */
  employeesInScope: (ids: number[], transaction: T) => Promise<Employee[]>
  participantEmployeeIds: (programId: number, employeeIds: number[], transaction: T) => Promise<number[]>
  createParticipants: (rows: Partial<TrainingParticipant>[], transaction: T) => Promise<void>
  createRequest: (values: Partial<TrainingRequest>, transaction: T) => Promise<TrainingRequest>
  findRequest: (id: number, transaction: T) => Promise<TrainingRequest | null>
  requestPage: (filters: TTrainingRequestFilters, transaction: T) => Promise<{ rows: TrainingRequest[]; count: number }>
  /** a request of the employee for the programme that is waiting or approved */
  hasLiveRequest: (employeeId: number, programId: number, transaction: T) => Promise<boolean>
  /** the employee with the organization they belong to */
  findEmployee: (id: number, transaction: T) => Promise<Employee | null>
  /** planned or open programmes that have not ended, shared or of the organization */
  openPrograms: (organizationId: number | null, today: string, transaction: T) => Promise<TrainingProgram[]>
  needPage: (filters: TTrainingNeedFilters, transaction: T) => Promise<{ rows: TrainingNeed[]; count: number }>
  findNeed: (id: number, transaction: T) => Promise<TrainingNeed | null>
  createNeed: (values: Partial<TrainingNeed>, transaction: T) => Promise<TrainingNeed>
  cpdPage: (filters: TCpdFilters, transaction: T) => Promise<{ rows: EmployeeCpdAllocation[]; count: number }>
  findCpd: (id: number, transaction: T) => Promise<EmployeeCpdAllocation | null>
  findCpdOf: (employeeId: number, year: number, transaction: T) => Promise<EmployeeCpdAllocation | null>
  createCpd: (values: Partial<EmployeeCpdAllocation>, transaction: T) => Promise<EmployeeCpdAllocation>
  /** the completed trainings of the employee in the calendar year, with the CPD hours each gave */
  cpdParticipations: (employeeId: number, year: number, transaction: T) => Promise<TCpdParticipation[]>
  /** ids of the active employees of the admin's organizations */
  activeEmployeeIds: (transaction: T) => Promise<number[]>
  /** employees (active) to pick for a nomination, by name or code */
  searchEmployees: (search: string, transaction: T) => Promise<Employee[]>
  /** the employee with the designation and department a certificate prints */
  employeeForCertificate: (id: number, transaction: T) => Promise<Employee | null>
  /** the generated letters (certificates) of the given ids */
  certificateLetters: (ids: number[], transaction: T) => Promise<HrGeneratedLetter[]>
  /** the participations of an employee that have a certificate, with the programme */
  participationsWithCertificate: (employeeId: number, transaction: T) => Promise<TrainingParticipant[]>
  findCertificateLetter: (id: number, transaction: T) => Promise<HrGeneratedLetter | null>
  /** number of questions in a survey (a feedback form without questions cannot be sent) */
  surveyQuestionCount: (surveyId: number, transaction: T) => Promise<number>
  /** the programmes an employee attended that sent a feedback form */
  feedbackParticipations: (employeeId: number, transaction: T) => Promise<TrainingParticipant[]>
  materialsOf: (programId: number, transaction: T) => Promise<TrainingMaterial[]>
  findMaterial: (id: number, transaction: T) => Promise<TrainingMaterial | null>
  createMaterial: (values: Partial<TrainingMaterial>, transaction: T) => Promise<TrainingMaterial>
  /** the materials of the programmes an employee takes part in (not withdrawn), with the programme */
  materialsForEmployee: (employeeId: number, transaction: T) => Promise<TrainingMaterial[]>
  letterTemplateOf: (templateId: number, transaction: T) => Promise<HrLetterTemplate | null>
}
