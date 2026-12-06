-- 003_vista_tiempo_espera.sql  ·  Cambio 003 sobre el script v1
-- Tiempo de espera hasta la primera valoración médica, por episodio (CU-19).
-- El promedio se saca en el reporte: SELECT AVG(minutos_espera) FROM v_tiempo_espera;

USE emergencias_bd;

CREATE OR REPLACE VIEW v_tiempo_espera AS
SELECT e.id_episodio,
       e.fecha_hora_ingreso,
       MIN(v.fecha_hora) AS fecha_primera_valoracion,
       TIMESTAMPDIFF(MINUTE, e.fecha_hora_ingreso, MIN(v.fecha_hora)) AS minutos_espera
FROM episodio_emergencia e
JOIN valoracion_medica v ON v.id_episodio = e.id_episodio
GROUP BY e.id_episodio, e.fecha_hora_ingreso;