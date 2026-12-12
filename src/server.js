/**
 * Punto de entrada del servidor SCP (HTTP local o HTTPS con certificados TLS — RNF-02, RNF-04).
 */
const fs = require('fs');
const http = require('http');
const https = require('https');
const app = require('./app');
const env = require('./config/env');
const { pool } = require('./db/connection');

let server;

if (env.ssl.keyPath && env.ssl.certPath && fs.existsSync(env.ssl.keyPath) && fs.existsSync(env.ssl.certPath)) {
  const credentials = {
    key: fs.readFileSync(env.ssl.keyPath, 'utf8'),
    cert: fs.readFileSync(env.ssl.certPath, 'utf8'),
  };
  server = https.createServer(credentials, app);
  server.listen(env.port, () => {
    console.log(`[SCP] Servidor HTTPS escuchando en https://localhost:${env.port}`);
  });
} else {
  server = http.createServer(app);
  server.listen(env.port, () => {
    console.log(`[SCP] Servidor HTTP escuchando en http://localhost:${env.port}`);
  });
}

// Cierre ordenado para mantener disponibilidad e integridad (RNF-03, RNF-04)
async function shutdown(signal) {
  console.log(`[SCP] Recibida señal ${signal}, cerrando servidor...`);
  server.close(async () => {
    try {
      await pool.end();
      process.exit(0);
    } catch (err) {
      console.error('[SCP] Error al cerrar pool MySQL:', err);
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
