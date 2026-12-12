-- ============================================================================
-- Sistema de Control de Personal (SCP) - Esquema Físico MySQL 8.x / MariaDB 10.x
-- Fuente: Diseño de datos.pdf (§§2.1, 3.2-3.5), SRS (§3.2) y Decisiones Fase 3
-- Motor: InnoDB | Charset: utf8mb4 | Collation: utf8mb4_spanish_ci
-- ============================================================================

CREATE DATABASE IF NOT EXISTS scp_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_spanish_ci;

USE scp_db;

-- 1. Turnos (RF-02.1)
CREATE TABLE IF NOT EXISTS turno (
  id_turno INT AUTO_INCREMENT PRIMARY KEY,
  tipo VARCHAR(20) NOT NULL,
  hora_inicio TIME NOT NULL,
  tolerancia_minutos INT NOT NULL DEFAULT 10,
  CONSTRAINT uq_turno_tipo UNIQUE (tipo),
  CONSTRAINT chk_turno_tolerancia CHECK (tolerancia_minutos >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- 2. Empleados y credenciales de acceso (RF-01.1, RF-01.2, RF-01.3, RF-06)
CREATE TABLE IF NOT EXISTS empleado (
  id_empleado INT AUTO_INCREMENT PRIMARY KEY,
  numero_empleado VARCHAR(20) NOT NULL,
  curp CHAR(18) NOT NULL,
  nombre VARCHAR(120) NOT NULL,
  fecha_nacimiento DATE NULL,
  fecha_ingreso DATE NOT NULL,
  departamento VARCHAR(60) NOT NULL,
  estado VARCHAR(12) NOT NULL DEFAULT 'Activo',
  usuario VARCHAR(60) NOT NULL,
  contrasena_hash VARCHAR(255) NOT NULL,
  rol VARCHAR(15) NOT NULL DEFAULT 'EMPLEADO',
  intentos_fallidos INT NOT NULL DEFAULT 0,
  id_turno INT NOT NULL,
  fecha_modificacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_empleado_numero UNIQUE (numero_empleado),
  CONSTRAINT uq_empleado_curp UNIQUE (curp),
  CONSTRAINT uq_empleado_usuario UNIQUE (usuario),
  CONSTRAINT chk_empleado_estado CHECK (estado IN ('Activo', 'Inactivo')),
  CONSTRAINT chk_empleado_rol CHECK (rol IN ('RRHH', 'SUPERVISOR', 'EMPLEADO')),
  CONSTRAINT chk_empleado_intentos CHECK (intentos_fallidos >= 0),
  CONSTRAINT fk_empleado_turno FOREIGN KEY (id_turno) REFERENCES turno(id_turno)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  INDEX idx_empleado_turno_estado (id_turno, estado),
  INDEX idx_empleado_departamento (departamento)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- 3. Asistencia diaria por empleado y turno (RF-02.2)
CREATE TABLE IF NOT EXISTS asistencia (
  id_asistencia BIGINT AUTO_INCREMENT PRIMARY KEY,
  id_empleado INT NOT NULL,
  id_turno INT NOT NULL,
  fecha DATE NOT NULL,
  hora_entrada TIME NULL,
  hora_salida TIME NULL,
  estado VARCHAR(25) NOT NULL,
  CONSTRAINT uq_asistencia_empleado_fecha UNIQUE (id_empleado, fecha),
  CONSTRAINT chk_asistencia_estado CHECK (
    estado IN ('ASISTENCIA', 'RETARDO', 'FALTA_INJUSTIFICADA', 'FALTA_JUSTIFICADA')
  ),
  CONSTRAINT fk_asistencia_empleado FOREIGN KEY (id_empleado) REFERENCES empleado(id_empleado)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_asistencia_turno FOREIGN KEY (id_turno) REFERENCES turno(id_turno)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  INDEX idx_asistencia_fecha_turno (fecha, id_turno)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- 4. Solicitudes de permisos y vacaciones (RF-03)
CREATE TABLE IF NOT EXISTS solicitud (
  id_solicitud BIGINT AUTO_INCREMENT PRIMARY KEY,
  id_empleado INT NOT NULL,
  id_procesador INT NULL,
  fecha_solicitud DATE NOT NULL,
  fecha_inicio DATE NOT NULL,
  fecha_fin DATE NOT NULL,
  motivo TEXT NOT NULL,
  tipo VARCHAR(30) NOT NULL,
  estado VARCHAR(15) NOT NULL DEFAULT 'PENDIENTE',
  CONSTRAINT chk_solicitud_fechas CHECK (fecha_fin >= fecha_inicio),
  CONSTRAINT chk_solicitud_tipo CHECK (
    tipo IN ('Permiso con goce de sueldo', 'Permiso sin goce de sueldo', 'Vacaciones')
  ),
  CONSTRAINT chk_solicitud_estado CHECK (
    estado IN ('PENDIENTE', 'APROBADA', 'RECHAZADA')
  ),
  CONSTRAINT fk_solicitud_empleado FOREIGN KEY (id_empleado) REFERENCES empleado(id_empleado)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_solicitud_procesador FOREIGN KEY (id_procesador) REFERENCES empleado(id_empleado)
    ON UPDATE CASCADE ON DELETE SET NULL,
  INDEX idx_solicitud_estado_fecha (estado, fecha_solicitud),
  INDEX idx_solicitud_empleado (id_empleado)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- 5. Historial de incidencias automático y de solo lectura (RF-04)
CREATE TABLE IF NOT EXISTS incidencia (
  id_incidencia BIGINT AUTO_INCREMENT PRIMARY KEY,
  id_empleado INT NOT NULL,
  fecha DATE NOT NULL,
  tipo VARCHAR(30) NOT NULL,
  origen VARCHAR(30) NOT NULL,
  descripcion TEXT NOT NULL,
  id_asistencia BIGINT NULL,
  id_solicitud BIGINT NULL,
  CONSTRAINT chk_incidencia_tipo CHECK (
    tipo IN ('Retardo', 'Falta injustificada', 'Falta justificada', 'Permiso', 'Suspensión')
  ),
  CONSTRAINT fk_incidencia_empleado FOREIGN KEY (id_empleado) REFERENCES empleado(id_empleado)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_incidencia_asistencia FOREIGN KEY (id_asistencia) REFERENCES asistencia(id_asistencia)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_incidencia_solicitud FOREIGN KEY (id_solicitud) REFERENCES solicitud(id_solicitud)
    ON UPDATE CASCADE ON DELETE SET NULL,
  INDEX idx_incidencia_empleado_fecha (id_empleado, fecha DESC),
  INDEX idx_incidencia_tipo (tipo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- 6. Cobertura de turno (RF-02.2, P-09)
CREATE TABLE IF NOT EXISTS cobertura (
  id_cobertura BIGINT AUTO_INCREMENT PRIMARY KEY,
  id_empleado INT NOT NULL COMMENT 'Empleado sustituto',
  id_empleado_ausente INT NOT NULL COMMENT 'Empleado ausente sustituido',
  id_asistencia BIGINT NOT NULL COMMENT 'Registro de falta que origina la cobertura',
  id_turno INT NOT NULL,
  fecha DATE NOT NULL,
  observacion TEXT NULL,
  CONSTRAINT uq_cobertura_asistencia UNIQUE (id_asistencia),
  CONSTRAINT fk_cobertura_sustituto FOREIGN KEY (id_empleado) REFERENCES empleado(id_empleado)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_cobertura_ausente FOREIGN KEY (id_empleado_ausente) REFERENCES empleado(id_empleado)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_cobertura_asistencia FOREIGN KEY (id_asistencia) REFERENCES asistencia(id_asistencia)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_cobertura_turno FOREIGN KEY (id_turno) REFERENCES turno(id_turno)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  INDEX idx_cobertura_fecha_turno (fecha, id_turno)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- 7. Log de actividad para operaciones críticas (RNF-02)
CREATE TABLE IF NOT EXISTS log_actividad (
  id_log BIGINT AUTO_INCREMENT PRIMARY KEY,
  id_usuario INT NULL,
  accion VARCHAR(60) NOT NULL,
  entidad VARCHAR(40) NOT NULL,
  id_registro VARCHAR(40) NULL,
  detalle TEXT NOT NULL,
  fecha_hora DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_log_usuario FOREIGN KEY (id_usuario) REFERENCES empleado(id_empleado)
    ON UPDATE CASCADE ON DELETE SET NULL,
  INDEX idx_log_fecha (fecha_hora DESC),
  INDEX idx_log_entidad (entidad)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;
