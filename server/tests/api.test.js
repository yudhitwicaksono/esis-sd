const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const { pool } = require('../src/config/db');

let tokens = {};
let ids = {};

test.before(async () => {
  // Login all 4 roles (also test email login for guru!)
  const guruRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ username: 'guru@esis.sd.id', password: 'password123' });
  assert.equal(guruRes.status, 200);
  assert.equal(guruRes.body.user.role, 'guru');
  assert.equal(guruRes.body.user.password_hash, undefined);
  tokens.guru = guruRes.body.access_token;

  const siswaRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ username: 'siswa.alya', password: 'password123' });
  assert.equal(siswaRes.status, 200);
  tokens.siswaA = siswaRes.body.access_token;

  const siswaBRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ username: 'siswa.bagas', password: 'password123' });
  assert.equal(siswaBRes.status, 200);
  tokens.siswaB = siswaBRes.body.access_token;

  const ortuRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ username: 'ortu.hendra', password: 'password123' });
  assert.equal(ortuRes.status, 200);
  tokens.ortu = ortuRes.body.access_token;

  const kepsekRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ username: 'kepsek.sri', password: 'password123' });
  assert.equal(kepsekRes.status, 200);
  tokens.kepsek = kepsekRes.body.access_token;

  // Fetch seed IDs
  const [ta] = await pool.query('SELECT id_tahun_ajaran FROM tahun_ajaran WHERE is_aktif = 1 LIMIT 1');
  const [kelas] = await pool.query("SELECT id_kelas FROM kelas WHERE nama_kelas = '4A' LIMIT 1");
  const [siswa] = await pool.query("SELECT id_siswa, nama_siswa FROM siswa ORDER BY id_siswa ASC");
  const [mapel] = await pool.query("SELECT id_mapel FROM mata_pelajaran WHERE kode_mapel = 'MTK-4' LIMIT 1");
  const [komp] = await pool.query("SELECT id_komponen FROM komponen_nilai WHERE nama_komponen = 'Tugas' LIMIT 1");

  ids.ta = ta[0].id_tahun_ajaran;
  ids.kelas4A = kelas[0].id_kelas;
  ids.siswaA = siswa[0].id_siswa; // Alya
  ids.siswaB = siswa[1].id_siswa; // Bagas
  ids.mapel = mapel[0].id_mapel;
  ids.komponen = komp[0].id_komponen;
});

test.after(async () => {
  await pool.end();
});

test('1. Autentikasi: login salah mengembalikan 401', async () => {
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ username: 'guru.budi', password: 'salah_password' });
  assert.equal(res.status, 401);
});

test('2. RBAC Negatif: siswa dan orang_tua ditolak (403) pada endpoint master dan transaksi guru', async () => {
  for (const roleToken of [tokens.siswaA, tokens.ortu]) {
    const r1 = await request(app).get('/api/v1/master/tahun-ajaran').set('Authorization', `Bearer ${roleToken}`);
    assert.equal(r1.status, 403);

    const r2 = await request(app).get('/api/v1/master/siswa').set('Authorization', `Bearer ${roleToken}`);
    assert.equal(r2.status, 403);

    const r3 = await request(app)
      .post('/api/v1/kehadiran/batch')
      .set('Authorization', `Bearer ${roleToken}`)
      .send({ id_kelas: ids.kelas4A, id_tahun_ajaran: ids.ta, tanggal: '2026-12-30', items: [] });
    assert.equal(r3.status, 403);

    const r4 = await request(app)
      .post('/api/v1/nilai/batch')
      .set('Authorization', `Bearer ${roleToken}`)
      .send({ id_mapel: ids.mapel, id_komponen: ids.komponen, id_tahun_ajaran: ids.ta, items: [] });
    assert.equal(r4.status, 403);

    const r5 = await request(app)
      .patch('/api/v1/rapor/1/validasi')
      .set('Authorization', `Bearer ${roleToken}`)
      .send({ status_validasi: 'disahkan' });
    assert.equal(r5.status, 403);
  }
});

test('3. RBAC Negatif: guru ditolak (403) saat validasi rapor', async () => {
  const res = await request(app)
    .patch('/api/v1/rapor/1/validasi')
    .set('Authorization', `Bearer ${tokens.guru}`)
    .send({ status_validasi: 'disahkan' });
  assert.equal(res.status, 403);
});

test('4. RBAC Row-Level: siswa A ditolak (403) saat mengakses data siswa B', async () => {
  const r1 = await request(app)
    .get(`/api/v1/kehadiran?id_siswa=${ids.siswaB}`)
    .set('Authorization', `Bearer ${tokens.siswaA}`);
  assert.equal(r1.status, 403);

  const r2 = await request(app)
    .get(`/api/v1/nilai?id_siswa=${ids.siswaB}`)
    .set('Authorization', `Bearer ${tokens.siswaA}`);
  assert.equal(r2.status, 403);

  const r3 = await request(app)
    .get(`/api/v1/sanksi?id_siswa=${ids.siswaB}`)
    .set('Authorization', `Bearer ${tokens.siswaA}`);
  assert.equal(r3.status, 403);
});

test('5. Integritas Data: absensi ganda pada (id_siswa, tanggal) melakukan upsert & skor nilai di luar 0-100 ditolak 400', async () => {
  const testDate = '2026-12-29';
  const r1 = await request(app)
    .post('/api/v1/kehadiran/batch')
    .set('Authorization', `Bearer ${tokens.guru}`)
    .send({
      id_kelas: ids.kelas4A,
      id_tahun_ajaran: ids.ta,
      tanggal: testDate,
      items: [{ id_siswa: ids.siswaA, status: 'H', keterangan: 'Masuk' }],
    });
  assert.equal(r1.status, 200);

  const r2 = await request(app)
    .post('/api/v1/kehadiran/batch')
    .set('Authorization', `Bearer ${tokens.guru}`)
    .send({
      id_kelas: ids.kelas4A,
      id_tahun_ajaran: ids.ta,
      tanggal: testDate,
      items: [{ id_siswa: ids.siswaA, status: 'S', keterangan: 'Update sakit' }],
    });
  assert.equal(r2.status, 200);

  const [rows] = await pool.query(
    'SELECT status, keterangan FROM kehadiran WHERE id_siswa = ? AND tanggal = ?',
    [ids.siswaA, testDate]
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, 'S');

  // Cleanup test attendance row
  await pool.query('DELETE FROM kehadiran WHERE id_siswa = ? AND tanggal = ?', [ids.siswaA, testDate]);

  // Invalid score > 100
  const badScore = await request(app)
    .post('/api/v1/nilai/batch')
    .set('Authorization', `Bearer ${tokens.guru}`)
    .send({
      id_mapel: ids.mapel,
      id_komponen: ids.komponen,
      id_tahun_ajaran: ids.ta,
      items: [{ id_siswa: ids.siswaA, skor: 105 }],
    });
  assert.equal(badScore.status, 400);

  // Invalid score < 0
  const negScore = await request(app)
    .post('/api/v1/nilai/batch')
    .set('Authorization', `Bearer ${tokens.guru}`)
    .send({
      id_mapel: ids.mapel,
      id_komponen: ids.komponen,
      id_tahun_ajaran: ids.ta,
      items: [{ id_siswa: ids.siswaA, skor: -5 }],
    });
  assert.equal(negScore.status, 400);
});

test('6. Transaksi PPDB: daftar sebagai orang_tua lalu verifikasi diterima menghasilkan siswa baru', async () => {
  const uniqueNik = `320199${Date.now().toString().slice(-10)}`;
  const uniqueNisn = `0199${Date.now().toString().slice(-6)}`;

  const daftarRes = await request(app)
    .post('/api/v1/ppdb/daftar')
    .set('Authorization', `Bearer ${tokens.ortu}`)
    .send({
      id_tahun_ajaran: ids.ta,
      nama_calon: 'Zaki Test PPDB',
      nik: uniqueNik,
      tgl_lahir: '2020-04-12',
      nama_ortu: 'Hendra Wijaya',
      no_hp_ortu: '081234567803',
      alamat: 'Jl. Merdeka No. 12',
    });
  assert.equal(daftarRes.status, 201);
  const idPpdb = daftarRes.body.id_pendaftaran;

  const verifRes = await request(app)
    .patch(`/api/v1/ppdb/${idPpdb}/verifikasi`)
    .set('Authorization', `Bearer ${tokens.guru}`)
    .send({
      status_verifikasi: 'diterima',
      catatan_verifikasi: 'Berkas lengkap',
      penempatan_awal: {
        id_kelas: ids.kelas4A,
        nisn: uniqueNisn,
        jenis_kelamin: 'L',
        buat_akun_otomatis: true,
      },
    });
  assert.equal(verifRes.status, 200);
  assert.equal(verifRes.body.status_verifikasi, 'diterima');
  assert.ok(verifRes.body.id_siswa_hasil);

  const idSiswaBaru = verifRes.body.id_siswa_hasil;
  const [siswaRow] = await pool.query('SELECT * FROM siswa WHERE id_siswa = ?', [idSiswaBaru]);
  assert.equal(siswaRow.length, 1);
  assert.equal(siswaRow[0].nisn, uniqueNisn);

  // Cleanup test PPDB & created siswa/user
  const idUserSiswaBaru = siswaRow[0].id_user_siswa;
  await pool.query('DELETE FROM pendaftaran_ppdb WHERE id_pendaftaran = ?', [idPpdb]);
  await pool.query('DELETE FROM siswa WHERE id_siswa = ?', [idSiswaBaru]);
  await pool.query('DELETE FROM users WHERE id_user = ?', [idUserSiswaBaru]);
});

test('7. Siklus Rapor: generate -> draft ditolak untuk siswa/ortu -> catatan -> disahkan -> terkunci -> revisi -> disahkan & PDF', async () => {
  // Ensure clean state for Kelas 4A rapor before testing lifecycle
  await pool.query('DELETE FROM rapor_semester WHERE id_kelas = ? AND id_tahun_ajaran = ?', [ids.kelas4A, ids.ta]);

  // Generate rapor kelas 4A
  const genRes = await request(app)
    .post('/api/v1/rapor/generate')
    .set('Authorization', `Bearer ${tokens.guru}`)
    .send({ id_kelas: ids.kelas4A, id_tahun_ajaran: ids.ta });
  assert.equal(genRes.status, 200);

  const raporAlya = genRes.body.data.find((r) => r.id_siswa === ids.siswaA);
  assert.ok(raporAlya);
  const idRapor = raporAlya.id_rapor;

  // Siswa & Ortu ditolak saat masih draft
  const draftSiswa = await request(app)
    .get(`/api/v1/rapor/${idRapor}`)
    .set('Authorization', `Bearer ${tokens.siswaA}`);
  assert.equal(draftSiswa.status, 403);

  const draftOrtu = await request(app)
    .get(`/api/v1/rapor/${idRapor}`)
    .set('Authorization', `Bearer ${tokens.ortu}`);
  assert.equal(draftOrtu.status, 403);

  // Guru isi catatan
  const catRes = await request(app)
    .patch(`/api/v1/rapor/${idRapor}/catatan`)
    .set('Authorization', `Bearer ${tokens.guru}`)
    .send({ catatan_wali_kelas: 'Pertahankan prestasimu!', status_kenaikan: 'naik' });
  assert.equal(catRes.status, 200);
  assert.equal(catRes.body.status_kenaikan, 'naik');

  // Kepsek sahkan
  const sahRes = await request(app)
    .patch(`/api/v1/rapor/${idRapor}/validasi`)
    .set('Authorization', `Bearer ${tokens.kepsek}`)
    .send({ status_validasi: 'disahkan' });
  assert.equal(sahRes.status, 200);
  assert.equal(sahRes.body.status_validasi, 'disahkan');
  assert.ok(sahRes.body.tgl_sah);

  // Guru ditolak saat mencoba edit rapor yang sudah disahkan
  const lockedRes = await request(app)
    .patch(`/api/v1/rapor/${idRapor}/catatan`)
    .set('Authorization', `Bearer ${tokens.guru}`)
    .send({ catatan_wali_kelas: 'Coba ubah' });
  assert.equal(lockedRes.status, 403);

  // Kepsek kembalikan ke draft untuk revisi
  const revRes = await request(app)
    .patch(`/api/v1/rapor/${idRapor}/validasi`)
    .set('Authorization', `Bearer ${tokens.kepsek}`)
    .send({ status_validasi: 'draft' });
  assert.equal(revRes.status, 200);
  assert.equal(revRes.body.status_validasi, 'draft');
  assert.equal(revRes.body.tgl_sah, null);

  // Kepsek sahkan kembali
  const sahAgain = await request(app)
    .patch(`/api/v1/rapor/${idRapor}/validasi`)
    .set('Authorization', `Bearer ${tokens.kepsek}`)
    .send({ status_validasi: 'disahkan' });
  assert.equal(sahAgain.status, 200);

  // Siswa & Ortu kini bisa mengakses detail & unduh PDF
  const okSiswa = await request(app)
    .get(`/api/v1/rapor/${idRapor}`)
    .set('Authorization', `Bearer ${tokens.siswaA}`);
  assert.equal(okSiswa.status, 200);

  const okPdf = await request(app)
    .get(`/api/v1/rapor/${idRapor}/pdf`)
    .set('Authorization', `Bearer ${tokens.ortu}`);
  assert.equal(okPdf.status, 200);
  assert.match(okPdf.headers['content-type'], /application\/pdf/);

  // Reset status back to clean state (delete test rapor so E2E browser flow starts fresh or keeps clean)
  await pool.query('DELETE FROM rapor_semester WHERE id_kelas = ? AND id_tahun_ajaran = ?', [ids.kelas4A, ids.ta]);
});
