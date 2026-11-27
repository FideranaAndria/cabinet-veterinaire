INSERT IGNORE INTO permissions (permission_key, description) VALUES
  ('medical_acts.delete', 'Supprimer les actes médicaux et chirurgicaux'),
  ('prescriptions.delete', 'Supprimer les ordonnances'),
  ('vaccinations.delete', 'Supprimer les vaccinations');

INSERT INTO role_permissions (role_id, permission_id)
SELECT roles.id, permissions.id
FROM roles
JOIN permissions ON permissions.permission_key IN (
  'medical_acts.delete', 'prescriptions.delete', 'vaccinations.delete'
)
WHERE roles.name IN ('ADMIN', 'DIRECTION', 'VETERINAIRE', 'VETERINAIRE_ASSISTANT')
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions existing
    WHERE existing.role_id = roles.id AND existing.permission_id = permissions.id
  );
