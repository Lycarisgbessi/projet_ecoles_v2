import React, { useEffect, useState } from 'react';
import { Camera, CheckCircle2, Clock, Lock, LogOut } from 'lucide-react';
import type { ProgrammeSeance } from '../shared/domain';

interface TeacherOption {
  teacherId: string;
  teacherName: string;
  subjectLabel: string;
}

interface TeacherEmargementPortalProps {
  directionToken: string | null;
  teachers: TeacherOption[];
  directionInitialized: boolean;
  onRequestDirectionSetup: () => void;
}

export const TeacherEmargementPortal: React.FC<TeacherEmargementPortalProps> = ({
  directionToken,
  teachers,
  directionInitialized,
  onRequestDirectionSetup,
}) => {
  const [teacherToken, setTeacherToken] = useState<string | null>(null);
  const [teacherName, setTeacherName] = useState<string>('');
  const [selectedTeacherId, setSelectedTeacherId] = useState(teachers[0]?.teacherId || 'ENS-01');
  const [passcode, setPasscode] = useState('');
  const [seances, setSeances] = useState<ProgrammeSeance[]>([]);
  const [referenceDate, setReferenceDate] = useState('2026-12-17');
  const [proofPhotos, setProofPhotos] = useState<Record<string, string>>({});
  const [reportTargetId, setReportTargetId] = useState<string | null>(null);
  const [postponeReason, setPostponeReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const activeToken = teacherToken ?? directionToken;

  const fetchSeances = async (token: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/pedagogie/seances', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Impossible de charger les séances.');
        return;
      }
      setSeances(data.seances ?? []);
      if (data.referenceDate) setReferenceDate(data.referenceDate);
    } catch {
      setErrorMsg('Erreur réseau.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeToken) {
      void fetchSeances(activeToken);
    }
  }, [activeToken]);

  const handleTeacherLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/auth/teacher/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teacherId: selectedTeacherId,
          passcode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Identifiant ou code incorrect.');
        return;
      }
      setTeacherToken(data.token);
      setTeacherName(data.displayName);
      setPasscode('');
    } catch {
      setErrorMsg('Connexion impossible.');
    } finally {
      setLoading(false);
    }
  };

  const handlePhotoUpload = (seanceId: string, file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProofPhotos((prev) => ({ ...prev, [seanceId]: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleEmarger = async (seanceId: string) => {
    if (!activeToken) return;
    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/pedagogie/seances/${encodeURIComponent(seanceId)}/emarger`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${activeToken}`,
        },
        body: JSON.stringify({
          proofPhotoDataUrl: proofPhotos[seanceId] || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Échec de l’émargement.');
        return;
      }
      setSeances((prev) => prev.map((s) => (s.id === seanceId ? data.seance : s)));
      setStatusMsg(
        `Séance émargée (${data.seance.emargement?.immutableHash}). Validation horodatée et non modifiable enregistrée.`,
      );
    } catch {
      setErrorMsg('Erreur lors de l’émargement.');
    } finally {
      setLoading(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeToken || !reportTargetId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/pedagogie/seances/${encodeURIComponent(reportTargetId)}/reporter`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${activeToken}`,
        },
        body: JSON.stringify({ postponeReason }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Impossible d’enregistrer le motif.');
        return;
      }
      setSeances((prev) => prev.map((s) => (s.id === reportTargetId ? data.seance : s)));
      setReportTargetId(null);
      setPostponeReason('');
      setStatusMsg('Motif de report enregistré pour la Direction.');
    } catch {
      setErrorMsg('Erreur réseau.');
    } finally {
      setLoading(false);
    }
  };

  if (!activeToken) {
    return (
      <div className="max-w-lg mx-auto rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <p className="text-xs font-medium text-slate-500">Suivi pédagogique par émargement (AM-03)</p>
          <h2 className="text-2xl font-bold text-slate-900">Interface Enseignant — Émargement</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Consultez le programme officiel planifié par la Direction et émargement vos séances en un clic.
          </p>
        </div>

        {!directionInitialized ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-3 text-sm text-amber-900">
            <p>
              L’accès Direction et les codes enseignants initiaux doivent être initialisés une première fois
              dans la Tour de Contrôle.
            </p>
            <button
              type="button"
              onClick={onRequestDirectionSetup}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              Initialiser l’accès Direction & Enseignants
            </button>
          </div>
        ) : (
          <form onSubmit={handleTeacherLogin} className="space-y-4">
            <div>
              <label htmlFor="teacher-select" className="block text-xs font-medium text-slate-700 mb-1">
                Enseignant
              </label>
              <select
                id="teacher-select"
                value={selectedTeacherId}
                onChange={(e) => setSelectedTeacherId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
              >
                {teachers.map((t) => (
                  <option key={t.teacherId} value={t.teacherId}>
                    {t.teacherName} ({t.subjectLabel})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="teacher-passcode" className="block text-xs font-medium text-slate-700 mb-1">
                Code d’accès Enseignant
              </label>
              <input
                id="teacher-passcode"
                type="password"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Saisissez votre code personnel"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>

            {errorMsg && (
              <p role="alert" className="text-sm text-[#DC2626]">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#172E6E] disabled:opacity-50"
            >
              {loading ? 'Connexion...' : 'Accéder à mes séances à émarger'}
            </button>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Programme annuel décomposé à la séance · Date de référence : {referenceDate}
          </p>
          <h2 className="text-xl font-bold text-slate-900 mt-0.5">
            Feuille d’émargement — {teacherName || 'Vue globale Direction'}
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            CA-05 : Émargement en un clic (horodaté, nominatif, non modifiable) avec preuve photo facultative
            du cahier de textes.
          </p>
        </div>
        {teacherToken && (
          <button
            type="button"
            onClick={() => {
              setTeacherToken(null);
              setSeances([]);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            Quitter vue enseignant
          </button>
        )}
      </div>

      {statusMsg && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
                <th className="py-3 px-4 font-medium">Calendrier</th>
                <th className="py-3 px-4 font-medium">Classe & Matière</th>
                <th className="py-3 px-4 font-medium">Chapitre officiel</th>
                <th className="py-3 px-4 font-medium">Statut</th>
                <th className="py-3 px-4 font-medium text-right">Action Émargement</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {seances.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/60">
                  <td className="py-3 px-4 align-top font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                    <div>{s.jourDate}</div>
                    <div className="text-slate-500">
                      {s.horaire} · S{s.semaineNum} ({s.trimestre})
                    </div>
                  </td>
                  <td className="py-3 px-4 align-top">
                    <div className="font-semibold text-slate-900">{s.classe}</div>
                    <div className="text-xs text-slate-600">{s.matiere} · {s.teacherName}</div>
                  </td>
                  <td className="py-3 px-4 align-top">
                    <div className="font-medium text-slate-900">{s.chapitre}</div>
                    <div className="text-xs text-slate-500">{s.objectif}</div>
                    {s.postponeReason && (
                      <div className="mt-1 text-xs text-amber-700">
                        Motif report : {s.postponeReason}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 align-top whitespace-nowrap">
                    {s.status === 'EMARGEE' && s.emargement ? (
                      <div className="space-y-1">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669]">
                          <Lock className="w-3.5 h-3.5" />
                          Émargée (immuable)
                        </span>
                        <div className="text-[11px] font-mono text-slate-500">
                          {s.emargement.immutableHash} · {s.emargement.signedAt.slice(0, 16).replace('T', ' ')}
                        </div>
                      </div>
                    ) : s.status === 'NON_EMARGEE' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626]">
                        <Clock className="w-3.5 h-3.5" />
                        Non émargée
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#D97706]">
                        <Clock className="w-3.5 h-3.5" />
                        À émarger
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 align-top text-right">
                    {s.status === 'EMARGEE' ? (
                      <span className="text-xs text-slate-400">Verrouillée</span>
                    ) : (
                      <div className="flex flex-col items-end gap-2">
                        <div className="flex items-center gap-2">
                          <label className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer">
                            <Camera className="w-3.5 h-3.5" />
                            <span>{proofPhotos[s.id] ? 'Photo jointe' : 'Photo cahier'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={(e) => handlePhotoUpload(s.id, e.target.files?.[0])}
                            />
                          </label>
                          <button
                            type="button"
                            disabled={loading}
                            onClick={() => void handleEmarger(s.id)}
                            className="inline-flex items-center gap-1.5 rounded-md bg-[#059669] px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Émarger la séance
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setReportTargetId(s.id);
                            setPostponeReason(s.postponeReason ?? '');
                          }}
                          className="text-xs text-slate-500 hover:text-slate-800 hover:underline"
                        >
                          Déclarer un motif de report
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {reportTargetId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
        >
          <form
            onSubmit={handleReportSubmit}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xl"
          >
            <h3 id="report-modal-title" className="text-base font-bold text-slate-900">
              Motif de report de la séance
            </h3>
            <div>
              <label htmlFor="postpone-reason" className="block text-xs font-medium text-slate-700 mb-1">
                Motif transmis à la Direction
              </label>
              <textarea
                id="postpone-reason"
                required
                minLength={4}
                rows={3}
                value={postponeReason}
                onChange={(e) => setPostponeReason(e.target.value)}
                placeholder="Ex: Réunion pédagogique d'urgence ou examen blanc..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTargetId(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={loading}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                Enregistrer le motif
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
