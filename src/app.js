/**
 * Configuración principal de la aplicación Express (SCP).
 * Trazabilidad: SRS §3.1.3, Diseño Arquitectónico §2.2.
 */
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');

const authRoutes = require('./routes/authRoutes');
const empleadoRoutes = require('./routes/empleadoRoutes');
const turnoRoutes = require('./routes/turnoRoutes');
const asistenciaRoutes = require('./routes/asistenciaRoutes');
const solicitudRoutes = require('./routes/solicitudRoutes');
const coberturaRoutes = require('./routes/coberturaRoutes');
const reporteRoutes = require('./routes/reporteRoutes');
const { errorHandler } = require('./middlewares/errorMiddleware');

const app = express();

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// API REST (Capa de lógica de negocio)
app.use('/api/auth', authRoutes);
app.use('/api/empleados', empleadoRoutes);
app.use('/api/turnos', turnoRoutes);
app.use('/api/asistencias', asistenciaRoutes);
app.use('/api/solicitudes', solicitudRoutes);
app.use('/api/coberturas', coberturaRoutes);
app.use('/api/reportes', reporteRoutes);

// Verificación rápida de salud del servidor (RNF-04)
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', servicio: 'SCP' });
});

// Capa de presentación (HTML/CSS/JS estático)
const publicDir = path.join(__dirname, '..', 'public');
app.use(express.static(publicDir));

// Fallback SPA para rutas del cliente
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'Recurso no encontrado' });
  }
  return res.sendFile(path.join(publicDir, 'index.html'));
});

app.use(errorHandler);

module.exports = app;
