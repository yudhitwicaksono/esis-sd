const express = require('express');
const PDFDocument = require('pdfkit');
const { pool, withTransaction } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { AppError } = require('../utils/errors');

const router = express.Router();
router.use(authenticate);

async function getRaporWithDetails(idRapor) {
  const [rows] = await pool.query(
    `SELECT r.*, s.nama_siswa, s.nisn, s.id_user_siswa, s.id_user_ortu,
            k.nama_kelas, k.tingkat,
            ta.tahun, ta.semester,
            uw.nama_lengkap AS nama_wali_kelas,
            uk.nama_lengkap AS nama_kepsek
     FROM rapor_semester r
     JOIN siswa s ON s.id_siswa = r.id_siswa
     JOIN kelas k ON k.id_kelas = r.id_kelas
     JOIN tahun_ajaran ta ON ta.id_tahun_ajaran = r.id_tahun_ajaran
     JOIN users uw ON uw.id_user = k.id_wali_kelas
     LEFT JOIN users uk ON uk.id_user = r.id_kepsek
     WHERE r.id_rapor = ?`,
    [idRapor]
  );
  if (rows.length === 0) return null;
  const rapor = rows[0];

  const [nilaiMapel] = await pool.query(
    `SELECT mp.id_mapel, mp.kode_mapel, mp.nama_mapel, mp.kkm,
            ROUND(SUM(n.skor * kn.bobot_persen / 100), 2) AS nilai_akhir,
            MAX(n.deskripsi_capaian) AS deskripsi_capaian
     FROM nilai_siswa n
     JOIN mata_pelajaran mp ON mp.id_mapel = n.id_mapel
     JOIN komponen_nilai kn ON kn.id_komponen = n.id_komponen
     WHERE n.id_siswa = ? AND n.id_tahun_ajaran = ?
     GROUP BY mp.id_mapel, mp.kode_mapel, mp.nama_mapel, mp.kkm
     ORDER BY mp.nama_mapel ASC`,
    [rapor.id_siswa, rapor.id_tahun_ajaran]
  );

  return { ...rapor, nilai_mapel: nilaiMapel };
}

function assertRaporReadAccess(user, rapor) {
  if (user.role === 'siswa') {
    if (rapor.id_user_siswa !== user.id_user) {
      throw new AppError(403, 'Anda tidak berhak mengakses rapor siswa lain.');
    }
    if (rapor.status_validasi !== 'disahkan') {
      throw new AppError(403, 'Rapor masih berstatus draft dan belum dapat diakses.');
    }
  } else if (user.role === 'orang_tua') {
    if (rapor.id_user_ortu !== user.id_user) {
      throw new AppError(403, 'Anda tidak berhak mengakses rapor anak lain.');
    }
    if (rapor.status_validasi !== 'disahkan') {
      throw new AppError(403, 'Rapor masih berstatus draft dan belum dapat diakses.');
    }
  }
}

// GET /api/v1/rapor (list rapors with role-based scoping)
router.get('/', async (req, res, next) => {
  try {
    const { id_kelas, id_tahun_ajaran, status_validasi } = req.query;
    let sql = `
      SELECT r.*, s.nama_siswa, s.nisn, k.nama_kelas, k.tingkat, ta.tahun, ta.semester
      FROM rapor_semester r
      JOIN siswa s ON s.id_siswa = r.id_siswa
      JOIN kelas k ON k.id_kelas = r.id_kelas
      JOIN tahun_ajaran ta ON ta.id_tahun_ajaran = r.id_tahun_ajaran
      WHERE 1=1
    `;
    const params = [];

    if (req.user.role === 'siswa') {
      sql += " AND s.id_user_siswa = ? AND r.status_validasi = 'disahkan'";
      params.push(req.user.id_user);
    } else if (req.user.role === 'orang_tua') {
      sql += " AND s.id_user_ortu = ? AND r.status_validasi = 'disahkan'";
      params.push(req.user.id_user);
    }

    if (id_kelas) {
      sql += ' AND r.id_kelas = ?';
      params.push(Number(id_kelas));
    }
    if (id_tahun_ajaran) {
      sql += ' AND r.id_tahun_ajaran = ?';
      params.push(Number(id_tahun_ajaran));
    }
    if (status_validasi && ['guru', 'kepala_sekolah'].includes(req.user.role)) {
      sql += ' AND r.status_validasi = ?';
      params.push(status_validasi);
    }

    sql += ' ORDER BY k.nama_kelas ASC, s.nama_siswa ASC';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/rapor/generate (Guru/Admin)
router.post('/generate', authorize('guru'), async (req, res, next) => {
  try {
    const { id_kelas, id_tahun_ajaran } = req.body || {};
    if (!id_kelas || !id_tahun_ajaran) {
      throw new AppError(400, 'id_kelas dan id_tahun_ajaran wajib diisi.');
    }

    const generated = await withTransaction(async (conn) => {
      const [students] = await conn.query(
        "SELECT id_siswa FROM siswa WHERE id_kelas = ? AND status = 'aktif'",
        [Number(id_kelas)]
      );

      const results = [];
      for (const st of students) {
        const [existing] = await conn.query(
          'SELECT * FROM rapor_semester WHERE id_siswa = ? AND id_tahun_ajaran = ?',
          [st.id_siswa, Number(id_tahun_ajaran)]
        );
        if (existing.length > 0 && existing[0].status_validasi === 'disahkan') {
          results.push(existing[0]);
          continue;
        }

        const [mapelScores] = await conn.query(
          `SELECT n.id_mapel, ROUND(SUM(n.skor * kn.bobot_persen / 100), 2) AS nilai_akhir
           FROM nilai_siswa n
           JOIN komponen_nilai kn ON kn.id_komponen = n.id_komponen
           WHERE n.id_siswa = ? AND n.id_tahun_ajaran = ?
           GROUP BY n.id_mapel`,
          [st.id_siswa, Number(id_tahun_ajaran)]
        );

        const rataRata =
          mapelScores.length > 0
            ? Number(
                (
                  mapelScores.reduce((acc, row) => acc + Number(row.nilai_akhir), 0) /
                  mapelScores.length
                ).toFixed(2)
              )
            : 0.0;

        const [absensiAgg] = await conn.query(
          `SELECT
             SUM(CASE WHEN status = 'S' THEN 1 ELSE 0 END) AS total_sakit,
             SUM(CASE WHEN status = 'I' THEN 1 ELSE 0 END) AS total_izin,
             SUM(CASE WHEN status = 'A' THEN 1 ELSE 0 END) AS total_alpa
           FROM kehadiran
           WHERE id_siswa = ? AND id_tahun_ajaran = ?`,
          [st.id_siswa, Number(id_tahun_ajaran)]
        );

        const totalSakit = Number(absensiAgg[0]?.total_sakit || 0);
        const totalIzin = Number(absensiAgg[0]?.total_izin || 0);
        const totalAlpa = Number(absensiAgg[0]?.total_alpa || 0);

        await conn.query(
          `INSERT INTO rapor_semester (id_siswa, id_kelas, id_tahun_ajaran, rata_rata_nilai, total_sakit, total_izin, total_alpa, status_validasi)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'draft')
           ON DUPLICATE KEY UPDATE
             id_kelas = VALUES(id_kelas),
             rata_rata_nilai = VALUES(rata_rata_nilai),
             total_sakit = VALUES(total_sakit),
             total_izin = VALUES(total_izin),
             total_alpa = VALUES(total_alpa)`,
          [st.id_siswa, Number(id_kelas), Number(id_tahun_ajaran), rataRata, totalSakit, totalIzin, totalAlpa]
        );

        const [saved] = await conn.query(
          'SELECT * FROM rapor_semester WHERE id_siswa = ? AND id_tahun_ajaran = ?',
          [st.id_siswa, Number(id_tahun_ajaran)]
        );
        results.push(saved[0]);
      }
      return results;
    });

    res.json({ message: 'Draf rapor semester berhasil dihitung dan dibuat.', data: generated });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/rapor/:id/catatan (Guru/Admin, forbidden if disahkan)
router.patch('/:id/catatan', authorize('guru'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { catatan_wali_kelas, status_kenaikan } = req.body || {};

    const [existing] = await pool.query('SELECT * FROM rapor_semester WHERE id_rapor = ?', [id]);
    if (existing.length === 0) {
      throw new AppError(404, 'Rapor tidak ditemukan.');
    }
    if (existing[0].status_validasi === 'disahkan') {
      throw new AppError(403, 'Rapor sudah disahkan dan tidak dapat diubah oleh Guru.');
    }

    if (status_kenaikan && !['proses', 'naik', 'tinggal'].includes(status_kenaikan)) {
      throw new AppError(400, 'status_kenaikan tidak valid.');
    }

    await pool.query(
      `UPDATE rapor_semester
       SET catatan_wali_kelas = COALESCE(?, catatan_wali_kelas),
           status_kenaikan = COALESCE(?, status_kenaikan)
       WHERE id_rapor = ?`,
      [
        catatan_wali_kelas !== undefined ? catatan_wali_kelas : null,
        status_kenaikan !== undefined ? status_kenaikan : null,
        id,
      ]
    );

    const updated = await getRaporWithDetails(id);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/rapor/:id/validasi (Kepala Sekolah ONLY)
router.patch('/:id/validasi', authorize('kepala_sekolah'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { status_validasi } = req.body || {};

    if (!['draft', 'disahkan'].includes(status_validasi)) {
      throw new AppError(400, 'status_validasi harus bernilai draft atau disahkan.');
    }

    const [existing] = await pool.query('SELECT * FROM rapor_semester WHERE id_rapor = ?', [id]);
    if (existing.length === 0) {
      throw new AppError(404, 'Rapor tidak ditemukan.');
    }

    if (status_validasi === 'disahkan') {
      await pool.query(
        "UPDATE rapor_semester SET status_validasi = 'disahkan', id_kepsek = ?, tgl_sah = NOW() WHERE id_rapor = ?",
        [req.user.id_user, id]
      );
    } else {
      await pool.query(
        "UPDATE rapor_semester SET status_validasi = 'draft', tgl_sah = NULL WHERE id_rapor = ?",
        [id]
      );
    }

    const updated = await getRaporWithDetails(id);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/rapor/:id (Semua Role, with strict draft & ownership checks)
router.get('/:id', async (req, res, next) => {
  try {
    const rapor = await getRaporWithDetails(Number(req.params.id));
    if (!rapor) {
      throw new AppError(404, 'Rapor tidak ditemukan.');
    }
    assertRaporReadAccess(req.user, rapor);
    res.json(rapor);
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/rapor/:id/pdf (Semua Role, with strict draft & ownership checks)
router.get('/:id/pdf', async (req, res, next) => {
  try {
    const rapor = await getRaporWithDetails(Number(req.params.id));
    if (!rapor) {
      throw new AppError(404, 'Rapor tidak ditemukan.');
    }
    assertRaporReadAccess(req.user, rapor);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="rapor-${rapor.nisn}-${rapor.tahun.replace('/', '-')}-${rapor.semester}.pdf"`
    );

    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    doc.pipe(res);

    doc.fontSize(16).font('Helvetica-Bold').text('RAPOR HASIL BELAJAR PESERTA DIDIK', { align: 'center' });
    doc.fontSize(12).font('Helvetica').text('SEKOLAH DASAR NEGERI E-SIS', { align: 'center' });
    doc.moveDown(1);

    doc.fontSize(10);
    doc.text(`Nama Siswa     : ${rapor.nama_siswa}`);
    doc.text(`NISN           : ${rapor.nisn}`);
    doc.text(`Kelas          : ${rapor.nama_kelas}`);
    doc.text(`Tahun Ajaran   : ${rapor.tahun} (${rapor.semester})`);
    doc.text(`Status Validasi: ${rapor.status_validasi.toUpperCase()}`);
    doc.moveDown(1);

    doc.font('Helvetica-Bold').text('Daftar Nilai Mata Pelajaran:');
    doc.moveDown(0.5);
    doc.font('Helvetica');

    for (const m of rapor.nilai_mapel) {
      const ket = Number(m.nilai_akhir) >= Number(m.kkm) ? 'Tuntas' : 'Belum Tuntas';
      doc.text(`- ${m.nama_mapel} (${m.kode_mapel}): ${m.nilai_akhir} (KKM ${m.kkm}) [${ket}]`);
    }

    doc.moveDown(1);
    doc.font('Helvetica-Bold').text(`Rata-rata Nilai: ${rapor.rata_rata_nilai}`);
    doc.font('Helvetica').text(`Ketidakhadiran : Sakit ${rapor.total_sakit} hari, Izin ${rapor.total_izin} hari, Alpa ${rapor.total_alpa} hari`);
    doc.text(`Status Kenaikan: ${rapor.status_kenaikan}`);
    doc.text(`Catatan Wali Kelas: ${rapor.catatan_wali_kelas || '-'}`);
    doc.moveDown(1.5);

    doc.text(`Wali Kelas: ${rapor.nama_wali_kelas}`);
    doc.text(`Kepala Sekolah: ${rapor.nama_kepsek || '-'}`);
    if (rapor.tgl_sah) {
      doc.text(`Disahkan pada: ${rapor.tgl_sah}`);
    }

    doc.end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
