'use strict';

const app = require('./src/app');
const env = require('./src/config/env');
const {
  testDatabaseConnection,
  closeDatabasePool,
} = require('./src/config/database');

let server;
let isShuttingDown = false;

async function startServer() {
  try {
    const dbOk = await testDatabaseConnection();
    if (dbOk) {
      console.log(
        `[DB] MySQL pool terhubung ke ${env.db.host}:${env.db.port}/${env.db.name}`
      );
    }
  } catch (error) {
    console.warn(
      `[DB] Peringatan: Belum dapat terhubung ke MySQL (${env.db.host}:${env.db.port}/${env.db.name}) [${error.code || 'UNKNOWN'}].`
    );
    console.warn(
      '[DB] Pastikan layanan MySQL 8+ lokal aktif, konfigurasi backend/.env benar, dan `npm run seed` telah dijalankan.'
    );
  }

  server = app.listen(env.port, () => {
    console.log(
      `[SERVER] PPDB Humairah Backend berjalan di http://localhost:${env.port} (${env.nodeEnv})`
    );
  });
}

async function gracefulShutdown(signal) {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  console.log(`\n[SERVER] Menerima sinyal ${signal}. Memulai graceful shutdown...`);

  const forceExitTimer = setTimeout(() => {
    console.error('[SERVER] Shutdown melebihi batas waktu, memaksa keluar.');
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();

  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
      console.log('[SERVER] HTTP server ditutup.');
    }

    await closeDatabasePool();
    console.log('[DB] MySQL connection pool ditutup.');

    clearTimeout(forceExitTimer);
    process.exit(0);
  } catch (error) {
    console.error('[SERVER] Error saat graceful shutdown:', error.message);
    clearTimeout(forceExitTimer);
    process.exit(1);
  }
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

startServer();
