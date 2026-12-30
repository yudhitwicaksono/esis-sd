import React, { useEffect, useState } from 'react';
import { apiRequest } from '../api';

export default function LaporanView({ addToast }) {
  const [tab, setTab] = useState('leger');
  const [leger, setLeger] = useState([]);
  const [kehadiran, setKehadiran] = useState([]);
  const [ppdb, setPpdb] = useState({ summary: {}, items: [] });
  const [sanksi, setSanksi] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        if (tab === 'leger') {
          setLeger(await apiRequest('/laporan/leger-nilai'));
        } else if (tab === 'kehadiran') {
          setKehadiran(await apiRequest('/laporan/kehadiran'));
        } else if (tab === 'ppdb') {
          setPpdb(await apiRequest('/laporan/ppdb'));
        } else if (tab === 'sanksi') {
          setSanksi(await apiRequest('/laporan/sanksi'));
        }
      } catch (err) {
        addToast(err.message, 'error');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [tab]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'leger', label: 'Leger Nilai Kelas' },
          { id: 'kehadiran', label: 'Rekap Kehadiran' },
          { id: 'ppdb', label: 'Rekap PPDB' },
          { id: 'sanksi', label: 'Riwayat Sanksi' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              tab === t.id ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-slate-400 text-sm">Memuat laporan...</div>
          ) : tab === 'leger' ? (
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Siswa</th>
                  <th className="px-4 py-3">Kelas</th>
                  <th className="px-4 py-3">Mata Pelajaran</th>
                  <th className="px-4 py-3">Nilai Akhir</th>
                  <th className="px-4 py-3">KKM</th>
                  <th className="px-4 py-3">Ketuntasan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leger.map((r, idx) => (
                  <tr key={idx}>
                    <td className="px-4 py-3 font-semibold text-slate-900">{r.nama_siswa}</td>
                    <td className="px-4 py-3 text-slate-600">{r.nama_kelas}</td>
                    <td className="px-4 py-3 text-slate-700">{r.nama_mapel}</td>
                    <td className="px-4 py-3 font-bold text-indigo-600">{r.nilai_akhir}</td>
                    <td className="px-4 py-3 text-slate-500">{r.kkm}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${r.tuntas ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                        {r.tuntas ? 'Tuntas' : 'Belum Tuntas'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : tab === 'kehadiran' ? (
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Siswa</th>
                  <th className="px-4 py-3">Kelas</th>
                  <th className="px-4 py-3">Hadir</th>
                  <th className="px-4 py-3">Sakit</th>
                  <th className="px-4 py-3">Izin</th>
                  <th className="px-4 py-3">Alpa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {kehadiran.map((k) => (
                  <tr key={k.id_siswa}>
                    <td className="px-4 py-3 font-semibold text-slate-900">{k.nama_siswa}</td>
                    <td className="px-4 py-3 text-slate-600">{k.nama_kelas}</td>
                    <td className="px-4 py-3 font-bold text-emerald-600">{k.hadir}</td>
                    <td className="px-4 py-3 text-amber-600">{k.sakit}</td>
                    <td className="px-4 py-3 text-sky-600">{k.izin}</td>
                    <td className="px-4 py-3 text-rose-600">{k.alpa}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : tab === 'ppdb' ? (
            <div className="p-4 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200"><div className="text-xs text-slate-500">Total</div><div className="text-xl font-bold">{ppdb.summary.total || 0}</div></div>
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200"><div className="text-xs text-amber-700">Menunggu</div><div className="text-xl font-bold text-amber-800">{ppdb.summary.menunggu || 0}</div></div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200"><div className="text-xs text-emerald-700">Diterima</div><div className="text-xl font-bold text-emerald-800">{ppdb.summary.diterima || 0}</div></div>
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200"><div className="text-xs text-rose-700">Ditolak</div><div className="text-xl font-bold text-rose-800">{ppdb.summary.ditolak || 0}</div></div>
              </div>
            </div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Siswa</th>
                  <th className="px-4 py-3">Pelanggaran</th>
                  <th className="px-4 py-3">Poin</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sanksi.map((s) => (
                  <tr key={s.id_sanksi}>
                    <td className="px-4 py-3 text-slate-600">{s.tanggal}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{s.nama_siswa}</td>
                    <td className="px-4 py-3 text-slate-700">{s.nama_pelanggaran}</td>
                    <td className="px-4 py-3 font-semibold">{s.poin}</td>
                    <td className="px-4 py-3 text-slate-600">{s.status_tindak_lanjut}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
