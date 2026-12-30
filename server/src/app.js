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
