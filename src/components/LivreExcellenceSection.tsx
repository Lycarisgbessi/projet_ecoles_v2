import React, { useMemo, useState } from 'react';
import { Award, Search, ShieldCheck } from 'lucide-react';
import type { CycleScolaire, LaureatExcellence } from '../shared/domain';

interface LivreExcellenceSectionProps {
  laureats: LaureatExcellence[];
}

export const LivreExcellenceSection: React.FC<LivreExcellenceSectionProps> = ({ laureats }) => {
  const [search, setSearch] = useState('');
  const [cycleFilter, setCycleFilter] = useState<'TOUS' | CycleScolaire>('TOUS');
  const [yearFilter, setYearFilter] = useState<string>('TOUTES');

  const years = useMemo(() => {
    const unique = Array.from(new Set(laureats.map((l) => l.cohortYear))).sort((a, b) => b - a);
    return unique.map(String);
  }, [laureats]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return laureats
      .filter((item) => {
        if (cycleFilter !== 'TOUS' && item.cycle !== cycleFilter) return false;
        if (yearFilter !== 'TOUTES' && String(item.cohortYear) !== yearFilter) return false;
        if (!q) return true;
        return (
          item.fullName.toLowerCase().includes(q) ||
          item.examOrClass.toLowerCase().includes(q) ||
          item.distinctionNote.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.cohortYear - a.cohortYear || b.averageOutOf20 - a.averageOutOf20);
  }, [laureats, search, cycleFilter, yearFilter]);

  return (
    <section className="space-y-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-slate-500">
            Archives historiques · Depuis la fondation en 2012
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 text-balance">
            Livre d’Excellence — Majors & Lauréats de tous les temps
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Chaque fiche nominative ou photo est publiée uniquement avec le consentement explicite de la
            famille ou du lauréat, modifiable à tout moment depuis l’Espace Parents.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-600 shrink-0">
          <ShieldCheck className="w-4 h-4 text-[#059669]" />
          <span>Archivage conforme au registre de consentement</span>
        </div>
      </div>

      {/* Filters bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            aria-label="Rechercher un lauréat ou une distinction"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un nom, un examen, une distinction..."
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['TOUS', 'Primaire', 'Collège', 'Lycée'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCycleFilter(c)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  cycleFilter === c ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {c === 'TOUS' ? 'Tous cycles' : c}
              </button>
            ))}
          </div>

          <label className="sr-only" htmlFor="laureat-year-filter">
            Filtrer par promotion
          </label>
          <select
            id="laureat-year-filter"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-[#1E3A8A] focus:outline-none"
          >
            <option value="TOUTES">Toutes promotions</option>
            {years.map((y) => (
              <option key={y} value={y}>
                Promotion {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Results grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-3">
          <p className="text-base font-medium text-slate-900">Aucun lauréat ne correspond à ces filtres.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCycleFilter('TOUS');
              setYearFilter('TOUTES');
            }}
            className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between gap-4"
            >
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  {item.consentGranted && item.photoUrl ? (
                    <img
                      src={item.photoUrl}
                      alt={`Portrait de ${item.fullName}`}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-center shrink-0">
                      <Award className="w-6 h-6 text-[#1E3A8A]" />
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      <span>{item.cohortYear}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{item.cycle}</span>
                    </div>
                    <h2 className="mt-1 text-base font-bold text-slate-900 leading-snug">
                      {item.fullName}
                    </h2>
                    <p className="mt-0.5 text-xs font-medium text-[#1E3A8A]">{item.examOrClass}</p>
                  </div>
                </div>

                <p className="text-sm text-slate-600 leading-relaxed">{item.distinctionNote}</p>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">Mention {item.mention}</span>
                <span className="font-mono tabular-nums font-bold text-slate-900">
                  {item.averageOutOf20.toFixed(2)} / 20
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
