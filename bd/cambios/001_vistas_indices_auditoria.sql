-- 001_vistas_indices_auditoria.sql  ·  Cambio 001 sobre el script v1
-- Módulo de Emergencias (ADS, ESCOM)  ·  MySQL 8
--
-- Se ejecuta DESPUÉS de emergencias_bd.sql, una sola vez (los índices no se
-- pueden crear dos veces). Para volver a empezar, ejecutar otra vez
-- emergencias_bd.sql y luego este archivo.
--
-- Contenido:
--   1. Índices para las búsquedas y los reportes (RF-02, RF-31 a RF-36).
--   2. Vistas para la lista de espera, la ocupación y la bitácora.
--   3. Índices y vista de auditoría (RT-17, RNF-06).

USE emergencias_bd;


-- 1. ÍNDICES

-- Búsqueda de pacientes por nombre (RF-02). La CURP ya es UNIQUE.
CREATE INDEX idx_paciente_nombre
    ON paciente (apellido_paterno, apellido_materno, nombre);

-- Reportes por periodo (RF-31 a RF-36): se filtra por fecha.
CREATE INDEX idx_episodio_ingreso     ON episodio_emergencia (fecha_hora_ingreso);
CREATE INDEX idx_triage_fecha         ON triage (fecha_hora);
CREATE INDEX idx_orden_fecha          ON orden_estudio (fecha_solicitud);
CREATE INDEX idx_med_admin_fecha      ON medicamento_administrado (fecha_hora);


-- 2. VISTAS

-- Lista de espera (RF-06). El backend la ordena con:
--   ORDER BY prioridad, fecha_hora_ingreso
CREATE OR REPLACE VIEW v_lista_espera AS
SELECT e.id_episodio,
       p.id_paciente,
       CONCAT(p.nombre, ' ', p.apellido_paterno) AS paciente,
       n.color,
       n.prioridad,
       e.motivo_ingreso,
       e.fecha_hora_ingreso,
       TIMESTAMPDIFF(MINUTE, e.fecha_hora_ingreso, NOW()) AS minutos_espera
FROM episodio_emergencia e
JOIN paciente p      ON p.id_paciente = e.id_paciente
JOIN triage t        ON t.id_episodio = e.id_episodio
JOIN nivel_triage n  ON n.id_nivel = t.id_nivel
WHERE e.estado = 'EN_ESPERA';

-- Estado de cada camilla o cubículo y quién la ocupa (RF-10, RF-34).
CREATE OR REPLACE VIEW v_ocupacion_espacios AS
SELECT es.id_espacio,
       es.clave,
       es.tipo,
       st.nombre AS estado,
       a.id_episodio,
       CONCAT(p.nombre, ' ', p.apellido_paterno) AS paciente
FROM espacio es
JOIN estado_espacio st             ON st.id_estado_espacio = es.id_estado_espacio
LEFT JOIN asignacion_espacio a     ON a.id_espacio = es.id_espacio
                                  AND a.fecha_hora_liberacion IS NULL
LEFT JOIN episodio_emergencia e    ON e.id_episodio = a.id_episodio
LEFT JOIN paciente p               ON p.id_paciente = e.id_paciente;


-- 3. AUDITORÍA (RT-17, RNF-06)
-- La tabla bitacora_auditoria ya existe en el script v1. El backend inserta una
-- fila por cada acción crítica: quién (id_usuario), qué (accion, tabla_afectada,
-- id_registro) y cuándo (fecha_hora, automática).

CREATE INDEX idx_bitacora_fecha         ON bitacora_auditoria (fecha_hora);
CREATE INDEX idx_bitacora_usuario_fecha ON bitacora_auditoria (id_usuario, fecha_hora);

-- Bitácora legible: usuario, rol y operación en una sola consulta.
CREATE OR REPLACE VIEW v_bitacora AS
SELECT b.id_bitacora,
       b.fecha_hora,
       u.usuario,
       CONCAT(u.nombre, ' ', u.apellido_paterno) AS nombre_usuario,
       r.nombre AS rol,
       b.accion,
       b.tabla_afectada,
       b.id_registro,
       b.id_episodio
FROM bitacora_auditoria b
JOIN usuario u ON u.id_usuario = b.id_usuario
JOIN rol r     ON r.id_rol = u.id_rol;
