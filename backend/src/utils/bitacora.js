// Registro de auditoría: quién hizo qué, sobre qué registro y cuándo
// (RNF-06 trazabilidad, RT-17). La fecha y hora la pone MySQL sola.
//
// Uso: await registrarBitacora(req.usuario.id, 'CREAR_PACIENTE', { tabla: 'paciente', idRegistro: 5 });
//
// "ejecutor" permite usarla dentro de una transacción: si se pasa la conexión
// de la transacción, la bitácora se guarda o se deshace junto con lo demás.
const { pool } = require('../config/db');

async function registrarBitacora(idUsuario, accion, opciones = {}, ejecutor = pool) {
  const { tabla = null, idRegistro = null, idEpisodio = null } = opciones;
  await ejecutor.execute(
    `INSERT INTO bitacora_auditoria (id_usuario, id_episodio, accion, tabla_afectada, id_registro)
     VALUES (?, ?, ?, ?, ?)`,
    [idUsuario, idEpisodio, accion, tabla, idRegistro]
  );
}

module.exports = { registrarBitacora };
