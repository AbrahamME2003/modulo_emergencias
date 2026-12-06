// Convierte una lista de objetos en texto CSV para exportar reportes (CA-CU19-09).
//
// ¿Por qué CSV? Lo abre Excel, Google Sheets o LibreOffice sin instalar nada.
// Detalles para que Excel lo lea bien:
//   - "﻿" al inicio (BOM): le avisa a Excel que el archivo es UTF-8; sin
//     esto, "Biometría" se vería como "BiometrÃ­a".
//   - Los valores con coma, comillas o saltos de línea se encierran en comillas,
//     y las comillas internas se duplican ("" ). Es la regla del formato CSV.
function aCsv(filas) {
  if (!filas || filas.length === 0) {
    return '﻿Sin información en el periodo\r\n';
  }
  const columnas = Object.keys(filas[0]);
  const escapar = (valor) => {
    if (valor === null || valor === undefined) return '';
    const texto = String(valor);
    return /[",\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
  };
  const lineas = [columnas.join(','), ...filas.map((fila) => columnas.map((c) => escapar(fila[c])).join(','))];
  return `﻿${lineas.join('\r\n')}\r\n`;
}

// Qué tabla de cada reporte se exporta (la parte con renglones).
const TABLA_EXPORTABLE = {
  pacientes: (r) => r.por_dia,
  triage: (r) => r.niveles,
  tiempos: (r) => r.por_nivel,
  ocupacion: (r) => r.espacios,
  medicamentos: (r) => r.medicamentos,
  estudios: (r) => r.estudios,
};

module.exports = { aCsv, TABLA_EXPORTABLE };
