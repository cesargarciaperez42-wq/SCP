# Script de respaldo periódico de la base de datos SCP (RNF-03)
# Uso: .\scripts\backup-db.ps1 -DbUser root -DbPassword "" -DbName scp_db -OutputDir .\backups

param(
  [string]$DbHost = "127.0.0.1",
  [int]$DbPort = 3306,
  [string]$DbUser = "root",
  [string]$DbPassword = "",
  [string]$DbName = "scp_db",
  [string]$OutputDir = ".\backups"
)

if (-not (Test-Path $OutputDir)) {
  New-Item -ItemType Directory -Path $OutputDir | Out-Null
}

$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$file = Join-Path $OutputDir "scp_backup_$timestamp.sql"

$argsList = @("-h", $DbHost, "-P", $DbPort, "-u", $DbUser, "--single-transaction", "--routines", "--triggers", $DbName)
if ($DbPassword -ne "") {
  $argsList = @("-h", $DbHost, "-P", $DbPort, "-u", $DbUser, "-p$DbPassword", "--single-transaction", "--routines", "--triggers", $DbName)
}

Write-Host "Generando respaldo en $file ..."
& mysqldump @argsList > $file

if ($LASTEXITCODE -eq 0) {
  Write-Host "Respaldo completado correctamente: $file"
} else {
  Write-Error "Error al ejecutar mysqldump (código $LASTEXITCODE)."
  exit $LASTEXITCODE
}
