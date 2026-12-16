export type CycleScolaire = 'Maternelle' | 'Primaire' | 'Collège' | 'Lycée';

export type DjomyChannel =
  | 'ORANGE_MONEY'
  | 'MTN_MOMO'
  | 'CARTE_BANCAIRE'
  | 'OPERATEUR_REGIONAL';

export type TrafficLightColor = 'VERT' | 'ORANGE' | 'ROUGE';

export interface ResultatExamen {
  id: string;
  year: number;
  exam: 'CEPE' | 'BEPC' | 'Baccalauréat';
  cycle: CycleScolaire;
  candidatesCount: number;
  admittedCount: number;
  successRatePercent: number;
  mentionsPercent: number;
}

export interface LaureatExcellence {
  id: string;
  studentId: string;
  fullName: string;
  cohortYear: number;
  cycle: CycleScolaire;
  examOrClass: string;
  mention: string;
  averageOutOf20: number;
  distinctionNote: string;
  photoUrl?: string;
  consentGranted: boolean;
}

export interface OfficialFeeItem {
  id: string;
  cycle: CycleScolaire;
  label: string;
  period: string;
  amountGnf: number;
  dueDate: string;
}

export interface StudentFeeLine {
  id: string;
  label: string;
  amountGnf: number;
  paidGnf: number;
  dueDate: string;
  status: 'PAYE' | 'PARTIEL' | 'IMPAYE';
}

export interface SubjectGrade {
  subject: string;
  coefficient: number;
  noteOutOf20: number;
  classAverageOutOf20: number;
  teacherComment: string;
}

export interface StudentRecord {
  id: string; // Matricule e.g. ELV-2026-001
  fullName: string;
  cycle: CycleScolaire;
  className: string;
  parentName: string;
  parentPhoneMasked: string;
  academicYear: string;
  excellenceConsent: boolean;
  fees: StudentFeeLine[];
  grades: SubjectGrade[];
  termSummary: {
    termLabel: string;
    averageOutOf20: number;
    rank: number;
    classSize: number;
    attendanceRatePercent: number;
    generalAppreciation: string;
  };
}

export interface DjomyTransaction {
  id: string;
  referenceDjomy: string;
  studentId: string;
  studentName: string;
  feeId: string;
  feeLabel: string;
  amountGnf: number;
  channel: DjomyChannel;
  status: 'EN_ATTENTE' | 'CONFIRME' | 'ECHOUE';
  paymentLink: string;
  qrPayload: string;
  webhookVerified: boolean;
  webhookSignatureValid: boolean;
  createdAt: string;
  confirmedAt?: string;
  receiptNumber?: string;
}

export interface ReceiptRecord {
  receiptNumber: string;
  transactionId: string;
  referenceDjomy: string;
  studentId: string;
  studentName: string;
  className: string;
  feeLabel: string;
  amountGnf: number;
  channel: DjomyChannel;
  issuedAt: string;
  integrityDigest: string;
}

export interface EmargementLog {
  signedAt: string;
  teacherId: string;
  teacherName: string;
  immutableHash: string;
  proofPhotoDataUrl?: string;
}

export interface ProgrammeSeance {
  id: string;
  academicYear: string;
  trimestre: 'T1' | 'T2' | 'T3';
  mois: string;
  semaineNum: number;
  jourDate: string; // YYYY-MM-DD
  horaire: string;
  classe: string;
  matiere: string;
  chapitre: string;
  objectif: string;
  teacherId: string;
  teacherName: string;
  status: 'PLANIFIEE' | 'EMARGEE' | 'NON_EMARGEE';
  emargement?: EmargementLog;
  postponeReason?: string;
}

export interface ClassSubjectProgress {
  classe: string;
  matiere: string;
  teacherName: string;
  totalPlannedSeason: number;
  plannedUpToDate: number;
  emargeesCount: number;
  unmarkedPastCount: number;
  completionPercent: number;
  delayWeeks: number;
  trafficLight: TrafficLightColor;
  alertOverTwoWeeks: boolean;
}

export interface StaffMember {
  id: string;
  fullName: string;
  roleTitle: string;
  category: 'Enseignant' | 'Administration';
  baseSalaryGnf: number;
  sessionBonusGnf: number;
  missedSessionDeductionGnf: number;
  fixedAllowanceGnf: number;
  teacherId?: string;
}

export interface BulletinPaie {
  id: string;
  staffId: string;
  staffName: string;
  roleTitle: string;
  periodMonth: string; // YYYY-MM
  baseSalaryGnf: number;
  primesGnf: number;
  variablesPedagogiquesGnf: number;
  retenuesGnf: number;
  grossSalaryGnf: number;
  employeeSocialGnf: number;
  employerSocialGnf: number;
  netPayableGnf: number;
  emargedSessionsCount: number;
  unmarkedSessionsCount: number;
  status: 'BROUILLON' | 'VALIDE' | 'PAYE';
  validatedAt?: string;
  paidAt?: string;
}

export type OhadaSourceEventType =
  | 'PAIEMENT_DJOMY'
  | 'VALIDATION_PAIE'
  | 'PAIEMENT_SALAIRE'
  | 'DEPENSE_VALIDEE';

export interface EcritureComptable {
  id: string;
  ecritureNum: string;
  journalCode: 'VE' | 'BQ' | 'PA' | 'AC';
  journalLib: string;
  date: string; // YYYY-MM-DD
  compteNum: string;
  compteLib: string;
  compAuxNum: string;
  compAuxLib: string;
  pieceRef: string;
  libelle: string;
  debit: number;
  credit: number;
  sourceEventType: OhadaSourceEventType;
  sourceEventId: string;
}

export interface ExpenseRecord {
  id: string;
  date: string;
  vendor: string;
  category: string;
  compteCharge: string;
  compteLib: string;
  description: string;
  amountGnf: number;
  status: 'VALIDEE';
  validatedBy: string;
}

export interface ReconciliationReport {
  date: string;
  djomyConfirmedCount: number;
  djomyTotalGnf: number;
  cashJournalTotalGnf: number;
  discrepancyGnf: number;
  status: 'CONFORME' | 'ECART_DETECTE';
  unmatchedRefs: string[];
}

export interface ParentNotification {
  id: string;
  title: string;
  message: string;
  targetScope: 'TOUS' | 'CYCLE' | 'CLASSE' | 'IMPAYES' | 'INDIVIDUEL';
  targetValue: string;
  channel: 'PWA_PUSH' | 'PORTAIL';
  sentAt: string;
  recipientCount: number;
  category: 'FINANCE' | 'PEDAGOGIE' | 'ADMINISTRATION';
}

export interface ContactMessage {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  createdAt: string;
}

export function formatGnf(amount: number): string {
  const safe = Math.round(Number.isFinite(amount) ? amount : 0);
  return `${safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} GNF`;
}

export function formatReceiptNumber(sequence: number, year: number): string {
  const padded = String(Math.max(1, Math.floor(sequence))).padStart(6, '0');
  return `REC-${year}-${padded}`;
}

export function formatEcritureNumber(sequence: number, year: number): string {
  const padded = String(Math.max(1, Math.floor(sequence))).padStart(6, '0');
  return `EC-${year}-${padded}`;
}

export function markEndOfDayUnmarkedSessions(
  sessions: ProgrammeSeance[],
  cutoffDate: string,
): ProgrammeSeance[] {
  return sessions.map((session) => {
    if (session.status === 'PLANIFIEE' && session.jourDate < cutoffDate) {
      return {
        ...session,
        status: 'NON_EMARGEE',
      };
    }
    return session;
  });
}

export function computeTrafficLight(
  sessions: ProgrammeSeance[],
  referenceDate: string,
  sessionsPerWeek = 2,
): ClassSubjectProgress[] {
  const grouped = new Map<string, ProgrammeSeance[]>();
  for (const s of sessions) {
    const key = `${s.classe}::${s.matiere}`;
    const list = grouped.get(key) ?? [];
    list.push(s);
    grouped.set(key, list);
  }

  const results: ClassSubjectProgress[] = [];
  for (const [, group] of grouped) {
    const first = group[0];
    const totalPlannedSeason = group.length;
    const plannedUpToDate = group.filter((s) => s.jourDate <= referenceDate).length;
    const emargeesCount = group.filter((s) => s.status === 'EMARGEE').length;
    const unmarkedPastCount = group.filter(
      (s) => s.jourDate < referenceDate && s.status === 'NON_EMARGEE',
    ).length;

    const deficitSessions = Math.max(0, plannedUpToDate - emargeesCount);
    const delayWeeks = Number((deficitSessions / Math.max(1, sessionsPerWeek)).toFixed(2));
    const completionPercent =
      totalPlannedSeason > 0 ? Math.round((emargeesCount / totalPlannedSeason) * 100) : 0;

    let trafficLight: TrafficLightColor = 'VERT';
    if (delayWeeks > 2) {
      trafficLight = 'ROUGE';
    } else if (delayWeeks >= 1) {
      trafficLight = 'ORANGE';
    }

    results.push({
      classe: first.classe,
      matiere: first.matiere,
      teacherName: first.teacherName,
      totalPlannedSeason,
      plannedUpToDate,
      emargeesCount,
      unmarkedPastCount,
      completionPercent,
      delayWeeks,
      trafficLight,
      alertOverTwoWeeks: delayWeeks > 2,
    });
  }

  return results.sort((a, b) => b.delayWeeks - a.delayWeeks);
}

export function computePayslipCalculation(
  staff: StaffMember,
  emargedSessionsCount: number,
  unmarkedSessionsCount: number,
  extraPrimeGnf = 0,
  extraAdvanceGnf = 0,
): {
  baseSalaryGnf: number;
  primesGnf: number;
  variablesPedagogiquesGnf: number;
  retenuesGnf: number;
  grossSalaryGnf: number;
  employeeSocialGnf: number;
  employerSocialGnf: number;
  netPayableGnf: number;
} {
  const baseSalaryGnf = Math.max(0, Math.round(staff.baseSalaryGnf));
  const primesGnf = Math.max(0, Math.round(staff.fixedAllowanceGnf + extraPrimeGnf));
  const variablesPedagogiquesGnf = Math.max(
    0,
    Math.round(emargedSessionsCount * staff.sessionBonusGnf),
  );
  const retenuesGnf = Math.max(
    0,
    Math.round(unmarkedSessionsCount * staff.missedSessionDeductionGnf + extraAdvanceGnf),
  );
  const grossSalaryGnf = baseSalaryGnf + primesGnf + variablesPedagogiquesGnf;
  const employeeSocialGnf = Math.round(grossSalaryGnf * 0.05);
  const employerSocialGnf = Math.round(grossSalaryGnf * 0.18);
  const netPayableGnf = Math.max(0, grossSalaryGnf - employeeSocialGnf - retenuesGnf);

  return {
    baseSalaryGnf,
    primesGnf,
    variablesPedagogiquesGnf,
    retenuesGnf,
    grossSalaryGnf,
    employeeSocialGnf,
    employerSocialGnf,
    netPayableGnf,
  };
}

export function generateOhadaEntriesForDjomyPayment(
  tx: DjomyTransaction,
  receiptNumber: string,
  startSeq: number,
): EcritureComptable[] {
  if (tx.status !== 'CONFIRME') {
    throw new Error('RG-07: Seul un paiement DJOMY confirmé génère une écriture comptable.');
  }
  const dateStr = (tx.confirmedAt ?? tx.createdAt).slice(0, 10);
  const year = Number(dateStr.slice(0, 4)) || 2026;
  const ecNum = formatEcritureNumber(startSeq, year);

  return [
    {
      id: `${ecNum}-D`,
      ecritureNum: ecNum,
      journalCode: 'BQ',
      journalLib: 'Journal Banque & DJOMY Africa',
      date: dateStr,
      compteNum: '521',
      compteLib: 'Banques & Agrégateur DJOMY Africa',
      compAuxNum: tx.studentId,
      compAuxLib: tx.studentName,
      pieceRef: receiptNumber,
      libelle: `Encaissement DJOMY ${tx.channel} — ${tx.feeLabel} (${tx.studentId})`,
      debit: tx.amountGnf,
      credit: 0,
      sourceEventType: 'PAIEMENT_DJOMY',
      sourceEventId: tx.id,
    },
    {
      id: `${ecNum}-C`,
      ecritureNum: ecNum,
      journalCode: 'BQ',
      journalLib: 'Journal Banque & DJOMY Africa',
      date: dateStr,
      compteNum: '706',
      compteLib: 'Prestations scolaires & scolarité',
      compAuxNum: tx.studentId,
      compAuxLib: tx.studentName,
      pieceRef: receiptNumber,
      libelle: `Produit scolarité — ${tx.feeLabel} (${tx.studentId})`,
      debit: 0,
      credit: tx.amountGnf,
      sourceEventType: 'PAIEMENT_DJOMY',
      sourceEventId: tx.id,
    },
  ];
}

export function generateOhadaEntriesForPayslipValidation(
  bulletin: BulletinPaie,
  startSeq: number,
): EcritureComptable[] {
  if (bulletin.status === 'BROUILLON') {
    throw new Error('RG-07: Seul un bulletin de paie validé génère des écritures OHADA.');
  }
  const dateStr = (bulletin.validatedAt ?? `${bulletin.periodMonth}-28`).slice(0, 10);
  const year = Number(dateStr.slice(0, 4)) || 2026;
  const ecNum = formatEcritureNumber(startSeq, year);
  const pieceRef = `PAIE-${bulletin.periodMonth}-${bulletin.staffId}`;

  const totalCharge = bulletin.grossSalaryGnf + bulletin.employerSocialGnf;
  const totalSocial = bulletin.employeeSocialGnf + bulletin.employerSocialGnf;
  // Retenues sur avances ou absences réduisent la dette nette envers le salarié (crédit 422 net + 421 avances/retenues si applicable)
  const entries: EcritureComptable[] = [
    {
      id: `${ecNum}-661`,
      ecritureNum: ecNum,
      journalCode: 'PA',
      journalLib: 'Journal des Salaires & Paie',
      date: dateStr,
      compteNum: '661',
      compteLib: 'Rémunérations directes versées au personnel',
      compAuxNum: bulletin.staffId,
      compAuxLib: bulletin.staffName,
      pieceRef,
      libelle: `Salaire brut & variables émargement (${bulletin.periodMonth}) — ${bulletin.staffName}`,
      debit: bulletin.grossSalaryGnf,
      credit: 0,
      sourceEventType: 'VALIDATION_PAIE',
      sourceEventId: bulletin.id,
    },
    {
      id: `${ecNum}-664`,
      ecritureNum: ecNum,
      journalCode: 'PA',
      journalLib: 'Journal des Salaires & Paie',
      date: dateStr,
      compteNum: '664',
      compteLib: 'Charges sociales patronales (CNSS)',
      compAuxNum: bulletin.staffId,
      compAuxLib: bulletin.staffName,
      pieceRef,
      libelle: `Charges sociales patronales 18% — ${bulletin.staffName}`,
      debit: bulletin.employerSocialGnf,
      credit: 0,
      sourceEventType: 'VALIDATION_PAIE',
      sourceEventId: bulletin.id,
    },
    {
      id: `${ecNum}-431`,
      ecritureNum: ecNum,
      journalCode: 'PA',
      journalLib: 'Journal des Salaires & Paie',
      date: dateStr,
      compteNum: '431',
      compteLib: 'Sécurité sociale & organismes sociaux (CNSS)',
      compAuxNum: 'CNSS',
      compAuxLib: 'Caisse Nationale Sécurité Sociale',
      pieceRef,
      libelle: `Cotisations CNSS salariales + patronales — ${bulletin.staffName}`,
      debit: 0,
      credit: totalSocial,
      sourceEventType: 'VALIDATION_PAIE',
      sourceEventId: bulletin.id,
    },
    {
      id: `${ecNum}-422`,
      ecritureNum: ecNum,
      journalCode: 'PA',
      journalLib: 'Journal des Salaires & Paie',
      date: dateStr,
      compteNum: '422',
      compteLib: 'Personnel — Rémunérations dues',
      compAuxNum: bulletin.staffId,
      compAuxLib: bulletin.staffName,
      pieceRef,
      libelle: `Net à payer — ${bulletin.staffName} (${bulletin.periodMonth})`,
      debit: 0,
      credit: bulletin.netPayableGnf,
      sourceEventType: 'VALIDATION_PAIE',
      sourceEventId: bulletin.id,
    },
  ];

  if (bulletin.retenuesGnf > 0) {
    entries.push({
      id: `${ecNum}-421`,
      ecritureNum: ecNum,
      journalCode: 'PA',
      journalLib: 'Journal des Salaires & Paie',
      date: dateStr,
      compteNum: '421',
      compteLib: 'Personnel — Avances & retenues sur séances',
      compAuxNum: bulletin.staffId,
      compAuxLib: bulletin.staffName,
      pieceRef,
      libelle: `Retenues & régularisation absences — ${bulletin.staffName}`,
      debit: 0,
      credit: bulletin.retenuesGnf,
      sourceEventType: 'VALIDATION_PAIE',
      sourceEventId: bulletin.id,
    });
  }

  const check = verifyLedgerBalance(entries);
  if (!check.isBalanced || check.totalDebit !== totalCharge) {
    throw new Error('Déséquilibre comptable détecté sur la génération OHADA de paie.');
  }

  return entries;
}

export function generateOhadaEntriesForPayslipPayment(
  bulletin: BulletinPaie,
  startSeq: number,
): EcritureComptable[] {
  if (bulletin.status !== 'PAYE') {
    throw new Error('RG-07: Le règlement bancaire exige un bulletin marqué PAYE.');
  }
  const dateStr = (bulletin.paidAt ?? new Date().toISOString()).slice(0, 10);
  const year = Number(dateStr.slice(0, 4)) || 2026;
  const ecNum = formatEcritureNumber(startSeq, year);
  const pieceRef = `VIR-${bulletin.periodMonth}-${bulletin.staffId}`;

  return [
    {
      id: `${ecNum}-422-P`,
      ecritureNum: ecNum,
      journalCode: 'BQ',
      journalLib: 'Journal Banque & DJOMY Africa',
      date: dateStr,
      compteNum: '422',
      compteLib: 'Personnel — Rémunérations dues',
      compAuxNum: bulletin.staffId,
      compAuxLib: bulletin.staffName,
      pieceRef,
      libelle: `Règlement salaire net (${bulletin.periodMonth}) — ${bulletin.staffName}`,
      debit: bulletin.netPayableGnf,
      credit: 0,
      sourceEventType: 'PAIEMENT_SALAIRE',
      sourceEventId: bulletin.id,
    },
    {
      id: `${ecNum}-521-P`,
      ecritureNum: ecNum,
      journalCode: 'BQ',
      journalLib: 'Journal Banque & DJOMY Africa',
      date: dateStr,
      compteNum: '521',
      compteLib: 'Banques & Agrégateur DJOMY Africa',
      compAuxNum: bulletin.staffId,
      compAuxLib: bulletin.staffName,
      pieceRef,
      libelle: `Virement bancaire salaire — ${bulletin.staffName}`,
      debit: 0,
      credit: bulletin.netPayableGnf,
      sourceEventType: 'PAIEMENT_SALAIRE',
      sourceEventId: bulletin.id,
    },
  ];
}

export function generateOhadaEntriesForExpense(
  expense: ExpenseRecord,
  startSeq: number,
): EcritureComptable[] {
  const dateStr = expense.date.slice(0, 10);
  const year = Number(dateStr.slice(0, 4)) || 2026;
  const ecNum = formatEcritureNumber(startSeq, year);

  return [
    {
      id: `${ecNum}-CH`,
      ecritureNum: ecNum,
      journalCode: 'AC',
      journalLib: 'Journal des Achats & Fonctionnement',
      date: dateStr,
      compteNum: expense.compteCharge,
      compteLib: expense.compteLib,
      compAuxNum: expense.vendor.toUpperCase().slice(0, 10),
      compAuxLib: expense.vendor,
      pieceRef: expense.id,
      libelle: `${expense.category} — ${expense.description}`,
      debit: expense.amountGnf,
      credit: 0,
      sourceEventType: 'DEPENSE_VALIDEE',
      sourceEventId: expense.id,
    },
    {
      id: `${ecNum}-BQ`,
      ecritureNum: ecNum,
      journalCode: 'AC',
      journalLib: 'Journal des Achats & Fonctionnement',
      date: dateStr,
      compteNum: '521',
      compteLib: 'Banques & Agrégateur DJOMY Africa',
      compAuxNum: expense.vendor.toUpperCase().slice(0, 10),
      compAuxLib: expense.vendor,
      pieceRef: expense.id,
      libelle: `Règlement fournisseur ${expense.vendor}`,
      debit: 0,
      credit: expense.amountGnf,
      sourceEventType: 'DEPENSE_VALIDEE',
      sourceEventId: expense.id,
    },
  ];
}

export function verifyLedgerBalance(entries: EcritureComptable[]): {
  totalDebit: number;
  totalCredit: number;
  isBalanced: boolean;
} {
  const totalDebit = entries.reduce((acc, e) => acc + e.debit, 0);
  const totalCredit = entries.reduce((acc, e) => acc + e.credit, 0);
  return {
    totalDebit,
    totalCredit,
    isBalanced: totalDebit === totalCredit,
  };
}

export function exportFecText(entries: EcritureComptable[]): string {
  const header = [
    'JournalCode',
    'JournalLib',
    'EcritureNum',
    'EcritureDate',
    'CompteNum',
    'CompteLib',
    'CompAuxNum',
    'CompAuxLib',
    'PieceRef',
    'PieceDate',
    'EcritureLib',
    'Debit',
    'Credit',
    'EcritureLet',
    'DateLet',
    'ValidDate',
    'Montantdevise',
    'Idevise',
  ].join('|');

  const lines = entries.map((e) => {
    const fecDate = e.date.replaceAll('-', '');
    return [
      e.journalCode,
      e.journalLib,
      e.ecritureNum,
      fecDate,
      e.compteNum,
      e.compteLib,
      e.compAuxNum,
      e.compAuxLib,
      e.pieceRef,
      fecDate,
      e.libelle.replaceAll('|', '/'),
      e.debit.toFixed(2),
      e.credit.toFixed(2),
      '',
      '',
      fecDate,
      Math.max(e.debit, e.credit).toFixed(2),
      'GNF',
    ].join('|');
  });

  return [header, ...lines].join('\n');
}

export function reconcileDjomyAndJournal(
  transactions: DjomyTransaction[],
  entries: EcritureComptable[],
  date: string,
): ReconciliationReport {
  const confirmedTx = transactions.filter(
    (t) =>
      t.status === 'CONFIRME' &&
      t.webhookVerified &&
      t.webhookSignatureValid &&
      (t.confirmedAt ?? t.createdAt).slice(0, 10) === date,
  );
  const djomyTotalGnf = confirmedTx.reduce((acc, t) => acc + t.amountGnf, 0);

  const journalCredits = entries.filter(
    (e) =>
      e.sourceEventType === 'PAIEMENT_DJOMY' &&
      e.compteNum === '521' &&
      e.date.slice(0, 10) === date,
  );
  const cashJournalTotalGnf = journalCredits.reduce((acc, e) => acc + e.debit, 0);

  const journalEventIds = new Set(journalCredits.map((e) => e.sourceEventId));
  const unmatchedRefs = confirmedTx
    .filter((t) => !journalEventIds.has(t.id))
    .map((t) => t.referenceDjomy);

  const discrepancyGnf = Math.abs(djomyTotalGnf - cashJournalTotalGnf);
  return {
    date,
    djomyConfirmedCount: confirmedTx.length,
    djomyTotalGnf,
    cashJournalTotalGnf,
    discrepancyGnf,
    status: discrepancyGnf === 0 && unmatchedRefs.length === 0 ? 'CONFORME' : 'ECART_DETECTE',
    unmatchedRefs,
  };
}

export function filterLaureatsForPublic(laureats: LaureatExcellence[]): LaureatExcellence[] {
  return laureats.map((item) => {
    if (item.consentGranted) {
      return item;
    }
    return {
      ...item,
      fullName: 'Lauréat(e) anonymisé(e) — Consentement réservé',
      photoUrl: undefined,
    };
  });
}
