const express = require('express');
const bcrypt = require('bcryptjs');
const { pool, withTransaction } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { AppError } = require('../utils/errors');

const router = express.Router();
router.use(authenticate);

// POST /api/v1/ppdb/daftar (Orang Tua, Guru)
router.post('/daftar', authorize('orang_tua', 'guru'), async (req, res, next) => {
  try {
    const {
      id_tahun_ajaran,
      nama_calon,
      nik,
      tgl_lahir,
      nama_ortu,
      no_hp_ortu,
      alamat = null,
      berkas_url = null,
    } = req.body || {};

    if (!id_tahun_ajaran || !nama_calon || !nik || !tgl_lahir || !nama_ortu || !no_hp_ortu) {
      throw new AppError(400, 'Data pendaftaran PPDB belum lengkap.');
    }

    const [result] = await pool.query(
      `INSERT INTO pendaftaran_ppdb
       (id_tahun_ajaran, nama_calon, nik, tgl_lahir, nama_ortu, no_hp_ortu, alamat, berkas_url, tgl_daftar, status_verifikasi)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURDATE(), 'menunggu')`,
      [Number(id_tahun_ajaran), nama_calon, nik, tgl_lahir, nama_ortu, no_hp_ortu, alamat, berkas_url]
    );

    const [rows] = await pool.query(
      'SELECT * FROM pendaftaran_ppdb WHERE id_pendaftaran = ?',
      [result.insertId]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/ppdb (Guru, Kepsek, Orang Tua - scoped)
router.get('/', authorize('guru', 'kepala_sekolah', 'orang_tua'), async (req, res, next) => {
  try {
    const { id_tahun_ajaran, status_verifikasi } = req.query;
    let sql = `
      SELECT p.*, ta.tahun, ta.semester, u.nama_lengkap AS nama_verifikator
      FROM pendaftaran_ppdb p
      JOIN tahun_ajaran ta ON ta.id_tahun_ajaran = p.id_tahun_ajaran
      LEFT JOIN users u ON u.id_user = p.id_verifikator
      WHERE 1=1
    `;
    const params = [];

    if (req.user.role === 'orang_tua') {
      sql += ` AND (
        p.no_hp_ortu = ?
        OR p.nama_ortu = ?
        OR p.id_siswa_hasil IN (SELECT id_siswa FROM siswa WHERE id_user_ortu = ?)
      )`;
      params.push(req.user.no_hp || '', req.user.nama_lengkap, req.user.id_user);
    }

    if (id_tahun_ajaran) {
      sql += ' AND p.id_tahun_ajaran = ?';
      params.push(Number(id_tahun_ajaran));
    }
    if (status_verifikasi) {
      sql += ' AND p.status_verifikasi = ?';
      params.push(status_verifikasi);
    }

    sql += ' ORDER BY p.id_pendaftaran DESC';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/ppdb/:id/verifikasi (Guru/Admin only)
router.patch('/:id/verifikasi', authorize('guru'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { status_verifikasi, catatan_verifikasi = null, penempatan_awal } = req.body || {};

    if (!['diterima', 'ditolak'].includes(status_verifikasi)) {
      throw new AppError(400, 'status_verifikasi harus bernilai diterima atau ditolak.');
    }

    const updated = await withTransaction(async (conn) => {
      const [ppdbRows] = await conn.query(
        'SELECT * FROM pendaftaran_ppdb WHERE id_pendaftaran = ? FOR UPDATE',
        [id]
      );
      if (ppdbRows.length === 0) {
        throw new AppError(404, 'Data pendaftaran PPDB tidak ditemukan.');
      }
      const ppdb = ppdbRows[0];

      if (ppdb.id_siswa_hasil) {
        throw new AppError(400, 'Pendaftar ini sudah dikonversi menjadi siswa aktif.');
      }

      let idSiswaHasil = null;

      if (status_verifikasi === 'diterima') {
        if (!penempatan_awal || !penempatan_awal.id_kelas || !penempatan_awal.nisn || !['L', 'P'].includes(penempatan_awal.jenis_kelamin)) {
          throw new AppError(400, 'penempatan_awal (id_kelas, nisn, jenis_kelamin) wajib diisi saat status diterima.');
        }

        const defaultHash = await bcrypt.hash('password123', 10);

        // Find or create orang_tua account
        const [ortuRows] = await conn.query(
          `SELECT id_user FROM users WHERE role = 'orang_tua' AND (no_hp = ? OR nama_lengkap = ?) LIMIT 1`,
          [ppdb.no_hp_ortu, ppdb.nama_ortu]
        );
        let idUserOrtu;
        if (ortuRows.length > 0) {
          idUserOrtu = ortuRows[0].id_user;
        } else {
          const ortuUsername = `ortu.${ppdb.nik.slice(-6)}.${Date.now().toString().slice(-4)}`;
          const [ortuInsert] = await conn.query(
            'INSERT INTO users (username, password_hash, role, nama_lengkap, no_hp) VALUES (?, ?, ?, ?, ?)',
            [ortuUsername, defaultHash, 'orang_tua', ppdb.nama_ortu, ppdb.no_hp_ortu]
          );
          idUserOrtu = ortuInsert.insertId;
        }

        // Create siswa account
        const slug = ppdb.nama_calon.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '').slice(0, 20);
        const siswaUsername = `siswa.${slug}.${penempatan_awal.nisn.slice(-4)}`;
        const [siswaUserInsert] = await conn.query(
          'INSERT INTO users (username, password_hash, role, nama_lengkap) VALUES (?, ?, ?, ?)',
          [siswaUsername, defaultHash, 'siswa', ppdb.nama_calon]
        );
        const idUserSiswa = siswaUserInsert.insertId;

        // Create master siswa record
        const [siswaInsert] = await conn.query(
          `INSERT INTO siswa (nisn, id_user_siswa, id_user_ortu, id_kelas, nama_siswa, jenis_kelamin, tgl_lahir, alamat, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'aktif')`,
          [
            penempatan_awal.nisn,
            idUserSiswa,
            idUserOrtu,
            Number(penempatan_awal.id_kelas),
            ppdb.nama_calon,
            penempatan_awal.jenis_kelamin,
            ppdb.tgl_lahir,
            ppdb.alamat,
          ]
        );
        idSiswaHasil = siswaInsert.insertId;
      }

      await conn.query(
        `UPDATE pendaftaran_ppdb
         SET status_verifikasi = ?, catatan_verifikasi = ?, id_verifikator = ?, id_siswa_hasil = ?
         WHERE id_pendaftaran = ?`,
        [status_verifikasi, catatan_verifikasi, req.user.id_user, idSiswaHasil, id]
      );

      const [resultRows] = await conn.query('SELECT * FROM pendaftaran_ppdb WHERE id_pendaftaran = ?', [id]);
      return resultRows[0];
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
