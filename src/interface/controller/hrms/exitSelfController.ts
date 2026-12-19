import { NextFunction, Request, Response } from 'express'
import {
  EXIT_LETTER_FOLDER,
  myExitCancelUseCase,
  myExitCreateUseCase,
  myExitTasksUseCase,
  myExitTaskUpdateUseCase,
  myExitUseCase,
} from '@/application/useCase/hrms/exitSelfUseCase'
import { badRequestError } from '@/application/useCase/hrms/employeeCommon'
import { uploadFilesToS3 } from '@/application/utils/common/uploadsFiles'
import { exitDeps } from './exitRequestController'
import { exitOngoingListUseCase, exitOngoingUpdateUseCase } from '@/application/useCase/hrms/exitOngoingUseCase'
import { queryNumber, runLeaveUseCase } from './leaveDeps'

const actorOf = (req: Request) => Number(req.user?.employee_id)
const idOf = (req: Request) => Number(req.params.id)

const LETTER_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/png',
  'image/jpeg',
]

export const myExitController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => myExitUseCase(actorOf(req), t))

export const myExitCreateController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => myExitCreateUseCase(req.body, actorOf(req), exitDeps, t))

export const myExitCancelController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => myExitCancelUseCase(idOf(req), actorOf(req), exitDeps, t))

/** Stores the resignation letter; the path it returns goes into the exit request */
export const myExitLetterUpload = async (req: Request, res: Response, next: NextFunction) => {
  const file = req.file
  if (!file || !LETTER_TYPES.includes(file.mimetype) || file.size > 10 * 1024 * 1024) {
    return next(badRequestError('Upload a PDF, Word document, JPG or PNG of at most 10 MB'))
  }
  try {
    const [path] = await uploadFilesToS3([file], EXIT_LETTER_FOLDER, String(actorOf(req)))
    res.status(200).json({ path, file_name: file.originalname })
  } catch (error) {
    next(error)
  }
}

export const myExitTasksController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => myExitTasksUseCase(actorOf(req), t))

export const myExitTaskUpdateController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => myExitTaskUpdateUseCase(idOf(req), req.body, actorOf(req), t))

/** HR: clearance tasks of all running exits */
const flag = (value: unknown) => value === 'true' || value === '1'
const textOf = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)

export const exitOngoingList = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) =>
    exitOngoingListUseCase(
      {
        status: textOf(req.query.status),
        overdue: flag(req.query.overdue),
        assignee_id: queryNumber(req.query.assignee_id),
        q: textOf(req.query.q),
        page: queryNumber(req.query.page) ?? 1,
        pageSize: queryNumber(req.query.pageSize) ?? 20,
      },
      t,
    ),
  )

export const exitOngoingUpdate = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => exitOngoingUpdateUseCase(idOf(req), req.body, actorOf(req), t))
