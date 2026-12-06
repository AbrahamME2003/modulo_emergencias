-- emergencias_bd.sql  ·  Script v1
-- Módulo de Emergencias (ADS, ESCOM)  ·  MySQL 8
--
-- Contiene: 28 tablas, la vista v_resumen_cargos y los datos semilla.
-- Se puede ejecutar cuantas veces se quiera: borra y vuelve a crear la BD.
--
-- USUARIOS DE PRUEBA (todos con la misma contraseña, guardada con bcrypt):
--   ltorres  -> RECEPCIONISTA
--   drios    -> ENFERMERO
--   jsoto    -> MEDICO_GENERAL
--   evargas  -> MEDICO_URGENCIAS
--   Contraseña de prueba: Urgencias2026
--
-- NOTA PARA EL EQUIPO:
--   Los catálogos usan los mismos nombres de las enumeraciones del diagrama de
--   clases (ROJO, EN_LIMPIEZA, ALTA_MEDICA, MEDICO_GENERAL...). El frontend
--   debe mostrar las etiquetas legibles ("En limpieza", "Alta médica").
--   Este archivo NO se edita después de publicarse: los cambios van en
--   /bd/cambios/00X_descripcion.sql

DROP DATABASE IF EXISTS emergencias_bd;
CREATE DATABASE emergencias_bd CHARACTER SET utf8mb4;
USE emergencias_bd;


-- 1. CATÁLOGOS Y CONFIGURACIÓN (no dependen de otras tablas)

-- Roles del sistema. "honorario" es el costo fijo por rol (RN-21).
CREATE TABLE rol (
    id_rol    INT AUTO_INCREMENT PRIMARY KEY,
    nombre    VARCHAR(30)   NOT NULL UNIQUE,
    honorario DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    CONSTRAINT ck_rol_honorario CHECK (honorario >= 0)
) ENGINE=InnoDB;

-- Niveles de triage (RN-01). tiempo_max_min NULL = atención diferida.
CREATE TABLE nivel_triage (
    id_nivel       INT AUTO_INCREMENT PRIMARY KEY,
    color          VARCHAR(20)  NOT NULL UNIQUE,
    descripcion    VARCHAR(100) NOT NULL,
    prioridad      INT          NOT NULL UNIQUE,
    tiempo_max_min INT          NULL,
    CONSTRAINT ck_nivel_prioridad CHECK (prioridad BETWEEN 1 AND 5)
) ENGINE=InnoDB;

-- Estados de camillas y cubículos (RN-04).
CREATE TABLE estado_espacio (
    id_estado_espacio INT AUTO_INCREMENT PRIMARY KEY,
    nombre            VARCHAR(30) NOT NULL UNIQUE
) ENGINE=InnoDB;

-- Estados de una orden de estudio (RN-12).
CREATE TABLE estado_orden (
    id_estado_orden INT AUTO_INCREMENT PRIMARY KEY,
    nombre          VARCHAR(30) NOT NULL UNIQUE
) ENGINE=InnoDB;

-- Catálogo de estudios con su costo (RN-14).
CREATE TABLE tipo_estudio (
    id_tipo_estudio INT AUTO_INCREMENT PRIMARY KEY,
    categoria       VARCHAR(30)   NOT NULL,
    nombre          VARCHAR(100)  NOT NULL UNIQUE,
    costo           DECIMAL(10,2) NOT NULL,
    CONSTRAINT ck_tipo_estudio_costo CHECK (costo >= 0)
) ENGINE=InnoDB;

-- Tipos de egreso (RN-16).
CREATE TABLE tipo_egreso (
    id_tipo_egreso INT AUTO_INCREMENT PRIMARY KEY,
    nombre         VARCHAR(30) NOT NULL UNIQUE
) ENGINE=InnoDB;

-- Configuración del área: capacidad, proporción de personal y cargo de
-- hospitalización (RN-08, RN-09, RN-15). Se usa la fila más reciente.
CREATE TABLE configuracion_area (
    id_config             INT AUTO_INCREMENT PRIMARY KEY,
    capacidad_maxima      INT           NOT NULL,
    pacientes_por_personal INT          NOT NULL DEFAULT 5,
    cargo_hospitalizacion DECIMAL(10,2) NOT NULL DEFAULT 1000.00,
    dias_por_periodo      INT           NOT NULL DEFAULT 3,
    vigente_desde         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_config_capacidad CHECK (capacidad_maxima > 0),
    CONSTRAINT ck_config_proporcion CHECK (pacientes_por_personal > 0),
    CONSTRAINT ck_config_cargo CHECK (cargo_hospitalizacion >= 0),
    CONSTRAINT ck_config_dias CHECK (dias_por_periodo > 0)
) ENGINE=InnoDB;

-- Alertas de capacidad y de personal insuficiente (RN-08, RN-10).
CREATE TABLE alerta (
    id_alerta  INT AUTO_INCREMENT PRIMARY KEY,
    tipo       VARCHAR(30)  NOT NULL,
    mensaje    VARCHAR(255) NOT NULL,
    fecha_hora DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    activa     TINYINT(1)   NOT NULL DEFAULT 1,
    CONSTRAINT ck_alerta_tipo CHECK (tipo IN ('CAPACIDAD', 'PERSONAL_INSUFICIENTE'))
) ENGINE=InnoDB;

-- Catálogos de recursos con su precio (RN-13, RN-14).
CREATE TABLE medicamento (
    id_medicamento  INT AUTO_INCREMENT PRIMARY KEY,
    nombre          VARCHAR(100)  NOT NULL,
    presentacion    VARCHAR(100)  NULL,
    precio_unitario DECIMAL(10,2) NOT NULL,
    CONSTRAINT ck_medicamento_precio CHECK (precio_unitario >= 0)
) ENGINE=InnoDB;

CREATE TABLE insumo (
    id_insumo       INT AUTO_INCREMENT PRIMARY KEY,
    nombre          VARCHAR(100)  NOT NULL UNIQUE,
    unidad          VARCHAR(30)   NOT NULL,
    precio_unitario DECIMAL(10,2) NOT NULL,
    CONSTRAINT ck_insumo_precio CHECK (precio_unitario >= 0)
) ENGINE=InnoDB;

CREATE TABLE procedimiento (
    id_procedimiento INT AUTO_INCREMENT PRIMARY KEY,
    nombre           VARCHAR(100)  NOT NULL UNIQUE,
    costo            DECIMAL(10,2) NOT NULL,
    CONSTRAINT ck_procedimiento_costo CHECK (costo >= 0)
) ENGINE=InnoDB;

-- 2. USUARIOS, PACIENTES Y ESPACIOS

-- Personal del sistema. La contraseña se guarda con hash bcrypt (RT-13).
CREATE TABLE usuario (
    id_usuario         INT AUTO_INCREMENT PRIMARY KEY,
    nombre             VARCHAR(60)  NOT NULL,
    apellido_paterno   VARCHAR(60)  NOT NULL,
    apellido_materno   VARCHAR(60)  NULL,
    usuario            VARCHAR(30)  NOT NULL UNIQUE,
    correo             VARCHAR(100) NOT NULL UNIQUE,
    contrasena_hash    VARCHAR(100) NOT NULL,
    id_rol             INT          NOT NULL,
    cedula_profesional VARCHAR(20)  NULL,
    disponible         TINYINT(1)   NOT NULL DEFAULT 1,
    activo             TINYINT(1)   NOT NULL DEFAULT 1,
    CONSTRAINT fk_usuario_rol FOREIGN KEY (id_rol) REFERENCES rol (id_rol)
) ENGINE=InnoDB;

-- Pacientes. La CURP es única (no se permiten duplicados).
-- sexo: 'M' = masculino, 'F' = femenino.
CREATE TABLE paciente (
    id_paciente          INT AUTO_INCREMENT PRIMARY KEY,
    nombre               VARCHAR(60)  NOT NULL,
    apellido_paterno     VARCHAR(60)  NOT NULL,
    apellido_materno     VARCHAR(60)  NULL,
    edad                 INT          NOT NULL,
    sexo                 CHAR(1)      NOT NULL,
    curp                 CHAR(18)     NOT NULL UNIQUE,
    telefono_contacto    VARCHAR(15)  NOT NULL,
    familiar_responsable VARCHAR(100) NOT NULL,
    fecha_registro       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
                                      ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT ck_paciente_edad CHECK (edad BETWEEN 0 AND 120),
    CONSTRAINT ck_paciente_sexo CHECK (sexo IN ('M', 'F'))
) ENGINE=InnoDB;

-- Camillas y cubículos. tipo: CAMILLA o CUBICULO. El estado nace Disponible.
CREATE TABLE espacio (
    id_espacio        INT AUTO_INCREMENT PRIMARY KEY,
    clave             VARCHAR(20)  NOT NULL UNIQUE,
    tipo              VARCHAR(20)  NOT NULL,
    id_estado_espacio INT          NOT NULL DEFAULT 1,
    observaciones     VARCHAR(255) NULL,
    CONSTRAINT ck_espacio_tipo CHECK (tipo IN ('CAMILLA', 'CUBICULO')),
    CONSTRAINT fk_espacio_estado FOREIGN KEY (id_estado_espacio)
        REFERENCES estado_espacio (id_estado_espacio)
) ENGINE=InnoDB;


-- 3. EPISODIO DE EMERGENCIA (tabla central)

-- Una atención desde el ingreso hasta el egreso. La fecha y hora del ingreso
-- se generan solas (RT-06). estado: PENDIENTE_TRIAGE, EN_ESPERA, EN_ATENCION
-- o EGRESADO.
CREATE TABLE episodio_emergencia (
    id_episodio      INT AUTO_INCREMENT PRIMARY KEY,
    id_paciente      INT          NOT NULL,
    id_recepcionista INT          NOT NULL,
    fecha_hora_ingreso DATETIME   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    motivo_ingreso   VARCHAR(255) NOT NULL,
    estado           VARCHAR(20)  NOT NULL DEFAULT 'PENDIENTE_TRIAGE',
    CONSTRAINT ck_episodio_estado CHECK (estado IN
        ('PENDIENTE_TRIAGE', 'EN_ESPERA', 'EN_ATENCION', 'EGRESADO')),
    CONSTRAINT fk_episodio_paciente FOREIGN KEY (id_paciente)
        REFERENCES paciente (id_paciente),
    CONSTRAINT fk_episodio_recepcionista FOREIGN KEY (id_recepcionista)
        REFERENCES usuario (id_usuario),
    INDEX idx_episodio_estado (estado)
) ENGINE=InnoDB;


-- 4. LO QUE CUELGA DEL EPISODIO

-- Triage: un solo registro por episodio (RN-01, RN-03).
CREATE TABLE triage (
    id_triage    INT AUTO_INCREMENT PRIMARY KEY,
    id_episodio  INT      NOT NULL UNIQUE,
    id_nivel     INT      NOT NULL,
    id_enfermero INT      NOT NULL,
    fecha_hora   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_triage_episodio FOREIGN KEY (id_episodio)
        REFERENCES episodio_emergencia (id_episodio),
    CONSTRAINT fk_triage_nivel FOREIGN KEY (id_nivel)
        REFERENCES nivel_triage (id_nivel),
    CONSTRAINT fk_triage_enfermero FOREIGN KEY (id_enfermero)
        REFERENCES usuario (id_usuario)
) ENGINE=InnoDB;

-- Signos vitales: historial de mediciones, no se sobrescribe (RF-09).
CREATE TABLE signos_vitales (
    id_signos             INT AUTO_INCREMENT PRIMARY KEY,
    id_episodio           INT          NOT NULL,
    id_enfermero          INT          NOT NULL,
    presion_sistolica     INT          NOT NULL,
    presion_diastolica    INT          NOT NULL,
    frecuencia_cardiaca   INT          NOT NULL,
    frecuencia_respiratoria INT        NOT NULL,
    temperatura           DECIMAL(4,1) NOT NULL,
    saturacion_oxigeno    INT          NOT NULL,
    glucosa_capilar       INT          NOT NULL,
    escala_dolor          INT          NOT NULL,
    fecha_hora            DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_signos_dolor CHECK (escala_dolor BETWEEN 0 AND 10),
    CONSTRAINT fk_signos_episodio FOREIGN KEY (id_episodio)
        REFERENCES episodio_emergencia (id_episodio),
    CONSTRAINT fk_signos_enfermero FOREIGN KEY (id_enfermero)
        REFERENCES usuario (id_usuario),
    INDEX idx_signos_episodio_fecha (id_episodio, fecha_hora)
) ENGINE=InnoDB;

-- Qué episodio ocupó qué espacio y durante cuánto tiempo (RN-05, RN-06, RN-07).
-- fecha_hora_liberacion NULL = el paciente sigue en el espacio.
CREATE TABLE asignacion_espacio (
    id_asignacion         INT AUTO_INCREMENT PRIMARY KEY,
    id_episodio           INT      NOT NULL,
    id_espacio            INT      NOT NULL,
    id_enfermero          INT      NOT NULL,
    fecha_hora_asignacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_hora_liberacion DATETIME NULL,
    CONSTRAINT fk_asignacion_episodio FOREIGN KEY (id_episodio)
        REFERENCES episodio_emergencia (id_episodio),
    CONSTRAINT fk_asignacion_espacio FOREIGN KEY (id_espacio)
        REFERENCES espacio (id_espacio),
    CONSTRAINT fk_asignacion_enfermero FOREIGN KEY (id_enfermero)
        REFERENCES usuario (id_usuario),
    INDEX idx_asignacion_activa (id_espacio, fecha_hora_liberacion)
) ENGINE=InnoDB;

-- Nota de valoración del médico general (RF-13, RF-14).
CREATE TABLE valoracion_medica (
    id_valoracion          INT AUTO_INCREMENT PRIMARY KEY,
    id_episodio            INT          NOT NULL,
    id_medico              INT          NOT NULL,
    motivo_consulta        VARCHAR(255) NOT NULL,
    antecedentes           TEXT         NOT NULL,
    diagnostico_preliminar VARCHAR(255) NOT NULL,
    indicaciones           TEXT         NOT NULL,
    observaciones          TEXT         NULL,
    evolucion              TEXT         NOT NULL,
    fecha_hora             DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_valoracion_episodio FOREIGN KEY (id_episodio)
        REFERENCES episodio_emergencia (id_episodio),
    CONSTRAINT fk_valoracion_medico FOREIGN KEY (id_medico)
        REFERENCES usuario (id_usuario)
) ENGINE=InnoDB;

-- Órdenes de estudio (RN-11, RN-12). El costo se copia al solicitar.
CREATE TABLE orden_estudio (
    id_orden         INT AUTO_INCREMENT PRIMARY KEY,
    id_episodio      INT           NOT NULL,
    id_tipo_estudio  INT           NOT NULL,
    id_medico        INT           NOT NULL,
    id_estado_orden  INT           NOT NULL DEFAULT 1,
    indicacion_clinica VARCHAR(255) NOT NULL,
    costo_aplicado   DECIMAL(10,2) NOT NULL,
    fecha_solicitud  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_orden_costo CHECK (costo_aplicado >= 0),
    CONSTRAINT fk_orden_episodio FOREIGN KEY (id_episodio)
        REFERENCES episodio_emergencia (id_episodio),
    CONSTRAINT fk_orden_tipo FOREIGN KEY (id_tipo_estudio)
        REFERENCES tipo_estudio (id_tipo_estudio),
    CONSTRAINT fk_orden_medico FOREIGN KEY (id_medico)
        REFERENCES usuario (id_usuario),
    CONSTRAINT fk_orden_estado FOREIGN KEY (id_estado_orden)
        REFERENCES estado_orden (id_estado_orden)
) ENGINE=InnoDB;

-- Recursos consumidos durante la atención (RN-13). Cada registro guarda el
-- precio vigente en ese momento, para que un cambio posterior en el catálogo
-- no altere la cuenta. La cantidad debe ser mayor que 0.
CREATE TABLE medicamento_administrado (
    id_med_admin   INT AUTO_INCREMENT PRIMARY KEY,
    id_episodio    INT           NOT NULL,
    id_medicamento INT           NOT NULL,
    id_usuario     INT           NOT NULL,
    dosis          VARCHAR(50)   NULL,
    via            VARCHAR(50)   NULL,
    cantidad       INT           NOT NULL,
    precio_aplicado DECIMAL(10,2) NOT NULL,
    fecha_hora     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_med_admin_cantidad CHECK (cantidad > 0),
    CONSTRAINT ck_med_admin_precio CHECK (precio_aplicado >= 0),
    CONSTRAINT fk_med_admin_episodio FOREIGN KEY (id_episodio)
        REFERENCES episodio_emergencia (id_episodio),
    CONSTRAINT fk_med_admin_medicamento FOREIGN KEY (id_medicamento)
        REFERENCES medicamento (id_medicamento),
    CONSTRAINT fk_med_admin_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuario (id_usuario)
) ENGINE=InnoDB;

CREATE TABLE insumo_utilizado (
    id_insumo_uso   INT AUTO_INCREMENT PRIMARY KEY,
    id_episodio     INT           NOT NULL,
    id_insumo       INT           NOT NULL,
    id_usuario      INT           NOT NULL,
    cantidad        INT           NOT NULL,
    precio_aplicado DECIMAL(10,2) NOT NULL,
    fecha_hora      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_insumo_uso_cantidad CHECK (cantidad > 0),
    CONSTRAINT ck_insumo_uso_precio CHECK (precio_aplicado >= 0),
    CONSTRAINT fk_insumo_uso_episodio FOREIGN KEY (id_episodio)
        REFERENCES episodio_emergencia (id_episodio),
    CONSTRAINT fk_insumo_uso_insumo FOREIGN KEY (id_insumo)
        REFERENCES insumo (id_insumo),
    CONSTRAINT fk_insumo_uso_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuario (id_usuario)
) ENGINE=InnoDB;

CREATE TABLE procedimiento_realizado (
    id_proc_real     INT AUTO_INCREMENT PRIMARY KEY,
    id_episodio      INT           NOT NULL,
    id_procedimiento INT           NOT NULL,
    id_usuario       INT           NOT NULL,
    cantidad         INT           NOT NULL DEFAULT 1,
    observaciones    VARCHAR(255)  NULL,
    costo_aplicado   DECIMAL(10,2) NOT NULL,
    fecha_hora       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_proc_real_cantidad CHECK (cantidad > 0),
    CONSTRAINT ck_proc_real_costo CHECK (costo_aplicado >= 0),
    CONSTRAINT fk_proc_real_episodio FOREIGN KEY (id_episodio)
        REFERENCES episodio_emergencia (id_episodio),
    CONSTRAINT fk_proc_real_procedimiento FOREIGN KEY (id_procedimiento)
        REFERENCES procedimiento (id_procedimiento),
    CONSTRAINT fk_proc_real_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuario (id_usuario)
) ENGINE=InnoDB;

-- Cuenta del episodio: una línea por concepto (RN-14, RN-15, RN-21).
-- El total NO se guarda, lo calcula la vista v_resumen_cargos.
CREATE TABLE cargo (
    id_cargo         INT AUTO_INCREMENT PRIMARY KEY,
    id_episodio      INT           NOT NULL,
    concepto         VARCHAR(50)   NOT NULL,
    descripcion      VARCHAR(255)  NULL,
    base_calculo     VARCHAR(100)  NULL,
    importe          DECIMAL(10,2) NOT NULL,
    fecha_generacion DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_cargo_importe CHECK (importe >= 0),
    CONSTRAINT fk_cargo_episodio FOREIGN KEY (id_episodio)
        REFERENCES episodio_emergencia (id_episodio),
    INDEX idx_cargo_episodio (id_episodio)
) ENGINE=InnoDB;

-- Egreso: a lo más uno por episodio (RN-16, RN-17).
-- dias_estancia se usa en hospitalización (RN-15).
-- honorario_especialista: rango permitido de $1,200 a $2,000 (RN-21).
CREATE TABLE egreso (
    id_egreso             INT AUTO_INCREMENT PRIMARY KEY,
    id_episodio           INT           NOT NULL UNIQUE,
    id_tipo_egreso        INT           NOT NULL,
    id_medico             INT           NOT NULL,
    fecha_hora            DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resumen_clinico       VARCHAR(1000) NOT NULL,
    dias_estancia         INT           NULL,
    honorario_especialista DECIMAL(10,2) NULL,
    CONSTRAINT ck_egreso_dias CHECK (dias_estancia IS NULL OR dias_estancia >= 0),
    CONSTRAINT ck_egreso_honorario CHECK (honorario_especialista IS NULL
        OR honorario_especialista BETWEEN 1200 AND 2000),
    CONSTRAINT fk_egreso_episodio FOREIGN KEY (id_episodio)
        REFERENCES episodio_emergencia (id_episodio),
    CONSTRAINT fk_egreso_tipo FOREIGN KEY (id_tipo_egreso)
        REFERENCES tipo_egreso (id_tipo_egreso),
    CONSTRAINT fk_egreso_medico FOREIGN KEY (id_medico)
        REFERENCES usuario (id_usuario)
) ENGINE=InnoDB;

-- Trazabilidad: quién hizo qué y cuándo (RNF-06). id_episodio es opcional
-- porque hay acciones que no pertenecen a un episodio (por ejemplo, el login).
CREATE TABLE bitacora_auditoria (
    id_bitacora    INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario     INT          NOT NULL,
    id_episodio    INT          NULL,
    accion         VARCHAR(50)  NOT NULL,
    tabla_afectada VARCHAR(50)  NULL,
    id_registro    INT          NULL,
    fecha_hora     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_bitacora_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuario (id_usuario),
    CONSTRAINT fk_bitacora_episodio FOREIGN KEY (id_episodio)
        REFERENCES episodio_emergencia (id_episodio)
) ENGINE=InnoDB;

-- Receta: la emite el médico de urgencias al egreso (RN-17, RN-18).
CREATE TABLE receta (
    id_receta     INT AUTO_INCREMENT PRIMARY KEY,
    id_egreso     INT      NOT NULL UNIQUE,
    id_medico     INT      NOT NULL,
    fecha_emision DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_receta_egreso FOREIGN KEY (id_egreso)
        REFERENCES egreso (id_egreso),
    CONSTRAINT fk_receta_medico FOREIGN KEY (id_medico)
        REFERENCES usuario (id_usuario)
) ENGINE=InnoDB;

CREATE TABLE detalle_receta (
    id_detalle     INT AUTO_INCREMENT PRIMARY KEY,
    id_receta      INT          NOT NULL,
    id_medicamento INT          NOT NULL,
    dosis          VARCHAR(50)  NOT NULL,
    frecuencia     VARCHAR(50)  NOT NULL,
    duracion       VARCHAR(50)  NOT NULL,
    indicaciones   VARCHAR(255) NOT NULL,
    CONSTRAINT fk_detalle_receta FOREIGN KEY (id_receta)
        REFERENCES receta (id_receta),
    CONSTRAINT fk_detalle_medicamento FOREIGN KEY (id_medicamento)
        REFERENCES medicamento (id_medicamento)
) ENGINE=InnoDB;


-- 5. VISTA: total de la cuenta por episodio (RN-14)
CREATE VIEW v_resumen_cargos AS
SELECT id_episodio,
       COUNT(*)     AS conceptos,
       SUM(importe) AS total
FROM cargo
GROUP BY id_episodio;


-- ============================================================================
-- 6. DATOS SEMILLA
-- ============================================================================

-- Roles. Honorarios fijos por rol (RN-21). El recepcionista no cobra.
INSERT INTO rol (nombre, honorario) VALUES
    ('RECEPCIONISTA',    0.00),
    ('ENFERMERO',      200.00),
    ('MEDICO_GENERAL', 500.00),
    ('MEDICO_URGENCIAS', 1000.00);

-- Niveles de triage con su tiempo de referencia (RN-01).
INSERT INTO nivel_triage (color, descripcion, prioridad, tiempo_max_min) VALUES
    ('ROJO',     'Crítico',         1, 0),
    ('NARANJA',  'Muy urgente',     2, 15),
    ('AMARILLO', 'Urgente',         3, 30),
    ('VERDE',    'Menor urgencia',  4, 60),
    ('AZUL',     'No urgente',      5, NULL);

INSERT INTO estado_espacio (nombre) VALUES
    ('DISPONIBLE'), ('OCUPADO'), ('EN_LIMPIEZA'), ('FUERA_DE_SERVICIO');

INSERT INTO estado_orden (nombre) VALUES
    ('SOLICITADO'), ('EN_PROCESO'), ('CAPTURADO'), ('VALIDADO');

INSERT INTO tipo_egreso (nombre) VALUES
    ('ALTA_MEDICA'), ('OBSERVACION'), ('REFERENCIA'),
    ('HOSPITALIZACION'), ('ALTA_VOLUNTARIA');

-- Configuración inicial del área (RN-08, RN-09, RN-15).
INSERT INTO configuracion_area
    (capacidad_maxima, pacientes_por_personal, cargo_hospitalizacion, dias_por_periodo)
VALUES (200, 5, 1000.00, 3);

-- Precios de referencia (MXN). Hospitalización y honorarios salen del documento
-- del proyecto (RN-15 y RN-21). Lo demás viene de fuentes públicas:
--   Estudios: Tabulador de Cuotas de Recuperación del INCMNSZ (vigente al
--   16/feb/2026), nivel 7 (cuota máxima).
--   Procedimientos: tabuladores de cuotas de recuperación del Hospital Juárez
--   de México (2025) y del INNN, cuota máxima.
--   Medicamentos e insumos: precio de lista en farmacias y tiendas de México.
-- Estudios.
INSERT INTO tipo_estudio (categoria, nombre, costo) VALUES
    ('LABORATORIO',        'Biometría hemática',         166.00),
    ('LABORATORIO',        'Química sanguínea',          170.00),
    ('LABORATORIO',        'Examen general de orina',    135.00),
    ('RADIOGRAFIA',        'Radiografía de tórax',       560.00),
    ('ULTRASONIDO',        'Ultrasonido abdominal',     1937.00),
    ('TOMOGRAFIA',         'Tomografía de cráneo',      3594.00),
    ('ELECTROCARDIOGRAMA', 'Electrocardiograma',         563.00);

-- Medicamentos, insumos y procedimientos. Precio por unidad (tableta,
-- ampolleta, pieza, par o paquete).
INSERT INTO medicamento (nombre, presentacion, precio_unitario) VALUES
    ('Paracetamol',    'Tableta 500 mg',         2.00),
    ('Ketorolaco',     'Ampolleta 30 mg/mL',    16.30),
    ('Omeprazol',      'Ampolleta 40 mg',       77.00),
    ('Metoclopramida', 'Ampolleta 10 mg',       18.33),
    ('Solución salina','Bolsa 0.9 % 500 mL',    62.22);

INSERT INTO insumo (nombre, unidad, precio_unitario) VALUES
    ('Jeringa desechable',          'pieza',    5.40),
    ('Gasas estériles',             'paquete', 26.00),
    ('Guantes de látex',            'par',      4.00),
    ('Catéter intravenoso',         'pieza',    9.99),
    ('Venda elástica',              'pieza',   32.00);

INSERT INTO procedimiento (nombre, costo) VALUES
    ('Curación',      388.00),
    ('Canalización',  330.00),
    ('Sutura simple', 440.00);

-- Usuarios de prueba (uno por rol). Contraseña: ver encabezado del archivo.
-- id_rol: 1 = RECEPCIONISTA, 2 = ENFERMERO, 3 = MEDICO_GENERAL,
--         4 = MEDICO_URGENCIAS.
INSERT INTO usuario
    (nombre, apellido_paterno, usuario, correo, contrasena_hash, id_rol, cedula_profesional)
VALUES
    ('Lucía',  'Torres', 'ltorres', 'ltorres@hospital.mx', '$2b$10$F3.53GS2BBKuqRNI/qrOCu1CEp16i0AxghLZm2pFVUFNkv09JiV5i', 1, NULL),
    ('Daniel', 'Ríos',   'drios',   'drios@hospital.mx',   '$2b$10$F3.53GS2BBKuqRNI/qrOCu1CEp16i0AxghLZm2pFVUFNkv09JiV5i', 2, 'CED-0000001'),
    ('Javier', 'Soto',   'jsoto',   'jsoto@hospital.mx',   '$2b$10$F3.53GS2BBKuqRNI/qrOCu1CEp16i0AxghLZm2pFVUFNkv09JiV5i', 3, 'CED-0000002'),
    ('Elena',  'Vargas', 'evargas', 'evargas@hospital.mx', '$2b$10$F3.53GS2BBKuqRNI/qrOCu1CEp16i0AxghLZm2pFVUFNkv09JiV5i', 4, 'CED-0000003');

-- Espacios del área: 8 camillas y 4 cubículos, todos Disponibles, salvo el
-- cubículo 12, que está fuera de servicio por mantenimiento.
INSERT INTO espacio (clave, tipo, id_estado_espacio, observaciones) VALUES
    ('Camilla 01',   'CAMILLA',  1, NULL),
    ('Camilla 02',   'CAMILLA',  1, NULL),
    ('Camilla 03',   'CAMILLA',  1, NULL),
    ('Camilla 04',   'CAMILLA',  1, NULL),
    ('Camilla 05',   'CAMILLA',  1, NULL),
    ('Camilla 06',   'CAMILLA',  1, NULL),
    ('Camilla 07',   'CAMILLA',  1, NULL),
    ('Camilla 08',   'CAMILLA',  1, NULL),
    ('Cubículo 09',  'CUBICULO', 1, NULL),
    ('Cubículo 10',  'CUBICULO', 1, NULL),
    ('Cubículo 11',  'CUBICULO', 1, NULL),
    ('Cubículo 12',  'CUBICULO', 4, 'Mantenimiento');
