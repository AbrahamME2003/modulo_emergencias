// Reglas y consultas de pacientes (CU-01 Registrar, CU-02 Consultar, CU-03 Actualizar).
const { query } = require('../config/db');
const ErrorApp = require('../utils/ErrorApp');
const { registrarBitacora } = require('../utils/bitacora');

const COLUMNAS = `id_paciente, nombre, apellido_paterno, apellido_materno, edad, sexo, curp,
                  telefono_contacto, familiar_responsable, fecha_registro, fecha_actualizacion`;

// RF-02: buscar por identificador, CURP o nombre (CU-02).
// Si no se manda nada, regresa los 50 más recientes (pantalla principal, mockup 02).
async function buscar({ id, curp, nombre }) {
  if (id) {
    return query(`SELECT ${COLUMNAS} FROM paciente WHERE id_paciente = ?`, [id]);
  }
  if (curp) {
    return query(`SELECT ${COLUMNAS} FROM paciente WHERE curp = ?`, [curp.trim().toUpperCase()]);
  }
  if (nombre) {
    // CONCAT_WS une nombre y apellidos con espacios; LIKE '%texto%' busca coincidencias parciales.
    return query(
      `SELECT ${COLUMNAS} FROM paciente
        WHERE CONCAT_WS(' ', nombre, apellido_paterno, apellido_materno) LIKE ?
        ORDER BY apellido_paterno, nombre
        LIMIT 50`,
      [`%${nombre.trim()}%`]
    );
  }
  return query(`SELECT ${COLUMNAS} FROM paciente ORDER BY fecha_actualizacion DESC LIMIT 50`);
}

async function obtenerPorId(id) {
  const [paciente] = await query(`SELECT ${COLUMNAS} FROM paciente WHERE id_paciente = ?`, [id]);
  if (!paciente) {
    throw new ErrorApp('ERR-03', 'El paciente no existe en el sistema.', 404);
  }
  return paciente;
}

// TA-CU01-03: si la CURP ya está registrada, no se crea un duplicado; se avisa
// y se regresa el id del registro existente para que el recepcionista lo consulte.
async function revisarCurpDisponible(curp, idPacienteActual = null) {
  const [existente] = await query('SELECT id_paciente FROM paciente WHERE curp = ?', [curp]);
  if (existente && existente.id_paciente !== idPacienteActual) {
    throw new ErrorApp('ERR-02', 'Ya existe un paciente registrado con esa CURP.', 409, {
      id_paciente_existente: existente.id_paciente,
    });
  }
}

// RF-01
async function registrar(datos, idUsuario) {
  await revisarCurpDisponible(datos.curp);

  const resultado = await query(
    `INSERT INTO paciente
       (nombre, apellido_paterno, apellido_materno, edad, sexo, curp, telefono_contacto, familiar_responsable)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      datos.nombre,
      datos.apellido_paterno,
      datos.apellido_materno,
      datos.edad,
      datos.sexo,
      datos.curp,
      datos.telefono_contacto,
      datos.familiar_responsable,
    ]
  );

  // insertId es el id AUTO_INCREMENT que MySQL le asignó al nuevo paciente.
  const idPaciente = resultado.insertId;
  await registrarBitacora(idUsuario, 'REGISTRAR_PACIENTE', { tabla: 'paciente', idRegistro: idPaciente });
  return obtenerPorId(idPaciente);
}

// RF-03: solo se actualizan los campos que llegan.
async function actualizar(id, datos, idUsuario) {
  await obtenerPorId(id); // si no existe → ERR-03
  if (datos.curp) {
    await revisarCurpDisponible(datos.curp, id);
  }

  // Armamos "nombre = ?, edad = ?" solo con los campos recibidos.
  // ¿Es seguro meter los nombres de columna en el texto? Sí, porque las llaves
  // vienen del esquema de zod (validar.js descarta cualquier campo extra);
  // los VALORES siempre van como parámetros "?".
  const campos = Object.keys(datos);
  const asignaciones = campos.map((campo) => `${campo} = ?`).join(', ');
  const valores = campos.map((campo) => datos[campo]);

  await query(`UPDATE paciente SET ${asignaciones} WHERE id_paciente = ?`, [...valores, id]);
  await registrarBitacora(idUsuario, 'ACTUALIZAR_PACIENTE', { tabla: 'paciente', idRegistro: id });
  return obtenerPorId(id);
}

// CU-05: episodios de un paciente, para buscar sus cargos por paciente.
async function episodiosDe(id) {
  await obtenerPorId(id); // verifica que el paciente exista (ERR-03 si no)
  return query(
    `SELECT id_episodio, estado, motivo_ingreso, fecha_hora_ingreso
       FROM episodio_emergencia
      WHERE id_paciente  = ?
      ORDER BY fecha_hora_ingreso DESC`,
    [id]
  );
}

module.exports = { buscar, obtenerPorId, registrar, actualizar, episodiosDe };