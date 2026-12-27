import { useEffect, useState } from 'react';
import { ArrowRight, Building2, Eye, Moon, ShieldCheck, Sun, UserCog } from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase';
import type { PublicSchoolIdentity } from '../types/school';
import { DigiatLogo } from './DigiatLogo';

interface LoginScreenProps {
  isDark: boolean;
  onToggleTheme: () => void;
}

export function LoginScreen({ isDark, onToggleTheme }: LoginScreenProps) {
  const [portal, setPortal] = useState<'admin' | 'viewer'>('admin');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);
  const [identity, setIdentity] = useState<PublicSchoolIdentity | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/school-identity')
      .then((res) => (res.ok ? res.json() : null))
      .then((body: PublicSchoolIdentity | null) => {
        if (active && body) setIdentity(body);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setError('Proses masuk dibatalkan atau gagal. Pastikan popup browser diizinkan.');
      }
    } finally {
      setLoading(false);
    }
  };

  const bgSrc =
    identity?.loginBgDataUrl || '/src/assets/images/school_campus_banner_1798340168183.jpg';

  return (
    <div className="min-h-screen w-full grid lg:grid-cols-12 bg-white dark:bg-[#0b1120] text-slate-900 dark:text-slate-100">
      {/* Left campus backdrop with uploaded background support */}
      <div className="relative hidden lg:flex lg:col-span-7 overflow-hidden bg-slate-900">
        {!imageError ? (
          <img
            src={bgSrc}
            alt="Latar kampus sekolah"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#0f2942] via-[#163a5c] to-[#0b1120] flex items-center justify-center">
            <Building2 className="w-24 h-24 text-white/20" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0f2942]/92 via-[#0f2942]/45 to-[#0f2942]/20" />

        <div className="relative z-10 mt-auto p-12 max-w-2xl text-white">
          <div className="flex items-center gap-3 mb-4">
            {identity?.logoDataUrl && (
              <img
                src={identity.logoDataUrl}
                alt={`Logo ${identity.schoolName}`}
                className="w-11 h-11 rounded-lg bg-white/95 object-contain p-1 shrink-0"
              />
            )}
            <p className="text-sm font-medium text-slate-200 tracking-wide">
              {identity?.schoolName ?? 'DIGIAT Sekolah'} · TA {identity?.academicYear ?? '2026/2027'}
            </p>
          </div>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight text-balance">
            {identity?.appTagline ?? 'Digitalisasi Kegiatan & Monitoring Program Kerja Sekolah'}
          </h1>
          <div className="mt-8 pt-6 border-t border-white/20 grid grid-cols-3 gap-6 text-sm">
            <div>
              <div className="font-mono text-xl font-semibold tabular-nums">Admin</div>
              <div className="text-slate-300 mt-1">Kepsek, Wakasek & PIC Kegiatan</div>
            </div>
            <div>
              <div className="font-mono text-xl font-semibold tabular-nums">Viewer</div>
              <div className="text-slate-300 mt-1">Guru & Tenaga Kependidikan</div>
            </div>
            <div>
              <div className="font-mono text-xl font-semibold tabular-nums">Backup</div>
              <div className="text-slate-300 mt-1">Snapshot PostgreSQL & JSON</div>
            </div>
          </div>
        </div>
      </div>

      {/* Right clean dual-portal authentication panel */}
      <div className="lg:col-span-5 flex flex-col justify-between px-8 py-10 sm:px-14 lg:px-16">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <DigiatLogo size={34} subtitle={identity?.schoolName} />
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2 text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors"
            aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <div className="max-w-md w-full mx-auto lg:mx-0 my-10">
          {identity?.logoDataUrl && (
            <img
              src={identity.logoDataUrl}
              alt={identity.schoolName}
              className="lg:hidden w-12 h-12 rounded-lg object-contain border border-slate-200 dark:border-slate-700 p-1 mb-4 bg-white"
            />
          )}

          <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100 tracking-tight text-balance">
            Masuk ke DIGIAT
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Pilih jalur masuk sesuai peran Anda. Hak akses menu diverifikasi otomatis oleh sistem.
          </p>

          {/* Portal switcher */}
          <div className="mt-6 grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
            <button
              type="button"
              onClick={() => setPortal('admin')}
              className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                portal === 'admin'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <UserCog className="w-3.5 h-3.5" />
              <span>Portal Admin</span>
            </button>
            <button
              type="button"
              onClick={() => setPortal('viewer')}
              className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                portal === 'viewer'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Guru & Tendik</span>
            </button>
          </div>

          <div className="mt-4 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 text-xs text-slate-600 dark:text-slate-300 leading-relaxed space-y-1.5">
            {portal === 'admin' ? (
              <>
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  Akses Admin (Seluruh Menu & Aksi)
                </div>
                <p>
                  Diperuntukkan bagi Kepala Sekolah, Wakil Bidang Kurikulum, Wakil Bidang Kesiswaan, PIC Kegiatan, dan Superadmin. Akun admin dikelola oleh Superadmin.
                </p>
              </>
            ) : (
              <>
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  Akses Viewer (Ringkasan & Operasional)
                </div>
                <p>
                  Diperuntukkan bagi Guru dan Tenaga Kependidikan non-PIC kegiatan. Anda dapat memantau Dashboard Eksekutif, Task Tracker, dan mengunduh Laporan.
                </p>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={handleLogin}
            disabled={loading}
            className="mt-6 w-full flex items-center justify-center gap-3 px-5 py-3 bg-[#0f2942] dark:bg-[#1e4b75] text-white text-sm font-medium rounded-lg hover:bg-[#163a5c] dark:hover:bg-[#255b8f] transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            <span>
              {loading
                ? 'Menghubungkan akun...'
                : portal === 'admin'
                  ? 'Masuk Admin dengan Google'
                  : 'Masuk Viewer dengan Google'}
            </span>
            {!loading && <ArrowRight className="w-4 h-4 shrink-0" />}
          </button>

          {error && (
            <div className="mt-4 px-4 py-3 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg">
              {error}
            </div>
          )}

          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 flex items-start gap-3 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <p>
              Akun pertama yang masuk otomatis menjadi Superadmin. Akun baru berikutnya berstatus Viewer sampai diangkat oleh Superadmin melalui menu Manajemen Akun.
            </p>
          </div>
        </div>

        <div className="text-xs text-slate-400 dark:text-slate-500">
          © 2026 DIGIAT · {identity?.schoolName ?? 'Digitalisasi Kegiatan Sekolah'}
        </div>
      </div>
    </div>
  );
}
