@echo off
REM ============================================================================
REM respaldo.bat  -  Respaldo de la base emergencias_bd (RT-12)
REM
REM Crea un archivo respaldo_emergencias_AAAAMMDD_HHMM.sql en C:\respaldos y
REM borra los respaldos con mas de 14 dias.
REM
REM ANTES DE USARLO (una sola vez), guardar la contrasena de MySQL de forma
REM segura para que el script no la pida ni la tenga escrita:
REM   "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql_config_editor" set --login-path=respaldo --host=localhost --user=root --password
REM ============================================================================
setlocal

set "MYSQLBIN=C:\Program Files\MySQL\MySQL Server 8.0\bin"
set "DESTINO=C:\respaldos"

if not exist "%DESTINO%" mkdir "%DESTINO%"

for /f %%I in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMdd_HHmm"') do set "FECHA=%%I"
set "ARCHIVO=%DESTINO%\respaldo_emergencias_%FECHA%.sql"

"%MYSQLBIN%\mysqldump" --login-path=respaldo --databases emergencias_bd --routines --single-transaction --default-character-set=utf8mb4 --result-file="%ARCHIVO%"

if errorlevel 1 (
    echo [ERROR] No se pudo crear el respaldo.
    exit /b 1
)

echo [OK] Respaldo creado: %ARCHIVO%

REM Borrar respaldos de mas de 14 dias (si no hay ninguno, no pasa nada).
forfiles /p "%DESTINO%" /m respaldo_emergencias_*.sql /d -14 /c "cmd /c del @path" >nul 2>&1

exit /b 0
