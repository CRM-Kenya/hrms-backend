import * as cron from 'node-cron'
import { logger } from '@/infrastructure/helpers/logger'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { leaveAccrualRolloverUseCase, leaveScheduledNotificationsUseCase } from '@/application/useCase/leaveRequestUseCase'
import { leaveDeps } from '@/interface/controller/hrms/leaveDeps'
import { processDueExitsUseCase } from '@/application/useCase/hrms/exitRequestUseCase'
import { companyDocumentRemindersUseCase } from '@/application/useCase/hrms/companyDocumentReminderUseCase'
import { MySqlCompanyDocumentReminderRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlCompanyDocumentReminderRepository'
import { exitActivityRemindersUseCase } from '@/application/useCase/hrms/exitReminderUseCase'
import { exitDeps } from '@/interface/controller/hrms/exitRequestController'
import { approvalRemindersUseCase } from '@/application/useCase/hrms/approvalReminderUseCase'
import { MySqlApprovalRequestRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlApprovalRequestRepository'
import { MySqlHrNotificationRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlHrNotificationRepository'
import dayjs from 'dayjs'
import { runExpiryRemindersUseCase } from '@/application/useCase/hrms/expiryReminderMailUseCase'
import { MySqlExpiryReminderMailRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlExpiryReminderMailRepository'
import { sendReminderMail } from '@/application/utils/common/expiryReminderMailer'
import { getKenyaTime } from '@/application/utils/common/date'
import { reportSchedulesRunUseCase } from '@/application/useCase/hrms/reportScheduleRunUseCase'
import { MySqlReportScheduleRunRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlReportScheduleRunRepository'
import { sendReportMail } from '@/application/utils/common/expiryReminderMailer'
import { celebrationNotificationsUseCase } from '@/application/useCase/hrms/celebrationNotificationUseCase'
import { MySqlCelebrationRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlCelebrationRepository'

/**
 * HRMS cron job scheduler (times use `Africa/Nairobi` — Kenya, EAT).
 * - HRMS leave notifications (commencement, resumption, approval reminders): every hour.
 * - HRMS scheduled exits whose last day of work has passed: daily 00:30.
 */
export class CronJobScheduler {
  private static instance: CronJobScheduler
  private scheduledJobs: Map<string, cron.ScheduledTask> = new Map()

  private constructor() { }

  public static getInstance(): CronJobScheduler {
    if (!CronJobScheduler.instance) {
      CronJobScheduler.instance = new CronJobScheduler()
    }
    return CronJobScheduler.instance
  }

  /**
   * Start all cron jobs
   */
  public startAllJobs(): void {
    logger.info('Starting HRMS cron job scheduler...')
    // DISABLE_HRMS_CRON=1 switches every job off (use it for test servers that share the real database)
    if (process.env['DISABLE_HRMS_CRON'] === '1') {
      logger.info('HRMS cron jobs are disabled (DISABLE_HRMS_CRON=1)')
      return
    }
    this.scheduleLeaveNotifications()
    this.scheduleLeaveAccrualRollover()
    this.scheduleApprovalReminders()
    // still switched off: uncomment to enable
    // this.scheduleDueExits()
    // this.scheduleExitActivityReminders()
    // this.scheduleExpiryReminders()
    // this.scheduleCompanyDocumentReminders()
    // this.scheduleReportSchedules()
    // this.scheduleCelebrationNotifications()
    logger.info('HRMS cron jobs: leave notifications, leave accrual / rollover and approval reminders are on')
  }

  /**
   * Stop all cron jobs
   */
  public stopAllJobs(): void {
    logger.info('Stopping all cron jobs...')
    this.scheduledJobs.forEach((job, name) => {
      job.stop()
      logger.info(`Stopped cron job: ${name}`)
    })
    this.scheduledJobs.clear()
    logger.info('All cron jobs stopped')
  }

  /** B311 birthday and work-anniversary notifications: every day at 07:00, Kenya time. */
  private scheduleCelebrationNotifications(): void {
    const jobName = 'hrms-celebration-notifications'
    this.scheduledJobs.get(jobName)?.stop()
    this.scheduledJobs.delete(jobName)
    const job = cron.schedule(
      '0 7 * * *',
      async () => {
        try {
          const result = await MySQLCommonRepository.wrapInWorkUnitCtx((transaction) =>
            celebrationNotificationsUseCase({ celebrationRepo: MySqlCelebrationRepository, notificationRepo: MySqlHrNotificationRepository, approvalRepo: MySqlApprovalRequestRepository }, transaction, new Date(getKenyaTime())),
          )
          logger.info(`HRMS celebration job: ${result.birthdays} birthday(s), ${result.anniversaries} anniversary(ies)`)
        } catch (error) {
          logger.error('Error in HRMS celebration notifications cron job:', error)
        }
      },
      { timezone: 'Africa/Nairobi' },
    )
    this.scheduledJobs.set(jobName, job)
    logger.info('Scheduled HRMS birthday and anniversary notifications: daily 07:00 (Africa/Nairobi)')
  }

  /** B107 leave balances (accrual, proration, rollover): every day at 01:00, Kenya time. */
  private scheduleLeaveAccrualRollover(): void {
    const jobName = 'hrms-leave-accrual-rollover'
    this.scheduledJobs.get(jobName)?.stop()
    this.scheduledJobs.delete(jobName)
    const job = cron.schedule(
      '0 1 * * *',
      async () => {
        try {
          const result = await MySQLCommonRepository.wrapInWorkUnitCtx((transaction) => leaveAccrualRolloverUseCase(leaveDeps, transaction, new Date(getKenyaTime())))
          logger.info(`HRMS leave accrual job: ${result.balances} balance(s) of ${result.employees} employee(s) for ${result.year}`)
        } catch (error) {
          logger.error('Error in HRMS leave accrual cron job:', error)
        }
      },
      { timezone: 'Africa/Nairobi' },
    )
    this.scheduledJobs.set(jobName, job)
    logger.info('Scheduled HRMS leave accrual / rollover: daily 01:00 (Africa/Nairobi)')
  }

  /** B104 approval reminders of every module except leave (leave has its own in the hourly job): every hour. */
  private scheduleApprovalReminders(): void {
    const jobName = 'hrms-approval-reminders'
    this.scheduledJobs.get(jobName)?.stop()
    this.scheduledJobs.delete(jobName)
    const job = cron.schedule(
      '5 * * * *',
      async () => {
        try {
          const result = await MySQLCommonRepository.wrapInWorkUnitCtx((transaction) =>
            approvalRemindersUseCase({ approvalRepo: MySqlApprovalRequestRepository, notificationRepo: MySqlHrNotificationRepository }, transaction, new Date(getKenyaTime())),
          )
          if (result.due) logger.info(`HRMS approval reminders job: ${result.sent} reminder(s) sent`)
        } catch (error) {
          logger.error('Error in HRMS approval reminders cron job:', error)
        }
      },
      { timezone: 'Africa/Nairobi' },
    )
    this.scheduledJobs.set(jobName, job)
    logger.info('Scheduled HRMS approval reminders: every hour at minute 5 (Africa/Nairobi)')
  }

  /** B310 scheduled reports: every 15 minutes (a schedule has its own run time; each runs once a day at most). Switched off for now. */
  private scheduleReportSchedules(): void {
    const jobName = 'hrms-report-schedules'
    this.scheduledJobs.get(jobName)?.stop()
    this.scheduledJobs.delete(jobName)
    const job = cron.schedule(
      '*/15 * * * *',
      async () => {
        try {
          // the Nairobi wall clock, which is what a schedule's run time means
          const now = dayjs(getKenyaTime())
          const result = await MySQLCommonRepository.wrapInWorkUnitCtx((transaction) =>
            reportSchedulesRunUseCase({ scheduleRepo: MySqlReportScheduleRunRepository, notificationRepo: MySqlHrNotificationRepository, sendMail: sendReportMail }, transaction, now),
          )
          if (result.due) logger.info(`HRMS report schedules job: ${result.sent} sent, ${result.failed} failed`)
        } catch (error) {
          logger.error('Error in HRMS report schedules cron job:', error)
        }
      },
      { timezone: 'Africa/Nairobi' },
    )
    this.scheduledJobs.set(jobName, job)
    logger.info('Scheduled HRMS report schedules: every 15 minutes (Africa/Nairobi)')
  }

  /** B308 company document reminders (review dates, acknowledgements): every day at 08:30, Kenya time. Switched off for now. */
  private scheduleCompanyDocumentReminders(): void {
    const jobName = 'hrms-company-document-reminders'
    this.scheduledJobs.get(jobName)?.stop()
    this.scheduledJobs.delete(jobName)
    const job = cron.schedule(
      '30 8 * * *',
      async () => {
        try {
          const result = await MySQLCommonRepository.wrapInWorkUnitCtx((transaction) =>
            companyDocumentRemindersUseCase({ reminderRepo: MySqlCompanyDocumentReminderRepository, notificationRepo: MySqlHrNotificationRepository }, transaction),
          )
          logger.info(`HRMS company document reminders job: ${result.review_reminders} review, ${result.acknowledgement_reminders} acknowledgement reminder(s)`)
        } catch (error) {
          logger.error('Error in HRMS company document reminders cron job:', error)
        }
      },
      { timezone: 'Africa/Nairobi' },
    )
    this.scheduledJobs.set(jobName, job)
    logger.info('Scheduled HRMS company document reminders: daily 08:30 (Africa/Nairobi)')
  }

  /** B206 exit clearance task reminders and escalation: every day at 08:00, Kenya time. */
  private scheduleExitActivityReminders(): void {
    const jobName = 'hrms-exit-activity-reminders'
    this.scheduledJobs.get(jobName)?.stop()
    this.scheduledJobs.delete(jobName)
    const job = cron.schedule(
      '0 8 * * *',
      async () => {
        try {
          const result = await MySQLCommonRepository.wrapInWorkUnitCtx((transaction) => exitActivityRemindersUseCase(transaction))
          logger.info(`HRMS exit task reminders job: ${result.reminded} reminder(s), ${result.escalated} escalation(s)`)
        } catch (error) {
          logger.error('Error in HRMS exit task reminders cron job:', error)
        }
      },
      { timezone: 'Africa/Nairobi' },
    )
    this.scheduledJobs.set(jobName, job)
    logger.info('Scheduled HRMS exit task reminders: daily 08:00 (Africa/Nairobi)')
  }

  /**
   * B107 leave notifications: commencement / resumption notifications of the leave policies (sent in the hour of
   * their send time) and reminders of pending leave approvals. Runs at minute 0 of every hour, Kenya time.
   */
  private scheduleLeaveNotifications(): void {
    const jobName = 'hrms-leave-notifications'

    if (this.scheduledJobs.has(jobName)) {
      this.scheduledJobs.get(jobName)?.stop()
      this.scheduledJobs.delete(jobName)
    }

    const job = cron.schedule(
      '0 * * * *',
      async () => {
        try {
          const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
            return await leaveScheduledNotificationsUseCase(leaveDeps, transaction, new Date(getKenyaTime()))
          })
          logger.info(`HRMS leave notifications job: ${result.notifications} notification(s), ${result.reminders} reminder(s)`)
        } catch (error) {
          logger.error('Error in HRMS leave notifications cron job:', error)
        }
      },
      {
        timezone: 'Africa/Nairobi',
      },
    )

    this.scheduledJobs.set(jobName, job)
    logger.info('Scheduled HRMS leave notifications: every hour (Africa/Nairobi)')
  }

  /**
   * Contract expiry reminders (HRIS > Employee Settings > Expiry Reminders): every 15 minutes. A notification block is
   * sent once its time of day has passed, and each mail goes out once.
   */
  private scheduleExpiryReminders(): void {
    const jobName = 'hrms-expiry-reminders'
    this.scheduledJobs.get(jobName)?.stop()
    this.scheduledJobs.delete(jobName)

    const job = cron.schedule(
      '*/15 * * * *',
      async () => {
        try {
          const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
            return await runExpiryRemindersUseCase(
              { now: dayjs(getKenyaTime()), dryRun: false },
              MySqlExpiryReminderMailRepository,
              sendReminderMail,
              transaction,
            )
          })
          if (result.sent || result.failed) logger.info(`HRMS expiry reminders job: ${result.sent} sent, ${result.failed} failed`)
        } catch (error) {
          logger.error('Error in HRMS expiry reminders cron job:', error)
        }
      },
      { timezone: 'Africa/Nairobi' },
    )

    this.scheduledJobs.set(jobName, job)
    logger.info('Scheduled HRMS expiry reminders: every 15 minutes (Africa/Nairobi)')
  }

  /**
   * HRMS scheduled exits: employees whose last day of work has passed are exited (made inactive) — daily 00:30.
   */
  private scheduleDueExits(): void {
    const jobName = 'hrms-due-exits'

    if (this.scheduledJobs.has(jobName)) {
      this.scheduledJobs.get(jobName)?.stop()
      this.scheduledJobs.delete(jobName)
    }

    const job = cron.schedule(
      '30 0 * * *',
      async () => {
        try {
          const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
            return await processDueExitsUseCase(exitDeps, transaction)
          })
          logger.info(`HRMS due exits job: ${result.exited} employee(s) exited`)
        } catch (error) {
          logger.error('Error in HRMS due exits cron job:', error)
        }
      },
      {
        timezone: 'Africa/Nairobi',
      },
    )

    this.scheduledJobs.set(jobName, job)
    logger.info('Scheduled HRMS due exits: daily 00:30 (Africa/Nairobi)')
  }
}

// Export singleton instance
export const cronJobScheduler = CronJobScheduler.getInstance()

