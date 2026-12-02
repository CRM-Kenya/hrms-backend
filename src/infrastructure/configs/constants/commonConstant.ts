export const dateFormatDMY: string = 'DD-MM-YYYY'
export const dateFormatDMYThmsSSSZ: string = 'DD-MM-YYYYTHH:mm:ss.SSSZ'
export const mysqlDateFormat: string = 'YYYY-MM-DD'
export const mysqlTimeFormat: string = 'HH:mm:ss'
export const timePattern = /^([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/
export const removedColumnsFromList: string[] = [
  'created_by',
  'created_at',
  'updated_at',
  'updated_by',
]

export const IDLE_THRESHOLD = 365 * 24 * 60 * 60 * 1000 //365 Days in milliseconds
export const JWT_SECRET_KEY = 'fortiuskey'

export interface PercentRule {
  minStatusLimit?: number
  exactMatches: Record<number, number>
}

export const SERVICE_LINE_PERCENT_RULES: Record<number, PercentRule> = {
  1: {
    // Assurance (Audit)
    minStatusLimit: 19,
    exactMatches: {
      19: 2, // Pre-audit completed
      20: 10, // Planning completed
      21: 15, // Planning manager review
      22: 20, // Planning partner review
      23: 50, // File compiled / Field Work in progress
      24: 60, // Incharge review / Field Work Completed
      7: 70, // Manager review
      8: 90, // Partner review
      25: 93, // Concluding
      26: 95, // Sent for printing
      12: 100, // Archived / LEAP File Archived
    },
  },
  5: {
    // Taxation (TAX)
    minStatusLimit: 19,
    exactMatches: {
      17: 25, // Field Work In Progress
      7: 50, // Manager Review
      18: 75, // Partner Review / Draft Sent
      10: 90, // Final Report Sent
      12: 100, // Archived / LEAP File Archived
    },
  },
  2: {
    // Advisory
    minStatusLimit: 19,
    exactMatches: {
      17: 25, // Field Work In Progress
      7: 50, // Manager Review
      18: 75, // Partner Review / Draft Sent
      10: 90, // Final Report Sent
      12: 100, // Archived / LEAP File Archived
    },
  },
  3: {
    // Business Process Solutions (BPS)
    minStatusLimit: 5,
    exactMatches: {
      13: 25, // Accounting and reconciliation in progress
      14: 50, // Compliance - in progress
      15: 75, // Review - Accounting, Checklist and Engagement Tool
      10: 90, // Final Reports Sent
      16: 100, // Month closed
    },
  },
  4: {
    // Company Secretary (HRS)
    minStatusLimit: 17,
    exactMatches: {
      17: 25, // Field Work In Progress
      7: 50, // Manager Review
      18: 75, // Partner Review / Draft Sent
      10: 90, // Final Report Sent
      12: 100, // Archived / LEAP File Archived
    },
  },
}

