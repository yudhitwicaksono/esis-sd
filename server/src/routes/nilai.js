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

// POST /api/v1/nilai/batch (Guru/Admin)
router.post('/batch', authorize('guru'), async (req, res, next) => {
  try {
    const { id_mapel, id_komponen, id_tahun_ajaran, items } = req.body || {};
    if (!id_mapel || !id_komponen || !id_tahun_ajaran || !Array.isArray(items) || items.length === 0) {
      throw new AppError(400, 'id_mapel, id_komponen, id_tahun_ajaran, dan items wajib diisi.');
    }

    for (const item of items) {
      const skor = Number(item.skor);
      if (!item.id_siswa || Number.isNaN(skor) || skor < 0 || skor > 100) {
        throw new AppError(400, 'Skor nilai harus berada di antara 0 dan 100.');
      }
    }

    await withTransaction(async (conn) => {
      // Check if any target student's rapor is already disahkan
      const studentIds = items.map((i) => Number(i.id_siswa));
      const [locked] = await conn.query(
        `SELECT id_siswa FROM rapor_semester
         WHERE id_tahun_ajaran = ? AND status_validasi = 'disahkan' AND id_siswa IN (${studentIds.map(() => '?').join(',')})`,
        [Number(id_tahun_ajaran), ...studentIds]
      );
      if (locked.length > 0) {
        throw new AppError(403, 'Rapor siswa sudah disahkan sehingga nilai tidak dapat diubah.');
      }

      for (const item of items) {
        await conn.query(
          `INSERT INTO nilai_siswa (id_siswa, id_mapel, id_komponen, id_tahun_ajaran, skor, deskripsi_capaian, id_guru)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             skor = VALUES(skor),
             deskripsi_capaian = VALUES(deskripsi_capaian),
             id_guru = VALUES(id_guru)`,
          [
            Number(item.id_siswa),
            Number(id_mapel),
            Number(id_komponen),
            Number(id_tahun_ajaran),
            Number(item.skor),
            item.deskripsi_capaian || null,
            req.user.id_user,
          ]
        );
      }
    });

    res.json({ message: 'Nilai mata pelajaran berhasil disimpan.', total: items.length });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/nilai (Semua Role, scoped for siswa & orang_tua)
router.get('/', async (req, res, next) => {
  try {
    const { id_tahun_ajaran, id_siswa, id_mapel, id_komponen } = req.query;
    const allowedIds = await getScopedStudentIds(req.user);

    if (allowedIds !== null && id_siswa && !allowedIds.includes(Number(id_siswa))) {
      throw new AppError(403, 'Anda tidak berhak mengakses nilai siswa lain.');
    }

    let sql = `
      SELECT n.*, s.nama_siswa, s.nisn, s.id_kelas,
             mp.kode_mapel, mp.nama_mapel, mp.kkm,
             kn.nama_komponen, kn.bobot_persen
      FROM nilai_siswa n
      JOIN siswa s ON s.id_siswa = n.id_siswa
      JOIN mata_pelajaran mp ON mp.id_mapel = n.id_mapel
      JOIN komponen_nilai kn ON kn.id_komponen = n.id_komponen
      WHERE 1=1
    `;
    const params = [];

    if (allowedIds !== null) {
      if (allowedIds.length === 0) return res.json([]);
      sql += ` AND n.id_siswa IN (${allowedIds.map(() => '?').join(',')})`;
      params.push(...allowedIds);
    }

    if (id_tahun_ajaran) {
      sql += ' AND n.id_tahun_ajaran = ?';
      params.push(Number(id_tahun_ajaran));
    }
    if (id_siswa) {
      sql += ' AND n.id_siswa = ?';
      params.push(Number(id_siswa));
    }
    if (id_mapel) {
      sql += ' AND n.id_mapel = ?';
      params.push(Number(id_mapel));
    }
    if (id_komponen) {
      sql += ' AND n.id_komponen = ?';
      params.push(Number(id_komponen));
    }

    sql += ' ORDER BY s.nama_siswa ASC, mp.nama_mapel ASC, kn.id_komponen ASC';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
