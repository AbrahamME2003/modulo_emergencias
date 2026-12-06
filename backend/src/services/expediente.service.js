// Expediente del episodio (RF-14): todo lo registrado en una sola respuesta.
// Lo usa la pantalla del médico para ver al paciente completo.
//
// ¿Por qué un endpoint que junta todo en lugar de que el frontend llame a cinco?
// Una sola petición es más rápida y la pantalla se llena de una vez.
const { query } = require('../config/db');
const episodiosService = require('./episodios.service');
const signosService = require('./signos.service');
const valoracionService = require('./valoracion.service');
const estudiosService = require('./estudios.service');
const recursosService = require('./recursos.service');
const egresoService = require('./egreso.service');

async function obtener(idEpisodio) {
  const episodio = await episodiosService.obtenerPorId(idEpisodio);

  const [triage] = await query(
    `SELECT nt.color AS nivel, nt.descripcion, nt.tiempo_max_min, t.fecha_hora,
            CONCAT_WS(' ', u.nombre, u.apellido_paterno) AS enfermero
       FROM triage t
       JOIN nivel_triage nt ON nt.id_nivel = t.id_nivel
       JOIN usuario u       ON u.id_usuario = t.id_enfermero
      WHERE t.id_episodio = ?`,
    [idEpisodio]
  );

  return {
    episodio,
    triage: triage ?? null,
    signos_vitales: await signosService.consultar(idEpisodio),
    valoraciones: await valoracionService.listar(idEpisodio),
    estudios: await estudiosService.listarPorEpisodio(idEpisodio),
    recursos: await recursosService.listar(idEpisodio),
    egreso: await egresoService.obtenerEgreso(idEpisodio),
  };
}

module.exports = { obtener };
