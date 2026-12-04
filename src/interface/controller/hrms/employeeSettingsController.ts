import { NextFunction, Request, Response } from 'express'
import { Transaction } from 'sequelize'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import dayjs from 'dayjs'
import { runExpiryRemindersUseCase, testExpiryReminderUseCase } from '@/application/useCase/hrms/expiryReminderMailUseCase'
import { MySqlExpiryReminderMailRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlExpiryReminderMailRepository'
import { sendReminderMail } from '@/application/utils/common/expiryReminderMailer'
import { getKenyaTime } from '@/application/utils/common/date'
import { uploadFilesToS3 } from '@/application/utils/common/uploadsFiles'
import {
  documentSettingActiveListUseCase,
  documentSettingCreateUseCase,
  documentSettingDeleteUseCase,
  documentSettingEditUseCase,
  documentSettingGetUseCase,
  documentSettingListUseCase,
  TemplateUploader,
} from '@/application/useCase/hrms/employeeDocumentSettingUseCase'
import {
  contractTypeCreateUseCase,
  contractTypeDeleteUseCase,
  contractTypeEditUseCase,
  contractTypeGetUseCase,
  contractTypeListUseCase,
} from '@/application/useCase/hrms/contractTypeUseCase'
import {
  expiryReminderCreateUseCase,
  expiryReminderDeleteUseCase,
  expiryReminderEditUseCase,
  expiryReminderGetUseCase,
  expiryReminderListUseCase,
} from '@/application/useCase/hrms/expiryReminderUseCase'
import { MySqlEmployeeDocumentTypeRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlEmployeeDocumentTypeRepository'
import { MySqlDocumentTypeSettingRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlDocumentTypeSettingRepository'
import { MySqlContractTypeRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlContractTypeRepository'
import { MySqlExpiryReminderRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlExpiryReminderRepository'

const run = async (res: Response, next: NextFunction, work: (transaction: Transaction) => Promise<unknown>) => {
  try {
    successResponse(res, StatusCodes.OK, await MySQLCommonRepository.wrapInWorkUnitCtx(work))
  } catch (error) {
    next(error)
  }
}

const userOf = (req: Request) => req?.user?.employee_id
const idOf = (req: Request) => Number(req.params.id)

/* ------------------------------- DOCUMENTS -------------------------------- */

const templateUploader: TemplateUploader = async (file) => {
  const [key] = await uploadFilesToS3([file], 'employee', 'document-templates')
  if (!key) throw new Error('Template upload to storage failed')
  return key
}

export const documentSettingListController = (req: Request, res: Response, next: NextFunction) => {
  const { page = 1, pageSize = 20, searchQuery = '', sortDirection = '', is_active = '', category = '' } = req.query
  return run(res, next, (t) =>
    documentSettingListUseCase(
      parseInt(page as string),
      parseInt(pageSize as string),
      searchQuery as string,
      sortDirection as string,
      is_active as string,
      category as string,
      MySqlEmployeeDocumentTypeRepository,
      MySqlDocumentTypeSettingRepository,
      t,
    ),
  )
}

export const documentSettingActiveListController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    documentSettingActiveListUseCase(
      req.query.category as string | undefined,
      MySqlEmployeeDocumentTypeRepository,
      MySqlDocumentTypeSettingRepository,
      t,
    ),
  )

export const documentSettingGetController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    documentSettingGetUseCase(idOf(req), MySqlEmployeeDocumentTypeRepository, MySqlDocumentTypeSettingRepository, t),
  )

export const documentSettingCreateController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    documentSettingCreateUseCase(
      { ...req.body, created_by: userOf(req) },
      req.file,
      templateUploader,
      MySqlEmployeeDocumentTypeRepository,
      MySqlDocumentTypeSettingRepository,
      t,
    ),
  )

export const documentSettingEditController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    documentSettingEditUseCase(
      idOf(req),
      { ...req.body, updated_by: userOf(req) },
      req.file,
      templateUploader,
      MySqlEmployeeDocumentTypeRepository,
      MySqlDocumentTypeSettingRepository,
      t,
    ),
  )

export const documentSettingDeleteController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    documentSettingDeleteUseCase(
      idOf(req),
      userOf(req),
      MySqlEmployeeDocumentTypeRepository,
      MySqlDocumentTypeSettingRepository,
      t,
    ),
  )

/* ----------------------------- CONTRACT TYPES ----------------------------- */

export const contractTypeListController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    contractTypeListUseCase(
      { search: req.query.search as string | undefined, is_active: req.query.is_active === undefined ? undefined : Number(req.query.is_active) },
      MySqlContractTypeRepository,
      t,
    ),
  )

export const contractTypeGetController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) => contractTypeGetUseCase(idOf(req), MySqlContractTypeRepository, t))

export const contractTypeCreateController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) => contractTypeCreateUseCase(req.body, userOf(req), MySqlContractTypeRepository, t))

export const contractTypeEditController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) => contractTypeEditUseCase(idOf(req), req.body, userOf(req), MySqlContractTypeRepository, t))

export const contractTypeDeleteController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) => contractTypeDeleteUseCase(idOf(req), userOf(req), MySqlContractTypeRepository, t))

/* ---------------------------- EXPIRY REMINDERS ---------------------------- */

export const expiryReminderListController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    expiryReminderListUseCase(
      {
        search: req.query.search as string | undefined,
        page: req.query.page ? Number(req.query.page) : undefined,
        pageSize: req.query.pageSize ? Number(req.query.pageSize) : undefined,
      },
      MySqlExpiryReminderRepository,
      t,
    ),
  )

export const expiryReminderGetController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) => expiryReminderGetUseCase(idOf(req), MySqlExpiryReminderRepository, t))

export const expiryReminderCreateController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    expiryReminderCreateUseCase(req.body, userOf(req), MySqlExpiryReminderRepository, MySqlContractTypeRepository, t),
  )

export const expiryReminderEditController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    expiryReminderEditUseCase(idOf(req), req.body, userOf(req), MySqlExpiryReminderRepository, MySqlContractTypeRepository, t),
  )

export const expiryReminderDeleteController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) => expiryReminderDeleteUseCase(idOf(req), MySqlExpiryReminderRepository, t))

/** Sends a sample mail of a reminder to the address typed in the test form */
export const expiryReminderTestController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    testExpiryReminderUseCase(
      idOf(req),
      req.body,
      {
        now: dayjs(getKenyaTime()),
        getReminder: (id, transaction) => MySqlExpiryReminderRepository.getSingle(id, transaction),
        repo: MySqlExpiryReminderMailRepository,
        send: sendReminderMail,
      },
      t,
    ),
  )

/** Checks (dry_run=1, the default) or runs the due reminders now. The scheduler runs the same code every 15 minutes. */
export const expiryReminderRunController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    runExpiryRemindersUseCase(
      {
        now: dayjs(getKenyaTime()),
        dryRun: !['0', 'false'].includes(String(req.body?.dry_run ?? req.query?.dry_run ?? '1').toLowerCase()),
        respectTime: req.body?.ignore_time ? false : true,
        reminderId: req.body?.reminder_id ? Number(req.body.reminder_id) : undefined,
      },
      MySqlExpiryReminderMailRepository,
      sendReminderMail,
      t,
    ),
  )
