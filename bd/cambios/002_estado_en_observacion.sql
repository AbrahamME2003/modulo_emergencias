-- 002_estado_en_observacion.sql  ·  Cambio 002 sobre el script v1
-- Módulo de Emergencias (ADS, ESCOM)  ·  MySQL 8
--
-- Se ejecuta DESPUÉS de emergencias_bd.sql y de 001. Agrega el estado
-- EN_OBSERVACION al episodio, necesario para el egreso por observación (CU-15).

USE emergencias_bd;

ALTER TABLE episodio_emergencia DROP CHECK ck_episodio_estado;

ALTER TABLE episodio_emergencia ADD CONSTRAINT ck_episodio_estado CHECK (estado IN
    ('PENDIENTE_TRIAGE', 'EN_ESPERA', 'EN_ATENCION', 'EN_OBSERVACION', 'EGRESADO'));