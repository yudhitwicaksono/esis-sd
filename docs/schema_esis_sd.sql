-- ============================================================================
-- SCHEMA DATABASE: E-SIS (Electronic Student Information System) Sekolah Dasar
-- Target DBMS    : MySQL 8.0+ / MariaDB 10.5+ (InnoDB, utf8mb4)
-- Cakupan        : 7 Tabel Master + 5 Tabel Transaksi (12 Tabel)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS esis_sd
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE esis_sd;

-- ============================================================================
-- BAGIAN 1: TABEL MASTER (7 TABEL)
-- ============================================================================

-- 1. Master Pengguna (Guru/Admin, Siswa, Orang Tua, Kepala Sekolah)
CREATE TABLE users (
    id_user        BIGINT UNSIGNED AUTO_INCREMENT,
    username       VARCHAR(50) NOT NULL,
    password_hash  VARCHAR(255) NOT NULL,
    role           ENUM('guru', 'siswa', 'orang_tua', 'kepala_sekolah') NOT NULL,
    nama_lengkap   VARCHAR(100) NOT NULL,
    email          VARCHAR(100) NULL,
    no_hp          VARCHAR(20) NULL,
    status_aktif   TINYINT(1) NOT NULL DEFAULT 1,
    created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT pk_users PRIMARY KEY (id_user),
    CONSTRAINT uq_users_username UNIQUE (username),
    CONSTRAINT uq_users_email UNIQUE (email)
) ENGINE=InnoDB;

-- 2. Master Tahun Ajaran & Semester
CREATE TABLE tahun_ajaran (
    id_tahun_ajaran INT UNSIGNED AUTO_INCREMENT,
    tahun           VARCHAR(9) NOT NULL COMMENT 'Format: YYYY/YYYY, mis. 2026/2027',
    semester        ENUM('Ganjil', 'Genap') NOT NULL,
    is_aktif        TINYINT(1) NOT NULL DEFAULT 0,
    created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_tahun_ajaran PRIMARY KEY (id_tahun_ajaran),
    CONSTRAINT uq_tahun_ajaran_periode UNIQUE (tahun, semester)
) ENGINE=InnoDB;

-- 3. Master Mata Pelajaran SD
CREATE TABLE mata_pelajaran (
    id_mapel       INT UNSIGNED AUTO_INCREMENT,
    kode_mapel     VARCHAR(15) NOT NULL,
    nama_mapel     VARCHAR(100) NOT NULL,
    tingkat        TINYINT UNSIGNED NOT NULL COMMENT 'Kelas 1 sampai 6',
    kkm            DECIMAL(5,2) NOT NULL DEFAULT 70.00,
    CONSTRAINT pk_mata_pelajaran PRIMARY KEY (id_mapel),
    CONSTRAINT uq_mapel_kode UNIQUE (kode_mapel),
    CONSTRAINT chk_mapel_tingkat CHECK (tingkat BETWEEN 1 AND 6),
    CONSTRAINT chk_mapel_kkm CHECK (kkm BETWEEN 0.00 AND 100.00)
) ENGINE=InnoDB;

-- 4. Master Komponen & Bobot Penilaian
CREATE TABLE komponen_nilai (
    id_komponen    INT UNSIGNED AUTO_INCREMENT,
    nama_komponen  VARCHAR(50) NOT NULL COMMENT 'Mis. Tugas, UTS, UAS, Praktik',
    bobot_persen   DECIMAL(5,2) NOT NULL,
    CONSTRAINT pk_komponen_nilai PRIMARY KEY (id_komponen),
    CONSTRAINT uq_komponen_nama UNIQUE (nama_komponen),
    CONSTRAINT chk_komponen_bobot CHECK (bobot_persen > 0.00 AND bobot_persen <= 100.00)
) ENGINE=InnoDB;

-- 5. Master Jenis Pelanggaran & Sanksi
CREATE TABLE jenis_sanksi (
    id_jenis_sanksi   INT UNSIGNED AUTO_INCREMENT,
    nama_pelanggaran  VARCHAR(150) NOT NULL,
    kategori          ENUM('ringan', 'sedang', 'berat') NOT NULL,
    poin              SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    bentuk_sanksi     VARCHAR(255) NOT NULL,
    CONSTRAINT pk_jenis_sanksi PRIMARY KEY (id_jenis_sanksi),
    CONSTRAINT uq_jenis_sanksi_nama UNIQUE (nama_pelanggaran)
) ENGINE=InnoDB;

-- 6. Master Kelas & Wali Kelas
CREATE TABLE kelas (
    id_kelas         INT UNSIGNED AUTO_INCREMENT,
    nama_kelas       VARCHAR(20) NOT NULL COMMENT 'Mis. 1A, 1B, 6A',
    tingkat          TINYINT UNSIGNED NOT NULL,
    id_wali_kelas    BIGINT UNSIGNED NOT NULL,
    id_tahun_ajaran  INT UNSIGNED NOT NULL,
    kapasitas        SMALLINT UNSIGNED NOT NULL DEFAULT 30,
    CONSTRAINT pk_kelas PRIMARY KEY (id_kelas),
    CONSTRAINT uq_kelas_periode UNIQUE (nama_kelas, id_tahun_ajaran),
    CONSTRAINT chk_kelas_tingkat CHECK (tingkat BETWEEN 1 AND 6),
    CONSTRAINT fk_kelas_wali
        FOREIGN KEY (id_wali_kelas) REFERENCES users (id_user)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_kelas_tahun_ajaran
        FOREIGN KEY (id_tahun_ajaran) REFERENCES tahun_ajaran (id_tahun_ajaran)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 7. Master Siswa (Entitas Inti)
CREATE TABLE siswa (
    id_siswa       BIGINT UNSIGNED AUTO_INCREMENT,
    nisn           VARCHAR(20) NOT NULL,
    id_user_siswa  BIGINT UNSIGNED NOT NULL,
    id_user_ortu   BIGINT UNSIGNED NOT NULL,
    id_kelas       INT UNSIGNED NOT NULL,
    nama_siswa     VARCHAR(100) NOT NULL,
    jenis_kelamin  ENUM('L', 'P') NOT NULL,
    tgl_lahir      DATE NOT NULL,
    alamat         TEXT NULL,
    status         ENUM('aktif', 'pindah', 'lulus') NOT NULL DEFAULT 'aktif',
    created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT pk_siswa PRIMARY KEY (id_siswa),
    CONSTRAINT uq_siswa_nisn UNIQUE (nisn),
    CONSTRAINT uq_siswa_user UNIQUE (id_user_siswa),
    CONSTRAINT fk_siswa_user_siswa
        FOREIGN KEY (id_user_siswa) REFERENCES users (id_user)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_siswa_user_ortu
        FOREIGN KEY (id_user_ortu) REFERENCES users (id_user)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_siswa_kelas
        FOREIGN KEY (id_kelas) REFERENCES kelas (id_kelas)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ============================================================================
-- BAGIAN 2: TABEL TRANSAKSI (5 TABEL)
-- ============================================================================

-- 8. Transaksi Pendaftaran Siswa Baru (PPDB)
CREATE TABLE pendaftaran_ppdb (
    id_pendaftaran     BIGINT UNSIGNED AUTO_INCREMENT,
    id_tahun_ajaran    INT UNSIGNED NOT NULL,
    nama_calon         VARCHAR(100) NOT NULL,
    nik                VARCHAR(20) NOT NULL,
    tgl_lahir          DATE NOT NULL,
    nama_ortu          VARCHAR(100) NOT NULL,
    no_hp_ortu         VARCHAR(20) NOT NULL,
    alamat             TEXT NULL,
    berkas_url         VARCHAR(255) NULL COMMENT 'Tautan berkas Akta, KK, Pas Foto',
    tgl_daftar         DATE NOT NULL,
    status_verifikasi  ENUM('menunggu', 'diterima', 'ditolak') NOT NULL DEFAULT 'menunggu',
    catatan_verifikasi VARCHAR(255) NULL,
    id_verifikator     BIGINT UNSIGNED NULL,
    id_siswa_hasil     BIGINT UNSIGNED NULL COMMENT 'Terisi saat status diterima & dikonversi ke master siswa',
    created_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_pendaftaran_ppdb PRIMARY KEY (id_pendaftaran),
    CONSTRAINT uq_ppdb_nik_periode UNIQUE (nik, id_tahun_ajaran),
    CONSTRAINT uq_ppdb_siswa_hasil UNIQUE (id_siswa_hasil),
    CONSTRAINT fk_ppdb_tahun_ajaran
        FOREIGN KEY (id_tahun_ajaran) REFERENCES tahun_ajaran (id_tahun_ajaran)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_ppdb_verifikator
        FOREIGN KEY (id_verifikator) REFERENCES users (id_user)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT fk_ppdb_siswa_hasil
        FOREIGN KEY (id_siswa_hasil) REFERENCES siswa (id_siswa)
        ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

-- 9. Transaksi Pencatatan Kehadiran (Absensi Harian)
CREATE TABLE kehadiran (
    id_kehadiran     BIGINT UNSIGNED AUTO_INCREMENT,
    id_siswa         BIGINT UNSIGNED NOT NULL,
    id_kelas         INT UNSIGNED NOT NULL,
    id_tahun_ajaran  INT UNSIGNED NOT NULL,
    tanggal          DATE NOT NULL,
    status           ENUM('H', 'S', 'I', 'A') NOT NULL COMMENT 'H=Hadir, S=Sakit, I=Izin, A=Alpa',
    keterangan       VARCHAR(255) NULL,
    id_pencatat      BIGINT UNSIGNED NOT NULL,
    created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_kehadiran PRIMARY KEY (id_kehadiran),
    CONSTRAINT uq_kehadiran_siswa_tgl UNIQUE (id_siswa, tanggal),
    CONSTRAINT fk_kehadiran_siswa
        FOREIGN KEY (id_siswa) REFERENCES siswa (id_siswa)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_kehadiran_kelas
        FOREIGN KEY (id_kelas) REFERENCES kelas (id_kelas)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_kehadiran_tahun_ajaran
        FOREIGN KEY (id_tahun_ajaran) REFERENCES tahun_ajaran (id_tahun_ajaran)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_kehadiran_pencatat
        FOREIGN KEY (id_pencatat) REFERENCES users (id_user)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 10. Transaksi Pencatatan Pelanggaran & Sanksi Siswa
CREATE TABLE sanksi_siswa (
    id_sanksi             BIGINT UNSIGNED AUTO_INCREMENT,
    id_siswa              BIGINT UNSIGNED NOT NULL,
    id_jenis_sanksi       INT UNSIGNED NOT NULL,
    id_tahun_ajaran       INT UNSIGNED NOT NULL,
    tanggal               DATE NOT NULL,
    catatan               TEXT NULL,
    status_tindak_lanjut  ENUM('dicatat', 'dipanggil_ortu', 'selesai') NOT NULL DEFAULT 'dicatat',
    id_pencatat           BIGINT UNSIGNED NOT NULL,
    created_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_sanksi_siswa PRIMARY KEY (id_sanksi),
    CONSTRAINT fk_sanksi_siswa
        FOREIGN KEY (id_siswa) REFERENCES siswa (id_siswa)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_sanksi_jenis
        FOREIGN KEY (id_jenis_sanksi) REFERENCES jenis_sanksi (id_jenis_sanksi)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_sanksi_tahun_ajaran
        FOREIGN KEY (id_tahun_ajaran) REFERENCES tahun_ajaran (id_tahun_ajaran)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_sanksi_pencatat
        FOREIGN KEY (id_pencatat) REFERENCES users (id_user)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 11. Transaksi Input Nilai Mata Pelajaran
CREATE TABLE nilai_siswa (
    id_nilai           BIGINT UNSIGNED AUTO_INCREMENT,
    id_siswa           BIGINT UNSIGNED NOT NULL,
    id_mapel           INT UNSIGNED NOT NULL,
    id_komponen        INT UNSIGNED NOT NULL,
    id_tahun_ajaran    INT UNSIGNED NOT NULL,
    skor               DECIMAL(5,2) NOT NULL,
    deskripsi_capaian  TEXT NULL,
    id_guru            BIGINT UNSIGNED NOT NULL,
    updated_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT pk_nilai_siswa PRIMARY KEY (id_nilai),
    CONSTRAINT uq_nilai_siswa_komponen UNIQUE (id_siswa, id_mapel, id_komponen, id_tahun_ajaran),
    CONSTRAINT chk_nilai_skor CHECK (skor BETWEEN 0.00 AND 100.00),
    CONSTRAINT fk_nilai_siswa
        FOREIGN KEY (id_siswa) REFERENCES siswa (id_siswa)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_nilai_mapel
        FOREIGN KEY (id_mapel) REFERENCES mata_pelajaran (id_mapel)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_nilai_komponen
        FOREIGN KEY (id_komponen) REFERENCES komponen_nilai (id_komponen)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_nilai_tahun_ajaran
        FOREIGN KEY (id_tahun_ajaran) REFERENCES tahun_ajaran (id_tahun_ajaran)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_nilai_guru
        FOREIGN KEY (id_guru) REFERENCES users (id_user)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 12. Transaksi Pengolahan & Penerbitan Rapor Semester
CREATE TABLE rapor_semester (
    id_rapor            BIGINT UNSIGNED AUTO_INCREMENT,
    id_siswa            BIGINT UNSIGNED NOT NULL,
    id_kelas            INT UNSIGNED NOT NULL,
    id_tahun_ajaran     INT UNSIGNED NOT NULL,
    rata_rata_nilai     DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    total_sakit         SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    total_izin          SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    total_alpa          SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    catatan_wali_kelas  TEXT NULL,
    status_kenaikan     ENUM('proses', 'naik', 'tinggal') NOT NULL DEFAULT 'proses',
    status_validasi     ENUM('draft', 'disahkan') NOT NULL DEFAULT 'draft',
    id_kepsek           BIGINT UNSIGNED NULL COMMENT 'Diisi saat Kepala Sekolah mengesahkan rapor',
    tgl_sah             DATETIME NULL,
    updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT pk_rapor_semester PRIMARY KEY (id_rapor),
    CONSTRAINT uq_rapor_siswa_periode UNIQUE (id_siswa, id_tahun_ajaran),
    CONSTRAINT chk_rapor_rata_rata CHECK (rata_rata_nilai BETWEEN 0.00 AND 100.00),
    CONSTRAINT fk_rapor_siswa
        FOREIGN KEY (id_siswa) REFERENCES siswa (id_siswa)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_rapor_kelas
        FOREIGN KEY (id_kelas) REFERENCES kelas (id_kelas)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_rapor_tahun_ajaran
        FOREIGN KEY (id_tahun_ajaran) REFERENCES tahun_ajaran (id_tahun_ajaran)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_rapor_kepsek
        FOREIGN KEY (id_kepsek) REFERENCES users (id_user)
        ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

-- ============================================================================
-- BAGIAN 3: INDEX TAMBAHAN UNTUK PERFORMA MENU LAPORAN
-- ============================================================================

CREATE INDEX idx_kehadiran_kelas_tgl ON kehadiran (id_kelas, tanggal);
CREATE INDEX idx_sanksi_siswa_periode ON sanksi_siswa (id_siswa, id_tahun_ajaran, tanggal);
CREATE INDEX idx_nilai_periode_mapel ON nilai_siswa (id_tahun_ajaran, id_mapel);
CREATE INDEX idx_rapor_kelas_validasi ON rapor_semester (id_kelas, id_tahun_ajaran, status_validasi);
CREATE INDEX idx_ppdb_periode_status ON pendaftaran_ppdb (id_tahun_ajaran, status_verifikasi);