import path from 'path'
import multer from 'multer'
import { NextFunction, Request, Response } from 'express'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { BULK_UPLOAD_EXTENSIONS } from '@/application/services/bulkUpload/bulkUploadService'

const BULK_UPLOAD_MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB

const badRequest = (tag: string) =>
  new HttpError({
    statusCode: StatusCodes.BAD_REQUEST,
    message: { tag },
    description: tag,
  })

type TBulkUploadOptions = {
  /** Maximum file size in MB (default 10) */
  maxFileSizeMb?: number
  /** Accepted extensions (default .csv and .xlsx) */
  extensions?: string[]
}

// Bulk files are parsed in memory and never written to disk
const bulkUpload = (maxFileSize: number, extensions: string[]) =>
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxFileSize, files: 1 },
    fileFilter: (_req, file, cb) => {
      if (extensions.includes(path.extname(file.originalname).toLowerCase())) {
        cb(null, true)
      } else {
        cb(
          badRequest(
            `Unsupported file type, allowed types: ${extensions.join(', ')}`,
          ),
        )
      }
    },
  })

/**
 * Accepts a single CSV / XLSX file in the given multipart field (default: `file`)
 * and exposes it on `req.file` with its content in `req.file.buffer`.
 */
export const bulkUploadFile =
  (fieldName = 'file', options: TBulkUploadOptions = {}) =>
  (req: Request, res: Response, next: NextFunction) => {
    const maxFileSize =
      (options.maxFileSizeMb ?? BULK_UPLOAD_MAX_FILE_SIZE / (1024 * 1024)) *
      1024 *
      1024
    bulkUpload(
      maxFileSize,
      options.extensions ?? BULK_UPLOAD_EXTENSIONS,
    ).single(fieldName)(req, res, (error: unknown) => {
      if (error instanceof multer.MulterError) {
        const message =
          error.code === 'LIMIT_FILE_SIZE'
            ? `File size must not exceed ${maxFileSize / (1024 * 1024)}MB`
            : error.code === 'LIMIT_UNEXPECTED_FILE'
            ? `Please upload a single file in the "${fieldName}" field`
            : error.message
        return next(badRequest(message))
      }
      next(error)
    })
  }
