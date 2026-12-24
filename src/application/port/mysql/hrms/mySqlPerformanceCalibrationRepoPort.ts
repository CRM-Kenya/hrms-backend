import type { PfAppraisal } from '@/infrastructure/orm/sqlize/models/PfAppraisal'
import type { PfCycle } from '@/infrastructure/orm/sqlize/models/PfCycle'
import type { PfReview } from '@/infrastructure/orm/sqlize/models/PfReview'

/** B302: reading and saving the appraisals that are calibrated, attested and closed */
export type TMySqlPerformanceCalibrationRepoPort<T> = {
  findAppraisalById: (id: number, transaction?: T) => Promise<PfAppraisal | null>
  findCompletedAppraisals: (cycleId: number, transaction?: T) => Promise<PfAppraisal[]>
  findCycleById: (id: number, transaction?: T) => Promise<PfCycle | null>
  /** the review (My Reviews) that holds the final score of a completed appraisal */
  findCompletedReview: (cycleId: number, employeeId: number, transaction: T) => Promise<PfReview | null>
  /** HRMS admins of an organization (every HRMS admin when there is no organization) */
  findAdminIds: (organizationId: number | null, transaction: T) => Promise<number[]>
  saveAppraisal: (appraisal: PfAppraisal, transaction: T) => Promise<void>
  saveReview: (review: PfReview, transaction: T) => Promise<void>
}
