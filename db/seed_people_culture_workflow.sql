-- Default approval workflow "People & Culture" (single step: People & Culture department).
-- Leave requests whose policy has no workflow and that match no routing rule go to this workflow. Run on new_hrms; safe to run again.
INSERT INTO new_hrms.approval_workflows
  (name, show_approval_comment, approval_comment_required, show_decline_comment, decline_comment_required, reminder_enabled, auto_reroute_enabled, escalation_enabled, maker_checker_enabled, is_active, created_at, created_by)
SELECT 'People & Culture', 1, 0, 1, 0, 0, 1, 0, 0, 1, NOW(), 260
WHERE NOT EXISTS (SELECT 1 FROM new_hrms.approval_workflows WHERE name = 'People & Culture');

INSERT INTO new_hrms.approval_workflow_steps
  (workflow_id, step_order, approver_type, department_id, is_optional, is_active, created_at, created_by)
SELECT w.id, 1, 'admin_role', 15, 0, 1, NOW(), 260
FROM new_hrms.approval_workflows w
WHERE w.name = 'People & Culture'
  AND NOT EXISTS (SELECT 1 FROM new_hrms.approval_workflow_steps s WHERE s.workflow_id = w.id AND s.step_order = 1);
