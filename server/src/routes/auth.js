const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { AppError } = require('../utils/errors');

const router = express.Router();

// POST /api/v1/auth/login (supports username OR email)
router.post('/login', async (req, res, next) => {
  try {
    const { username, email, password } = req.body || {};
    const identifier = (username || email || '').trim();

    if (!identifier || !password) {
      throw new AppError(401, 'Username/email dan password wajib diisi.');
    }

    const [rows] = await pool.query(
      `SELECT id_user, username, password_hash, role, nama_lengkap, email, no_hp, status_aktif
       FROM users
       WHERE username = ? OR email = ?
       LIMIT 1`,
      [identifier, identifier]
    );

    if (rows.length === 0) {
      throw new AppError(401, 'Username/email atau password salah.');
    }

    const user = rows[0];
    if (!user.status_aktif) {
      throw new AppError(401, 'Akun pengguna sedang dinonaktifkan.');
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      throw new AppError(401, 'Username/email atau password salah.');
    }

    const token = jwt.sign(
      { id_user: user.id_user, role: user.role, username: user.username },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '12h' }
    );

    // Never return password_hash
    res.json({
      access_token: token,
      token_type: 'Bearer',
      user: {
        id_user: user.id_user,
        username: user.username,
        role: user.role,
        nama_lengkap: user.nama_lengkap,
        email: user.email,
        no_hp: user.no_hp,
        status_aktif: Boolean(user.status_aktif),
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/auth/me (helper for session restore)
router.get('/me', authenticate, async (req, res, next) => {
  try {
    let siswaList = [];
    if (req.user.role === 'siswa') {
      const [rows] = await pool.query(
        `SELECT s.*, k.nama_kelas, k.tingkat
         FROM siswa s
         JOIN kelas k ON k.id_kelas = s.id_kelas
         WHERE s.id_user_siswa = ?`,
        [req.user.id_user]
      );
      siswaList = rows;
    } else if (req.user.role === 'orang_tua') {
      const [rows] = await pool.query(
        `SELECT s.*, k.nama_kelas, k.tingkat
         FROM siswa s
         JOIN kelas k ON k.id_kelas = s.id_kelas
         WHERE s.id_user_ortu = ?`,
        [req.user.id_user]
      );
      siswaList = rows;
    }

    res.json({
      user: req.user,
      siswa: siswaList,
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/v1/auth/password
router.put('/password', authenticate, async (req, res, next) => {
  try {
    const { password_lama, password_baru } = req.body || {};
    if (!password_lama || !password_baru) {
      throw new AppError(400, 'Password lama dan password baru wajib diisi.');
    }
    if (String(password_baru).length < 8) {
      throw new AppError(400, 'Password baru minimal 8 karakter.');
    }

    const [rows] = await pool.query(
      'SELECT password_hash FROM users WHERE id_user = ?',
      [req.user.id_user]
    );
    if (rows.length === 0) {
      throw new AppError(401, 'Pengguna tidak ditemukan.');
    }

    const match = await bcrypt.compare(password_lama, rows[0].password_hash);
    if (!match) {
      throw new AppError(400, 'Password lama tidak sesuai.');
    }

    const newHash = await bcrypt.hash(password_baru, 10);
    await pool.query('UPDATE users SET password_hash = ? WHERE id_user = ?', [
      newHash,
      req.user.id_user,
    ]);

    res.json({ message: 'Kata sandi berhasil diperbarui.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
