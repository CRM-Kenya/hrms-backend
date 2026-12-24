-- B302 Calibration, moderation and attestation: the two notification templates. The results themselves are kept in the
-- appraisal's data (no new table or column). Safe to run again.
USE crm_ke_hrms;
INSERT INTO notification_templates (template, module_id, activity, is_active, header_message, event_key)
SELECT t.template, NULL, 'performance', 1, t.header_message, t.event_key
FROM (
  SELECT 'performance.appraisal.calibrated' event_key, 'Your appraisal result was reviewed' header_message,
         'The moderation committee changed the final score of your appraisal "#Cycle". Reason: #Comment. Please open My Appraisal to read it and give your attestation.' template UNION ALL
  SELECT 'performance.appraisal.disagreed', 'Appraisal disagreement',
         '#Employee disagrees with the final result of the appraisal "#Cycle": #Comment'
) t
WHERE NOT EXISTS (SELECT 1 FROM notification_templates n WHERE n.event_key = t.event_key);
