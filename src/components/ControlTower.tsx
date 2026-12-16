import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarPlus,
  CheckCircle2,
  FileDown,
  Lock,
  LogOut,
  Plus,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import {
  formatGnf,
  type BulletinPaie,
  type ClassSubjectProgress,
  type DjomyTransaction,
  type EcritureComptable,
  type ExpenseRecord,
  type LaureatExcellence,
  type ParentNotification,
  type ProgrammeSeance,
  type ReceiptRecord,
  type ReconciliationReport,
} from '../shared/domain';
import { downloadPayslipPdf, downloadReceiptPdf } from '../utils/pdf';

interface DashboardPayload {
  referenceDate: string;
  rhUnlocked: boolean;
  kpis: {
    totalExpectedFeesGnf: number;
    totalCollectedFeesGnf: number;
    recoveryRatePercent: number;
    confirmedDjomyCount: number;
    overTwoWeeksAlertCount: number;
    unmarkedSessionsCount: number;
  };
  reconciliation: ReconciliationReport;
  transactions: DjomyTransaction[];
  receipts: ReceiptRecord[];
  trafficLights: ClassSubjectProgress[];
  unmarkedSessions: ProgrammeSeance[];
  seances: ProgrammeSeance[];
  ecritures: EcritureComptable[];
  ledgerBalance: { totalDebit: number; totalCredit: number; isBalanced: boolean };
  expenses: ExpenseRecord[];
  notifications: ParentNotification[];
  laureats: LaureatExcellence[];
  teachers: Array<{ teacherId: string; teacherName: string; subjectLabel: string }>;
}

interface ControlTowerProps {
  directionInitialized: boolean;
  directionToken: string | null;
  onDirectionAuthenticated: (token: string) => void;
  onDirectionLogout: () => void;
  onDataMutated: () => void;
}

type TowerTab = 'finances' | 'ohada' | 'pedagogie' | 'rh' | 'notifications';

export const ControlTower: React.FC<ControlTowerProps> = ({
  directionInitialized,
  directionToken,
  onDirectionAuthenticated,
  onDirectionLogout,
  onDataMutated,
}) => {
  const [bootstrapPassword, setBootstrapPassword] = useState('');
  const [bootstrapTeacherCode, setBootstrapTeacherCode] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rhUnlockPassword, setRhUnlockPassword] = useState('');
  const [activeTab, setActiveTab] = useState<TowerTab>('finances');
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [bulletins, setBulletins] = useState<BulletinPaie[]>([]);
  const [journalFilter, setJournalFilter] = useState<'TOUS' | 'BQ' | 'PA' | 'AC'>('TOUS');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Forms state
  const [expenseForm, setExpenseForm] = useState({
    vendor: '',
    category: 'Fournitures pédagogiques',
    compteCharge: '605',
    description: '',
    amountGnf: '',
  });

  const [seanceForm, setSeanceForm] = useState({
    trimestre: 'T1',
    mois: 'Décembre',
    semaineNum: '12',
    jourDate: '2026-12-18',
    horaire: '10:15 - 12:15',
    classe: 'Terminale SM',
    matiere: 'Mathématiques',
    chapitre: '',
    objectif: '',
    teacherId: 'ENS-01',
  });

  const [notifForm, setNotifForm] = useState({
    title: '',
    message: '',
    targetScope: 'TOUS',
    targetValue: 'Tous les cycles',
    category: 'ADMINISTRATION',
  });

  const [teacherPassUpdate, setTeacherPassUpdate] = useState({
    teacherId: 'ENS-01',
    passcode: '',
  });

  const loadDashboard = async (token: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/control-tower/dashboard', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Session Direction expirée.');
        return;
      }
      setDashboard(data);

      if (data.rhUnlocked) {
        const rhRes = await fetch('/api/control-tower/rh/bulletins', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (rhRes.ok) {
          const rhData = await rhRes.json();
          setBulletins(rhData.bulletins ?? []);
        }
      }
    } catch {
      setErrorMsg('Impossible de charger la Tour de Contrôle.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (directionToken) {
      void loadDashboard(directionToken);
    }
  }, [directionToken]);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/auth/direction/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password: bootstrapPassword,
          teacherPasscode: bootstrapTeacherCode || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Échec de l’initialisation.');
        return;
      }
      setBootstrapPassword('');
      setBootstrapTeacherCode('');
      onDirectionAuthenticated(data.token);
      onDataMutated();
    } catch {
      setErrorMsg('Erreur serveur lors de l’initialisation.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/auth/direction/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Mot de passe incorrect.');
        return;
      }
      setLoginPassword('');
      onDirectionAuthenticated(data.token);
    } catch {
      setErrorMsg('Erreur réseau.');
    } finally {
      setLoading(false);
    }
  };

  const handleUnlockRh = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directionToken) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/control-tower/rh/unlock', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${directionToken}`,
        },
        body: JSON.stringify({ password: rhUnlockPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Mot de passe incorrect.');
        return;
      }
      setRhUnlockPassword('');
      onDirectionAuthenticated(data.token);
      setStatusMsg('Module confidentiel RH & Paie déverrouillé pour cette session.');
    } catch {
      setErrorMsg('Erreur lors du déverrouillage RH.');
    } finally {
      setLoading(false);
    }
  };

  const handleValidatePayslip = async (staffId: string) => {
    if (!directionToken) return;
    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/control-tower/rh/bulletins/${encodeURIComponent(staffId)}/validate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${directionToken}`,
        },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Impossible de valider le bulletin.');
        return;
      }
      setStatusMsg(
        `Bulletin ${data.bulletin.id} validé — Écritures OHADA (661/664/431/422) générées automatiquement.`,
      );
      await loadDashboard(directionToken);
    } catch {
      setErrorMsg('Erreur réseau.');
    } finally {
      setLoading(false);
    }
  };

  const handlePayPayslip = async (bulletinId: string) => {
    if (!directionToken) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/control-tower/rh/bulletins/${encodeURIComponent(bulletinId)}/pay`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${directionToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Impossible de régler le salaire.');
        return;
      }
      setStatusMsg(`Règlement salaire enregistré — Écriture banque OHADA (422/521) générée.`);
      await loadDashboard(directionToken);
    } catch {
      setErrorMsg('Erreur réseau.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directionToken) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/control-tower/expenses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${directionToken}`,
        },
        body: JSON.stringify({
          ...expenseForm,
          amountGnf: Number(expenseForm.amountGnf),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Erreur enregistrement dépense.');
        return;
      }
      setExpenseForm({
        vendor: '',
        category: 'Fournitures pédagogiques',
        compteCharge: '605',
        description: '',
        amountGnf: '',
      });
      setStatusMsg(`Dépense validée (${data.expense.id}) et écriture OHADA générée automatiquement.`);
      await loadDashboard(directionToken);
    } catch {
      setErrorMsg('Erreur réseau.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSeance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directionToken) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/control-tower/seances', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${directionToken}`,
        },
        body: JSON.stringify(seanceForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Erreur lors de la planification.');
        return;
      }
      setSeanceForm((p) => ({ ...p, chapitre: '', objectif: '' }));
      setStatusMsg(`Séance ${data.seance.id} ajoutée au programme officiel.`);
      await loadDashboard(directionToken);
    } catch {
      setErrorMsg('Erreur réseau.');
    } finally {
      setLoading(false);
    }
  };

  const handleClotureJour = async () => {
    if (!directionToken) return;
    setLoading(true);
    try {
      const res = await fetch('/api/control-tower/pedagogie/cloture-jour', {
        method: 'POST',
        headers: { Authorization: `Bearer ${directionToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Erreur clôture.');
        return;
      }
      setStatusMsg(
        `Clôture fin de journée effectuée : ${data.newlyMarkedCount} nouvelle(s) séance(s) marquée(s) non émargée(s).`,
      );
      await loadDashboard(directionToken);
    } catch {
      setErrorMsg('Erreur réseau.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directionToken) return;
    setLoading(true);
    try {
      const res = await fetch('/api/control-tower/notifications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${directionToken}`,
        },
        body: JSON.stringify(notifForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Erreur envoi campagne.');
        return;
      }
      setNotifForm((p) => ({ ...p, title: '', message: '' }));
      setStatusMsg(
        `Campagne envoyée à ${data.notification.recipientCount} destinataires (${data.notification.targetValue}).`,
      );
      await loadDashboard(directionToken);
      onDataMutated();
    } catch {
      setErrorMsg('Erreur réseau.');
    } finally {
      setLoading(false);
    }
  };

  const handleExportFec = async () => {
    if (!directionToken) return;
    const res = await fetch('/api/control-tower/fec', {
      headers: { Authorization: `Bearer ${directionToken}` },
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'FEC-OHADA-HorizonExcellence-2026.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleToggleLaureatConsent = async (id: string, current: boolean) => {
    if (!directionToken) return;
    const res = await fetch(`/api/control-tower/laureats/${encodeURIComponent(id)}/consent`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${directionToken}`,
      },
      body: JSON.stringify({ consentGranted: !current }),
    });
    if (res.ok) {
      await loadDashboard(directionToken);
      onDataMutated();
    }
  };

  const handleUpdateTeacherPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directionToken) return;
    const res = await fetch('/api/control-tower/teachers/access', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${directionToken}`,
      },
      body: JSON.stringify(teacherPassUpdate),
    });
    const data = await res.json();
    if (res.ok) {
      setTeacherPassUpdate((p) => ({ ...p, passcode: '' }));
      setStatusMsg(`Code d’accès mis à jour pour ${data.teacherId}.`);
    } else {
      setErrorMsg(data.error || 'Erreur mise à jour code.');
    }
  };

  // Unauthenticated view: First-run Bootstrap OR Standard Login
  if (!directionToken) {
    return (
      <div className="max-w-lg mx-auto rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <p className="text-xs font-medium text-slate-500">
            Tour de Contrôle Direction · Comptabilité OHADA · RH & Paie masqué
          </p>
          <h2 className="text-2xl font-bold text-slate-900">
            {directionInitialized
              ? 'Connexion Direction Générale'
              : 'Initialisation de l’accès Direction'}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            {directionInitialized
              ? 'Saisissez le mot de passe Direction pour accéder au recouvrement DJOMY, au journal OHADA/FEC, au suivi pédagogique et au module RH confidentiel.'
              : 'Première exécution : définissez le mot de passe Direction (et optionnellement un code initial pour les enseignants) afin de sécuriser l’espace d’administration.'}
          </p>
        </div>

        {!directionInitialized ? (
          <form onSubmit={handleBootstrap} className="space-y-4">
            <div>
              <label htmlFor="bootstrap-dir-pw" className="block text-xs font-medium text-slate-700 mb-1">
                Mot de passe Direction (min. 6 caractères)
              </label>
              <input
                id="bootstrap-dir-pw"
                type="password"
                required
                minLength={6}
                value={bootstrapPassword}
                onChange={(e) => setBootstrapPassword(e.target.value)}
                placeholder="Choisissez un mot de passe administrateur"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="bootstrap-teacher-pw" className="block text-xs font-medium text-slate-700 mb-1">
                Code d’accès initial Enseignants (optionnel, défaut = identique)
              </label>
              <input
                id="bootstrap-teacher-pw"
                type="password"
                minLength={4}
                value={bootstrapTeacherCode}
                onChange={(e) => setBootstrapTeacherCode(e.target.value)}
                placeholder="Code pour ENS-01, ENS-02, ENS-03"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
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
              {loading ? 'Création en cours...' : 'Activer l’accès Direction et ouvrir la Tour de Contrôle'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="dir-login-pw" className="block text-xs font-medium text-slate-700 mb-1">
                Mot de passe Direction
              </label>
              <input
                id="dir-login-pw"
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Saisissez le mot de passe Direction"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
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
              {loading ? 'Vérification...' : 'Ouvrir la Tour de Contrôle'}
            </button>
          </form>
        )}
      </div>
    );
  }

  if (!dashboard) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        Chargement de la Tour de Contrôle...
      </div>
    );
  }

  const filteredEcritures =
    journalFilter === 'TOUS'
      ? dashboard.ecritures
      : dashboard.ecritures.filter((e) => e.journalCode === journalFilter);

  return (
    <div className="space-y-6">
      {/* Header + Sub-nav */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Tour de Contrôle Direction · Exercice 2026–2027 · Date de référence : {dashboard.referenceDate}
            </p>
            <h2 className="text-2xl font-bold text-slate-900 mt-0.5">
              Pilotage Financier, OHADA/SYSCOHADA, Pédagogie & RH
            </h2>
          </div>
          <button
            type="button"
            onClick={onDirectionLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 self-start"
          >
            <LogOut className="w-3.5 h-3.5" />
            Verrouiller Direction
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-4" role="tablist">
          {(
            [
              { id: 'finances', label: 'Finances & DJOMY' },
              { id: 'ohada', label: 'Comptabilité OHADA & FEC' },
              { id: 'pedagogie', label: 'Suivi Pédagogique & Feux' },
              { id: 'rh', label: dashboard.rhUnlocked ? 'RH & Paie (Déverrouillé)' : 'RH & Paie (Masqué)' },
              { id: 'notifications', label: 'Notifications & Gouvernance' },
            ] as Array<{ id: TowerTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                activeTab === t.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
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

      {/* Top KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">Recouvrement scolarité</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {dashboard.kpis.recoveryRatePercent.toFixed(1)}%
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-600">
            {formatGnf(dashboard.kpis.totalCollectedFeesGnf)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">Réconciliation DJOMY ({dashboard.reconciliation.date})</p>
          <p
            className={`mt-1 text-xl font-bold flex items-center gap-1.5 ${
              dashboard.reconciliation.status === 'CONFORME' ? 'text-[#059669]' : 'text-[#DC2626]'
            }`}
          >
            <CheckCircle2 className="w-5 h-5" />
            {dashboard.reconciliation.status === 'CONFORME' ? 'Conforme' : 'Écart détecté'}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-600">
            Écart : {formatGnf(dashboard.reconciliation.discrepancyGnf)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">Alertes retard &gt; 2 semaines</p>
          <p
            className={`mt-1 text-2xl font-bold font-mono tabular-nums ${
              dashboard.kpis.overTwoWeeksAlertCount > 0 ? 'text-[#DC2626]' : 'text-[#059669]'
            }`}
          >
            {dashboard.kpis.overTwoWeeksAlertCount}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {dashboard.kpis.unmarkedSessionsCount} séance(s) non émargée(s)
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">Équilibre Grand Livre OHADA</p>
          <p className="mt-1 text-xl font-bold text-[#059669]">
            {dashboard.ledgerBalance.isBalanced ? 'Équilibré (D = C)' : 'À vérifier'}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-600">
            {formatGnf(dashboard.ledgerBalance.totalDebit)}
          </p>
        </div>
      </div>

      {/* TAB 1: FINANCES & DJOMY */}
      {activeTab === 'finances' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">
                  Réconciliation quotidienne DJOMY Africa vs Journal de caisse
                </h3>
                <span className="text-xs font-mono text-slate-500">{dashboard.reconciliation.date}</span>
              </div>
              <div className="grid grid-cols-3 gap-4 rounded-lg border border-slate-100 bg-slate-50 p-4 text-xs">
                <div>
                  <p className="text-slate-500">Confirmés DJOMY</p>
                  <p className="mt-1 font-mono tabular-nums text-sm font-bold text-slate-900">
                    {formatGnf(dashboard.reconciliation.djomyTotalGnf)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Journal Caisse/Banque (521)</p>
                  <p className="mt-1 font-mono tabular-nums text-sm font-bold text-slate-900">
                    {formatGnf(dashboard.reconciliation.cashJournalTotalGnf)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Statut recette</p>
                  <p className="mt-1 text-sm font-bold text-[#059669]">
                    {dashboard.reconciliation.status === 'CONFORME' ? '100% Réconcilié' : 'Écart à traiter'}
                  </p>
                </div>
              </div>

              <h4 className="text-sm font-semibold text-slate-900 pt-2">
                Reçus et Encaissements récents
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-slate-500">
                      <th className="pb-2">Reçu</th>
                      <th className="pb-2">Élève</th>
                      <th className="pb-2">Canal DJOMY</th>
                      <th className="pb-2 text-right">Montant</th>
                      <th className="pb-2 text-right">PDF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dashboard.receipts.map((rec) => (
                      <tr key={rec.receiptNumber} className="h-10">
                        <td className="font-mono font-medium text-slate-900">{rec.receiptNumber}</td>
                        <td className="text-slate-700">
                          {rec.studentName} <span className="text-slate-400">({rec.studentId})</span>
                        </td>
                        <td className="text-slate-600">{rec.channel}</td>
                        <td className="text-right font-mono tabular-nums font-semibold text-slate-900">
                          {formatGnf(rec.amountGnf)}
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() => downloadReceiptPdf(rec)}
                            className="text-[#1E3A8A] hover:underline font-medium"
                          >
                            PDF
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Validated Expenses form (RG-07) */}
          <div className="lg:col-span-5 space-y-6">
            <form onSubmit={handleCreateExpense} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">
                Enregistrer une dépense validée (génère OHADA)
              </h3>
              <div className="space-y-3">
                <div>
                  <label htmlFor="exp-vendor" className="block text-xs font-medium text-slate-700 mb-1">
                    Fournisseur
                  </label>
                  <input
                    id="exp-vendor"
                    type="text"
                    required
                    value={expenseForm.vendor}
                    onChange={(e) => setExpenseForm((p) => ({ ...p, vendor: e.target.value }))}
                    placeholder="Ex: Librairie Centrale Conakry"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="exp-compte" className="block text-xs font-medium text-slate-700 mb-1">
                      Compte OHADA
                    </label>
                    <select
                      id="exp-compte"
                      value={expenseForm.compteCharge}
                      onChange={(e) => setExpenseForm((p) => ({ ...p, compteCharge: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
                    >
                      <option value="605">605 · Fournitures</option>
                      <option value="624">624 · Entretien</option>
                      <option value="628">628 · Télécoms/Services</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="exp-amount" className="block text-xs font-medium text-slate-700 mb-1">
                      Montant (GNF)
                    </label>
                    <input
                      id="exp-amount"
                      type="number"
                      min={1000}
                      required
                      value={expenseForm.amountGnf}
                      onChange={(e) => setExpenseForm((p) => ({ ...p, amountGnf: e.target.value }))}
                      placeholder="450000"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="exp-desc" className="block text-xs font-medium text-slate-700 mb-1">
                    Justificatif / Objet
                  </label>
                  <input
                    id="exp-desc"
                    type="text"
                    required
                    value={expenseForm.description}
                    onChange={(e) => setExpenseForm((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Ex: Impression des carnets de correspondance"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white hover:bg-slate-800"
              >
                <Plus className="w-4 h-4" />
                Valider la dépense & Imputer en comptabilité
              </button>
            </form>

            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
              <h4 className="text-sm font-bold text-slate-900">Dernières dépenses validées</h4>
              <div className="divide-y divide-slate-100 text-xs">
                {dashboard.expenses.map((exp) => (
                  <div key={exp.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">{exp.vendor}</p>
                      <p className="text-slate-500">
                        {exp.compteCharge} · {exp.description}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums font-bold text-slate-900 shrink-0">
                      {formatGnf(exp.amountGnf)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: OHADA / SYSCOHADA & EXPORT FEC (AM-02 & RG-07) */}
      {activeTab === 'ohada' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Journal courant OHADA / SYSCOHADA & Export FEC
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Règle RG-07 appliquée : toute écriture provient d’un évènement métier validé (DJOMY, Paie,
                Dépense) ; aucune écriture libre n’est saisie à la main.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {(['TOUS', 'BQ', 'PA', 'AC'] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setJournalFilter(code)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                      journalFilter === code
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {code === 'TOUS' ? 'Tous journaux' : code}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void handleExportFec()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-medium text-white hover:bg-[#172E6E] whitespace-nowrap"
              >
                <FileDown className="w-4 h-4" />
                Exporter FEC (.txt)
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th className="pb-2 font-medium">N° Écriture</th>
                  <th className="pb-2 font-medium">Journal</th>
                  <th className="pb-2 font-medium">Date</th>
                  <th className="pb-2 font-medium">Compte</th>
                  <th className="pb-2 font-medium">Évènement source (RG-07)</th>
                  <th className="pb-2 font-medium">Libellé</th>
                  <th className="pb-2 font-medium text-right">Débit</th>
                  <th className="pb-2 font-medium text-right">Crédit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEcritures.map((ec) => (
                  <tr key={ec.id} className="h-10 hover:bg-slate-50/60">
                    <td className="py-2 font-mono text-slate-800">{ec.ecritureNum}</td>
                    <td className="py-2 font-mono text-slate-600">{ec.journalCode}</td>
                    <td className="py-2 font-mono tabular-nums text-slate-600">{ec.date}</td>
                    <td className="py-2 font-mono font-semibold text-[#1E3A8A]">{ec.compteNum}</td>
                    <td className="py-2 text-slate-600">{ec.sourceEventType}</td>
                    <td className="py-2 text-slate-800 max-w-xs truncate">{ec.libelle}</td>
                    <td className="py-2 text-right font-mono tabular-nums text-slate-900">
                      {ec.debit > 0 ? formatGnf(ec.debit) : '—'}
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums text-slate-900">
                      {ec.credit > 0 ? formatGnf(ec.credit) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: SUIVI PÉDAGOGIQUE PAR ÉMARGEMENT & FEUX TRICOLORES (AM-03) */}
      {activeTab === 'pedagogie' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Feux tricolores & Alertes au-delà de 2 semaines de retard
                </h3>
                <p className="text-xs text-slate-600">
                  Calculés exclusivement à partir des séances planifiées vs séances émargées par les
                  enseignants.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleClotureJour()}
                disabled={loading}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 shrink-0"
              >
                Exécuter clôture fin de journée
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {dashboard.trafficLights.map((tl) => (
                <div
                  key={`${tl.classe}-${tl.matiere}`}
                  className="rounded-xl border border-slate-200 p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{tl.classe}</p>
                      <p className="text-xs text-slate-600">
                        {tl.matiere} · {tl.teacherName}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-bold shrink-0 ${
                        tl.trafficLight === 'VERT'
                          ? 'text-[#059669]'
                          : tl.trafficLight === 'ORANGE'
                            ? 'text-[#D97706]'
                            : 'text-[#DC2626]'
                      }`}
                    >
                      {tl.trafficLight === 'ROUGE' ? (
                        <AlertTriangle className="w-4 h-4" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4" />
                      )}
                      {tl.trafficLight === 'VERT'
                        ? 'VERT · À jour'
                        : tl.trafficLight === 'ORANGE'
                          ? 'ORANGE · 1–2 sem.'
                          : 'ROUGE · Alerte > 2 sem.'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-100">
                    <div>
                      <span className="text-slate-500">Émargées / Prévues</span>
                      <p className="font-mono tabular-nums font-semibold text-slate-900">
                        {tl.emargeesCount} / {tl.plannedUpToDate}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-500">Retard estimé</span>
                      <p className="font-mono tabular-nums font-semibold text-slate-900">
                        {tl.delayWeeks} sem.
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Unmarked sessions list (CA-05) */}
            <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">
                Séances non émargées & Motifs de report ({dashboard.unmarkedSessions.length})
              </h3>
              <div className="divide-y divide-slate-100 text-xs">
                {dashboard.unmarkedSessions.map((s) => (
                  <div key={s.id} className="py-3 flex items-start justify-between gap-4">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {s.classe} · {s.matiere} — {s.chapitre}
                      </p>
                      <p className="text-slate-500 mt-0.5">
                        {s.jourDate} ({s.horaire}) · {s.teacherName}
                      </p>
                      <p className="text-amber-700 mt-1">
                        Motif : {s.postponeReason || 'Aucun motif saisi à la clôture'}
                      </p>
                    </div>
                    <span className="font-mono text-[#DC2626] font-semibold shrink-0">NON ÉMARGÉE</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Plan new session */}
            <form
              onSubmit={handleCreateSeance}
              className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4"
            >
              <div className="flex items-center gap-2">
                <CalendarPlus className="w-4 h-4 text-[#1E3A8A]" />
                <h3 className="text-base font-bold text-slate-900">
                  Planifier une séance au programme annuel
                </h3>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label htmlFor="sea-classe" className="block font-medium text-slate-700 mb-1">
                    Classe
                  </label>
                  <input
                    id="sea-classe"
                    type="text"
                    required
                    value={seanceForm.classe}
                    onChange={(e) => setSeanceForm((p) => ({ ...p, classe: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="sea-matiere" className="block font-medium text-slate-700 mb-1">
                    Matière
                  </label>
                  <input
                    id="sea-matiere"
                    type="text"
                    required
                    value={seanceForm.matiere}
                    onChange={(e) => setSeanceForm((p) => ({ ...p, matiere: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="sea-date" className="block font-medium text-slate-700 mb-1">
                    Date séance
                  </label>
                  <input
                    id="sea-date"
                    type="date"
                    required
                    value={seanceForm.jourDate}
                    onChange={(e) => setSeanceForm((p) => ({ ...p, jourDate: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="sea-teacher" className="block font-medium text-slate-700 mb-1">
                    Enseignant
                  </label>
                  <select
                    id="sea-teacher"
                    value={seanceForm.teacherId}
                    onChange={(e) => setSeanceForm((p) => ({ ...p, teacherId: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  >
                    {dashboard.teachers.map((t) => (
                      <option key={t.teacherId} value={t.teacherId}>
                        {t.teacherName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="sea-chapitre" className="block text-xs font-medium text-slate-700 mb-1">
                  Chapitre du programme
                </label>
                <input
                  id="sea-chapitre"
                  type="text"
                  required
                  value={seanceForm.chapitre}
                  onChange={(e) => setSeanceForm((p) => ({ ...p, chapitre: e.target.value }))}
                  placeholder="Ex: Équations différentielles linéaires"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#172E6E]"
              >
                Ajouter au programme officiel
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 4: CONFIDENTIAL RH & PAIE MODULE (MASQUÉ PAR DÉFAUT — AM-02) */}
      {activeTab === 'rh' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
          {!dashboard.rhUnlocked ? (
            <form onSubmit={handleUnlockRh} className="max-w-md mx-auto py-8 space-y-4 text-center">
              <div className="w-12 h-12 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center mx-auto">
                <Lock className="w-5 h-5 text-slate-700" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                Module RH & Bulletins de Paie masqué
              </h3>
              <p className="text-sm text-slate-600">
                Par confidentialité (RF-07 / AM-02), les rémunérations, variables pédagogiques et bulletins
                de paie OHADA nécessitent une confirmation du mot de passe Direction.
              </p>
              <div className="text-left">
                <label htmlFor="rh-unlock-pw" className="block text-xs font-medium text-slate-700 mb-1">
                  Confirmer le mot de passe Direction
                </label>
                <input
                  id="rh-unlock-pw"
                  type="password"
                  required
                  value={rhUnlockPassword}
                  onChange={(e) => setRhUnlockPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
              >
                <Unlock className="w-4 h-4" />
                Déverrouiller RH & Paie
              </button>
            </form>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Bulletins de Paie — Décembre 2026 (Variables issues de l’émargement)
                  </h3>
                  <p className="text-xs text-slate-600">
                    La validation génère automatiquement les écritures SYSCOHADA (661, 664, 422, 431, 521).
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669]">
                  <ShieldCheck className="w-4 h-4" />
                  Accès RH déverrouillé
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-slate-500">
                      <th className="pb-2 font-medium">Collaborateur</th>
                      <th className="pb-2 font-medium text-right">Base + Primes</th>
                      <th className="pb-2 font-medium text-right">Variables (Émarg.)</th>
                      <th className="pb-2 font-medium text-right">Retenues</th>
                      <th className="pb-2 font-medium text-right">CNSS Sal.</th>
                      <th className="pb-2 font-medium text-right">Net à Payer</th>
                      <th className="pb-2 font-medium pl-4">Statut</th>
                      <th className="pb-2 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bulletins.map((b) => (
                      <tr key={b.id} className="h-12">
                        <td className="py-2 pr-3">
                          <div className="font-semibold text-slate-900">{b.staffName}</div>
                          <div className="text-slate-500">{b.roleTitle}</div>
                        </td>
                        <td className="py-2 text-right font-mono tabular-nums text-slate-800">
                          {formatGnf(b.baseSalaryGnf + b.primesGnf)}
                        </td>
                        <td className="py-2 text-right font-mono tabular-nums text-[#059669]">
                          +{formatGnf(b.variablesPedagogiquesGnf)} ({b.emargedSessionsCount}s)
                        </td>
                        <td className="py-2 text-right font-mono tabular-nums text-[#DC2626]">
                          -{formatGnf(b.retenuesGnf)} ({b.unmarkedSessionsCount} abs)
                        </td>
                        <td className="py-2 text-right font-mono tabular-nums text-slate-600">
                          {formatGnf(b.employeeSocialGnf)}
                        </td>
                        <td className="py-2 text-right font-mono tabular-nums font-bold text-slate-900">
                          {formatGnf(b.netPayableGnf)}
                        </td>
                        <td className="py-2 pl-4 font-semibold">
                          <span
                            className={
                              b.status === 'PAYE'
                                ? 'text-[#059669]'
                                : b.status === 'VALIDE'
                                  ? 'text-[#1E3A8A]'
                                  : 'text-[#D97706]'
                            }
                          >
                            {b.status}
                          </span>
                        </td>
                        <td className="py-2 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {b.status === 'BROUILLON' && (
                              <button
                                type="button"
                                disabled={loading}
                                onClick={() => void handleValidatePayslip(b.staffId)}
                                className="rounded-md bg-[#1E3A8A] px-2.5 py-1 text-white font-medium hover:bg-[#172E6E]"
                              >
                                Valider (OHADA)
                              </button>
                            )}
                            {b.status === 'VALIDE' && (
                              <button
                                type="button"
                                disabled={loading}
                                onClick={() => void handlePayPayslip(b.id)}
                                className="rounded-md bg-[#059669] px-2.5 py-1 text-white font-medium hover:bg-emerald-700"
                              >
                                Régler (521)
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => downloadPayslipPdf(b)}
                              className="rounded-md border border-slate-300 px-2.5 py-1 text-slate-700 font-medium hover:bg-slate-50"
                            >
                              PDF
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: NOTIFICATIONS DE MASSE, CONSENTEMENTS & RÉFÉRENTIEL v1.1 */}
      {activeTab === 'notifications' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSendNotification}
            className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#1E3A8A]" />
              <h3 className="text-base font-bold text-slate-900">
                Diffusion de notifications de masse (PWA & Portail)
              </h3>
            </div>
            <div className="space-y-3">
              <div>
                <label htmlFor="notif-title" className="block text-xs font-medium text-slate-700 mb-1">
                  Titre de l’annonce
                </label>
                <input
                  id="notif-title"
                  type="text"
                  required
                  value={notifForm.title}
                  onChange={(e) => setNotifForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Ex: Réunion parents-professeurs Samedi"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="notif-scope" className="block text-xs font-medium text-slate-700 mb-1">
                    Ciblage
                  </label>
                  <select
                    id="notif-scope"
                    value={notifForm.targetScope}
                    onChange={(e) => setNotifForm((p) => ({ ...p, targetScope: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="TOUS">Tous les parents</option>
                    <option value="IMPAYES">Comptes avec impayés</option>
                    <option value="CYCLE">Par cycle</option>
                    <option value="CLASSE">Par classe</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="notif-cat" className="block text-xs font-medium text-slate-700 mb-1">
                    Catégorie
                  </label>
                  <select
                    id="notif-cat"
                    value={notifForm.category}
                    onChange={(e) => setNotifForm((p) => ({ ...p, category: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="ADMINISTRATION">Administration</option>
                    <option value="FINANCE">Finance / DJOMY</option>
                    <option value="PEDAGOGIE">Pédagogie</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="notif-msg" className="block text-xs font-medium text-slate-700 mb-1">
                  Message
                </label>
                <textarea
                  id="notif-msg"
                  rows={3}
                  required
                  value={notifForm.message}
                  onChange={(e) => setNotifForm((p) => ({ ...p, message: e.target.value }))}
                  placeholder="Texte diffusé sur l’application PWA et l’Espace Parents..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#172E6E]"
            >
              Diffuser la notification
            </button>
          </form>

          <div className="lg:col-span-7 space-y-6">
            {/* Consent management & Teacher credentials */}
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">
                Consentements Livre d’Excellence & Accès Enseignants
              </h3>
              <div className="divide-y divide-slate-100 text-xs">
                {dashboard.laureats.map((l) => (
                  <div key={l.id} className="py-2 flex items-center justify-between gap-3">
                    <div>
                      <span className="font-semibold text-slate-900">{l.fullName}</span>{' '}
                      <span className="text-slate-500">({l.cohortYear} · {l.examOrClass})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleToggleLaureatConsent(l.id, l.consentGranted)}
                      className={`rounded-md border px-2.5 py-1 font-medium ${
                        l.consentGranted
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-slate-300 bg-slate-50 text-slate-700'
                      }`}
                    >
                      {l.consentGranted ? 'Publié (Masquer)' : 'Anonymisé (Publier)'}
                    </button>
                  </div>
                ))}
              </div>

              <form onSubmit={handleUpdateTeacherPasscode} className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-2">
                <select
                  aria-label="Choisir enseignant"
                  value={teacherPassUpdate.teacherId}
                  onChange={(e) => setTeacherPassUpdate((p) => ({ ...p, teacherId: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                >
                  {dashboard.teachers.map((t) => (
                    <option key={t.teacherId} value={t.teacherId}>
                      {t.teacherId} · {t.teacherName}
                    </option>
                  ))}
                </select>
                <input
                  type="password"
                  required
                  minLength={4}
                  value={teacherPassUpdate.passcode}
                  onChange={(e) => setTeacherPassUpdate((p) => ({ ...p, passcode: e.target.value }))}
                  placeholder="Nouveau code d’accès enseignant"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                >
                  Définir code
                </button>
              </form>
            </div>

            {/* Governance AM-04 reference */}
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3 text-xs text-slate-600">
              <h4 className="text-sm font-bold text-slate-900">
                Référentiel Cahier des charges v1.1 & Lots v2.0 (AM-04)
              </h4>
              <p>
                <strong>Phase 0 :</strong> Souscription du compte marchand DJOMY Africa et vérification des
                canaux Orange Money / MTN MoMo / Cartes.
              </p>
              <p>
                <strong>Lots intégrés :</strong> Intégration DJOMY Africa (3–4 sem.), Suivi pédagogique par
                émargement (3–4 sem.), Paie & écritures OHADA automatiques (2–3 sem.).
              </p>
              <p>
                <strong>Glossaire v1.1 :</strong> <em>Émargement</em> (validation horodatée et immuable par
                séance), <em>Bulletin de paie</em> (salaire + variables issues de l’émargement),{' '}
                <em>Export FEC</em> (Fichier des Écritures Comptables SYSCOHADA à 18 colonnes).
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
