import React, { useCallback, useEffect, useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import type { LaureatExcellence, OfficialFeeItem, ResultatExamen } from './shared/domain';
import { AssistantPanel } from './components/AssistantPanel';
import { ControlTower } from './components/ControlTower';
import { DjomyPaymentPortal } from './components/DjomyPaymentPortal';
import { LivreExcellenceSection } from './components/LivreExcellenceSection';
import { ParentPortal } from './components/ParentPortal';
import { TeacherEmargementPortal } from './components/TeacherEmargementPortal';
import { VitrineSection } from './components/VitrineSection';
import { OfflineIndicator, PWAInstallButton } from './utils/pwa';

type MainView = 'vitrine' | 'excellence' | 'paiement' | 'parents' | 'administration';
type AdminSubView = 'direction' | 'enseignant';

interface PublicOverviewPayload {
  school: {
    name: string;
    city: string;
    foundedYear: number;
    phone: string;
    email: string;
    hours: string;
    directorName: string;
  };
  examResults: ResultatExamen[];
  laureats: LaureatExcellence[];
  officialFees: OfficialFeeItem[];
}

interface AuthStatusPayload {
  directionInitialized: boolean;
  usesEnvPasscode: boolean;
  teachers: Array<{ teacherId: string; teacherName: string; subjectLabel: string }>;
}

export default function App() {
  const [activeView, setActiveView] = useState<MainView>('vitrine');
  const [adminSubView, setAdminSubView] = useState<AdminSubView>('direction');
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [paymentStudentId, setPaymentStudentId] = useState<string | undefined>(undefined);
  const [overview, setOverview] = useState<PublicOverviewPayload | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatusPayload>({
    directionInitialized: false,
    usesEnvPasscode: false,
    teachers: [],
  });
  const [directionToken, setDirectionToken] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadInitialData = useCallback(async () => {
    try {
      const [overviewRes, authRes] = await Promise.all([
        fetch('/api/public/overview'),
        fetch('/api/auth/status'),
      ]);
      if (!overviewRes.ok) {
        throw new Error('Impossible de charger les données publiques.');
      }
      const overviewData = (await overviewRes.json()) as PublicOverviewPayload;
      setOverview(overviewData);

      if (authRes.ok) {
        const authData = (await authRes.json()) as AuthStatusPayload;
        setAuthStatus(authData);
      }
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Erreur de chargement.');
    }
  }, []);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  const handleNavigateToPayment = (studentId?: string) => {
    if (studentId) setPaymentStudentId(studentId);
    setActiveView('paiement');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {/* Strict 3-Zone Top Bar Contract: Brand wordmark — 5 nav links — 1 primary CTA */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-4 md:gap-8">
          <a
            href="#accueil"
            onClick={(e) => {
              e.preventDefault();
              setActiveView('vitrine');
            }}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display"
          >
            Horizon Excellence
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600" aria-label="Navigation principale">
            {(
              [
                { id: 'vitrine', label: 'Vitrine' },
                { id: 'excellence', label: 'Excellence' },
                { id: 'paiement', label: 'Paiement DJOMY' },
                { id: 'parents', label: 'Espace Parents' },
                { id: 'administration', label: 'Tour de Contrôle' },
              ] as Array<{ id: MainView; label: string }>
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeView === item.id
                    ? 'border-[#1E3A8A] text-slate-900 font-semibold'
                    : 'border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setAssistantOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#172E6E] transition-colors whitespace-nowrap shrink-0"
            >
              <MessageSquareText className="w-3.5 h-3.5" />
              Assistant IA
            </button>
          </div>
        </div>

        {/* Mobile navigation row */}
        <nav
          className="md:hidden border-t border-slate-100 px-3 py-1.5 flex items-center justify-between gap-1 text-[11px] font-medium text-slate-600"
          aria-label="Navigation mobile"
        >
          {(
            [
              { id: 'vitrine', label: 'Vitrine' },
              { id: 'excellence', label: 'Excellence' },
              { id: 'paiement', label: 'Paiement' },
              { id: 'parents', label: 'Parents' },
              { id: 'administration', label: 'Contrôle' },
            ] as Array<{ id: MainView; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className={`px-2 py-1 rounded-md whitespace-nowrap shrink-0 ${
                activeView === item.id ? 'bg-slate-900 text-white' : 'text-slate-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {loadError && (
          <div role="alert" className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {loadError}
          </div>
        )}

        {activeView === 'vitrine' && overview && (
          <VitrineSection
            school={overview.school}
            examResults={overview.examResults}
            officialFees={overview.officialFees}
            onNavigate={(tab) => {
              if (tab === 'paiement') handleNavigateToPayment();
              else setActiveView(tab);
            }}
            onOpenAssistant={() => setAssistantOpen(true)}
          />
        )}

        {activeView === 'excellence' && overview && (
          <LivreExcellenceSection laureats={overview.laureats} />
        )}

        {activeView === 'paiement' && (
          <DjomyPaymentPortal initialStudentId={paymentStudentId} />
        )}

        {activeView === 'parents' && (
          <ParentPortal
            onPayWithDjomy={(id) => handleNavigateToPayment(id)}
            onConsentUpdated={() => void loadInitialData()}
          />
        )}

        {activeView === 'administration' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  Administration & Suivi Pédagogique
                </h1>
                <p className="text-sm text-slate-600">
                  Basculez entre la Tour de Contrôle Direction (OHADA / RH / Recouvrement) et
                  l’interface d’Émargement Enseignant.
                </p>
              </div>
              <div className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 self-start">
                <button
                  type="button"
                  onClick={() => setAdminSubView('direction')}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    adminSubView === 'direction'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Tour de Contrôle Direction
                </button>
                <button
                  type="button"
                  onClick={() => setAdminSubView('enseignant')}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    adminSubView === 'enseignant'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Émargement Enseignant
                </button>
              </div>
            </div>

            {adminSubView === 'direction' ? (
              <ControlTower
                directionInitialized={authStatus.directionInitialized}
                directionToken={directionToken}
                onDirectionAuthenticated={(tok) => setDirectionToken(tok)}
                onDirectionLogout={() => setDirectionToken(null)}
                onDataMutated={() => void loadInitialData()}
              />
            ) : (
              <TeacherEmargementPortal
                directionToken={directionToken}
                teachers={authStatus.teachers}
                directionInitialized={authStatus.directionInitialized}
                onRequestDirectionSetup={() => setAdminSubView('direction')}
              />
            )}
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-slate-800">Groupe Scolaire Horizon Excellence</span>
            <span aria-hidden="true">·</span>
            <span>Paiements certifiés DJOMY Africa</span>
            <span aria-hidden="true">·</span>
            <span>Comptabilité SYSCOHADA / Export FEC</span>
          </div>
          <div className="flex items-center gap-4">
            <PWAInstallButton variant="compact" />
            <span>© 2026 Horizon Excellence</span>
          </div>
        </div>
      </footer>

      <AssistantPanel isOpen={assistantOpen} onClose={() => setAssistantOpen(false)} />
      <OfflineIndicator />
    </div>
  );
}
