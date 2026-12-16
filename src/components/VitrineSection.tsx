import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Mail, MapPin, Phone, Send } from 'lucide-react';
import { formatGnf, type CycleScolaire, type OfficialFeeItem, type ResultatExamen } from '../shared/domain';
import { PWAInstallButton } from '../utils/pwa';

interface VitrineSectionProps {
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
  officialFees: OfficialFeeItem[];
  onNavigate: (tab: 'excellence' | 'paiement' | 'parents') => void;
  onOpenAssistant: () => void;
}

const CYCLES: Array<{
  cycle: CycleScolaire;
  ages: string;
  horaires: string;
  summary: string;
  disciplines: string[];
}> = [
  {
    cycle: 'Maternelle',
    ages: '3 à 5 ans · Petite, Moyenne et Grande Section',
    horaires: '08h00 – 13h30',
    summary: 'Éveil bilingue, psychomotricité, découverte sensorielle des nombres et socialisation sereine.',
    disciplines: ['Langage & Éveil français', 'Éveil mathématique', 'Ateliers artistiques & motricité', 'Initiation anglais ludique'],
  },
  {
    cycle: 'Primaire',
    ages: '6 à 11 ans · CP1 au CM2',
    horaires: '07h45 – 14h00',
    summary: 'Maîtrise des fondamentaux écrits et logiques avec préparation méthodique au CEPE.',
    disciplines: ['Français & Lecture structurée', 'Calcul & Résolution de problèmes', 'Sciences d’observation', 'Anglais & Éducation civique'],
  },
  {
    cycle: 'Collège',
    ages: '11 à 15 ans · 6ème à 3ème',
    horaires: '07h45 – 16h00',
    summary: 'Rigueur analytique, travaux pratiques en laboratoire et entraînement intensif au BEPC.',
    disciplines: ['Mathématiques & Géométrie', 'Sciences Physiques & SVT', 'Français & Expression écrite', 'Histoire-Géographie & Anglais'],
  },
  {
    cycle: 'Lycée',
    ages: '15 à 18 ans · Seconde, 1ère, Terminales SM / SE / SS',
    horaires: '07h45 – 17h00',
    summary: 'Filières d’excellence scientifique et économique, encadrement individualisé vers le Baccalauréat.',
    disciplines: ['Analyse, Complexes & Probabilités', 'Physique-Chimie expérimentale', 'Philosophie & Dissertation', 'Économie, Gestion & Anglais'],
  },
];

export const VitrineSection: React.FC<VitrineSectionProps> = ({
  school,
  examResults,
  officialFees,
  onNavigate,
  onOpenAssistant,
}) => {
  const [selectedCycle, setSelectedCycle] = useState<CycleScolaire>('Lycée');
  const [selectedExamFilter, setSelectedExamFilter] = useState<'TOUS' | 'CEPE' | 'BEPC' | 'Baccalauréat'>('TOUS');
  const [contactForm, setContactForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    subject: 'Demande d’admission 2026-2027',
    message: '',
  });
  const [contactStatus, setContactStatus] = useState<{
    type: 'idle' | 'submitting' | 'success' | 'error';
    text?: string;
  }>({ type: 'idle' });

  const latestBac = examResults.find((r) => r.year === 2026 && r.exam === 'Baccalauréat');
  const latestBepc = examResults.find((r) => r.year === 2026 && r.exam === 'BEPC');
  const latestCepe = examResults.find((r) => r.year === 2026 && r.exam === 'CEPE');

  const activeCycleInfo = CYCLES.find((c) => c.cycle === selectedCycle) ?? CYCLES[3];
  const cycleFees = officialFees.filter((f) => f.cycle === selectedCycle);
  const filteredResults =
    selectedExamFilter === 'TOUS'
      ? examResults
      : examResults.filter((r) => r.exam === selectedExamFilter);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactStatus({ type: 'submitting' });
    try {
      const res = await fetch('/api/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contactForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setContactStatus({ type: 'error', text: data.error || 'Échec de l’envoi.' });
        return;
      }
      setContactStatus({
        type: 'success',
        text: `${data.message} Référence : ${data.reference}`,
      });
      setContactForm({
        fullName: '',
        email: '',
        phone: '',
        subject: 'Demande d’admission 2026-2027',
        message: '',
      });
    } catch {
      setContactStatus({ type: 'error', text: 'Impossible de joindre le secrétariat en ligne.' });
    }
  };

  return (
    <div className="space-y-16">
      {/* 1. HERO SPLIT + FULL-WIDTH 4-COLUMN KPI STRIP BELOW */}
      <section className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-8 lg:p-10">
            <div className="space-y-5">
              <div className="text-xs font-medium text-slate-500">
                <span>{school.city}</span>
                <span className="mx-2" aria-hidden="true">·</span>
                <span>Fondé en {school.foundedYear}</span>
                <span className="mx-2" aria-hidden="true">·</span>
                <span>Maternelle au Lycée</span>
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-slate-900 leading-[1.12] text-balance">
                L’exigence académique et la transparence familiale au service de chaque élève.
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                Du suivi pédagogique par émargement quotidien aux paiements certifiés DJOMY Africa,
                Horizon Excellence réunit enseignement d’élite et gestion scolaire vérifiable.
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3 pt-6 border-t border-slate-100">
              <button
                type="button"
                onClick={() => onNavigate('paiement')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#172E6E] transition-colors whitespace-nowrap shrink-0"
              >
                Payer la scolarité via DJOMY
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('parents')}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                Espace Parents (ID + OTP)
              </button>
              <PWAInstallButton variant="standard" />
            </div>
          </div>

          <div className="lg:col-span-6 relative overflow-hidden rounded-xl border border-slate-200 bg-slate-900 min-h-[320px]">
            <img
              src="/src/assets/images/hero_campus_horizon_1797453814719.jpg"
              alt="Cour architecturale du Groupe Scolaire Horizon Excellence à Conakry"
              referrerPolicy="no-referrer"
              className="w-full h-full lg:h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
              <p className="text-xs font-medium text-slate-200">Campus principal · Quartier Kipé</p>
              <p className="mt-1 text-base font-semibold">
                Bibliothèque centrale, laboratoires de physique-biologie et classes numériques
              </p>
            </div>
          </div>
        </div>

        {/* 4-column KPI strip placed cleanly below the hero split */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">CEPE 2026 · Primaire</p>
            <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900">
              {latestCepe?.successRatePercent.toFixed(1)}%
            </p>
            <p className="mt-1 text-xs text-slate-600 tabular-nums">
              {latestCepe?.admittedCount} admis sur {latestCepe?.candidatesCount} candidats
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">BEPC 2026 · Collège</p>
            <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900">
              {latestBepc?.successRatePercent.toFixed(1)}%
            </p>
            <p className="mt-1 text-xs text-slate-600 tabular-nums">
              {latestBepc?.mentionsPercent.toFixed(1)}% avec mention officielle
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Baccalauréat 2026 · Lycée</p>
            <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900">
              {latestBac?.successRatePercent.toFixed(1)}%
            </p>
            <p className="mt-1 text-xs text-slate-600 tabular-nums">
              {latestBac?.admittedCount} bacheliers sur {latestBac?.candidatesCount} présentés
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Agrégateur Officiel</p>
            <p className="mt-2 text-xl font-bold text-slate-900">DJOMY Africa</p>
            <p className="mt-1 text-xs text-slate-600">
              Orange Money · MTN MoMo · Cartes · Reçus PDF
            </p>
          </div>
        </div>
      </section>

      {/* 2. À PROPOS & MOT DU DIRECTEUR */}
      <section id="apropos" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center rounded-xl border border-slate-200 bg-white p-8">
        <div className="lg:col-span-4 flex flex-col items-start gap-4">
          <div className="w-40 h-40 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            <img
              src="/src/assets/images/portrait_directeur_ecole_1797453815455.jpg"
              alt={`Portrait de ${school.directorName}, Directeur des Études`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">{school.directorName}</p>
            <p className="text-xs text-slate-500">Directeur des Études & Gouvernance · Depuis 2012</p>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-4">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
            01. À propos de l’établissement et de notre gouvernance
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Depuis {school.foundedYear}, le Groupe Scolaire Horizon Excellence forme des générations d’élèves
            préparés aux filières scientifiques, économiques et littéraires les plus exigeantes. Notre
            organisation repose sur trois engagements vérifiables : des programmes annuels décomposés à la
            séance et suivis par émargement enseignant, une traçabilité financière intégrale des frais via
            DJOMY Africa, et une communication directe avec chaque famille.
          </p>
          <div className="pt-2 flex flex-wrap gap-6 text-sm text-slate-700">
            <div>
              <span className="font-semibold text-slate-900">14 années</span> d’archives au Livre d’Excellence
            </div>
            <div>
              <span className="font-semibold text-slate-900">100 %</span> des programmes planifiés à la séance
            </div>
            <div>
              <button
                type="button"
                onClick={onOpenAssistant}
                className="font-medium text-[#1E3A8A] hover:underline"
              >
                Poser une question à l’Assistant officiel
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 3. PROGRAMMES & TARIFS OFFICIELS */}
      <section id="programmes" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              02. Programmes scolaires & Tarifs officiels 2026–2027
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Sélectionnez un cycle pour consulter le programme pédagogique et les montants officiels en GNF.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1" role="tablist" aria-label="Cycles scolaires">
            {CYCLES.map((item) => (
              <button
                key={item.cycle}
                type="button"
                role="tab"
                aria-selected={selectedCycle === item.cycle}
                onClick={() => setSelectedCycle(item.cycle)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  selectedCycle === item.cycle
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.cycle}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-lg font-semibold text-slate-900">Cycle {activeCycleInfo.cycle}</h3>
              <span className="text-xs font-mono tabular-nums text-slate-500">{activeCycleInfo.horaires}</span>
            </div>
            <p className="text-xs text-slate-500">{activeCycleInfo.ages}</p>
            <p className="text-sm text-slate-600 leading-relaxed">{activeCycleInfo.summary}</p>
            <div className="pt-3 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-700 mb-2">Matières structurantes</p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-slate-700">
                {activeCycleInfo.disciplines.map((d) => (
                  <li key={d} className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-lg font-semibold text-slate-900">Barème officiel — {selectedCycle}</h3>
              <button
                type="button"
                onClick={() => onNavigate('paiement')}
                className="text-xs font-medium text-[#1E3A8A] hover:underline whitespace-nowrap shrink-0"
              >
                Régler une échéance
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                    <th className="pb-2 font-medium">Libellé officiel</th>
                    <th className="pb-2 font-medium">Périodicité</th>
                    <th className="pb-2 font-medium text-right">Montant (GNF)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cycleFees.map((fee) => (
                    <tr key={fee.id} className="h-11">
                      <td className="py-2 pr-3 font-medium text-slate-900">{fee.label}</td>
                      <td className="py-2 pr-3 text-slate-600">{fee.period}</td>
                      <td className="py-2 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatGnf(fee.amountGnf)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-500">
              Règlement exclusivement sécurisé via DJOMY Africa avec reçu officiel numéroté.
            </p>
          </div>
        </div>
      </section>

      {/* 4. ACTIVITÉS & INFRASTRUCTURES */}
      <section id="activites" className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            03. Activités scientifiques, culturelles et vie de campus
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Des équipements dédiés à la pratique expérimentale, à la lecture et aux clubs d’olympiades.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <article className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
              <img
                src="/src/assets/images/atelier_sciences_lycee_1797453813727.jpg"
                alt="Élèves en travaux pratiques de physique et biologie au laboratoire"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 space-y-2">
              <p className="text-xs text-slate-500">Pôle Sciences · Collège & Lycée</p>
              <h3 className="text-lg font-semibold text-slate-900">
                Laboratoires de Physique-Chimie & Biologie
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Travaux pratiques hebdomadaires en groupes restreints, club d’olympiades mathématiques et
                ateliers de préparation aux concours nationaux scientifiques.
              </p>
            </div>
          </article>

          <article className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
              <img
                src="/src/assets/images/bibliotheque_etude_1797453813379.jpg"
                alt="Bibliothèque d’étude lumineuse avec élèves en lecture"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 space-y-2">
              <p className="text-xs text-slate-500">Culture & Éloquence · Tous cycles</p>
              <h3 className="text-lg font-semibold text-slate-900">
                Bibliothèque centrale, Débats & Sport scolaire
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Plus de 8 500 ouvrages de référence, tournois inter-classes d’éloquence francophone, club
                d’anglais appliqué et compétitions d’athlétisme et basketball.
              </p>
            </div>
          </article>
        </div>
      </section>

      {/* 5. RÉSULTATS D'EXAMENS EN POURCENTAGES (%) */}
      <section id="resultats" className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              04. Résultats officiels aux examens nationaux (%)
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Historique vérifié des taux d’admission et de mentions de 2023 à 2026.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['TOUS', 'CEPE', 'BEPC', 'Baccalauréat'] as const).map((exam) => (
              <button
                key={exam}
                type="button"
                onClick={() => setSelectedExamFilter(exam)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  selectedExamFilter === exam
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {exam === 'TOUS' ? 'Tous examens' : exam}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="pb-3 font-medium">Session</th>
                <th className="pb-3 font-medium">Examen</th>
                <th className="pb-3 font-medium">Cycle</th>
                <th className="pb-3 font-medium text-right">Admis / Présentés</th>
                <th className="pb-3 font-medium text-right">Taux de réussite</th>
                <th className="pb-3 font-medium text-right">Taux de mentions</th>
                <th className="pb-3 font-medium pl-6 w-48 hidden md:table-cell">Progression</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredResults.map((row) => (
                <tr key={row.id} className="h-11 hover:bg-slate-50/70">
                  <td className="py-2.5 font-mono tabular-nums text-slate-700">{row.year}</td>
                  <td className="py-2.5 font-semibold text-slate-900">{row.exam}</td>
                  <td className="py-2.5 text-slate-600">{row.cycle}</td>
                  <td className="py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {row.admittedCount} / {row.candidatesCount}
                  </td>
                  <td className="py-2.5 text-right font-mono tabular-nums font-bold text-[#059669]">
                    {row.successRatePercent.toFixed(1)}%
                  </td>
                  <td className="py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {row.mentionsPercent.toFixed(1)}%
                  </td>
                  <td className="py-2.5 pl-6 hidden md:table-cell">
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#1E3A8A]"
                        style={{ width: `${Math.min(100, row.successRatePercent)}%` }}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100">
          <p className="text-xs text-slate-500">
            Consultez les lauréats et majors de promotion depuis la création de l’établissement.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('excellence')}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#1E3A8A] hover:underline"
          >
            Ouvrir le Livre d’Excellence historique
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* 6. CONTACT & SECRÉTARIAT */}
      <section id="contact" className="grid grid-cols-1 lg:grid-cols-12 gap-8 rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="lg:col-span-5 space-y-5">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              05. Contact & Secrétariat
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Pour toute demande d’inscription, de visite du campus ou de renseignement administratif,
              notre secrétariat vous répond sous 24 heures ouvrées.
            </p>
          </div>
          <div className="space-y-3 text-sm text-slate-700">
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#1E3A8A] mt-0.5 shrink-0" />
              <span>{school.city} — Rue des Écoles, Commune de Ratoma</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="w-4 h-4 text-[#1E3A8A] shrink-0" />
              <span className="font-mono tabular-nums">{school.phone}</span>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="w-4 h-4 text-[#1E3A8A] shrink-0" />
              <span>{school.email}</span>
            </div>
            <p className="text-xs text-slate-500 pt-1">Horaires d’accueil : {school.hours}</p>
          </div>
        </div>

        <form onSubmit={handleContactSubmit} className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="contact-name" className="block text-xs font-medium text-slate-700 mb-1">
                Nom complet
              </label>
              <input
                id="contact-name"
                type="text"
                required
                value={contactForm.fullName}
                onChange={(e) => setContactForm((p) => ({ ...p, fullName: e.target.value }))}
                placeholder="Ex: Mme Mariama Diallo"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="contact-email" className="block text-xs font-medium text-slate-700 mb-1">
                Adresse e-mail
              </label>
              <input
                id="contact-email"
                type="email"
                required
                value={contactForm.email}
                onChange={(e) => setContactForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="parent@exemple.gn"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="contact-phone" className="block text-xs font-medium text-slate-700 mb-1">
                Téléphone (optionnel)
              </label>
              <input
                id="contact-phone"
                type="tel"
                value={contactForm.phone}
                onChange={(e) => setContactForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="+224 620 00 00 00"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="contact-subject" className="block text-xs font-medium text-slate-700 mb-1">
                Objet
              </label>
              <select
                id="contact-subject"
                value={contactForm.subject}
                onChange={(e) => setContactForm((p) => ({ ...p, subject: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
              >
                <option value="Demande d’admission 2026-2027">Demande d’admission 2026-2027</option>
                <option value="Visite du campus">Visite du campus</option>
                <option value="Facturation & DJOMY Africa">Facturation & DJOMY Africa</option>
                <option value="Renseignement pédagogique">Renseignement pédagogique</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="contact-message" className="block text-xs font-medium text-slate-700 mb-1">
              Message
            </label>
            <textarea
              id="contact-message"
              rows={3}
              required
              minLength={8}
              value={contactForm.message}
              onChange={(e) => setContactForm((p) => ({ ...p, message: e.target.value }))}
              placeholder="Précisez la classe souhaitée ou votre question..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
            />
          </div>

          {contactStatus.type === 'success' && (
            <p role="status" className="text-sm font-medium text-[#059669]">
              {contactStatus.text}
            </p>
          )}
          {contactStatus.type === 'error' && (
            <p role="alert" className="text-sm font-medium text-[#DC2626]">
              {contactStatus.text}
            </p>
          )}

          <button
            type="submit"
            disabled={contactStatus.type === 'submitting'}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            <Send className="w-4 h-4" />
            {contactStatus.type === 'submitting' ? 'Envoi en cours...' : 'Envoyer au secrétariat'}
          </button>
        </form>
      </section>
    </div>
  );
};
