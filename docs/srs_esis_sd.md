# SPESIFIKASI KEBUTUHAN PERANGKAT LUNAK (SRS / SKPL)

**Nama Proyek:** E-SIS (Electronic Student Information System) — Sekolah Dasar  
**Versi Dokumen:** 1.0  
**Tanggal:** 30 Desember 2026  
**Peran Pengguna:** Guru (Admin), Siswa, Orang Tua, dan Kepala Sekolah

## 1. Pendahuluan & Ruang Lingkup Sistem
Aplikasi **E-SIS** adalah sistem informasi akademik dan kesiswaan tingkat Sekolah Dasar yang mengintegrasikan seluruh siklus administrasi siswa dalam satu platform terpusat. Ruang lingkup fungsional utama sistem mencakup:

1. **Pendaftaran Siswa Baru (PPDB):** Pengajuan pendaftaran awal masuk sekolah, verifikasi berkas oleh admin, dan penempatan kelas awal.
2. **Pencatatan Aktivitas Siswa:** Pencatatan kehadiran harian (absensi), catatan pelanggaran dan sanksi, serta nilai seluruh mata pelajaran.
3. **Pengolahan & Penerbitan Rapor Semester:** Penyusunan draf rapor otomatis, validasi dan pengesahan oleh Kepala Sekolah, distribusi rapor digital, serta laporan monitoring sekolah.

### Profil Pengguna (4 Aktor)
- **Guru (Admin):** Pengelola penuh data master, verifikator PPDB, pencatat absensi, sanksi, nilai mata pelajaran, serta penyusun draf rapor semester.
- **Siswa:** Pengguna *read-only* untuk memantau kehadiran, catatan perilaku/sanksi, nilai mata pelajaran, dan mengunduh rapor pribadinya.
- **Orang Tua:** Pengguna yang dapat mengajukan pendaftaran PPDB dan memantau data akademik serta mengunduh rapor seluruh anak yang terhubung dengan akunnya.
- **Kepala Sekolah:** Pengawas lintas kelas melalui laporan dan dashboard eksekutif, serta pemegang kewenangan eksklusif validasi dan pengesahan rapor semester.

## 2. Struktur Menu & Matriks Hak Akses

### 2.1 Menu Master (Data Referensi Utama)
- **Master Tahun Ajaran & Semester:** Mengatur periode aktif (misalnya `2026/2027` Semester Ganjil/Genap) dan pengarsipan periode lama.
- **Master Kelas & Wali Kelas:** Mengelola rombongan belajar (`1A`–`6B`), kapasitas, dan penetapan guru wali kelas.
- **Master Mata Pelajaran:** Mengelola kode dan nama mata pelajaran SD per tingkat kelas beserta nilai KKM/KKTP.
- **Master Siswa & Orang Tua:** Menyimpan data induk siswa aktif (NISN, biodata, status aktif/pindah/lulus) yang terhubung ke akun Orang Tua/Wali.
- **Master Guru & Pengguna (`users`):** Mengelola profil guru, kepala sekolah, akun login, dan peran akses (*role*).
- **Master Jenis Pelanggaran & Sanksi:** Mendefinisikan daftar pelanggaran tata tertib, kategori (*ringan/sedang/berat*), bobot poin, dan bentuk pembinaan.
- **Master Komponen & Bobot Nilai:** Mengatur komponen penilaian (Tugas/Formatif, UTS, UAS, Praktik) beserta persentase bobotnya (total 100%).

### 2.2 Menu Transaksi (Proses Operasional)
- **Pendaftaran Siswa Baru (PPDB):** Pengisian formulir & unggah berkas (Akta, KK, pas foto), verifikasi & seleksi (*Menunggu/Diterima/Ditolak*), serta penempatan kelas awal ke Master Siswa.
- **Pencatatan Kehadiran (Absensi Harian):** Input status kehadiran harian per kelas (`H`, `S`, `I`, `A`) beserta keterangan.
- **Pencatatan Sanksi & Pembinaan Siswa:** Pencatatan kejadian pelanggaran siswa berdasarkan Master Sanksi, catatan guru, dan status tindak lanjut (*Dicatat/Dipanggil Ortu/Selesai*).
- **Input Nilai Mata Pelajaran:** Pencatatan skor (`0–100`) per mapel dan komponen penilaian serta deskripsi capaian kompetensi.
- **Pengolahan & Penerbitan Rapor Semester:** *Generate* nilai akhir berbobot & rekap absensi, pengisian catatan wali kelas & status kenaikan kelas, serta validasi/pengesahan oleh Kepala Sekolah.

### 2.3 Menu Laporan (Output & Monitoring)
Seluruh laporan dihasilkan dari agregasi data transaksi dan dapat diekspor ke PDF/Excel:
- **Laporan Pendaftaran Siswa Baru (PPDB):** Rekap jumlah pendaftar, status seleksi, dan sebaran siswa baru per kelas.
- **Laporan Rekapitulasi Kehadiran:** Rekap absensi bulanan dan semesteran per siswa maupun per kelas.
- **Laporan Riwayat Sanksi Siswa:** Riwayat pelanggaran dan pembinaan per siswa atau per kelas.
- **Laporan Leger Nilai Kelas:** Rekap seluruh nilai mata pelajaran dalam satu kelas, rata-rata kelas, dan analisis ketuntasan KKM.
- **Laporan Rapor Semester Siswa:** Dokumen rapor resmi per siswa yang dapat dilihat daring dan diunduh dalam format PDF.
- **Laporan Ringkasan Eksekutif (Dashboard):** Statistik sekolah untuk Kepala Sekolah (total siswa aktif, rata-rata kehadiran, tren nilai, dan ringkasan kasus kedisiplinan).

### 2.4 Matriks Hak Akses Pengguna

| Kelompok Menu | Guru (Admin) | Siswa | Orang Tua | Kepala Sekolah |
| :--- | :--- | :--- | :--- | :--- |
| **Menu Master** | Kelola penuh (CRUD) | — | — | Lihat data |
| **Pendaftaran Siswa (PPDB)** | Kelola & verifikasi | — | Daftar & cek status | Lihat & monitoring |
| **Absensi, Sanksi & Nilai** | Input & ubah | Lihat (pribadi) | Lihat (anak) | Lihat & monitoring |
| **Pengolahan Rapor Semester** | Generate & isi catatan | — | — | Validasi / sahkan |
| **Laporan Operasional & Leger** | Lihat & cetak | — | — | Lihat & cetak |
| **Laporan Rapor Siswa** | Lihat & cetak | Lihat & unduh (pribadi) | Lihat & unduh (anak) | Lihat & cetak |

## 3. Rancangan Database & Relasi (ERD)
Database menggunakan arsitektur relasional ternormalisasi (**12 tabel**: 7 Tabel Master dan 5 Tabel Transaksi). Definisi lengkap DDL tersedia pada `docs/schema_esis_sd.sql`.

### 3.1 Ringkasan 7 Tabel Master
1. `users` (`id_user` PK) — Akun login 4 peran (`guru`, `siswa`, `orang_tua`, `kepala_sekolah`).
2. `tahun_ajaran` (`id_tahun_ajaran` PK) — Periode tahun ajaran dan semester aktif.
3. `mata_pelajaran` (`id_mapel` PK) — Daftar mata pelajaran SD per tingkat (`1–6`) dan KKM.
4. `komponen_nilai` (`id_komponen` PK) — Jenis komponen nilai dan `bobot_persen`.
5. `jenis_sanksi` (`id_jenis_sanksi` PK) — Referensi pelanggaran, kategori, poin, dan bentuk sanksi.
6. `kelas` (`id_kelas` PK, FK `id_wali_kelas`, `id_tahun_ajaran`) — Rombongan belajar dan wali kelas.
7. `siswa` (`id_siswa` PK, FK `id_user_siswa`, `id_user_ortu`, `id_kelas`) — Entitas inti data induk siswa.

### 3.2 Ringkasan 5 Tabel Transaksi
8. `pendaftaran_ppdb` (`id_pendaftaran` PK) — Pendaftaran calon siswa, verifikasi, dan tautan `id_siswa_hasil` (1:0..1 ke `siswa`).
9. `kehadiran` (`id_kehadiran` PK, `UNIQUE (id_siswa, tanggal)`) — Pencatatan absensi harian (`H/S/I/A`).
10. `sanksi_siswa` (`id_sanksi` PK) — Pencatatan pelanggaran, sanksi, dan `status_tindak_lanjut`.
11. `nilai_siswa` (`id_nilai` PK, `UNIQUE (id_siswa, id_mapel, id_komponen, id_tahun_ajaran)`) — Skor nilai (`0–100`) dan deskripsi capaian.
12. `rapor_semester` (`id_rapor` PK, `UNIQUE (id_siswa, id_tahun_ajaran)`) — Rekap nilai rata-rata, total S/I/A, catatan wali kelas, status kenaikan, dan validasi Kepala Sekolah (`draft`/`disahkan`).

## 4. Spesifikasi Use Case (11 Use Case)

| Kode | Nama Use Case | Aktor | Ringkasan Fungsi |
| :--- | :--- | :--- | :--- |
| **UC-01** | Autentikasi & Kelola Sesi | Semua Aktor | Login sesuai *role* dan ubah kata sandi. |
| **UC-02** | Kelola Data Master | Guru (Admin) | CRUD tahun ajaran, kelas, mapel, komponen nilai, sanksi, dan akun user. |
| **UC-03** | Pendaftaran Siswa Baru (PPDB) | Orang Tua, Guru (Admin) | Mengisi formulir calon siswa, unggah berkas, dan cek status seleksi. |
| **UC-04** | Verifikasi PPDB & Penempatan Kelas | Guru (Admin) | Verifikasi berkas, ubah status diterima/ditolak, dan konversi ke data siswa aktif. |
| **UC-05** | Pencatatan Kehadiran Harian | Guru (Admin) | Mencatat status Hadir, Sakit, Izin, atau Alpa harian per kelas. |
| **UC-06** | Pencatatan Pelanggaran & Sanksi | Guru (Admin) | Mencatat pelanggaran siswa sesuai master sanksi dan memperbarui tindak lanjutnya. |
| **UC-07** | Input Nilai Mata Pelajaran | Guru (Admin) | Menginput skor per mapel dan komponen penilaian serta deskripsi capaian. |
| **UC-08** | Pengolahan Rapor Semester | Guru (Admin) | Menghitung nilai akhir, rekap absensi, mengisi catatan wali kelas, dan status kenaikan. |
| **UC-09** | Validasi & Pengesahan Rapor | Kepala Sekolah | Meninjau draf rapor semester dan mengubah statusnya menjadi *Disahkan*. |
| **UC-10** | Pantau Akademik & Unduh Rapor | Siswa, Orang Tua | Melihat absensi, sanksi, nilai mapel, dan mengunduh rapor yang disahkan. |
| **UC-11** | Monitoring Laporan & Dashboard | Kepala Sekolah, Guru (Admin) | Mengakses laporan PPDB, absensi, leger nilai, sanksi, dan statistik sekolah. |

## 5. Alur Proses Kerja (*Business Process Flow*)
1. **Tahap 1 — Persiapan Periode & PPDB:** Guru/Admin mengaktifkan tahun ajaran baru dan data master → Orang Tua mendaftar PPDB & unggah berkas → Guru/Admin memverifikasi → berkas tidak valid ditolak dengan catatan, sedangkan berkas valid dikonversi secara atomik menjadi Siswa Aktif lengkap dengan kelas awal dan akun login.
2. **Tahap 2 — Pencatatan Akademik & Kedisiplinan Berjalan:** Guru mencatat absensi harian, kejadian pelanggaran/sanksi, dan skor nilai per mapel & komponen secara paralel. Data langsung tersinkronisasi ke portal Siswa, Orang Tua, dan monitoring Kepala Sekolah.
3. **Tahap 3 — Pengolahan, Validasi & Penerbitan Rapor:** Guru menjalankan *Generate Rapor* (nilai berbobot & total S/I/A), mengisi catatan wali kelas serta status kenaikan kelas, lalu mengajukan ke Kepala Sekolah. Kepala Sekolah memvalidasi: jika perlu perbaikan dikembalikan ke *Draft* (*Revisi*), jika sesuai maka diubah menjadi *Disahkan* sehingga rapor terkunci (*read-only*) dan terbit dalam format PDF.
4. **Tahap 4 — Distribusi & Tutup Semester:** Siswa dan Orang Tua melihat serta mengunduh rapor resmi. Guru/Admin menutup semester berjalan dan memproses kenaikan kelas atau kelulusan (Kelas 6) untuk siklus tahun ajaran berikutnya.
