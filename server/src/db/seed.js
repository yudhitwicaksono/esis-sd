const bcrypt = require('bcryptjs');
const { pool, withTransaction } = require('../config/db');

async function seed() {
  const passwordHash = await bcrypt.hash('password123', 10);

  await withTransaction(async (conn) => {
    // Idempotent check: if guru.budi already exists, skip seeding
    const [existing] = await conn.query(
      'SELECT id_user FROM users WHERE username = ?',
      ['guru.budi']
    );
    if (existing.length > 0) {
      console.log('Data seed sudah tersedia, melewati proses seed.');
      return;
    }

    // 1. Users (4 peran + beberapa siswa/ortu untuk total >= 5 siswa)
    const usersData = [
      ['guru.budi', passwordHash, 'guru', 'Budi Santoso, S.Pd', 'guru@esis.sd.id', '081234567801'],
      ['kepsek.sri', passwordHash, 'kepala_sekolah', 'Dra. Sri Wahyuni, M.Pd', 'kepsek@esis.sd.id', '081234567802'],
      ['ortu.hendra', passwordHash, 'orang_tua', 'Hendra Wijaya', 'hendra@esis.sd.id', '081234567803'],
      ['ortu.siti', passwordHash, 'orang_tua', 'Siti Aminah', 'siti@esis.sd.id', '081234567804'],
      ['siswa.alya', passwordHash, 'siswa', 'Alya Putri Ramadhani', 'alya@esis.sd.id', '081234567811'],
      ['siswa.bagas', passwordHash, 'siswa', 'Bagas Pratama', 'bagas@esis.sd.id', '081234567812'],
      ['siswa.citra', passwordHash, 'siswa', 'Citra Dewi Lestari', 'citra@esis.sd.id', '081234567813'],
      ['siswa.dimas', passwordHash, 'siswa', 'Dimas Saputra', 'dimas@esis.sd.id', '081234567814'],
      ['siswa.eka', passwordHash, 'siswa', 'Eka Nugraha', 'eka@esis.sd.id', '081234567815'],
    ];

    const userIds = {};
    for (const u of usersData) {
      const [res] = await conn.query(
        'INSERT INTO users (username, password_hash, role, nama_lengkap, email, no_hp) VALUES (?, ?, ?, ?, ?, ?)',
        u
      );
      userIds[u[0]] = res.insertId;
    }

    // 2. Tahun Ajaran
    const [ta1] = await conn.query(
      'INSERT INTO tahun_ajaran (tahun, semester, is_aktif) VALUES (?, ?, ?)',
      ['2026/2027', 'Ganjil', 1]
    );
    await conn.query(
      'INSERT INTO tahun_ajaran (tahun, semester, is_aktif) VALUES (?, ?, ?)',
      ['2026/2027', 'Genap', 0]
    );
    const idTaAktif = ta1.insertId;

    // 3. Kelas
    const [k4a] = await conn.query(
      'INSERT INTO kelas (nama_kelas, tingkat, id_wali_kelas, id_tahun_ajaran, kapasitas) VALUES (?, ?, ?, ?, ?)',
      ['4A', 4, userIds['guru.budi'], idTaAktif, 30]
    );
    const [k1a] = await conn.query(
      'INSERT INTO kelas (nama_kelas, tingkat, id_wali_kelas, id_tahun_ajaran, kapasitas) VALUES (?, ?, ?, ?, ?)',
      ['1A', 1, userIds['guru.budi'], idTaAktif, 28]
    );
    const idKelas4A = k4a.insertId;
    const idKelas1A = k1a.insertId;

    // 4. Mata Pelajaran (minimal 4 mapel)
    const mapelData = [
      ['MTK-4', 'Matematika', 4, 70.0],
      ['BIN-4', 'Bahasa Indonesia', 4, 72.0],
      ['IPAS-4', 'Ilmu Pengetahuan Alam & Sosial', 4, 70.0],
      ['PKN-4', 'Pendidikan Pancasila', 4, 75.0],
      ['MTK-1', 'Matematika', 1, 70.0],
    ];
    const mapelIds = {};
    for (const m of mapelData) {
      const [res] = await conn.query(
        'INSERT INTO mata_pelajaran (kode_mapel, nama_mapel, tingkat, kkm) VALUES (?, ?, ?, ?)',
        m
      );
      mapelIds[m[0]] = res.insertId;
    }

    // 5. Komponen Nilai (total bobot 100%)
    const komponenData = [
      ['Tugas', 30.0],
      ['UTS', 30.0],
      ['UAS', 40.0],
    ];
    const komponenIds = {};
    for (const k of komponenData) {
      const [res] = await conn.query(
        'INSERT INTO komponen_nilai (nama_komponen, bobot_persen) VALUES (?, ?)',
        k
      );
      komponenIds[k[0]] = res.insertId;
    }

    // 6. Jenis Sanksi (minimal 3 jenis sanksi)
    const sanksiData = [
      ['Terlambat masuk kelas > 15 menit', 'ringan', 5, 'Teguran lisan dan mencatat di buku pantauan'],
      ['Tidak mengenakan seragam lengkap', 'ringan', 5, 'Pembinaan wali kelas dan pemberitahuan orang tua'],
      ['Berkelahi atau mengganggu teman', 'sedang', 20, 'Pemanggilan orang tua dan surat pernyataan'],
      ['Merusak fasilitas sekolah', 'berat', 40, 'Pemanggilan orang tua dan penggantian fasilitas'],
    ];
    const sanksiIds = [];
    for (const s of sanksiData) {
      const [res] = await conn.query(
        'INSERT INTO jenis_sanksi (nama_pelanggaran, kategori, poin, bentuk_sanksi) VALUES (?, ?, ?, ?)',
        s
      );
      sanksiIds.push(res.insertId);
    }

    // 7. Siswa (minimal 5 siswa; ortu.hendra punya 2 anak: Alya & Dimas)
    const siswaData = [
      ['0164829101', userIds['siswa.alya'], userIds['ortu.hendra'], idKelas4A, 'Alya Putri Ramadhani', 'P', '2016-05-14', 'Jl. Merdeka No. 12'],
      ['0164829102', userIds['siswa.bagas'], userIds['ortu.siti'], idKelas4A, 'Bagas Pratama', 'L', '2016-08-21', 'Jl. Melati No. 5'],
      ['0164829103', userIds['siswa.citra'], userIds['ortu.siti'], idKelas4A, 'Citra Dewi Lestari', 'P', '2016-02-10', 'Jl. Kenanga No. 8'],
      ['0164829104', userIds['siswa.dimas'], userIds['ortu.hendra'], idKelas1A, 'Dimas Saputra', 'L', '2019-11-03', 'Jl. Merdeka No. 12'],
      ['0164829105', userIds['siswa.eka'], userIds['ortu.siti'], idKelas4A, 'Eka Nugraha', 'L', '2016-09-17', 'Jl. Mawar No. 3'],
    ];
    const siswaIds = [];
    for (const sw of siswaData) {
      const [res] = await conn.query(
        'INSERT INTO siswa (nisn, id_user_siswa, id_user_ortu, id_kelas, nama_siswa, jenis_kelamin, tgl_lahir, alamat, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [...sw, 'aktif']
      );
      siswaIds.push(res.insertId);
    }

    // 8. Sample PPDB
    await conn.query(
      'INSERT INTO pendaftaran_ppdb (id_tahun_ajaran, nama_calon, nik, tgl_lahir, nama_ortu, no_hp_ortu, alamat, berkas_url, tgl_daftar, status_verifikasi) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [idTaAktif, 'Fajar Ramadhan', '3201012001010001', '2020-01-15', 'Hendra Wijaya', '081234567803', 'Jl. Merdeka No. 12', 'https://contoh.id/berkas/fajar.pdf', '2026-12-20', 'menunggu']
    );

    // 9. Sample Kehadiran
    const today = '2026-12-30';
    const absensiRows = [
      [siswaIds[0], idKelas4A, idTaAktif, today, 'H', null, userIds['guru.budi']],
      [siswaIds[1], idKelas4A, idTaAktif, today, 'S', 'Demam ringan', userIds['guru.budi']],
      [siswaIds[2], idKelas4A, idTaAktif, today, 'H', null, userIds['guru.budi']],
      [siswaIds[4], idKelas4A, idTaAktif, today, 'I', 'Acara keluarga', userIds['guru.budi']],
    ];
    for (const a of absensiRows) {
      await conn.query(
        'INSERT INTO kehadiran (id_siswa, id_kelas, id_tahun_ajaran, tanggal, status, keterangan, id_pencatat) VALUES (?, ?, ?, ?, ?, ?, ?)',
        a
      );
    }

    // 10. Sample Sanksi Siswa
    await conn.query(
      'INSERT INTO sanksi_siswa (id_siswa, id_jenis_sanksi, id_tahun_ajaran, tanggal, catatan, status_tindak_lanjut, id_pencatat) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [siswaIds[1], sanksiIds[0], idTaAktif, '2026-12-28', 'Datang pukul 07:25 WIB', 'dicatat', userIds['guru.budi']]
    );

    // 11. Sample Nilai Siswa (untuk Kelas 4A: Alya, Bagas, Citra, Eka)
    const kelas4ASiswa = [siswaIds[0], siswaIds[1], siswaIds[2], siswaIds[4]];
    const kelas4AMapel = [mapelIds['MTK-4'], mapelIds['BIN-4'], mapelIds['IPAS-4'], mapelIds['PKN-4']];
    const komponenList = [komponenIds['Tugas'], komponenIds['UTS'], komponenIds['UAS']];

    for (let sIdx = 0; sIdx < kelas4ASiswa.length; sIdx++) {
      for (let mIdx = 0; mIdx < kelas4AMapel.length; mIdx++) {
        for (let kIdx = 0; kIdx < komponenList.length; kIdx++) {
          const baseScore = 76 + ((sIdx * 3 + mIdx * 2 + kIdx * 4) % 20);
          await conn.query(
            'INSERT INTO nilai_siswa (id_siswa, id_mapel, id_komponen, id_tahun_ajaran, skor, deskripsi_capaian, id_guru) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [
              kelas4ASiswa[sIdx],
              kelas4AMapel[mIdx],
              komponenList[kIdx],
              idTaAktif,
              baseScore,
              'Menunjukkan pemahaman yang baik pada kompetensi dasar.',
              userIds['guru.budi'],
            ]
          );
        }
      }
    }

    console.log('Data seed awal (4 peran, 5 siswa, 4 mapel, 3 komponen=100%, 4 sanksi) berhasil diisi.');
  });

  await pool.end();
}

seed().catch((err) => {
  console.error('Seed gagal:', err);
  process.exit(1);
});
