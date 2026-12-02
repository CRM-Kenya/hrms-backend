import { TModelsArray, TModuleIncluded } from "@/domain/types/globalTypes";
import {PutApiV1EmpOtherAllowanceIdBody , PostApiV1EmpOtherAllowanceBody } from "@/domain/types/models/api.schemas";
import { EmpOtherAllowance } from "@/infrastructure/orm/sqlize/models/EmpOtherAllowance";

export type MySqlEmpOtherAllowanceRepoPort<T> = {

  create: (input: PostApiV1EmpOtherAllowanceBody, transaction: T) => Promise<void>
  edit: (id: number, input: PutApiV1EmpOtherAllowanceIdBody, transaction: T) => Promise<void>
  list: (options: {}) => Promise<{ rows: EmpOtherAllowance[]; count: number }>
  getSingleAllowance: (
    id: number,
    include: TModuleIncluded<TModelsArray>,
    transaction: T,
  ) => Promise<EmpOtherAllowance>
}