import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { MySqlPayrollReportsRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlPayrollReportsRepository'
import {
  payrollBankPayReportUseCase,
  payrollCsrDeductionsReportUseCase,
  payrollCrossSellingBonusReportUseCase,
  payrollHelbDeductionsReportUseCase,
  payrollHfclDeductionsReportUseCase,
  payrollMhasibuSaccoDeductionsReportUseCase,
  payrollDesignationCostReportUseCase,
  payrollDepartmentCostReportUseCase,
  payrollNitaReportUseCase,
  payrollNssfReportUseCase,
  payrollPayeReportUseCase,
  payrollPensionReportUseCase,
  payrollShifReportUseCase,
  payrollWelfareDeductionsReportUseCase,
  type PayrollCrossSellingBonusReportRow,
  type PayrollDepartmentCostReportRow,
  type PayrollDesignationCostReportRow,
  type PayrollNitaReportRow,
  type PayrollPayeReportRow,
} from '@/application/useCase/payrollReportsUseCase'
import { EmpPayRoll } from '@/infrastructure/orm/sqlize/models/EmpPayRoll'
import { EmpCsrDeductions } from '@/infrastructure/orm/sqlize/models/EmpCsrDeductions'
import { EmpHelbDeductions } from '@/infrastructure/orm/sqlize/models/EmpHelbDeductions'
import { EmpHfclDeductions } from '@/infrastructure/orm/sqlize/models/EmpHfclDeductions'
import { EmpWelfareDeductions } from '@/infrastructure/orm/sqlize/models/EmpWelfareDeductions'
import { EmpMhasibuSaccoDeductions } from '@/infrastructure/orm/sqlize/models/EmpMhasibuSaccoDeductions'

const queryDefaults = { page: 1, pageSize: 50 }

export const payrollCsrDeductionsReportController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<{ count: number; rows: EmpCsrDeductions[] }>,
  next: NextFunction,
) => {
  const {
    page = queryDefaults.page,
    pageSize = queryDefaults.pageSize,
    searchQuery,
    sortDirection,
    start_date,
    end_date,
  } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        payrollCsrDeductionsReportUseCase(
          parseInt(page as string),
          parseInt(pageSize as string),
          searchQuery as {},
          sortDirection as string,
          start_date as string,
          end_date as string,
          MySqlPayrollReportsRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const payrollHelbDeductionsReportController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<{ count: number; rows: EmpHelbDeductions[] }>,
  next: NextFunction,
) => {
  const {
    page = queryDefaults.page,
    pageSize = queryDefaults.pageSize,
    searchQuery,
    sortDirection,
    start_date,
    end_date,
  } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        payrollHelbDeductionsReportUseCase(
          parseInt(page as string),
          parseInt(pageSize as string),
          searchQuery as {},
          sortDirection as string,
          start_date as string,
          end_date as string,
          MySqlPayrollReportsRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const payrollHfclDeductionsReportController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<{ count: number; rows: EmpHfclDeductions[] }>,
  next: NextFunction,
) => {
  const {
    page = queryDefaults.page,
    pageSize = queryDefaults.pageSize,
    searchQuery,
    sortDirection,
    start_date,
    end_date,
  } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        payrollHfclDeductionsReportUseCase(
          parseInt(page as string),
          parseInt(pageSize as string),
          searchQuery as {},
          sortDirection as string,
          start_date as string,
          end_date as string,
          MySqlPayrollReportsRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const payrollWelfareDeductionsReportController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<{ count: number; rows: EmpWelfareDeductions[] }>,
  next: NextFunction,
) => {
  const {
    page = queryDefaults.page,
    pageSize = queryDefaults.pageSize,
    searchQuery,
    sortDirection,
    start_date,
    end_date,
  } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        payrollWelfareDeductionsReportUseCase(
          parseInt(page as string),
          parseInt(pageSize as string),
          searchQuery as {},
          sortDirection as string,
          start_date as string,
          end_date as string,
          MySqlPayrollReportsRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const payrollMhasibuSaccoDeductionsReportController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<{ count: number; rows: EmpMhasibuSaccoDeductions[] }>,
  next: NextFunction,
) => {
  const {
    page = queryDefaults.page,
    pageSize = queryDefaults.pageSize,
    searchQuery,
    sortDirection,
    start_date,
    end_date,
  } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        payrollMhasibuSaccoDeductionsReportUseCase(
          parseInt(page as string),
          parseInt(pageSize as string),
          searchQuery as {},
          sortDirection as string,
          start_date as string,
          end_date as string,
          MySqlPayrollReportsRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const payrollNssfReportController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<{ count: number; rows: EmpPayRoll[] }>,
  next: NextFunction,
) => {
  const {
    page = queryDefaults.page,
    pageSize = queryDefaults.pageSize,
    searchQuery,
    sortDirection,
    start_date,
    end_date,
  } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        payrollNssfReportUseCase(
          parseInt(page as string),
          parseInt(pageSize as string),
          searchQuery as {},
          sortDirection as string,
          start_date as string,
          end_date as string,
          MySqlPayrollReportsRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const payrollShifReportController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<{ count: number; rows: EmpPayRoll[] }>,
  next: NextFunction,
) => {
  const {
    page = queryDefaults.page,
    pageSize = queryDefaults.pageSize,
    searchQuery,
    sortDirection,
    start_date,
    end_date,
  } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        payrollShifReportUseCase(
          parseInt(page as string),
          parseInt(pageSize as string),
          searchQuery as {},
          sortDirection as string,
          start_date as string,
          end_date as string,
          MySqlPayrollReportsRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const payrollPensionReportController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<{ count: number; rows: EmpPayRoll[] }>,
  next: NextFunction,
) => {
  const {
    page = queryDefaults.page,
    pageSize = queryDefaults.pageSize,
    searchQuery,
    sortDirection,
    start_date,
    end_date,
  } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        payrollPensionReportUseCase(
          parseInt(page as string),
          parseInt(pageSize as string),
          searchQuery as {},
          sortDirection as string,
          start_date as string,
          end_date as string,
          MySqlPayrollReportsRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const payrollBankPayReportController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<{ count: number; rows: EmpPayRoll[] }>,
  next: NextFunction,
) => {
  const {
    page = queryDefaults.page,
    pageSize = queryDefaults.pageSize,
    searchQuery,
    sortDirection,
    start_date,
    end_date,
  } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        payrollBankPayReportUseCase(
          parseInt(page as string),
          parseInt(pageSize as string),
          searchQuery as {},
          sortDirection as string,
          start_date as string,
          end_date as string,
          MySqlPayrollReportsRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const payrollNitaReportController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<{ count: number; rows: PayrollNitaReportRow[] }>,
  next: NextFunction,
) => {
  const {
    page = queryDefaults.page,
    pageSize = queryDefaults.pageSize,
    searchQuery,
    sortDirection,
    start_date,
    end_date,
  } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        payrollNitaReportUseCase(
          parseInt(page as string),
          parseInt(pageSize as string),
          searchQuery as {},
          sortDirection as string,
          start_date as string,
          end_date as string,
          MySqlPayrollReportsRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const payrollDesignationCostReportController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<{ count: number; rows: PayrollDesignationCostReportRow[] }>,
  next: NextFunction,
) => {
  const {
    page = queryDefaults.page,
    pageSize = queryDefaults.pageSize,
    searchQuery,
    sortDirection,
    start_date,
    end_date,
  } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        payrollDesignationCostReportUseCase(
          parseInt(page as string),
          parseInt(pageSize as string),
          searchQuery as {},
          sortDirection as string,
          start_date as string,
          end_date as string,
          MySqlPayrollReportsRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const payrollDepartmentCostReportController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<{ count: number; rows: PayrollDepartmentCostReportRow[] }>,
  next: NextFunction,
) => {
  const {
    page = queryDefaults.page,
    pageSize = queryDefaults.pageSize,
    searchQuery,
    sortDirection,
    start_date,
    end_date,
  } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        payrollDepartmentCostReportUseCase(
          parseInt(page as string),
          parseInt(pageSize as string),
          searchQuery as {},
          sortDirection as string,
          start_date as string,
          end_date as string,
          MySqlPayrollReportsRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const payrollCrossSellingBonusReportController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<{ count: number; rows: PayrollCrossSellingBonusReportRow[] }>,
  next: NextFunction,
) => {
  const {
    page = queryDefaults.page,
    pageSize = queryDefaults.pageSize,
    searchQuery,
    sortDirection,
    start_date,
    end_date,
  } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        payrollCrossSellingBonusReportUseCase(
          parseInt(page as string),
          parseInt(pageSize as string),
          searchQuery as {},
          sortDirection as string,
          start_date as string,
          end_date as string,
          MySqlPayrollReportsRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const payrollPayeReportController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<{ count: number; rows: PayrollPayeReportRow[] }>,
  next: NextFunction,
) => {
  const {
    page = queryDefaults.page,
    pageSize = queryDefaults.pageSize,
    searchQuery,
    sortDirection,
    start_date,
    end_date,
  } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        payrollPayeReportUseCase(
          parseInt(page as string),
          parseInt(pageSize as string),
          searchQuery as {},
          sortDirection as string,
          start_date as string,
          end_date as string,
          MySqlPayrollReportsRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}
