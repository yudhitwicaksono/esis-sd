# AGENTS.md — Panduan Proyek E-SIS Sekolah Dasar

File ini adalah aturan kerja (*workspace rules*) permanen untuk agen coding di **Google Antigravity** saat membangun, memodifikasi, dan menguji aplikasi **E-SIS (Electronic Student Information System) Sekolah Dasar**.

## 1. Sumber Kebenaran Tunggal (*Single Source of Truth*)

Sebelum menulis atau mengubah kode, selalu rujuk file spesifikasi di folder `docs/`:

* `docs/srs_esis_sd.md` — Ruang lingkup fungsional, daftar menu, 11 Use Case, dan alur proses kerja.

* `docs/schema_esis_sd.sql` — Skema resmi 12 tabel database (7 Master + 5 Transaksi), PK, FK, *Unique*, *Check*, dan indeks.

* `docs/openapi_esis_sd.yaml` — Kontrak resmi 35 endpoint REST API (`/api/v1`), metode HTTP, dan skema payload JSON.

* `docs/esis_sd_prototype.html` — Acuan antarmuka pengguna (UI), alur interaksi, dan tampilan adaptif 4 peran.

Jika ada ketidaksesuaian antara kode dan spesifikasi, prioritaskan file di `docs/` atau minta konfirmasi sebelum mengubah spesifikasi.

## 2. Arsitektur & Konvensi Pengembangan

* **Konfirmasi Stack:** Jika proyek belum memiliki *tech stack* terpasang, tanyakan atau konfirmasi terlebih dahulu (mis. Laravel + MySQL, Next.js + Prisma, atau Express + React) sebelum membuat *scaffolding*.

* **Struktur Modular:** Pisahkan lapisan *routing/controller*, *service/business logic*, *data access/model*, dan *middleware* autentikasi/RBAC secara bersih.

* **Konvensi API:**

  * Semua endpoint berada di bawah prefix `/api/v1`.

  * Autentikasi menggunakan **JWT Bearer Token** (`Authorization: Bearer <token>`), kecuali `POST /api/v1/auth/login`.

  * Gunakan format respons error konsisten: `{ "status": <http_code>, "message": "<pesan>" }`.

* **Database & Transaksi:**

  * Pertahankan seluruh 12 nama tabel, kolom, *Foreign Key*, *Unique Constraint*, dan *Check Constraint* dari `docs/schema_esis_sd.sql`.

  * Gunakan **database transaction** untuk operasi multi-tabel, terutama konversi `pendaftaran_ppdb` (status `diterima`) menjadi baris baru di `users` dan `siswa`, serta proses `POST /api/v1/rapor/generate`.

  * Sediakan *seeder* awal dengan 4 akun demo (masing-masing 1 akun untuk `guru`, `siswa`, `orang_tua`, `kepala_sekolah`), minimal 5 siswa, 4 mata pelajaran, komponen nilai (total bobot 100%), dan 3 jenis sanksi.

## 3. Aturan Ketat RBAC (4 Peran Pengguna)

Terapkan validasi hak akses di sisi **backend (middleware & query scoping)**, bukan hanya menyembunyikan tombol di frontend:

| Peran (`users.role`) | Hak Akses Wajib | Pembatasan Data (*Row-Level Scoping*) | 
| ----- | ----- | ----- | 
| `guru` | CRUD penuh seluruh `/master/*`, verifikasi PPDB, input absensi, sanksi, nilai, generate rapor & isi catatan wali kelas, lihat laporan. | Tidak boleh memanggil `PATCH /rapor/{id}/validasi`. Tidak boleh mengubah `nilai_siswa` atau `rapor_semester` yang sudah berstatus `disahkan`. | 
| `siswa` | Read-only pada `GET /kehadiran`, `GET /sanksi`, `GET /nilai`, `GET /rapor/{id}`, `GET /rapor/{id}/pdf`, dan `PUT /auth/password`. | Wajib difilter di server hanya untuk `siswa.id_user_siswa = jwt.id_user`. Kembalikan `403` jika mencoba mengakses `id_siswa` lain atau rapor berstatus `draft`. | 
| `orang_tua` | Sama seperti `siswa` (read-only akademik) ditambah `POST /ppdb/daftar` dan `GET /ppdb`. | Wajib difilter di server hanya untuk anak dengan `siswa.id_user_ortu = jwt.id_user` (mendukung lebih dari 1 anak) dan pendaftar PPDB miliknya. | 
| `kepala_sekolah` | Read-only seluruh `/master/*`, `/ppdb`, `/kehadiran`, `/sanksi`, `/nilai`, `/laporan/*`, dan `/laporan/dashboard-kepsek`, ditambah hak eksklusif `PATCH /rapor/{id}/validasi`. | Tidak boleh mengubah data master atau transaksi harian secara langsung; perbaikan rapor dilakukan dengan mengembalikan status ke `draft`. | 

## 4. Batasan Negatif (*Negative Constraints*)

* **Jangan** menghapus atau melemahkan *Unique Constraint* (`uq_kehadiran_siswa_tgl`, `uq_nilai_siswa_komponen`, `uq_rapor_siswa_periode`, `uq_ppdb_nik_periode`).

* **Jangan** mengembalikan field `password_hash` pada respons API mana pun.

* **Jangan** membuka akses `GET /rapor/{id}` atau `GET /rapor/{id}/pdf` kepada `siswa` maupun `orang_tua` selama `status_validasi` masih `draft`.

* **Jangan** menggunakan `alert()`, `confirm()`, atau `prompt()` pada UI frontend; gunakan modal atau notifikasi *toast* di dalam halaman.

* **Jangan** menuliskan kredensial database atau *JWT secret* secara *hardcoded* di kode sumber; gunakan variabel lingkungan (`.env`).

## 5. Aturan Logika Bisnis Inti

1. **Verifikasi PPDB (`PATCH /ppdb/{id}/verifikasi`):** Jika `status_verifikasi = 'diterima'`, wajib buat akun user (jika diminta), buat baris `siswa`, dan simpan `id_siswa_hasil` dalam satu transaksi atomik.

2. **Absensi Harian (`POST /kehadiran/batch`):** Gunakan *upsert* berdasarkan `(id_siswa, tanggal)` agar pengeditan absensi di hari yang sama tidak menimbulkan duplikasi.

3. **Perhitungan Rapor (`POST /rapor/generate`):** Hitung nilai akhir per mapel dengan rumus berbobot (`SUM(skor * bobot_persen / 100)`), hitung `rata_rata_nilai`, dan agregasikan `total_sakit`, `total_izin`, `total_alpa` dari tabel `kehadiran` pada `id_tahun_ajaran` aktif.

4. **Pengesahan Rapor (`PATCH /rapor/{id}/validasi`):** Saat Kepala Sekolah mengubah status menjadi `disahkan`, isi otomatis `id_kepsek = jwt.id_user` dan `tgl_sah = NOW()`. Saat dikembalikan ke `draft`, kosongkan `tgl_sah` agar Guru dapat merevisi.

## 6. Checklist Pengujian & Verifikasi Wajib

Sebelum melaporkan tugas selesai, jalankan pengujian berikut dan pastikan seluruhnya lulus tanpa error:

### A. Pengujian Backend (Unit & Integration Test)

* \[ \] **Autentikasi:** Login valid mengembalikan JWT + *role*; login salah mengembalikan `401`.

* \[ \] **RBAC Negatif (Wajib `403`):**

  * `siswa` dan `orang_tua` ditolak saat mengakses `/master/*`, `POST /kehadiran/batch`, `POST /nilai/batch`, dan `PATCH /rapor/{id}/validasi`.

  * `guru` ditolak saat mengakses `PATCH /rapor/{id}/validasi`.

  * `siswa` A ditolak saat mengakses nilai/absensi/rapor milik `siswa` B.

  * `siswa` dan `orang_tua` ditolak saat mengakses rapor yang masih berstatus `draft`.

* \[ \] **Integritas Data:** Input absensi ganda pada `(id_siswa, tanggal)` melakukan *update* (tidak duplikat); skor nilai `< 0` atau `> 100` ditolak (`400`).

* \[ \] **Transaksi PPDB:** Menerima pendaftar PPDB otomatis menghasilkan baris di `siswa` dengan `id_siswa_hasil` terisi.

* \[ \] **Siklus Rapor:** `generate` (draft) → `catatan` → `validasi` (`disahkan`, terkunci dari edit guru) → revisi (`draft`) → `disahkan` kembali.

### B. Pengujian Frontend E2E (via `/browser`)

* \[ \] Verifikasi tampilan responsif (desktop & mobile) tanpa *console error* maupun *horizontal overflow*.

* \[ \] Uji alur lengkap 4 peran:

  1. Login sebagai `orang_tua` → ajukan pendaftaran PPDB baru.

  2. Login sebagai `guru` → verifikasi PPDB menjadi *Diterima*, ubah absensi harian, catat sanksi, input nilai mapel, lalu generate rapor & isi catatan.

  3. Login sebagai `siswa` / `orang_tua` → pastikan rapor berstatus *Draft* belum dapat dibuka.

  4. Login sebagai `kepala_sekolah` → buka dashboard eksekutif, tinjau leger nilai, lalu sahkan rapor.

  5. Kembali ke `siswa` / `orang_tua` → pastikan rapor kini terbuka dan tombol unduh PDF berfungsi.

## 7. Aturan Git & GitHub Otomatis (Pull, Merge & Push)

* **Repository Remote:** `https://github.com/yudhitwicaksono/esis-sd` (`origin`).
* **Sinkronisasi Otomatis Setelah Perbaikan:** Setiap kali selesai melakukan perbaikan atau penambahan fitur dan seluruh pengujian lulus:
  1. Tarik dan gabungkan perubahan terbaru dari remote agar tidak ada konflik:
     ```bash
     git pull origin main --no-rebase
     ```
     (atau jika bekerja di branch fitur, merge ke `main`: `git checkout main && git pull origin main && git merge <branch>`).
  2. Pastikan tidak ada file sensitif (`.env`, kredensial, `node_modules/`) yang ikut ter-stage (`git status`).
  3. Commit perubahan dengan pesan yang jelas, lalu push otomatis ke GitHub:
     ```bash
     git add -A
     git commit -m "<tipe>: <ringkasan perubahan>"
     git push -u origin main
     ```
