// Configura la aplicación Express: qué pasa con cada petición, en orden.
// Cada app.use() es un "middleware": una estación por la que pasa la petición
// antes de llegar a la ruta. El ORDEN importa.
const express = require('express');
const cors = require('cors');
const { origenFrontend } = require('./config/env');
const rutas = require('./routes');
const { rutaNoEncontrada, manejoErrores } = require('./middlewares/manejoErrores');

const app = express();

// 1. CORS: el navegador bloquea que una página (localhost:5173) llame a otra
//    dirección (localhost:3000) a menos que el servidor lo permita. Aquí solo
//    permitimos al frontend del proyecto.
app.use(cors({ origin: origenFrontend }));

// 2. Convierte el cuerpo JSON de la petición en un objeto: req.body.
app.use(express.json());

// 3. Todas las rutas del sistema viven bajo /api.
app.use('/api', rutas);

// 4. Si ninguna ruta respondió → 404. Y al final, el manejador de errores.
//    Van al último para atrapar lo que pase en todo lo anterior.
app.use(rutaNoEncontrada);
app.use(manejoErrores);

module.exports = app;
