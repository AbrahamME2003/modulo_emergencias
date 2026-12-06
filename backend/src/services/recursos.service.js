// Recursos consumidos durante la atención (CU-16, RF-19 a RF-21, RN-13).
//
// Los tres tipos (medicamento, insumo, procedimiento) funcionan igual: se busca
// el precio en su catálogo, se copia al registro (precio_aplicado / costo_aplicado)
// y se guarda quién lo aplicó y cuándo. Para no escribir tres veces el mismo
// código, cada tipo se describe con un objeto de configuración.
const { query } = require('../config/db');
const ErrorApp = require('../utils/ErrorApp');
const { registrarBitacora } = require('../utils/bitacora');
const episodiosService = require('./episodios.service');

const TIPOS = {
  medicamento: {
    catalogo: 'SELECT precio_unitario AS precio FROM medicamento WHERE id_medicamento = ?',
    idCampo: 'id_medicamento',
    insertar: `INSERT INTO medicamento_administrado
                 (id_episodio, id_medicamento, id_usuario, cantidad, dosis, via, precio_aplicado)
               VALUES (?, ?, ?, ?, ?, ?, ?)`,
    // Los valores en el MISMO orden que las columnas del INSERT.
    valores: (d, ep, usr, precio) => [ep, d.id_medicamento, usr, d.cantidad, d.dosis ?? null, d.via ?? null, precio],
    tabla: 'medicamento_administrado',
    accion: 'REGISTRAR_MEDICAMENTO',
    error: { codigo: 'ERR-15', mensaje: 'No se pudo registrar el medicamento administrado: no existe en el catálogo.' },
    mensaje: 'MSG-13',
  },
  insumo: {
    catalogo: 'SELECT precio_unitario AS precio FROM insumo WHERE id_insumo = ?',
    idCampo: 'id_insumo',
    insertar: `INSERT INTO insumo_utilizado (id_episodio, id_insumo, id_usuario, cantidad, precio_aplicado)
               VALUES (?, ?, ?, ?, ?)`,
    valores: (d, ep, usr, precio) => [ep, d.id_insumo, usr, d.cantidad, precio],
    tabla: 'insumo_utilizado',
    accion: 'REGISTRAR_INSUMO',
    error: { codigo: 'ERR-16', mensaje: 'No se pudo registrar el insumo utilizado: no existe en el catálogo.' },
    mensaje: 'MSG-14',
  },
  procedimiento: {
    catalogo: 'SELECT costo AS precio FROM procedimiento WHERE id_procedimiento = ?',
    idCampo: 'id_procedimiento',
    insertar: `INSERT INTO procedimiento_realizado
                 (id_episodio, id_procedimiento, id_usuario, cantidad, observaciones, costo_aplicado)
               VALUES (?, ?, ?, ?, ?, ?)`,
    valores: (d, ep, usr, precio) => [ep, d.id_procedimiento, usr, d.cantidad, d.observaciones ?? null, precio],
    tabla: 'procedimiento_realizado',
    accion: 'REGISTRAR_PROCEDIMIENTO',
    error: { codigo: 'ERR-17', mensaje: 'No se pudo registrar el procedimiento realizado: no existe en el catálogo.' },
    mensaje: 'MSG-15',
  },
};

async function registrar(tipo, idEpisodio, datos, idUsuario) {
  const config = TIPOS[tipo];
  await episodiosService.obtenerActivo(idEpisodio);

  // RN-13 ejemplo negativo 3: no se acepta un recurso que no está en el catálogo.
  const [catalogo] = await query(config.catalogo, [datos[config.idCampo]]);
  if (!catalogo) {
    throw new ErrorApp(config.error.codigo, config.error.mensaje, 400);
  }

  const resultado = await query(config.insertar, config.valores(datos, idEpisodio, idUsuario, catalogo.precio));

  await registrarBitacora(idUsuario, config.accion, {
    tabla: config.tabla,
    idRegistro: resultado.insertId,
    idEpisodio,
  });

  return { id_registro: resultado.insertId, precio_aplicado: Number(catalogo.precio), mensaje: config.mensaje };
}

// Todo lo consumido en el episodio, separado por tipo, con su importe.
async function listar(idEpisodio) {
  await episodiosService.obtenerPorId(idEpisodio);

  const medicamentos = await query(
    `SELECT ma.id_med_admin AS id, m.nombre, m.presentacion, ma.dosis, ma.via, ma.cantidad,
            ma.precio_aplicado, ma.cantidad * ma.precio_aplicado AS importe, ma.fecha_hora,
            CONCAT_WS(' ', u.nombre, u.apellido_paterno) AS registrado_por
       FROM medicamento_administrado ma
       JOIN medicamento m ON m.id_medicamento = ma.id_medicamento
       JOIN usuario u     ON u.id_usuario = ma.id_usuario
      WHERE ma.id_episodio = ?
      ORDER BY ma.fecha_hora`,
    [idEpisodio]
  );
  const insumos = await query(
    `SELECT iu.id_insumo_uso AS id, i.nombre, i.unidad, iu.cantidad,
            iu.precio_aplicado, iu.cantidad * iu.precio_aplicado AS importe, iu.fecha_hora,
            CONCAT_WS(' ', u.nombre, u.apellido_paterno) AS registrado_por
       FROM insumo_utilizado iu
       JOIN insumo i  ON i.id_insumo = iu.id_insumo
       JOIN usuario u ON u.id_usuario = iu.id_usuario
      WHERE iu.id_episodio = ?
      ORDER BY iu.fecha_hora`,
    [idEpisodio]
  );
  const procedimientos = await query(
    `SELECT pr.id_proc_real AS id, p.nombre, pr.cantidad, pr.observaciones,
            pr.costo_aplicado, pr.cantidad * pr.costo_aplicado AS importe, pr.fecha_hora,
            CONCAT_WS(' ', u.nombre, u.apellido_paterno) AS registrado_por
       FROM procedimiento_realizado pr
       JOIN procedimiento p ON p.id_procedimiento = pr.id_procedimiento
       JOIN usuario u       ON u.id_usuario = pr.id_usuario
      WHERE pr.id_episodio = ?
      ORDER BY pr.fecha_hora`,
    [idEpisodio]
  );

  return { medicamentos, insumos, procedimientos };
}

module.exports = { registrar, listar };
