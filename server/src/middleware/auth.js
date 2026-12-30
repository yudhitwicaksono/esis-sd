const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { AppError } = require('../utils/errors');

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'Token autentikasi tidak ditemukan.');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError(401, 'Token autentikasi tidak valid.');
    }

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const [rows] = await pool.query(
      'SELECT id_user, username, role, nama_lengkap, email, no_hp, status_aktif FROM users WHERE id_user = ?',
      [payload.id_user]
    );

    if (rows.length === 0 || !rows[0].status_aktif) {
      throw new AppError(401, 'Akun pengguna tidak ditemukan atau tidak aktif.');
    }

    req.user = {
      ...rows[0],
      status_aktif: Boolean(rows[0].status_aktif),
    };
    next();
  } catch (err) {
    if (err instanceof AppError) {
      return next(err);
    }
    return next(new AppError(401, 'Token JWT tidak valid atau kedaluwarsa.'));
  }
}

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Autentikasi diperlukan.'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError(403, 'Anda tidak memiliki hak akses untuk endpoint ini.'));
    }
    return next();
  };
}

module.exports = { authenticate, authorize };
