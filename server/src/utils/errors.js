class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ status: err.status, message: err.message });
  }

  // Handle MySQL/MariaDB constraint errors cleanly
  if (err && err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ status: 409, message: 'Data duplikat melanggar batasan unik database.' });
  }
  if (err && (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_ROW_IS_REFERENCED_2')) {
    return res.status(400).json({ status: 400, message: 'Referensi data terkait tidak valid atau masih digunakan.' });
  }
  if (err && err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
    return res.status(400).json({ status: 400, message: 'Nilai data melanggar batasan validasi.' });
  }

  console.error('[Unhandled Error]', err);
  return res.status(500).json({ status: 500, message: 'Terjadi kesalahan internal server.' });
}

module.exports = { AppError, errorHandler };
