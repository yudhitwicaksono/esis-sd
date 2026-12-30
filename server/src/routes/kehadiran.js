const express = require('express');
const { pool, withTransaction } = require('../config/db');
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

// POST /api/v1/kehadiran/batch (Guru/Admin only)
router.post('/batch', authorize('guru'), async (req, res, next) => {
  try {
    const { id_kelas, id_tahun_ajaran, tanggal, items } = req.body || {};
    if (!id_kelas || !id_tahun_ajaran || !tanggal || !Array.isArray(items) || items.length === 0) {
      throw new AppError(400, 'id_kelas, id_tahun_ajaran, tanggal, dan items wajib diisi.');
    }

    for (const item of items) {
      if (!item.id_siswa || !['H', 'S', 'I', 'A'].includes(item.status)) {
        throw new AppError(400, 'Setiap item absensi harus memiliki id_siswa dan status (H/S/I/A).');
      }
    }

    await withTransaction(async (conn) => {
      for (const item of items) {
        await conn.query(
          `INSERT INTO kehadiran (id_siswa, id_kelas, id_tahun_ajaran, tanggal, status, keterangan, id_pencatat)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             id_kelas = VALUES(id_kelas),
             id_tahun_ajaran = VALUES(id_tahun_ajaran),
             status = VALUES(status),
             keterangan = VALUES(keterangan),
             id_pencatat = VALUES(id_pencatat)`,
          [
            Number(item.id_siswa),
            Number(id_kelas),
            Number(id_tahun_ajaran),
            tanggal,
            item.status,
            item.keterangan || null,
            req.user.id_user,
          ]
        );
      }
    });

    res.json({ message: 'Absensi harian kelas berhasil disimpan.', total: items.length });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/kehadiran (Semua Role, scoped for siswa & orang_tua)
router.get('/', async (req, res, next) => {
  try {
    const { id_kelas, id_tahun_ajaran, id_siswa, tanggal } = req.query;
    const allowedIds = await getScopedStudentIds(req.user);

    if (allowedIds !== null && id_siswa && !allowedIds.includes(Number(id_siswa))) {
      throw new AppError(403, 'Anda tidak berhak mengakses data kehadiran siswa lain.');
    }

    let sql = `
      SELECT kh.*, s.nama_siswa, s.nisn, k.nama_kelas
      FROM kehadiran kh
      JOIN siswa s ON s.id_siswa = kh.id_siswa
      JOIN kelas k ON k.id_kelas = kh.id_kelas
      WHERE 1=1
    `;
    const params = [];

    if (allowedIds !== null) {
      if (allowedIds.length === 0) return res.json([]);
      sql += ` AND kh.id_siswa IN (${allowedIds.map(() => '?').join(',')})`;
      params.push(...allowedIds);
    }

    if (id_kelas) {
      sql += ' AND kh.id_kelas = ?';
      params.push(Number(id_kelas));
    }
    if (id_tahun_ajaran) {
      sql += ' AND kh.id_tahun_ajaran = ?';
      params.push(Number(id_tahun_ajaran));
    }
    if (id_siswa) {
      sql += ' AND kh.id_siswa = ?';
      params.push(Number(id_siswa));
    }
    if (tanggal) {
      sql += ' AND kh.tanggal = ?';
      params.push(tanggal);
    }

    sql += ' ORDER BY kh.tanggal DESC, s.nama_siswa ASC';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
