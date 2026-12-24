import {
  GetApiV1PayrollReportsBankPayParams,
  GetApiV1PayrollReportsCrossSellingBonusParams,
  GetApiV1PayrollReportsCsrDeductionsParams,
  GetApiV1PayrollReportsDepartmentCostParams,
  GetApiV1PayrollReportsDesignationCostParams,
  GetApiV1PayrollReportsHelbDeductionsParams,
  GetApiV1PayrollReportsHfclDeductionsParams,
  GetApiV1PayrollReportsMhasibuSaccoDeductionsParams,
  GetApiV1PayrollReportsNitaParams,
  GetApiV1PayrollReportsNssfParams,
  GetApiV1PayrollReportsPayeParams,
  GetApiV1PayrollReportsPensionParams,
  GetApiV1PayrollReportsShifParams,
  GetApiV1PayrollReportsWelfareDeductionsParams,
} from '@/domain/types/models/api.schemas'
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
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1PayrollReportsCsrDeductionsParams>,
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
          Number(page),
          Number(pageSize),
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
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1PayrollReportsHelbDeductionsParams>,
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
          Number(page),
          Number(pageSize),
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
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1PayrollReportsHfclDeductionsParams>,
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
          Number(page),
          Number(pageSize),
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
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1PayrollReportsWelfareDeductionsParams>,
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
          Number(page),
          Number(pageSize),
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
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1PayrollReportsMhasibuSaccoDeductionsParams>,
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
          Number(page),
          Number(pageSize),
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
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1PayrollReportsNssfParams>,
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
          Number(page),
          Number(pageSize),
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
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1PayrollReportsShifParams>,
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
          Number(page),
          Number(pageSize),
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
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1PayrollReportsPensionParams>,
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
          Number(page),
          Number(pageSize),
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
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1PayrollReportsBankPayParams>,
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
          Number(page),
          Number(pageSize),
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
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1PayrollReportsNitaParams>,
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
          Number(page),
          Number(pageSize),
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
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1PayrollReportsDesignationCostParams>,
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
          Number(page),
          Number(pageSize),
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
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1PayrollReportsDepartmentCostParams>,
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
          Number(page),
          Number(pageSize),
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
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1PayrollReportsCrossSellingBonusParams>,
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
          Number(page),
          Number(pageSize),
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
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1PayrollReportsPayeParams>,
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
          Number(page),
          Number(pageSize),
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
