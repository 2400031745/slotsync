-- Replace personal Gmail address in public site_settings with a generic campus support alias.
UPDATE site_settings
SET setting_value = 'support@slotsync.klu.edu'
WHERE setting_key = 'support_email'
  AND (setting_value LIKE '%2400031745%' OR LOWER(setting_value) LIKE '%@gmail.com');
