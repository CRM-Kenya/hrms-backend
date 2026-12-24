import { ParamsDictionary } from 'express-serve-static-core'
import { ParsedQs } from 'qs'
import { bulkPayRollMailUseCase } from '@/application/useCase/bulkPayRollMailUseCase'
import { payrollConformationMailUseCase, payRollMailUseCase } from '@/application/useCase/payRollMailUseCase'
import {
  PostApiV1SendEmailPayrollConformationBody,
  PostApiV1SendEmailPayslipBody,
  PostApiV1SendEmailPayslipBulkBody,
} from '@/domain/types/models/api.schemas'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { successResponse } from '@/infrastructure/helpers/response'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { MySqlEmpPayRollRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlEmpPayRollRepository'
import { MySqlSendEmailRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlSendEmailRepository'
import { Request, Response, NextFunction } from 'express'

export const payrollMailController = async (
  req: Request<ParamsDictionary, unknown, PostApiV1SendEmailPayslipBody, ParsedQs>,
  res: Response<void>,
  next: NextFunction,
) => {
  const input: PostApiV1SendEmailPayslipBody = req.body
  input.send_by = req?.user?.employee_id

  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await payRollMailUseCase(
          {
            ...input,
            attachments:
              input.attachments?.filter(
                (attachment) =>
                  attachment.filename &&
                  attachment.content &&
                  attachment.contentType,
              ) || [],
          },
          MySqlSendEmailRepository,
          MySqlEmpPayRollRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const bulkPayRollMailController = async (
  req: Request<ParamsDictionary, unknown, PostApiV1SendEmailPayslipBulkBody, ParsedQs>,
  res: Response<void>,
  next: NextFunction,
) => {
  const input: PostApiV1SendEmailPayslipBulkBody = req.body

  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await bulkPayRollMailUseCase(
          input,
          MySqlSendEmailRepository,
          MySqlEmpPayRollRepository,
          transaction,
        )
      },
    )

    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const PayRollConformationMailController = async (
  req: Request<ParamsDictionary, unknown, PostApiV1SendEmailPayrollConformationBody, ParsedQs>,
  res: Response<void>,
  next: NextFunction,
) => {
  const input: PostApiV1SendEmailPayrollConformationBody = req.body

  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await payrollConformationMailUseCase(
          input,
          MySqlSendEmailRepository,
          transaction,
        )
      },
    )

    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}