const express = require('express');
const { pool } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { AppError } = require('../utils/errors');

const router = express.Router();
router.use(authenticate);

async function getScopedStudentIds(user) {
  if (user.role === 'siswa') {
    const [rows] = await pool.query('SELECT id_siswa FROM siswa WHERE id_user_siswa = ?', [user.id_user]);
    return rows.map((r) => r.id_siswa);
  }
  if (user.role === 'orang_tua') {
    const [rows] = await pool.query('SELECT id_siswa FROM siswa WHERE id_user_ortu = ?', [user.id_user]);
    return rows.map((r) => r.id_siswa);
  }
  return null;
}

// GET /api/v1/sanksi
router.get('/', async (req, res, next) => {
  try {
    const { id_tahun_ajaran, id_siswa, status_tindak_lanjut } = req.query;
    const allowedIds = await getScopedStudentIds(req.user);

    if (allowedIds !== null && id_siswa && !allowedIds.includes(Number(id_siswa))) {
      throw new AppError(403, 'Anda tidak berhak mengakses riwayat sanksi siswa lain.');
    }

    let sql = `
      SELECT ss.*, s.nama_siswa, s.nisn, k.nama_kelas,
             js.nama_pelanggaran, js.kategori, js.poin, js.bentuk_sanksi
      FROM sanksi_siswa ss
      JOIN siswa s ON s.id_siswa = ss.id_siswa
      JOIN kelas k ON k.id_kelas = s.id_kelas
      JOIN jenis_sanksi js ON js.id_jenis_sanksi = ss.id_jenis_sanksi
      WHERE 1=1
    `;
    const params = [];

    if (allowedIds !== null) {
      if (allowedIds.length === 0) return res.json([]);
      sql += ` AND ss.id_siswa IN (${allowedIds.map(() => '?').join(',')})`;
      params.push(...allowedIds);
    }

    if (id_tahun_ajaran) {
      sql += ' AND ss.id_tahun_ajaran = ?';
      params.push(Number(id_tahun_ajaran));
    }
    if (id_siswa) {
      sql += ' AND ss.id_siswa = ?';
      params.push(Number(id_siswa));
    }
    if (status_tindak_lanjut) {
      sql += ' AND ss.status_tindak_lanjut = ?';
      params.push(status_tindak_lanjut);
    }

    sql += ' ORDER BY ss.tanggal DESC, ss.id_sanksi DESC';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/sanksi (Guru/Admin)
router.post('/', authorize('guru'), async (req, res, next) => {
  try {
    const {
      id_siswa,
      id_jenis_sanksi,
      id_tahun_ajaran,
      tanggal,
      catatan = null,
      status_tindak_lanjut = 'dicatat',
    } = req.body || {};

    if (!id_siswa || !id_jenis_sanksi || !id_tahun_ajaran || !tanggal) {
      throw new AppError(400, 'id_siswa, id_jenis_sanksi, id_tahun_ajaran, dan tanggal wajib diisi.');
    }

    const [result] = await pool.query(
      `INSERT INTO sanksi_siswa (id_siswa, id_jenis_sanksi, id_tahun_ajaran, tanggal, catatan, status_tindak_lanjut, id_pencatat)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [Number(id_siswa), Number(id_jenis_sanksi), Number(id_tahun_ajaran), tanggal, catatan, status_tindak_lanjut, req.user.id_user]
    );

    const [rows] = await pool.query('SELECT * FROM sanksi_siswa WHERE id_sanksi = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/sanksi/:id/tindak-lanjut (Guru/Admin)
router.patch('/:id/tindak-lanjut', authorize('guru'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { status_tindak_lanjut, catatan } = req.body || {};

    if (!['dicatat', 'dipanggil_ortu', 'selesai'].includes(status_tindak_lanjut)) {
      throw new AppError(400, 'status_tindak_lanjut tidak valid.');
    }

    const [result] = await pool.query(
      `UPDATE sanksi_siswa
       SET status_tindak_lanjut = ?, catatan = COALESCE(?, catatan)
       WHERE id_sanksi = ?`,
      [status_tindak_lanjut, catatan !== undefined ? catatan : null, id]
    );

    if (result.affectedRows === 0) {
      throw new AppError(404, 'Catatan sanksi tidak ditemukan.');
    }

    const [rows] = await pool.query('SELECT * FROM sanksi_siswa WHERE id_sanksi = ?', [id]);
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
