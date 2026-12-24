-- HRIS requests: approval workflow for contract update / extension requests, and notifications for contract requests
-- and redeployments. Run once on the CRM schema (crm_ke_hrms). Safe to run again.
USE crm_ke_hrms;

-- 1. Module that owns the contract request settings (hr_module_settings.module_id)
INSERT INTO m_module (name, tab, type, module_name, parent_id, is_active, code)
SELECT 'HRIS Contract Requests', 'HRMS', NULL, 'hrms', NULL, 1, 'hrms.hris.contract_request'
WHERE NOT EXISTS (SELECT 1 FROM m_module WHERE code = 'hrms.hris.contract_request');

-- 2. Notification templates (in-app, to the employee the request is about)
INSERT INTO notification_templates (template, module_id, activity, is_active, header_message, event_key)
SELECT t.template, (SELECT id FROM m_module WHERE code = t.module_code), 'review', 1, t.header_message, t.event_key
FROM (
  SELECT 'contract.request.effected' event_key, 'hrms.hris.contract_request' module_code, 'Contract request approved' header_message,
         'Your contract #RequestType request #Code has been approved and applied' template UNION ALL
  SELECT 'contract.request.declined', 'hrms.hris.contract_request', 'Contract request declined',
         'Your contract #RequestType request #Code has been declined by #UserName' UNION ALL
  SELECT 'redeployment.effected', 'hrms.hris.redeployment', 'Redeployment approved',
         'Your redeployment to #Department (#JobRole) takes effect: #Code' UNION ALL
  SELECT 'redeployment.declined', 'hrms.hris.redeployment', 'Redeployment declined',
         'Your redeployment request #Code has been declined by #UserName' UNION ALL
  SELECT 'redeployment.requested', 'hrms.hris.redeployment', 'You have been redeployed',
         'HR has redeployed you to #Department (#JobRole), start date #StartDate'
) t
WHERE NOT EXISTS (SELECT 1 FROM notification_templates n WHERE n.event_key = t.event_key);
