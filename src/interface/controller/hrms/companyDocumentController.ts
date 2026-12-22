import { NextFunction, Request, Response } from 'express'
import {
  COMPANY_DOCUMENT_FOLDER,
  companyDocumentAcknowledgeUseCase,
  companyDocumentAcknowledgementsUseCase,
  companyDocumentCreateUseCase,
  companyDocumentsReviewDueUseCase,
  companyDocumentDeleteUseCase,
  companyDocumentRenameUseCase,
  companyFolderDeleteUseCase,
  companyFolderSaveUseCase,
  companyFoldersUseCase,
} from '@/application/useCase/hrms/companyDocumentUseCase'
import { badRequestError } from '@/application/useCase/hrms/employeeCommon'
import { uploadFilesToS3 } from '@/application/utils/common/uploadsFiles'
import { runLeaveUseCase } from './leaveDeps'

const actorOf = (req: Request) => Number(req.user?.employee_id)
const idOf = (req: Request) => Number(req.params.id)

const MAX_MB = 25
const FILE_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/png',
  'image/jpeg',
]

export const companyFoldersController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => companyFoldersUseCase(actorOf(req), t))

export const companyFolderCreateController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => companyFolderSaveUseCase(null, req.body, actorOf(req), t))

export const companyFolderEditController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => companyFolderSaveUseCase(idOf(req), req.body, actorOf(req), t))

export const companyFolderDeleteController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => companyFolderDeleteUseCase(idOf(req), actorOf(req), t))

/** Stores the file in S3 first, then records it in the folder */
export const companyDocumentUploadController = async (req: Request, res: Response, next: NextFunction) => {
  const file = req.file
  const folderId = idOf(req)
  if (!file || !FILE_TYPES.includes(file.mimetype) || file.size > MAX_MB * 1024 * 1024) {
    return next(badRequestError(`Upload a PDF, Word, Excel, PowerPoint, JPG or PNG file of at most ${MAX_MB} MB`))
  }
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : ''
  if (!title) return next(badRequestError('Enter the document title'))
  try {
    const [path] = await uploadFilesToS3([file], COMPANY_DOCUMENT_FOLDER, String(folderId))
    if (!path) return next(badRequestError('The file could not be stored'))
    await runLeaveUseCase(res, next, (t) =>
      companyDocumentCreateUseCase(
        folderId,
        { title, path, file_name: file.originalname, file_size: file.size, requires_acknowledgement: ['1', 'true'].includes(String(req.body?.requires_acknowledgement)), review_date: typeof req.body?.review_date === 'string' ? req.body.review_date : null },
        actorOf(req),
        t,
      ),
    )
  } catch (error) {
    next(error)
  }
}

export const companyDocumentRenameController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => companyDocumentRenameUseCase(idOf(req), String(req.body.title ?? ""), actorOf(req), t))

export const companyDocumentDeleteController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => companyDocumentDeleteUseCase(idOf(req), actorOf(req), t))

export const companyDocumentAcknowledgeController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => companyDocumentAcknowledgeUseCase(idOf(req), actorOf(req), t))

export const companyDocumentAcknowledgementsController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => companyDocumentAcknowledgementsUseCase(idOf(req), t))

export const companyDocumentsReviewDueController = (_req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => companyDocumentsReviewDueUseCase(t))
