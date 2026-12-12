-- ============================================================================
-- Datos iniciales (seed) para SCP - Poliplast Industrial S.A. de C.V.
-- Nota: Ejecute `npm run seed` para cargar usuarios con hashes bcrypt generados
--       en tiempo de ejecución, o use este SQL para inicializar los 3 turnos base.
-- ============================================================================

USE scp_db;

INSERT INTO turno (tipo, hora_inicio, tolerancia_minutos) VALUES
  ('Matutino', '06:00:00', 10),
  ('Vespertino', '14:00:00', 10),
  ('Nocturno', '22:00:00', 15)
ON DUPLICATE KEY UPDATE
  hora_inicio = VALUES(hora_inicio),
  tolerancia_minutos = VALUES(tolerancia_minutos);
