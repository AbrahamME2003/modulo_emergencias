# Respaldo y restauración de la base de datos (RT-12)

Base: `emergencias_bd` (MySQL 8). Los comandos se ejecutan en el **Símbolo del sistema**
(cmd). Si `mysqldump` no se reconoce, entrar primero a la carpeta de MySQL:

```
cd "C:\Program Files\MySQL\MySQL Server 8.0\bin"
```

## Respaldo periódico (automático)

El archivo `respaldo.bat` hace el respaldo con la fecha y la hora en el nombre
(`respaldo_emergencias_AAAAMMDD_HHMM.sql`), lo guarda en `C:\respaldos` y borra los
de más de 14 días.

**Preparación (una sola vez).** Guardar la contraseña de MySQL de forma segura, para que
el script no la pida ni la tenga escrita:

```
mysql_config_editor set --login-path=respaldo --host=localhost --user=root --password
```

Pide la contraseña de `root` y la guarda cifrada en el equipo (no queda en el repositorio).

**Probarlo.** Ejecutar `respaldo.bat` con doble clic o desde cmd. Debe decir `[OK]` y
aparecer el archivo en `C:\respaldos`.

**Programarlo todos los días a las 11 pm.** Abrir cmd como administrador y ejecutar
(cambiar la ruta por la de `respaldo.bat` en el repositorio):

```
schtasks /create /tn "Respaldo emergencias_bd" /tr "C:\ruta\al\repo\bd\respaldo.bat" /sc daily /st 23:00
```

Para quitarlo: `schtasks /delete /tn "Respaldo emergencias_bd" /f`

## Respaldo manual

```
mysqldump -u root -p --databases emergencias_bd --routines --single-transaction --default-character-set=utf8mb4 --result-file=C:\respaldos\respaldo_emergencias.sql
```

Pide la contraseña de `root`. Crear antes la carpeta con `mkdir C:\respaldos`.

> Usar `--result-file=` y no `>`. En Windows PowerShell, `>` guarda el archivo en UTF-16 y
> luego MySQL no lo puede leer.

El respaldo ya incluye `CREATE DATABASE` y `USE`, así que no hay que crear la base antes.

## Restaurar un respaldo

```
mysql -u root -p --default-character-set=utf8mb4 < C:\respaldos\respaldo_emergencias.sql
```

Debe ejecutarse en **cmd** (en PowerShell el símbolo `<` no funciona). Restaurar
**reemplaza** la base actual con el contenido del respaldo.

También se puede desde Workbench: abrir el archivo del respaldo (*File > Open SQL Script*)
y ejecutarlo con el rayo.

## Dejar la base como al inicio

1. Ejecutar `emergencias_bd.sql` (borra y recrea todo, con catálogos y usuarios de prueba).
2. Ejecutar `cambios/001_vistas_indices_auditoria.sql`.
3. Ejecutar `cambios/002_estado_en_observacion.sql`.
4. Ejecutar `cambios/003_vista_tiempo_espera.sql`.

## Qué no subir al repositorio

Los archivos `respaldo_*.sql` no se suben a GitHub. Agregar esta línea a `.gitignore`:

```
respaldo_*.sql
```
