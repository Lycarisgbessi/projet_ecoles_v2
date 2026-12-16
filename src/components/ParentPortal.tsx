import React, { useState } from 'react';
import { Bell, CheckCircle2, FileDown, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import {
  formatGnf,
  type ClassSubjectProgress,
  type ParentNotification,
  type ReceiptRecord,
  type StudentRecord,
} from '../shared/domain';
import { downloadBulletinPdf, downloadReceiptPdf } from '../utils/pdf';
import { PWAInstallButton } from '../utils/pwa';

interface ParentDossier {
  student: StudentRecord;
  receipts: ReceiptRecord[];
  classProgress: ClassSubjectProgress[];
  notifications: ParentNotification[];
}

interface ParentPortalProps {
  onPayWithDjomy: (studentId: string) => void;
  onConsentUpdated: () => void;
}

export const ParentPortal: React.FC<ParentPortalProps> = ({
  onPayWithDjomy,
  onConsentUpdated,
}) => {
  const [studentIdInput, setStudentIdInput] = useState('ELV-2026-001');
  const [otpStep, setOtpStep] = useState<'IDENTIFY' | 'VERIFY'>('IDENTIFY');
  const [maskedPhone, setMaskedPhone] = useState('');
  const [sandboxOtpNotice, setSandboxOtpNotice] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [parentToken, setParentToken] = useState<string | null>(null);
  const [dossier, setDossier] = useState<ParentDossier | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadDossier = async (token: string) => {
    const res = await fetch('/api/parents/dossier', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Session parent expirée.');
    }
    setDossier(data);
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setSandboxOtpNotice(null);
    try {
      const res = await fetch('/api/parents/otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId: studentIdInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Matricule introuvable.');
        return;
      }
      setMaskedPhone(data.parentPhoneMasked);
      setSandboxOtpNotice(data.sandboxOtpNotice ?? null);
      setOtpStep('VERIFY');
    } catch {
      setErrorMsg('Impossible de contacter le serveur OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/parents/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: studentIdInput.trim(),
          otp: otpCode.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Code OTP invalide.');
        return;
      }
      setParentToken(data.token);
      await loadDossier(data.token);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur de vérification OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleConsent = async () => {
    if (!parentToken || !dossier) return;
    setLoading(true);
    setStatusMsg(null);
    try {
      const nextVal = !dossier.student.excellenceConsent;
      const res = await fetch('/api/parents/consent', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${parentToken}`,
        },
        body: JSON.stringify({ excellenceConsent: nextVal }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Erreur de mise à jour du consentement.');
        return;
      }
      setDossier((prev) =>
        prev
          ? {
              ...prev,
              student: { ...prev.student, excellenceConsent: data.excellenceConsent },
            }
          : null,
      );
      setStatusMsg(
        data.excellenceConsent
          ? 'Consentement Livre d’Excellence accordé.'
          : 'Consentement retiré : le nom et la photo sont masqués dans le Livre d’Excellence.',
      );
      onConsentUpdated();
    } catch {
      setErrorMsg('Impossible de modifier le consentement.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setParentToken(null);
    setDossier(null);
    setOtpStep('IDENTIFY');
    setOtpCode('');
    setSandboxOtpNotice(null);
    setStatusMsg(null);
  };

  if (!parentToken || !dossier) {
    return (
      <section className="max-w-xl mx-auto space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-500">Authentification sécurisée par ID + OTP</p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Espace Parents — Bulletins, Reçus & Suivi
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Saisissez le matricule de votre enfant pour recevoir un code à usage unique (OTP) par SMS
              sur le numéro parent enregistré.
            </p>
          </div>

          {otpStep === 'IDENTIFY' ? (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <div>
                <label htmlFor="parent-student-id" className="block text-xs font-medium text-slate-700 mb-1">
                  Matricule Élève
                </label>
                <input
                  id="parent-student-id"
                  type="text"
                  required
                  value={studentIdInput}
                  onChange={(e) => setStudentIdInput(e.target.value)}
                  placeholder="Ex: ELV-2026-001"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-mono uppercase text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500">
                  <span>Exemples :</span>
                  {['ELV-2026-001', 'ELV-2026-002', 'ELV-2026-003'].map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setStudentIdInput(id)}
                      className="font-mono text-[#1E3A8A] hover:underline"
                    >
                      {id}
                    </button>
                  ))}
                </div>
              </div>

              {errorMsg && (
                <p role="alert" className="text-sm text-[#DC2626]">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#172E6E] disabled:opacity-50"
              >
                <KeyRound className="w-4 h-4" />
                {loading ? 'Envoi du code OTP...' : 'Recevoir mon code OTP par SMS'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 space-y-1">
                <p>
                  Code OTP envoyé au numéro parent <strong className="font-mono">{maskedPhone}</strong> pour{' '}
                  <strong className="font-mono">{studentIdInput.toUpperCase()}</strong>.
                </p>
                {sandboxOtpNotice && (
                  <p className="pt-1 font-mono text-slate-900">
                    Code de démonstration SMS reçu :{' '}
                    <strong className="text-[#1E3A8A] text-sm">{sandboxOtpNotice}</strong>
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="parent-otp-code" className="block text-xs font-medium text-slate-700 mb-1">
                  Code OTP à 6 chiffres
                </label>
                <input
                  id="parent-otp-code"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="000000"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base font-mono tracking-widest text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>

              {errorMsg && (
                <p role="alert" className="text-sm text-[#DC2626]">
                  {errorMsg}
                </p>
              )}

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setOtpStep('IDENTIFY');
                    setErrorMsg(null);
                  }}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Retour
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#172E6E] disabled:opacity-50"
                >
                  {loading ? 'Vérification...' : 'Accéder au dossier élève'}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    );
  }

  const { student, receipts, classProgress, notifications } = dossier;

  return (
    <section className="space-y-8">
      {/* Top dossier header */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-slate-500">
            <span>{student.id}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>{student.className} ({student.cycle})</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>{student.parentName}</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">{student.fullName}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PWAInstallButton variant="compact" />
          <button
            type="button"
            onClick={() => downloadBulletinPdf(student)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-medium text-white hover:bg-[#172E6E] whitespace-nowrap shrink-0"
          >
            <FileDown className="w-4 h-4" />
            Télécharger Bulletin PDF
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            Déconnexion
          </button>
        </div>
      </div>

      {statusMsg && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {statusMsg}
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">Moyenne {student.termSummary.termLabel}</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {student.termSummary.averageOutOf20.toFixed(2)} / 20
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">Classement</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {student.termSummary.rank}e / {student.termSummary.classSize}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">Assiduité trimestre</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#059669]">
            {student.termSummary.attendanceRatePercent.toFixed(1)}%
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">Consentement Livre d’Excellence</p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-900">
              {student.excellenceConsent ? 'Autorisé' : 'Masqué'}
            </span>
            <button
              type="button"
              onClick={() => void handleToggleConsent()}
              disabled={loading}
              className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {student.excellenceConsent ? 'Retirer' : 'Autoriser'}
            </button>
          </div>
        </div>
      </div>

      {/* Grades & Financial status */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Relevé de notes — {student.termSummary.termLabel}</h2>
            <button
              type="button"
              onClick={() => downloadBulletinPdf(student)}
              className="text-xs font-medium text-[#1E3A8A] hover:underline"
            >
              Exporter PDF
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="pb-2 font-medium">Matière</th>
                  <th className="pb-2 font-medium text-right">Coeff.</th>
                  <th className="pb-2 font-medium text-right">Note / 20</th>
                  <th className="pb-2 font-medium text-right">Moy. Classe</th>
                  <th className="pb-2 font-medium pl-4">Appréciation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {student.grades.map((g) => (
                  <tr key={g.subject} className="h-11">
                    <td className="py-2 font-medium text-slate-900">{g.subject}</td>
                    <td className="py-2 text-right font-mono tabular-nums text-slate-600">{g.coefficient}</td>
                    <td className="py-2 text-right font-mono tabular-nums font-bold text-slate-900">
                      {g.noteOutOf20.toFixed(2)}
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums text-slate-500">
                      {g.classAverageOutOf20.toFixed(2)}
                    </td>
                    <td className="py-2 pl-4 text-xs text-slate-600">{g.teacherComment}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-600 pt-2 border-t border-slate-100">
            Appréciation générale : <strong>{student.termSummary.generalAppreciation}</strong>
          </p>
        </div>

        <div className="lg:col-span-5 space-y-6">
          {/* Fees & DJOMY Receipts */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Scolarité & Reçus DJOMY</h2>
              <button
                type="button"
                onClick={() => onPayWithDjomy(student.id)}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
              >
                Payer via DJOMY
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {student.fees.map((fee) => (
                <div key={fee.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <div>
                    <p className="font-medium text-slate-900">{fee.label}</p>
                    <p className="text-xs text-slate-500">
                      Échéance {fee.dueDate} ·{' '}
                      <span className={fee.status === 'PAYE' ? 'text-[#059669]' : 'text-[#DC2626]'}>
                        {fee.status === 'PAYE' ? 'Soldé' : fee.status === 'PARTIEL' ? 'Partiel' : 'Impayé'}
                      </span>
                    </p>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {formatGnf(fee.amountGnf - fee.paidGnf > 0 ? fee.amountGnf - fee.paidGnf : fee.amountGnf)}
                  </span>
                </div>
              ))}
            </div>

            {receipts.length > 0 && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <p className="text-xs font-semibold text-slate-700">Reçus PDF disponibles</p>
                {receipts.map((rec) => (
                  <div key={rec.receiptNumber} className="flex items-center justify-between text-xs">
                    <span className="font-mono text-slate-700">
                      {rec.receiptNumber} · {formatGnf(rec.amountGnf)}
                    </span>
                    <button
                      type="button"
                      onClick={() => downloadReceiptPdf(rec)}
                      className="inline-flex items-center gap-1 text-[#1E3A8A] font-medium hover:underline"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      Reçu PDF
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Notifications (RF-06) */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#1E3A8A]" />
              <h2 className="text-base font-bold text-slate-900">Notifications de l’établissement</h2>
            </div>
            <div className="divide-y divide-slate-100">
              {notifications.map((n) => (
                <div key={n.id} className="py-2.5 space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{n.category}</span>
                    <span className="font-mono">{n.sentAt.slice(0, 10)}</span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                  <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Pedagogical progress visibility */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#059669]" />
          <h2 className="text-base font-bold text-slate-900">
            Avancement du programme officiel — Classe {student.className}
          </h2>
        </div>
        {classProgress.length === 0 ? (
          <p className="text-sm text-slate-500">Suivi détaillé activé pour les classes d’examen.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {classProgress.map((cp) => (
              <div key={`${cp.classe}-${cp.matiere}`} className="rounded-lg border border-slate-200 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-slate-900">{cp.matiere}</p>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold ${
                      cp.trafficLight === 'VERT'
                        ? 'text-[#059669]'
                        : cp.trafficLight === 'ORANGE'
                          ? 'text-[#D97706]'
                          : 'text-[#DC2626]'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {cp.trafficLight === 'VERT'
                      ? 'À jour'
                      : cp.trafficLight === 'ORANGE'
                        ? 'Vigilance'
                        : 'Retard > 2 sem.'}
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  Enseignant : {cp.teacherName} · {cp.emargeesCount} / {cp.totalPlannedSeason} séances émargées
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
