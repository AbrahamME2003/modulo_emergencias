// Lee el archivo .env una sola vez y deja la configuración lista para todo el proyecto.
// ¿Por qué aquí y no en cada archivo? Si falta un dato, el servidor avisa al arrancar
// en lugar de fallar más tarde con un error confuso a mitad de una petición.
require('dotenv').config();

const obligatorias = ['DB_HOST', 'DB_USUARIO', 'DB_NOMBRE', 'JWT_SECRETO'];
const faltantes = obligatorias.filter((nombre) => !process.env[nombre]);

if (faltantes.length > 0) {
  console.error(`Faltan variables en el archivo .env: ${faltantes.join(', ')}`);
  process.exit(1);
}

module.exports = {
  puerto: Number(process.env.PUERTO) || 3000,
  origenFrontend: process.env.ORIGEN_FRONTEND || 'http://localhost:5173',
  db: {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PUERTO) || 3306,
    user: process.env.DB_USUARIO,
    password: process.env.DB_CONTRASENA || '',
    database: process.env.DB_NOMBRE,
  },
  jwt: {
    secreto: process.env.JWT_SECRETO,
    expira: process.env.JWT_EXPIRA || '8h',
  },
};
