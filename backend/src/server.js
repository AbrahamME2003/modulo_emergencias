// Punto de entrada: prueba la conexión a MySQL y después enciende el servidor.
// ¿Por qué separado de app.js? app.js solo "arma" la aplicación; este archivo la
// "enciende". Así, más adelante, las pruebas pueden usar app.js sin abrir un puerto.
const app = require('./app');
const { pool } = require('./config/db');
const { puerto } = require('./config/env');

async function iniciar() {
  try {
    await pool.query('SELECT 1');
    console.log('Conectado a MySQL');
  } catch (error) {
    console.error('No se pudo conectar a MySQL. Revisa los datos de tu archivo .env');
    console.error(`Detalle: ${error.message}`);
    process.exit(1);
  }

  app.listen(puerto, () => {
    console.log(`API escuchando en http://localhost:${puerto}/api`);
  });
}

iniciar();
