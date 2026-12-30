const express = require('express');
const { pool } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// GET /api/v1/laporan/ppdb (Guru, Kepsek)
router.get('/ppdb', authorize('guru', 'kepala_sekolah'), async (req, res, next) => {
  try {
    const { id_tahun_ajaran } = req.query;
    let where = '';
    const params = [];
    if (id_tahun_ajaran) {
      where = 'WHERE id_tahun_ajaran = ?';
      params.push(Number(id_tahun_ajaran));
    }

    const [summary] = await pool.query(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN status_verifikasi = 'menunggu' THEN 1 ELSE 0 END) AS menunggu,
         SUM(CASE WHEN status_verifikasi = 'diterima' THEN 1 ELSE 0 END) AS diterima,
         SUM(CASE WHEN status_verifikasi = 'ditolak' THEN 1 ELSE 0 END) AS ditolak
       FROM pendaftaran_ppdb ${where}`,
      params
    );

    const [items] = await pool.query(
      `SELECT p.*, ta.tahun, ta.semester
       FROM pendaftaran_ppdb p
       JOIN tahun_ajaran ta ON ta.id_tahun_ajaran = p.id_tahun_ajaran
       ${where ? 'WHERE p.id_tahun_ajaran = ?' : ''}
       ORDER BY p.id_pendaftaran DESC`,
      params
    );

    res.json({ summary: summary[0], items });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/laporan/kehadiran (Guru, Kepsek)
router.get('/kehadiran', authorize('guru', 'kepala_sekolah'), async (req, res, next) => {
  try {
    const { id_tahun_ajaran, id_kelas, bulan } = req.query;
    let sql = `
      SELECT s.id_siswa, s.nisn, s.nama_siswa, k.nama_kelas,
             SUM(CASE WHEN kh.status = 'H' THEN 1 ELSE 0 END) AS hadir,
             SUM(CASE WHEN kh.status = 'S' THEN 1 ELSE 0 END) AS sakit,
             SUM(CASE WHEN kh.status = 'I' THEN 1 ELSE 0 END) AS izin,
             SUM(CASE WHEN kh.status = 'A' THEN 1 ELSE 0 END) AS alpa
      FROM siswa s
      JOIN kelas k ON k.id_kelas = s.id_kelas
      LEFT JOIN kehadiran kh ON kh.id_siswa = s.id_siswa
    `;
    const joinConds = [];
    const whereConds = ["s.status = 'aktif'"];
    const params = [];

    if (id_tahun_ajaran) {
      joinConds.push('kh.id_tahun_ajaran = ?');
      params.push(Number(id_tahun_ajaran));
    }
    if (bulan) {
      joinConds.push("DATE_FORMAT(kh.tanggal, '%Y-%m') = ?");
      params.push(bulan);
    }
    if (joinConds.length > 0) {
      sql += ' AND ' + joinConds.join(' AND ');
    }
    if (id_kelas) {
      whereConds.push('s.id_kelas = ?');
      params.push(Number(id_kelas));
    }

    sql += ` WHERE ${whereConds.join(' AND ')} GROUP BY s.id_siswa, s.nisn, s.nama_siswa, k.nama_kelas ORDER BY k.nama_kelas, s.nama_siswa`;
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/laporan/sanksi (Guru, Kepsek)
router.get('/sanksi', authorize('guru', 'kepala_sekolah'), async (req, res, next) => {
  try {
    const { id_tahun_ajaran, id_kelas } = req.query;
    let sql = `
      SELECT ss.*, s.nama_siswa, s.nisn, k.nama_kelas, js.nama_pelanggaran, js.kategori, js.poin
      FROM sanksi_siswa ss
      JOIN siswa s ON s.id_siswa = ss.id_siswa
      JOIN kelas k ON k.id_kelas = s.id_kelas
      JOIN jenis_sanksi js ON js.id_jenis_sanksi = ss.id_jenis_sanksi
      WHERE 1=1
    `;
    const params = [];
    if (id_tahun_ajaran) {
      sql += ' AND ss.id_tahun_ajaran = ?';
      params.push(Number(id_tahun_ajaran));
    }
    if (id_kelas) {
      sql += ' AND s.id_kelas = ?';
      params.push(Number(id_kelas));
    }
    sql += ' ORDER BY ss.tanggal DESC, ss.id_sanksi DESC';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/laporan/leger-nilai (Guru, Kepsek)
router.get('/leger-nilai', authorize('guru', 'kepala_sekolah'), async (req, res, next) => {
  try {
    const { id_tahun_ajaran, id_kelas } = req.query;
    let sql = `
      SELECT s.id_siswa, s.nisn, s.nama_siswa, k.id_kelas, k.nama_kelas,
             mp.id_mapel, mp.kode_mapel, mp.nama_mapel, mp.kkm,
             ROUND(SUM(n.skor * kn.bobot_persen / 100), 2) AS nilai_akhir
      FROM nilai_siswa n
      JOIN siswa s ON s.id_siswa = n.id_siswa
      JOIN kelas k ON k.id_kelas = s.id_kelas
      JOIN mata_pelajaran mp ON mp.id_mapel = n.id_mapel
      JOIN komponen_nilai kn ON kn.id_komponen = n.id_komponen
      WHERE 1=1
    `;
    const params = [];
    if (id_tahun_ajaran) {
      sql += ' AND n.id_tahun_ajaran = ?';
      params.push(Number(id_tahun_ajaran));
    }
    if (id_kelas) {
      sql += ' AND s.id_kelas = ?';
      params.push(Number(id_kelas));
    }
    sql += ` GROUP BY s.id_siswa, s.nisn, s.nama_siswa, k.id_kelas, k.nama_kelas, mp.id_mapel, mp.kode_mapel, mp.nama_mapel, mp.kkm
             ORDER BY k.nama_kelas ASC, s.nama_siswa ASC, mp.nama_mapel ASC`;

    const [rows] = await pool.query(sql, params);
    res.json(rows.map((r) => ({ ...r, tuntas: Number(r.nilai_akhir) >= Number(r.kkm) })));
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/laporan/dashboard-kepsek (Kepala Sekolah ONLY)
router.get('/dashboard-kepsek', authorize('kepala_sekolah'), async (req, res, next) => {
  try {
    const { id_tahun_ajaran } = req.query;
    const [[siswaCount]] = await pool.query("SELECT COUNT(*) AS total_siswa_aktif FROM siswa WHERE status = 'aktif'");
    const [[kelasCount]] = await pool.query('SELECT COUNT(*) AS total_kelas FROM kelas');
    const [[ppdbCount]] = await pool.query("SELECT COUNT(*) AS ppdb_menunggu FROM pendaftaran_ppdb WHERE status_verifikasi = 'menunggu'");
    const [[raporStats]] = await pool.query(
      `SELECT
         SUM(CASE WHEN status_validasi = 'draft' THEN 1 ELSE 0 END) AS rapor_draft,
         SUM(CASE WHEN status_validasi = 'disahkan' THEN 1 ELSE 0 END) AS rapor_disahkan
       FROM rapor_semester ${id_tahun_ajaran ? 'WHERE id_tahun_ajaran = ?' : ''}`,
      id_tahun_ajaran ? [Number(id_tahun_ajaran)] : []
    );
    const [[absensiStats]] = await pool.query(
      `SELECT
         COUNT(*) AS total_catatan,
         SUM(CASE WHEN status = 'H' THEN 1 ELSE 0 END) AS total_hadir
       FROM kehadiran ${id_tahun_ajaran ? 'WHERE id_tahun_ajaran = ?' : ''}`,
      id_tahun_ajaran ? [Number(id_tahun_ajaran)] : []
    );
    const [[sanksiStats]] = await pool.query(
      `SELECT COUNT(*) AS total_sanksi FROM sanksi_siswa ${id_tahun_ajaran ? 'WHERE id_tahun_ajaran = ?' : ''}`,
      id_tahun_ajaran ? [Number(id_tahun_ajaran)] : []
    );

    const persentaseKehadiran =
      absensiStats.total_catatan > 0
        ? Number(((absensiStats.total_hadir / absensiStats.total_catatan) * 100).toFixed(1))
        : 100;

    res.json({
      total_siswa_aktif: Number(siswaCount.total_siswa_aktif),
      total_kelas: Number(kelasCount.total_kelas),
      ppdb_menunggu: Number(ppdbCount.ppdb_menunggu),
      rapor_draft: Number(raporStats.rapor_draft || 0),
      rapor_disahkan: Number(raporStats.rapor_disahkan || 0),
      persentase_kehadiran: persentaseKehadiran,
      total_sanksi: Number(sanksiStats.total_sanksi || 0),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
