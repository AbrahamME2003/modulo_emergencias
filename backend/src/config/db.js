// Conexión a MySQL usando un "pool" (grupo de conexiones).
// ¿Por qué un pool y no una sola conexión? Varias personas usan el sistema al mismo
// tiempo (recepcionista, enfermero, médico). El pool mantiene varias conexiones
// abiertas y presta una a cada petición; así una consulta lenta no bloquea a las demás.
const mysql = require('mysql2/promise');
const { db } = require('./env');

const pool = mysql.createPool({
  ...db,
  waitForConnections: true,
  connectionLimit: 10,
  // Las fechas llegan como texto 'YYYY-MM-DD HH:MM:SS', tal como están en la BD,
  // para que el servidor no las convierta a otra zona horaria.
  // MySQL 8 (caching_sha2_password): permite pedir la llave pública al servidor.
  // Es seguro aquí porque la conexión es a localhost (nadie intercepta la red).
  allowPublicKeyRetrieval: true,
  dateStrings: true,
  // DECIMAL llega como número (37.8) y no como texto ("37.8"). Nuestros montos
  // son pequeños (máximo 10 dígitos), así que no se pierde precisión.
  decimalNumbers: true,
  timezone: 'local',
});

// Atajo para las consultas: query('SELECT ... WHERE id = ?', [id]).
// Los "?" son parámetros: mysql2 escapa los valores, lo que evita inyección SQL.
// Nunca armen una consulta pegando texto del usuario con + o con `${}`.
async function query(sql, parametros = []) {
  const [filas] = await pool.execute(sql, parametros);
  return filas;
}

// Para operaciones de varios pasos que deben guardarse todas o ninguna
// (por ejemplo: crear el egreso y su receta). Se usará en etapas posteriores.
async function transaccion(trabajo) {
  const conexion = await pool.getConnection();
  try {
    await conexion.beginTransaction();
    const resultado = await trabajo(conexion);
    await conexion.commit();
    return resultado;
  } catch (error) {
    await conexion.rollback();
    throw error;
  } finally {
    conexion.release();
  }
}

module.exports = { pool, query, transaccion };
