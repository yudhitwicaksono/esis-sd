import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { apiRequest } from '../api';

export default function AbsensiView({ user, activeTaId, selectedSiswaId, addToast }) {
  const [kelasList, setKelasList] = useState([]);
  const [selectedKelas, setSelectedKelas] = useState('');
  const [tanggal, setTanggal] = useState('2026-12-30');
  const [students, setStudents] = useState([]);
  const [attendanceMap, setAttendanceMap] = useState({});
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function init() {
      setLoading(true);
      try {
        if (user.role === 'guru' || user.role === 'kepala_sekolah') {
          const kls = await apiRequest('/master/kelas');
          setKelasList(kls);
          if (kls.length > 0) setSelectedKelas(String(kls[0].id_kelas));
        } else {
          const q = selectedSiswaId ? `?id_siswa=${selectedSiswaId}` : '';
          const rows = await apiRequest(`/kehadiran${q}`);
          setHistory(rows);
        }
      } catch (err) {
        addToast(err.message, 'error');
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [user.role, selectedSiswaId]);

  useEffect(() => {
    if (!selectedKelas || (user.role !== 'guru' && user.role !== 'kepala_sekolah')) return;
    async function loadClassData() {
      setLoading(true);
      try {
        const [stRows, khRows] = await Promise.all([
          apiRequest(`/master/siswa?id_kelas=${selectedKelas}&status=aktif`),
          apiRequest(`/kehadiran?id_kelas=${selectedKelas}&tanggal=${tanggal}`),
        ]);
        setStudents(stRows);
        setHistory(khRows);
        const map = {};
        for (const s of stRows) {
          const existing = khRows.find((k) => k.id_siswa === s.id_siswa);
          map[s.id_siswa] = {
            status: existing ? existing.status : 'H',
            keterangan: existing ? existing.keterangan || '' : '',
          };
        }
        setAttendanceMap(map);
      } catch (err) {
        addToast(err.message, 'error');
      } finally {
        setLoading(false);
      }
    }
    loadClassData();
  }, [selectedKelas, tanggal, user.role]);

  async function handleSave() {
    try {
      const items = students.map((s) => ({
        id_siswa: s.id_siswa,
        status: attendanceMap[s.id_siswa]?.status || 'H',
        keterangan: attendanceMap[s.id_siswa]?.keterangan || null,
      }));
      await apiRequest('/kehadiran/batch', {
        method: 'POST',
        body: JSON.stringify({
          id_kelas: Number(selectedKelas),
          id_tahun_ajaran: activeTaId || 1,
          tanggal,
          items,
        }),
      });
      addToast('Absensi harian kelas berhasil disimpan.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  if (user.role === 'guru') {
    return (
      <div className="space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Kelas</label>
              <select value={selectedKelas} onChange={(e) => setSelectedKelas(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                {kelasList.map((k) => <option key={k.id_kelas} value={k.id_kelas}>Kelas {k.nama_kelas}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Tanggal</label>
              <input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white" />
            </div>
          </div>
          <button
            type="button"
            onClick={handleSave}
            disabled={students.length === 0}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" /> Simpan Absensi
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">NISN</th>
                  <th className="px-4 py-3">Nama Siswa</th>
                  <th className="px-4 py-3">Status (H/S/I/A)</th>
                  <th className="px-4 py-3">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-400">Memuat daftar siswa...</td></tr>
                ) : students.length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-400">Tidak ada siswa aktif di kelas ini.</td></tr>
                ) : (
                  students.map((s) => {
                    const current = attendanceMap[s.id_siswa] || { status: 'H', keterangan: '' };
                    return (
                      <tr key={s.id_siswa}>
                        <td className="px-4 py-3 font-mono text-xs text-slate-500">{s.nisn}</td>
                        <td className="px-4 py-3 font-semibold text-slate-900">{s.nama_siswa}</td>
                        <td className="px-4 py-3">
                          <div className="flex gap-1.5">
                            {['H', 'S', 'I', 'A'].map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => setAttendanceMap({ ...attendanceMap, [s.id_siswa]: { ...current, status: st } })}
                                className={`w-8 h-8 rounded-lg text-xs font-bold border transition cursor-pointer ${
                                  current.status === st
                                    ? st === 'H' ? 'bg-emerald-600 text-white border-emerald-600'
                                      : st === 'S' ? 'bg-amber-500 text-white border-amber-500'
                                        : st === 'I' ? 'bg-sky-600 text-white border-sky-600'
                                          : 'bg-rose-600 text-white border-rose-600'
                                    : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                                }`}
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <input
                            value={current.keterangan}
                            onChange={(e) => setAttendanceMap({ ...attendanceMap, [s.id_siswa]: { ...current, keterangan: e.target.value } })}
                            placeholder="Catatan opsional"
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Tanggal</th>
              <th className="px-4 py-3">Siswa</th>
              <th className="px-4 py-3">Kelas</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Keterangan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">Memuat riwayat kehadiran...</td></tr>
            ) : history.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">Belum ada catatan kehadiran.</td></tr>
            ) : (
              history.map((h) => (
                <tr key={h.id_kehadiran}>
                  <td className="px-4 py-3 text-slate-700">{h.tanggal}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{h.nama_siswa}</td>
                  <td className="px-4 py-3 text-slate-600">{h.nama_kelas}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                      h.status === 'H' ? 'bg-emerald-100 text-emerald-700'
                        : h.status === 'S' ? 'bg-amber-100 text-amber-700'
                          : h.status === 'I' ? 'bg-sky-100 text-sky-700'
                            : 'bg-rose-100 text-rose-700'
                    }`}>
                      {h.status === 'H' ? 'Hadir' : h.status === 'S' ? 'Sakit' : h.status === 'I' ? 'Izin' : 'Alpa'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{h.keterangan || '-'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
