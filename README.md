# SCP — Sistema de Control de Personal

Sistema web independiente para la gestión del personal operativo de planta de **Poliplast Industrial S.A. de C.V.**, implementado conforme a la Especificación de Requisitos de Software (SRS), Diagramas UML, Diseño Arquitectónico, Diseño de Datos y Diseño de Interfaz de Usuario (Rev. 1.0).

---

## 1. Requisitos previos

- **Node.js** 18+ (probado en Node.js 24)
- **MySQL 8.x** (probado en MySQL Server 8.4) o **MariaDB 10.x**
- Navegador moderno: Google Chrome, Mozilla Firefox o Microsoft Edge (resolución mínima `1280 × 720` px)

---

## 2. Configuración paso a paso (Windows / Linux)

### Paso 1. Verificar que el servicio de MySQL esté iniciado

En Windows (PowerShell o CMD como Administrador):
```powershell
net start MYSQL84
```
*(O bien presione `Win + R` → `services.msc` → busque **MYSQL84** → clic derecho → **Iniciar**).*

### Paso 2. Instalar dependencias de Node.js

```powershell
cd scp
npm install
```
> **Nota en Windows PowerShell:** si PowerShell bloquea `npm` por política de ejecución (`UnauthorizedAccess`), utilice `npm.cmd install`, `npm.cmd run seed`, `npm.cmd start` y `npm.cmd test`.

### Paso 3. Configurar variables de entorno (`.env`)

Copie `.env.example` a `.env`:
```powershell
copy .env.example .env
```

Edite `.env` con las credenciales de su servidor MySQL:
```env
PORT=3000
NODE_ENV=development

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=tu_contraseña_de_mysql
DB_NAME=scp_db

JWT_SECRET=cambia_esta_clave_secreta_en_produccion_scp_2026
JWT_EXPIRES_IN=8h
COOKIE_SECURE=false

# HTTPS opcional en Intranet (RNF-02)
SSL_KEY_PATH=
SSL_CERT_PATH=
```

### Paso 4. Crear la base de datos y las tablas (`schema.sql`)

**Opción A — Con el cliente `mysql`:**
```powershell
mysql -u root -p < sql/schema.sql
```

**Opción B — Directamente con Node.js (sin necesitar `mysql` en el PATH):**
```powershell
node -e "const fs=require('fs'), mysql=require('mysql2/promise'); require('dotenv').config(); (async()=>{ const c=await mysql.createConnection({host:process.env.DB_HOST||'127.0.0.1', port:Number(process.env.DB_PORT)||3306, user:process.env.DB_USER||'root', password:process.env.DB_PASSWORD||'', multipleStatements:true, allowPublicKeyRetrieval:true}); await c.query(fs.readFileSync('sql/schema.sql','utf8')); console.log('Base de datos scp_db creada correctamente'); await c.end(); })().catch(e=>{console.error(e.message); process.exit(1);});"
```

### Paso 5. Cargar los turnos y usuarios iniciales (`seed`)

```powershell
npm run seed
```

Esto crea los 3 turnos (`Matutino`, `Vespertino`, `Nocturno`) y usuarios de prueba con contraseñas cifradas con `bcrypt` (**contraseña para todos: `Scp2026*`**):

| Rol | Usuario | Pantalla inicial |
|---|---|---|
| **RR.HH.** | `phernandez` | `P-02` Panel principal |
| **Supervisor** | `jmorales` | `P-08` Pase de lista (Turno Matutino) |
| **Empleado** | `jperez` | `P-13` Mi expediente |

### Paso 6. Iniciar el sistema

```powershell
npm start
```

Abra su navegador en: **http://localhost:3000**

---

## 3. Habilitar HTTPS en Intranet (RNF-02)

Para operar mediante HTTPS en la red interna de la planta:
1. Coloque el certificado y la llave privada TLS en el servidor local.
2. Configure en `.env`:
   ```env
   COOKIE_SECURE=true
   SSL_KEY_PATH=C:/ruta/a/clave.key
   SSL_CERT_PATH=C:/ruta/a/certificado.crt
   ```
3. Reinicie el servidor con `npm start`; arrancará automáticamente en `https://localhost:3000`.

---

## 4. Pruebas básicas

Ejecute las pruebas unitarias de reglas de negocio (no requieren conexión a BD):
```powershell
npm test
```

---

## 5. Respaldo periódico de la base de datos (RNF-03)

En Windows PowerShell:
```powershell
.\scripts\backup-db.ps1 -DbUser root -DbPassword "tu_contraseña" -DbName scp_db -OutputDir .\backups
```
Para automatizarlo en planta, programe este script en el **Programador de tareas de Windows** (Task Scheduler).
