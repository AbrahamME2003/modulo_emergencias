// Genera el hash bcrypt de una contraseña, por si hay que crear o reparar un
// usuario directamente en MySQL.
//
// Uso:   npm run hash -- Urgencias2026
// Luego: UPDATE usuario SET contrasena_hash = '<hash>' WHERE usuario = 'ltorres';
const bcrypt = require('bcryptjs');

const contrasena = process.argv[2];
if (!contrasena) {
  console.log('Uso: npm run hash -- <contraseña>');
  process.exit(1);
}

// 10 = "costo": cuántas veces se repite el cifrado. Más alto = más lento de
// adivinar por fuerza bruta, pero también más lento el login. 10 es lo usual.
console.log(bcrypt.hashSync(contrasena, 10));
