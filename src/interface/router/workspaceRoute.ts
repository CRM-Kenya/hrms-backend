import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import * as c from '../controller/hrms/workspaceController'
import * as s from '../validation/hrms/workspaceSchema'

// Self Service > Supervisor and HOD workspaces (B311), mounted at /api/v1/hrms/my-workspace for any signed-in employee.
// The team is always worked out from who the caller supervises or heads, never taken from the request.
export const workspaceRoute = Router()
workspaceRoute.get('/roles', c.myWorkspaceRoles)
workspaceRoute.get('/team', validation(s.workspaceTeamSchema), c.myWorkspaceTeam)
