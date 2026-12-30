import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { apiRequest } from '../api';

export default function NilaiView({ user, activeTaId, selectedSiswaId, addToast }) {
  const [kelasList, setKelasList] = useState([]);
  const [mapelList, setMapelList] = useState([]);
  const [komponenList, setKomponenList] = useState([]);
  const [selectedKelas, setSelectedKelas] = useState('');
  const [selectedMapel, setSelectedMapel] = useState('');
  const [selectedKomponen, setSelectedKomponen] = useState('');
  const [students, setStudents] = useState([]);
  const [scoreMap, setScoreMap] = useState({});
  const [readonlyRows, setReadonlyRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function init() {
      setLoading(true);
      try {
        if (user.role === 'guru') {
          const [kls, mpl, kmp] = await Promise.all([
            apiRequest('/master/kelas'),
            apiRequest('/master/mata-pelajaran'),
            apiRequest('/master/komponen-nilai'),
          ]);
          setKelasList(kls);
          setMapelList(mpl);
          setKomponenList(kmp);
          if (kls.length > 0) setSelectedKelas(String(kls[0].id_kelas));
          if (mpl.length > 0) setSelectedMapel(String(mpl[0].id_mapel));
          if (kmp.length > 0) setSelectedKomponen(String(kmp[0].id_komponen));
        } else {
          const q = selectedSiswaId ? `?id_siswa=${selectedSiswaId}` : '';
          const rows = await apiRequest(`/nilai${q}`);
          setReadonlyRows(rows);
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
    if (user.role !== 'guru' || !selectedKelas || !selectedMapel || !selectedKomponen) return;
    async function loadScores() {
      setLoading(true);
      try {
        const [stRows, nilaiRows] = await Promise.all([
          apiRequest(`/master/siswa?id_kelas=${selectedKelas}&status=aktif`),
          apiRequest(`/nilai?id_mapel=${selectedMapel}&id_komponen=${selectedKomponen}`),
        ]);
        setStudents(stRows);
        const map = {};
        for (const s of stRows) {
          const found = nilaiRows.find((n) => n.id_siswa === s.id_siswa);
          map[s.id_siswa] = {
            skor: found ? String(found.skor) : '80',
            deskripsi_capaian: found ? found.deskripsi_capaian || '' : '',
          };
        }
        setScoreMap(map);
      } catch (err) {
        addToast(err.message, 'error');
      } finally {
        setLoading(false);
      }
    }
    loadScores();
  }, [selectedKelas, selectedMapel, selectedKomponen, user.role]);

  async function handleSave() {
    try {
      const items = students.map((s) => ({
        id_siswa: s.id_siswa,
        skor: Number(scoreMap[s.id_siswa]?.skor ?? 0),
        deskripsi_capaian: scoreMap[s.id_siswa]?.deskripsi_capaian || null,
      }));
      await apiRequest('/nilai/batch', {
        method: 'POST',
        body: JSON.stringify({
          id_mapel: Number(selectedMapel),
          id_komponen: Number(selectedKomponen),
          id_tahun_ajaran: activeTaId || 1,
          items,
        }),
      });
      addToast('Nilai mata pelajaran berhasil disimpan.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  if (user.role === 'guru') {
    return (
      <div className="space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Kelas</label>
              <select value={selectedKelas} onChange={(e) => setSelectedKelas(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                {kelasList.map((k) => <option key={k.id_kelas} value={k.id_kelas}>Kelas {k.nama_kelas}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Mata Pelajaran</label>
              <select value={selectedMapel} onChange={(e) => setSelectedMapel(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                {mapelList.map((m) => <option key={m.id_mapel} value={m.id_mapel}>{m.nama_mapel} (Kls {m.tingkat})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Komponen</label>
              <select value={selectedKomponen} onChange={(e) => setSelectedKomponen(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                {komponenList.map((c) => <option key={c.id_komponen} value={c.id_komponen}>{c.nama_komponen} ({c.bobot_persen}%)</option>)}
              </select>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSave}
            disabled={students.length === 0}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" /> Simpan Nilai
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">NISN</th>
                  <th className="px-4 py-3">Nama Siswa</th>
                  <th className="px-4 py-3 w-32">Skor (0-100)</th>
                  <th className="px-4 py-3">Deskripsi Capaian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-400">Memuat nilai siswa...</td></tr>
                ) : students.length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-400">Tidak ada siswa aktif di kelas ini.</td></tr>
                ) : (
                  students.map((s) => {
                    const row = scoreMap[s.id_siswa] || { skor: '0', deskripsi_capaian: '' };
                    return (
                      <tr key={s.id_siswa}>
                        <td className="px-4 py-3 font-mono text-xs text-slate-500">{s.nisn}</td>
                        <td className="px-4 py-3 font-semibold text-slate-900">{s.nama_siswa}</td>
                        <td className="px-4 py-3">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={row.skor}
                            onChange={(e) => setScoreMap({ ...scoreMap, [s.id_siswa]: { ...row, skor: e.target.value } })}
                            className="w-24 px-3 py-1.5 rounded-lg border border-slate-300 text-sm font-semibold"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <input
                            value={row.deskripsi_capaian}
                            onChange={(e) => setScoreMap({ ...scoreMap, [s.id_siswa]: { ...row, deskripsi_capaian: e.target.value } })}
                            placeholder="Deskripsi capaian kompetensi"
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
              <th className="px-4 py-3">Siswa</th>
              <th className="px-4 py-3">Mata Pelajaran</th>
              <th className="px-4 py-3">Komponen</th>
              <th className="px-4 py-3">Skor</th>
              <th className="px-4 py-3">KKM</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">Memuat daftar nilai...</td></tr>
            ) : readonlyRows.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">Belum ada data nilai.</td></tr>
            ) : (
              readonlyRows.map((n) => (
                <tr key={n.id_nilai}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{n.nama_siswa}</td>
                  <td className="px-4 py-3 text-slate-700">{n.nama_mapel}</td>
                  <td className="px-4 py-3 text-slate-500">{n.nama_komponen} ({n.bobot_persen}%)</td>
                  <td className="px-4 py-3 font-bold text-indigo-600">{n.skor}</td>
                  <td className="px-4 py-3 text-slate-500">{n.kkm}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
