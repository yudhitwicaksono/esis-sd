import React, { useEffect, useState } from 'react';
import { FileCheck2, FileDown, RefreshCw, Eye, Edit3, CheckCircle, RotateCcw } from 'lucide-react';
import { apiRequest, downloadRaporPdf } from '../api';
import Modal from '../components/Modal';

export default function RaporView({ user, activeTaId, selectedSiswaId, addToast }) {
  const [rapors, setRapors] = useState([]);
  const [kelasList, setKelasList] = useState([]);
  const [selectedKelas, setSelectedKelas] = useState('');
  const [loading, setLoading] = useState(true);

  const [detailModal, setDetailModal] = useState(null);
  const [catatanModal, setCatatanModal] = useState(null);
  const [catatanForm, setCatatanForm] = useState({ catatan_wali_kelas: '', status_kenaikan: 'naik' });

  async function loadData() {
    setLoading(true);
    try {
      const list = await apiRequest('/rapor');
      const filtered = (user.role === 'orang_tua' && selectedSiswaId)
        ? list.filter((r) => r.id_siswa === Number(selectedSiswaId))
        : list;
      setRapors(filtered);

      if (user.role === 'guru') {
        const kls = await apiRequest('/master/kelas');
        setKelasList(kls);
        if (kls.length > 0 && !selectedKelas) setSelectedKelas(String(kls[0].id_kelas));
      }
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [user.role, selectedSiswaId]);

  async function handleGenerate() {
    if (!selectedKelas) return;
    try {
      await apiRequest('/rapor/generate', {
        method: 'POST',
        body: JSON.stringify({ id_kelas: Number(selectedKelas), id_tahun_ajaran: activeTaId || 1 }),
      });
      addToast('Draf rapor semester berhasil di-generate.', 'success');
      loadData();
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  async function handleSaveCatatan(e) {
    e.preventDefault();
    try {
      await apiRequest(`/rapor/${catatanModal.id_rapor}/catatan`, {
        method: 'PATCH',
        body: JSON.stringify(catatanForm),
      });
      addToast('Catatan wali kelas berhasil disimpan.', 'success');
      setCatatanModal(null);
      loadData();
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  async function handleValidasi(idRapor, status) {
    try {
      await apiRequest(`/rapor/${idRapor}/validasi`, {
        method: 'PATCH',
        body: JSON.stringify({ status_validasi: status }),
      });
      addToast(
        status === 'disahkan' ? 'Rapor berhasil disahkan.' : 'Rapor dikembalikan ke status draft.',
        'success'
      );
      setDetailModal(null);
      loadData();
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  async function openDetail(idRapor) {
    try {
      const detail = await apiRequest(`/rapor/${idRapor}`);
      setDetailModal(detail);
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  async function handleDownload(r) {
    try {
      await downloadRaporPdf(r.id_rapor, `rapor-${r.nisn}.pdf`);
      addToast('PDF Rapor berhasil diunduh.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  return (
    <div className="space-y-4">
      {user.role === 'guru' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <select value={selectedKelas} onChange={(e) => setSelectedKelas(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
              {kelasList.map((k) => <option key={k.id_kelas} value={k.id_kelas}>Kelas {k.nama_kelas}</option>)}
            </select>
            <button
              type="button"
              onClick={handleGenerate}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" /> Generate Draf Rapor
            </button>
          </div>
          <span className="text-xs text-slate-500">Menghitung nilai akhir berbobot &amp; rekap absensi otomatis.</span>
        </div>
      )}

      {(user.role === 'siswa' || user.role === 'orang_tua') && rapors.length === 0 && !loading && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 text-sm text-amber-800">
          Belum ada rapor yang berstatus <strong>Disahkan</strong> oleh Kepala Sekolah. Rapor berstatus <em>Draft</em> belum dapat diakses.
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Siswa</th>
                <th className="px-4 py-3">Kelas</th>
                <th className="px-4 py-3">Rata-Rata</th>
                <th className="px-4 py-3">S / I / A</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">Memuat data rapor...</td></tr>
              ) : rapors.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">Belum ada data rapor tersedia.</td></tr>
              ) : (
                rapors.map((r) => (
                  <tr key={r.id_rapor} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{r.nama_siswa}</div>
                      <div className="text-xs text-slate-400">NISN {r.nisn}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{r.nama_kelas}</td>
                    <td className="px-4 py-3 font-bold text-indigo-600">{r.rata_rata_nilai}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{r.total_sakit} / {r.total_izin} / {r.total_alpa}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                        r.status_validasi === 'disahkan' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                      }`}>
                        {r.status_validasi}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => openDetail(r.id_rapor)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" /> Detail
                        </button>
                        {user.role === 'guru' && r.status_validasi === 'draft' && (
                          <button
                            type="button"
                            onClick={() => {
                              setCatatanModal(r);
                              setCatatanForm({
                                catatan_wali_kelas: r.catatan_wali_kelas || '',
                                status_kenaikan: r.status_kenaikan || 'naik',
                              });
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Catatan
                          </button>
                        )}
                        {user.role === 'kepala_sekolah' && r.status_validasi === 'draft' && (
                          <button
                            type="button"
                            onClick={() => handleValidasi(r.id_rapor, 'disahkan')}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle className="w-3.5 h-3.5" /> Sahkan
                          </button>
                        )}
                        {user.role === 'kepala_sekolah' && r.status_validasi === 'disahkan' && (
                          <button
                            type="button"
                            onClick={() => handleValidasi(r.id_rapor, 'draft')}
                            className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Revisi
                          </button>
                        )}
                        {(r.status_validasi === 'disahkan' || user.role === 'guru' || user.role === 'kepala_sekolah') && (
                          <button
                            type="button"
                            onClick={() => handleDownload(r)}
                            className="px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <FileDown className="w-3.5 h-3.5" /> PDF
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Catatan Wali Kelas */}
      <Modal open={Boolean(catatanModal)} title={`Catatan Wali Kelas: ${catatanModal?.nama_siswa || ''}`} onClose={() => setCatatanModal(null)}>
        <form onSubmit={handleSaveCatatan} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Status Kenaikan Kelas</label>
            <select value={catatanForm.status_kenaikan} onChange={(e) => setCatatanForm({ ...catatanForm, status_kenaikan: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
              <option value="proses">Proses</option>
              <option value="naik">Naik Kelas / Lulus</option>
              <option value="tinggal">Tinggal Kelas</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Catatan Wali Kelas</label>
            <textarea rows={3} required value={catatanForm.catatan_wali_kelas} onChange={(e) => setCatatanForm({ ...catatanForm, catatan_wali_kelas: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCatatanModal(null)} className="px-4 py-2 rounded-xl border border-slate-300 text-sm">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Simpan Catatan</button>
          </div>
        </form>
      </Modal>

      {/* Modal Detail Rapor */}
      <Modal open={Boolean(detailModal)} title="Detail Rapor Semester" onClose={() => setDetailModal(null)} maxWidth="max-w-2xl">
        {detailModal && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div><span className="text-slate-500">Nama:</span> <strong>{detailModal.nama_siswa}</strong></div>
              <div><span className="text-slate-500">NISN:</span> <strong>{detailModal.nisn}</strong></div>
              <div><span className="text-slate-500">Kelas:</span> <strong>{detailModal.nama_kelas}</strong></div>
              <div><span className="text-slate-500">Status:</span> <strong className="uppercase">{detailModal.status_validasi}</strong></div>
            </div>

            <table className="w-full text-sm border border-slate-200 rounded-xl overflow-hidden">
              <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="px-3 py-2 text-left">Mata Pelajaran</th>
                  <th className="px-3 py-2 text-right">KKM</th>
                  <th className="px-3 py-2 text-right">Nilai Akhir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(detailModal.nilai_mapel || []).map((m) => (
                  <tr key={m.id_mapel}>
                    <td className="px-3 py-2 font-medium">{m.nama_mapel}</td>
                    <td className="px-3 py-2 text-right text-slate-500">{m.kkm}</td>
                    <td className="px-3 py-2 text-right font-bold text-indigo-600">{m.nilai_akhir}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <div><strong>Rata-rata Nilai:</strong> {detailModal.rata_rata_nilai}</div>
              <div><strong>Ketidakhadiran:</strong> Sakit {detailModal.total_sakit}, Izin {detailModal.total_izin}, Alpa {detailModal.total_alpa}</div>
              <div><strong>Status Kenaikan:</strong> {detailModal.status_kenaikan}</div>
              <div><strong>Catatan Wali Kelas:</strong> {detailModal.catatan_wali_kelas || '-'}</div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              {user.role === 'kepala_sekolah' && detailModal.status_validasi === 'draft' && (
                <button
                  type="button"
                  onClick={() => handleValidasi(detailModal.id_rapor, 'disahkan')}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <FileCheck2 className="w-4 h-4" /> Sahkan Rapor
                </button>
              )}
              <button
                type="button"
                onClick={() => handleDownload(detailModal)}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <FileDown className="w-4 h-4" /> Unduh PDF
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
