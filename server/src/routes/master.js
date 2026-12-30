const express = require('express');
const bcrypt = require('bcryptjs');
const { pool, withTransaction } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { AppError } = require('../utils/errors');

const router = express.Router();
router.use(authenticate);

// 1. Tahun Ajaran
router.get('/tahun-ajaran', authorize('guru', 'kepala_sekolah'), async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT id_tahun_ajaran, tahun, semester, is_aktif, created_at FROM tahun_ajaran ORDER BY id_tahun_ajaran DESC'
    );
    res.json(rows.map((r) => ({ ...r, is_aktif: Boolean(r.is_aktif) })));
  } catch (err) {
    next(err);
  }
});

router.post('/tahun-ajaran', authorize('guru'), async (req, res, next) => {
  try {
    const { tahun, semester, is_aktif = false } = req.body || {};
    if (!tahun || !['Ganjil', 'Genap'].includes(semester)) {
      throw new AppError(400, 'Tahun dan semester (Ganjil/Genap) wajib diisi.');
    }

    const created = await withTransaction(async (conn) => {
      if (is_aktif) {
        await conn.query('UPDATE tahun_ajaran SET is_aktif = 0');
      }
      const [result] = await conn.query(
        'INSERT INTO tahun_ajaran (tahun, semester, is_aktif) VALUES (?, ?, ?)',
        [tahun, semester, is_aktif ? 1 : 0]
      );
      const [rows] = await conn.query('SELECT * FROM tahun_ajaran WHERE id_tahun_ajaran = ?', [result.insertId]);
      return rows[0];
    });

    res.status(201).json({ ...created, is_aktif: Boolean(created.is_aktif) });
  } catch (err) {
    next(err);
  }
});

router.patch('/tahun-ajaran/:id/aktif', authorize('guru'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const updated = await withTransaction(async (conn) => {
      const [check] = await conn.query('SELECT id_tahun_ajaran FROM tahun_ajaran WHERE id_tahun_ajaran = ?', [id]);
      if (check.length === 0) {
        throw new AppError(404, 'Tahun ajaran tidak ditemukan.');
      }
      await conn.query('UPDATE tahun_ajaran SET is_aktif = 0');
      await conn.query('UPDATE tahun_ajaran SET is_aktif = 1 WHERE id_tahun_ajaran = ?', [id]);
      const [rows] = await conn.query('SELECT * FROM tahun_ajaran WHERE id_tahun_ajaran = ?', [id]);
      return rows[0];
    });

    res.json({ ...updated, is_aktif: Boolean(updated.is_aktif) });
  } catch (err) {
    next(err);
  }
});

// 2. Kelas
router.get('/kelas', authorize('guru', 'kepala_sekolah'), async (req, res, next) => {
  try {
    const { id_tahun_ajaran } = req.query;
    let sql = `
      SELECT k.*, u.nama_lengkap AS nama_wali_kelas, ta.tahun, ta.semester
      FROM kelas k
      JOIN users u ON u.id_user = k.id_wali_kelas
      JOIN tahun_ajaran ta ON ta.id_tahun_ajaran = k.id_tahun_ajaran
    `;
    const params = [];
    if (id_tahun_ajaran) {
      sql += ' WHERE k.id_tahun_ajaran = ?';
      params.push(Number(id_tahun_ajaran));
    }
    sql += ' ORDER BY k.tingkat ASC, k.nama_kelas ASC';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/kelas', authorize('guru'), async (req, res, next) => {
  try {
    const { nama_kelas, tingkat, id_wali_kelas, id_tahun_ajaran, kapasitas = 30 } = req.body || {};
    if (!nama_kelas || !tingkat || !id_wali_kelas || !id_tahun_ajaran) {
      throw new AppError(400, 'Data kelas belum lengkap.');
    }
    const [resInsert] = await pool.query(
      'INSERT INTO kelas (nama_kelas, tingkat, id_wali_kelas, id_tahun_ajaran, kapasitas) VALUES (?, ?, ?, ?, ?)',
      [nama_kelas, Number(tingkat), Number(id_wali_kelas), Number(id_tahun_ajaran), Number(kapasitas)]
    );
    const [rows] = await pool.query('SELECT * FROM kelas WHERE id_kelas = ?', [resInsert.insertId]);
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

router.put('/kelas/:id', authorize('guru'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { nama_kelas, tingkat, id_wali_kelas, id_tahun_ajaran, kapasitas = 30 } = req.body || {};
    const [result] = await pool.query(
      'UPDATE kelas SET nama_kelas = ?, tingkat = ?, id_wali_kelas = ?, id_tahun_ajaran = ?, kapasitas = ? WHERE id_kelas = ?',
      [nama_kelas, Number(tingkat), Number(id_wali_kelas), Number(id_tahun_ajaran), Number(kapasitas), id]
    );
    if (result.affectedRows === 0) throw new AppError(404, 'Kelas tidak ditemukan.');
    const [rows] = await pool.query('SELECT * FROM kelas WHERE id_kelas = ?', [id]);
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

router.delete('/kelas/:id', authorize('guru'), async (req, res, next) => {
  try {
    const [result] = await pool.query('DELETE FROM kelas WHERE id_kelas = ?', [Number(req.params.id)]);
    if (result.affectedRows === 0) throw new AppError(404, 'Kelas tidak ditemukan.');
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

// 3. Mata Pelajaran (GET semua role)
router.get('/mata-pelajaran', async (req, res, next) => {
  try {
    const { tingkat } = req.query;
    let sql = 'SELECT * FROM mata_pelajaran';
    const params = [];
    if (tingkat) {
      sql += ' WHERE tingkat = ?';
      params.push(Number(tingkat));
    }
    sql += ' ORDER BY tingkat ASC, nama_mapel ASC';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/mata-pelajaran', authorize('guru'), async (req, res, next) => {
  try {
    const { kode_mapel, nama_mapel, tingkat, kkm = 70 } = req.body || {};
    if (!kode_mapel || !nama_mapel || !tingkat) {
      throw new AppError(400, 'Kode, nama mapel, dan tingkat wajib diisi.');
    }
    const [resInsert] = await pool.query(
      'INSERT INTO mata_pelajaran (kode_mapel, nama_mapel, tingkat, kkm) VALUES (?, ?, ?, ?)',
      [kode_mapel, nama_mapel, Number(tingkat), Number(kkm)]
    );
    const [rows] = await pool.query('SELECT * FROM mata_pelajaran WHERE id_mapel = ?', [resInsert.insertId]);
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

router.put('/mata-pelajaran/:id', authorize('guru'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { kode_mapel, nama_mapel, tingkat, kkm } = req.body || {};
    const [result] = await pool.query(
      'UPDATE mata_pelajaran SET kode_mapel = ?, nama_mapel = ?, tingkat = ?, kkm = ? WHERE id_mapel = ?',
      [kode_mapel, nama_mapel, Number(tingkat), Number(kkm), id]
    );
    if (result.affectedRows === 0) throw new AppError(404, 'Mata pelajaran tidak ditemukan.');
    const [rows] = await pool.query('SELECT * FROM mata_pelajaran WHERE id_mapel = ?', [id]);
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

router.delete('/mata-pelajaran/:id', authorize('guru'), async (req, res, next) => {
  try {
    const [result] = await pool.query('DELETE FROM mata_pelajaran WHERE id_mapel = ?', [Number(req.params.id)]);
    if (result.affectedRows === 0) throw new AppError(404, 'Mata pelajaran tidak ditemukan.');
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

// 4. Komponen Nilai
router.get('/komponen-nilai', authorize('guru', 'kepala_sekolah'), async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM komponen_nilai ORDER BY id_komponen ASC');
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/komponen-nilai', authorize('guru'), async (req, res, next) => {
  try {
    const { nama_komponen, bobot_persen } = req.body || {};
    if (!nama_komponen || bobot_persen === undefined || Number(bobot_persen) <= 0 || Number(bobot_persen) > 100) {
      throw new AppError(400, 'Nama komponen dan bobot persen (> 0 dan <= 100) wajib diisi.');
    }
    const [resInsert] = await pool.query(
      'INSERT INTO komponen_nilai (nama_komponen, bobot_persen) VALUES (?, ?)',
      [nama_komponen, Number(bobot_persen)]
    );
    const [rows] = await pool.query('SELECT * FROM komponen_nilai WHERE id_komponen = ?', [resInsert.insertId]);
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

router.put('/komponen-nilai/:id', authorize('guru'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { nama_komponen, bobot_persen } = req.body || {};
    if (!nama_komponen || Number(bobot_persen) <= 0 || Number(bobot_persen) > 100) {
      throw new AppError(400, 'Data komponen nilai tidak valid.');
    }
    const [result] = await pool.query(
      'UPDATE komponen_nilai SET nama_komponen = ?, bobot_persen = ? WHERE id_komponen = ?',
      [nama_komponen, Number(bobot_persen), id]
    );
    if (result.affectedRows === 0) throw new AppError(404, 'Komponen nilai tidak ditemukan.');
    const [rows] = await pool.query('SELECT * FROM komponen_nilai WHERE id_komponen = ?', [id]);
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

router.delete('/komponen-nilai/:id', authorize('guru'), async (req, res, next) => {
  try {
    const [result] = await pool.query('DELETE FROM komponen_nilai WHERE id_komponen = ?', [Number(req.params.id)]);
    if (result.affectedRows === 0) throw new AppError(404, 'Komponen nilai tidak ditemukan.');
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

// 5. Jenis Sanksi (GET semua role)
router.get('/jenis-sanksi', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM jenis_sanksi ORDER BY poin ASC, id_jenis_sanksi ASC');
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/jenis-sanksi', authorize('guru'), async (req, res, next) => {
  try {
    const { nama_pelanggaran, kategori, poin = 0, bentuk_sanksi } = req.body || {};
    if (!nama_pelanggaran || !['ringan', 'sedang', 'berat'].includes(kategori) || !bentuk_sanksi) {
      throw new AppError(400, 'Data jenis sanksi tidak valid.');
    }
    const [resInsert] = await pool.query(
      'INSERT INTO jenis_sanksi (nama_pelanggaran, kategori, poin, bentuk_sanksi) VALUES (?, ?, ?, ?)',
      [nama_pelanggaran, kategori, Number(poin), bentuk_sanksi]
    );
    const [rows] = await pool.query('SELECT * FROM jenis_sanksi WHERE id_jenis_sanksi = ?', [resInsert.insertId]);
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

router.put('/jenis-sanksi/:id', authorize('guru'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { nama_pelanggaran, kategori, poin, bentuk_sanksi } = req.body || {};
    const [result] = await pool.query(
      'UPDATE jenis_sanksi SET nama_pelanggaran = ?, kategori = ?, poin = ?, bentuk_sanksi = ? WHERE id_jenis_sanksi = ?',
      [nama_pelanggaran, kategori, Number(poin), bentuk_sanksi, id]
    );
    if (result.affectedRows === 0) throw new AppError(404, 'Jenis sanksi tidak ditemukan.');
    const [rows] = await pool.query('SELECT * FROM jenis_sanksi WHERE id_jenis_sanksi = ?', [id]);
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

router.delete('/jenis-sanksi/:id', authorize('guru'), async (req, res, next) => {
  try {
    const [result] = await pool.query('DELETE FROM jenis_sanksi WHERE id_jenis_sanksi = ?', [Number(req.params.id)]);
    if (result.affectedRows === 0) throw new AppError(404, 'Jenis sanksi tidak ditemukan.');
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

// 6. Users (never expose password_hash!)
router.get('/users', authorize('guru', 'kepala_sekolah'), async (req, res, next) => {
  try {
    const { role } = req.query;
    let sql = 'SELECT id_user, username, role, nama_lengkap, email, no_hp, status_aktif, created_at FROM users';
    const params = [];
    if (role) {
      sql += ' WHERE role = ?';
      params.push(role);
    }
    sql += ' ORDER BY id_user ASC';
    const [rows] = await pool.query(sql, params);
    res.json(rows.map((u) => ({ ...u, status_aktif: Boolean(u.status_aktif) })));
  } catch (err) {
    next(err);
  }
});

router.post('/users', authorize('guru'), async (req, res, next) => {
  try {
    const { username, password, role, nama_lengkap, email = null, no_hp = null } = req.body || {};
    if (!username || !password || !['guru', 'siswa', 'orang_tua', 'kepala_sekolah'].includes(role) || !nama_lengkap) {
      throw new AppError(400, 'Username, password, role, dan nama lengkap wajib diisi.');
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const [resInsert] = await pool.query(
      'INSERT INTO users (username, password_hash, role, nama_lengkap, email, no_hp) VALUES (?, ?, ?, ?, ?, ?)',
      [username, passwordHash, role, nama_lengkap, email || null, no_hp || null]
    );
    const [rows] = await pool.query(
      'SELECT id_user, username, role, nama_lengkap, email, no_hp, status_aktif FROM users WHERE id_user = ?',
      [resInsert.insertId]
    );
    res.status(201).json({ ...rows[0], status_aktif: Boolean(rows[0].status_aktif) });
  } catch (err) {
    next(err);
  }
});

router.put('/users/:id', authorize('guru'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { username, password, role, nama_lengkap, email = null, no_hp = null, status_aktif = true } = req.body || {};
    if (!username || !['guru', 'siswa', 'orang_tua', 'kepala_sekolah'].includes(role) || !nama_lengkap) {
      throw new AppError(400, 'Data pengguna tidak valid.');
    }

    if (password) {
      const passwordHash = await bcrypt.hash(password, 10);
      await pool.query(
        'UPDATE users SET username = ?, password_hash = ?, role = ?, nama_lengkap = ?, email = ?, no_hp = ?, status_aktif = ? WHERE id_user = ?',
        [username, passwordHash, role, nama_lengkap, email || null, no_hp || null, status_aktif ? 1 : 0, id]
      );
    } else {
      await pool.query(
        'UPDATE users SET username = ?, role = ?, nama_lengkap = ?, email = ?, no_hp = ?, status_aktif = ? WHERE id_user = ?',
        [username, role, nama_lengkap, email || null, no_hp || null, status_aktif ? 1 : 0, id]
      );
    }

    const [rows] = await pool.query(
      'SELECT id_user, username, role, nama_lengkap, email, no_hp, status_aktif FROM users WHERE id_user = ?',
      [id]
    );
    if (rows.length === 0) throw new AppError(404, 'Pengguna tidak ditemukan.');
    res.json({ ...rows[0], status_aktif: Boolean(rows[0].status_aktif) });
  } catch (err) {
    next(err);
  }
});

router.delete('/users/:id', authorize('guru'), async (req, res, next) => {
  try {
    const [result] = await pool.query('UPDATE users SET status_aktif = 0 WHERE id_user = ?', [Number(req.params.id)]);
    if (result.affectedRows === 0) throw new AppError(404, 'Pengguna tidak ditemukan.');
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

// 7. Siswa
router.get('/siswa', authorize('guru', 'kepala_sekolah'), async (req, res, next) => {
  try {
    const { id_kelas, status } = req.query;
    let sql = `
      SELECT s.*, k.nama_kelas, k.tingkat, uo.nama_lengkap AS nama_ortu, us.username AS username_siswa
      FROM siswa s
      JOIN kelas k ON k.id_kelas = s.id_kelas
      JOIN users uo ON uo.id_user = s.id_user_ortu
      JOIN users us ON us.id_user = s.id_user_siswa
      WHERE 1=1
    `;
    const params = [];
    if (id_kelas) {
      sql += ' AND s.id_kelas = ?';
      params.push(Number(id_kelas));
    }
    if (status) {
      sql += ' AND s.status = ?';
      params.push(status);
    }
    sql += ' ORDER BY k.tingkat ASC, k.nama_kelas ASC, s.nama_siswa ASC';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/siswa', authorize('guru'), async (req, res, next) => {
  try {
    const { nisn, id_user_siswa, id_user_ortu, id_kelas, nama_siswa, jenis_kelamin, tgl_lahir, alamat = null, status = 'aktif' } = req.body || {};
    if (!nisn || !id_user_siswa || !id_user_ortu || !id_kelas || !nama_siswa || !['L', 'P'].includes(jenis_kelamin) || !tgl_lahir) {
      throw new AppError(400, 'Data induk siswa tidak lengkap.');
    }
    const [resInsert] = await pool.query(
      'INSERT INTO siswa (nisn, id_user_siswa, id_user_ortu, id_kelas, nama_siswa, jenis_kelamin, tgl_lahir, alamat, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [nisn, Number(id_user_siswa), Number(id_user_ortu), Number(id_kelas), nama_siswa, jenis_kelamin, tgl_lahir, alamat, status]
    );
    const [rows] = await pool.query('SELECT * FROM siswa WHERE id_siswa = ?', [resInsert.insertId]);
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

router.put('/siswa/:id', authorize('guru'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { nisn, id_user_siswa, id_user_ortu, id_kelas, nama_siswa, jenis_kelamin, tgl_lahir, alamat = null, status = 'aktif' } = req.body || {};
    const [result] = await pool.query(
      'UPDATE siswa SET nisn = ?, id_user_siswa = ?, id_user_ortu = ?, id_kelas = ?, nama_siswa = ?, jenis_kelamin = ?, tgl_lahir = ?, alamat = ?, status = ? WHERE id_siswa = ?',
      [nisn, Number(id_user_siswa), Number(id_user_ortu), Number(id_kelas), nama_siswa, jenis_kelamin, tgl_lahir, alamat, status, id]
    );
    if (result.affectedRows === 0) throw new AppError(404, 'Siswa tidak ditemukan.');
    const [rows] = await pool.query('SELECT * FROM siswa WHERE id_siswa = ?', [id]);
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

router.delete('/siswa/:id', authorize('guru'), async (req, res, next) => {
  try {
    const [result] = await pool.query('DELETE FROM siswa WHERE id_siswa = ?', [Number(req.params.id)]);
    if (result.affectedRows === 0) throw new AppError(404, 'Siswa tidak ditemukan.');
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
