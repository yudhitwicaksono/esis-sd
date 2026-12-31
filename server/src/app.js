const express = require('express');
const cors = require('cors');
const { errorHandler } = require('./utils/errors');

const authRoutes = require('./routes/auth');
const masterRoutes = require('./routes/master');
const ppdbRoutes = require('./routes/ppdb');
const kehadiranRoutes = require('./routes/kehadiran');
const sanksiRoutes = require('./routes/sanksi');
const nilaiRoutes = require('./routes/nilai');
const raporRoutes = require('./routes/rapor');
const laporanRoutes = require('./routes/laporan');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/v1/health', (req, res) => {
  res.json({ status: 'ok', service: 'esis-sd-api' });
});

// Heartbeat endpoints for optional 1-click launcher auto-shutdown
let lastHeartbeatAt = null;
let byeReceivedAt = null;

app.post('/api/v1/heartbeat', (req, res) => {
  lastHeartbeatAt = Date.now();
  byeReceivedAt = null;
  res.json({ ok: true });
});

app.post('/api/v1/heartbeat/bye', (req, res) => {
  byeReceivedAt = Date.now();
  res.json({ ok: true });
});

if (process.env.AUTO_SHUTDOWN === 'true') {
  setInterval(() => {
    const now = Date.now();
    // Only auto-stop after at least one tab has connected
    if (!lastHeartbeatAt) return;
    // Grace period of 12s after last heartbeat (safe for page refresh)
    if (now - lastHeartbeatAt > 12000) {
      console.log('Tidak ada tab browser aktif. Menghentikan server otomatis...');
      process.exit(0);
    }
    // If tab explicitly sent bye and didn't reload within 5s
    if (byeReceivedAt && now - byeReceivedAt > 5000 && byeReceivedAt >= lastHeartbeatAt) {
      console.log('Tab browser ditutup. Menghentikan server otomatis...');
      process.exit(0);
    }
  }, 2000).unref();
}

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/master', masterRoutes);
app.use('/api/v1/ppdb', ppdbRoutes);
app.use('/api/v1/kehadiran', kehadiranRoutes);
app.use('/api/v1/sanksi', sanksiRoutes);
app.use('/api/v1/nilai', nilaiRoutes);
app.use('/api/v1/rapor', raporRoutes);
app.use('/api/v1/laporan', laporanRoutes);

app.use((req, res) => {
  res.status(404).json({ status: 404, message: 'Endpoint tidak ditemukan.' });
});

app.use(errorHandler);

module.exports = app;
