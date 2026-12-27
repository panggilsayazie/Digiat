import { useEffect, useState } from 'react';
import { Image as ImageIcon, Trash2, Upload } from 'lucide-react';
import type { SchoolSettings } from '../types/school';
import { compressImageToDataUrl } from '../utils/schoolHelpers';

interface SchoolSettingsViewProps {
  settings: SchoolSettings;
  onSave: (payload: Omit<SchoolSettings, 'id'>) => Promise<void>;
}

export function SchoolSettingsView({ settings, onSave }: SchoolSettingsViewProps) {
  const [schoolName, setSchoolName] = useState(settings.schoolName);
  const [appTagline, setAppTagline] = useState(settings.appTagline);
  const [npsn, setNpsn] = useState(settings.npsn);
  const [address, setAddress] = useState(settings.address);
  const [headmasterName, setHeadmasterName] = useState(settings.headmasterName);
  const [academicYear, setAcademicYear] = useState(settings.academicYear);
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(settings.logoDataUrl);
  const [loginBgDataUrl, setLoginBgDataUrl] = useState<string | null>(settings.loginBgDataUrl);
  const [dashboardBgDataUrl, setDashboardBgDataUrl] = useState<string | null>(settings.dashboardBgDataUrl);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSchoolName(settings.schoolName);
    setAppTagline(settings.appTagline);
    setNpsn(settings.npsn);
    setAddress(settings.address);
    setHeadmasterName(settings.headmasterName);
    setAcademicYear(settings.academicYear);
    setLogoDataUrl(settings.logoDataUrl);
    setLoginBgDataUrl(settings.loginBgDataUrl);
    setDashboardBgDataUrl(settings.dashboardBgDataUrl);
  }, [settings]);

  const handleImageUpload = async (
    file: File | undefined,
    maxDim: number,
    setter: (val: string) => void,
  ) => {
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await compressImageToDataUrl(file, maxDim, 0.8);
      setter(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses gambar.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSave({
        schoolName: schoolName.trim(),
        appTagline: appTagline.trim(),
        npsn: npsn.trim(),
        address: address.trim(),
        headmasterName: headmasterName.trim(),
        academicYear: academicYear.trim(),
        logoDataUrl,
        loginBgDataUrl,
        dashboardBgDataUrl,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan identitas sekolah.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="px-4 py-3 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl">
          {error}
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Identitas Sekolah Pengguna DIGIAT</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Informasi ini tampil di sidebar, halaman login, serta header laporan PDF dan Excel.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Nama Sekolah</label>
            <input
              required
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">NPSN</label>
            <input
              value={npsn}
              onChange={(e) => setNpsn(e.target.value)}
              className="w-full px-3.5 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Nama Kepala Sekolah</label>
            <input
              value={headmasterName}
              onChange={(e) => setHeadmasterName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Tahun Ajaran Aktif</label>
            <input
              required
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full px-3.5 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Slogan / Subjudul Aplikasi</label>
            <input
              required
              value={appTagline}
              onChange={(e) => setAppTagline(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Alamat Lengkap Sekolah</label>
            <textarea
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg"
            />
          </div>
        </div>
      </div>

      {/* Image upload slots */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* School Logo */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Logo Sekolah</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">PNG/JPG/WebP (rasio 1:1 disarankan)</p>
            <div className="mt-4 h-36 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 flex items-center justify-center overflow-hidden p-3">
              {logoDataUrl ? (
                <img src={logoDataUrl} alt="Preview logo sekolah" className="max-h-full max-w-full object-contain" />
              ) : (
                <div className="text-center text-xs text-slate-400">
                  <ImageIcon className="w-6 h-6 mx-auto mb-1 opacity-60" />
                  Belum ada logo khusus
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg hover:bg-[#163a5c] cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Logo</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => void handleImageUpload(e.target.files?.[0], 400, setLogoDataUrl)}
              />
            </label>
            {logoDataUrl && (
              <button
                type="button"
                onClick={() => setLogoDataUrl(null)}
                className="p-2 text-red-600 dark:text-red-400 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40"
                aria-label="Hapus logo sekolah"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Login Background */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Background Halaman Login</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Tampil pada sisi kiri halaman masuk DIGIAT</p>
            <div className="mt-4 h-36 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 flex items-center justify-center overflow-hidden">
              {loginBgDataUrl ? (
                <img src={loginBgDataUrl} alt="Preview background login" className="w-full h-full object-cover" />
              ) : (
                <div className="text-center text-xs text-slate-400 px-3">
                  <ImageIcon className="w-6 h-6 mx-auto mb-1 opacity-60" />
                  Menggunakan foto kampus bawaan
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg hover:bg-[#163a5c] cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Background</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => void handleImageUpload(e.target.files?.[0], 1400, setLoginBgDataUrl)}
              />
            </label>
            {loginBgDataUrl && (
              <button
                type="button"
                onClick={() => setLoginBgDataUrl(null)}
                className="p-2 text-red-600 dark:text-red-400 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40"
                aria-label="Reset background login"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Dashboard Background */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Background Menu Utama</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Ditampilkan lembut agar teks tetap jelas dibaca</p>
            <div className="mt-4 h-36 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 flex items-center justify-center overflow-hidden">
              {dashboardBgDataUrl ? (
                <img src={dashboardBgDataUrl} alt="Preview background menu utama" className="w-full h-full object-cover" />
              ) : (
                <div className="text-center text-xs text-slate-400 px-3">
                  <ImageIcon className="w-6 h-6 mx-auto mb-1 opacity-60" />
                  Latar polos default (light / dark)
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg hover:bg-[#163a5c] cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Background</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => void handleImageUpload(e.target.files?.[0], 1400, setDashboardBgDataUrl)}
              />
            </label>
            {dashboardBgDataUrl && (
              <button
                type="button"
                onClick={() => setDashboardBgDataUrl(null)}
                className="p-2 text-red-600 dark:text-red-400 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40"
                aria-label="Hapus background menu utama"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 text-sm font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg hover:bg-[#163a5c] transition-colors disabled:opacity-60"
        >
          {saving ? 'Menyimpan Pengaturan...' : 'Simpan Identitas Sekolah'}
        </button>
      </div>
    </form>
  );
}
