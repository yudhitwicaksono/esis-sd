import React, { useEffect, useState } from 'react';
import { Users, BookOpen, UserPlus, FileCheck2, CalendarCheck, ShieldAlert, Award } from 'lucide-react';
import { apiRequest } from '../api';

export default function DashboardView({ user, siswaList, selectedSiswaId, onSelectSiswa, onNavigate }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        if (user.role === 'kepala_sekolah') {
          const data = await apiRequest('/laporan/dashboard-kepsek');
          if (active) setStats(data);
        } else if (user.role === 'guru') {
          const [siswa, kelas, ppdb, rapor] = await Promise.all([
            apiRequest('/master/siswa?status=aktif'),
            apiRequest('/master/kelas'),
            apiRequest('/ppdb?status_verifikasi=menunggu'),
            apiRequest('/rapor'),
          ]);
          if (active) {
            setStats({
              total_siswa_aktif: siswa.length,
              total_kelas: kelas.length,
              ppdb_menunggu: ppdb.length,
              rapor_draft: rapor.filter((r) => r.status_validasi === 'draft').length,
              rapor_disahkan: rapor.filter((r) => r.status_validasi === 'disahkan').length,
            });
          }
        } else {
          // siswa or orang_tua
          const q = selectedSiswaId ? `?id_siswa=${selectedSiswaId}` : '';
          const [kehadiran, nilai, sanksi, rapor] = await Promise.all([
            apiRequest(`/kehadiran${q}`),
            apiRequest(`/nilai${q}`),
            apiRequest(`/sanksi${q}`),
            apiRequest('/rapor'),
          ]);
          const myRapor = selectedSiswaId
            ? rapor.filter((r) => r.id_siswa === Number(selectedSiswaId))
            : rapor;
          if (active) {
            setStats({
              hadir: kehadiran.filter((k) => k.status === 'H').length,
              total_absen: kehadiran.length,
              total_nilai: nilai.length,
              total_sanksi: sanksi.length,
              rapor_disahkan: myRapor.length,
            });
          }
        }
      } catch {
        // handled gracefully
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [user.role, selectedSiswaId]);

  if (loading) {
    return <div className="p-8 text-center text-slate-500 text-sm">Memuat ringkasan dashboard...</div>;
  }

  return (
    <div className="space-y-6">
      {user.role === 'orang_tua' && siswaList.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-400 uppercase">Anak Terdaftar</div>
            <div className="text-sm font-medium text-slate-700">Pilih anak untuk memantau data akademik</div>
          </div>
          <select
            value={selectedSiswaId || ''}
            onChange={(e) => onSelectSiswa(Number(e.target.value))}
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium bg-white"
          >
            {siswaList.map((s) => (
              <option key={s.id_siswa} value={s.id_siswa}>
                {s.nama_siswa} — Kelas {s.nama_kelas}
              </option>
            ))}
          </select>
        </div>
      )}

      {(user.role === 'guru' || user.role === 'kepala_sekolah') && stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={Users} label="Siswa Aktif" value={stats.total_siswa_aktif} color="indigo" />
          <StatCard icon={BookOpen} label="Total Kelas" value={stats.total_kelas} color="sky" />
          <StatCard icon={UserPlus} label="PPDB Menunggu" value={stats.ppdb_menunggu} color="amber" />
          <StatCard
            icon={FileCheck2}
            label="Rapor Disahkan"
            value={`${stats.rapor_disahkan} / ${stats.rapor_draft + stats.rapor_disahkan}`}
            color="emerald"
          />
        </div>
      )}

      {user.role === 'kepala_sekolah' && stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-xs font-semibold text-slate-400 uppercase">Tingkat Kehadiran Sekolah</div>
            <div className="text-3xl font-bold text-emerald-600 mt-1">{stats.persentase_kehadiran}%</div>
            <p className="text-xs text-slate-500 mt-1">Berdasarkan rekapitulasi absensi harian berjalan.</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-xs font-semibold text-slate-400 uppercase">Catatan Kedisiplinan</div>
            <div className="text-3xl font-bold text-amber-600 mt-1">{stats.total_sanksi} Kasus</div>
            <p className="text-xs text-slate-500 mt-1">Total pelanggaran tercatat pada tahun ajaran aktif.</p>
          </div>
        </div>
      )}

      {(user.role === 'siswa' || user.role === 'orang_tua') && stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={CalendarCheck} label="Kehadiran (Hadir)" value={`${stats.hadir} / ${stats.total_absen}`} color="emerald" />
          <StatCard icon={Award} label="Komponen Nilai" value={stats.total_nilai} color="indigo" />
          <StatCard icon={ShieldAlert} label="Catatan Sanksi" value={stats.total_sanksi} color="amber" />
          <StatCard icon={FileCheck2} label="Rapor Resmi Terbit" value={stats.rapor_disahkan} color="sky" />
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <h2 className="font-bold text-slate-900 text-base mb-3">Akses Cepat</h2>
        <div className="flex flex-wrap gap-2.5">
          {user.role === 'guru' && (
            <>
              <QuickBtn onClick={() => onNavigate('ppdb')}>Verifikasi PPDB</QuickBtn>
              <QuickBtn onClick={() => onNavigate('absensi')}>Input Absensi Harian</QuickBtn>
              <QuickBtn onClick={() => onNavigate('nilai')}>Input Nilai Mapel</QuickBtn>
              <QuickBtn onClick={() => onNavigate('rapor')}>Generate &amp; Catatan Rapor</QuickBtn>
            </>
          )}
          {user.role === 'kepala_sekolah' && (
            <>
              <QuickBtn onClick={() => onNavigate('rapor')}>Validasi &amp; Sahkan Rapor</QuickBtn>
              <QuickBtn onClick={() => onNavigate('laporan')}>Leger Nilai &amp; Laporan</QuickBtn>
            </>
          )}
          {user.role === 'orang_tua' && (
            <>
              <QuickBtn onClick={() => onNavigate('ppdb')}>Daftar PPDB Baru</QuickBtn>
              <QuickBtn onClick={() => onNavigate('rapor')}>Lihat &amp; Unduh Rapor</QuickBtn>
            </>
          )}
          {user.role === 'siswa' && (
            <>
              <QuickBtn onClick={() => onNavigate('nilai')}>Lihat Nilai Mapel</QuickBtn>
              <QuickBtn onClick={() => onNavigate('rapor')}>Lihat &amp; Unduh Rapor</QuickBtn>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color }) {
  const colors = {
    indigo: 'bg-indigo-50 text-indigo-600',
    sky: 'bg-sky-50 text-sky-600',
    amber: 'bg-amber-50 text-amber-600',
    emerald: 'bg-emerald-50 text-emerald-600',
  };
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4">
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${colors[color]}`}>
        <Icon className="w-6 h-6" />
      </div>
      <div>
        <div className="text-xs font-medium text-slate-500">{label}</div>
        <div className="text-2xl font-bold text-slate-900 mt-0.5">{value}</div>
      </div>
    </div>
  );
}

function QuickBtn({ onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="px-4 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-xs transition cursor-pointer"
    >
      {children}
    </button>
  );
}
