import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePayslipCalculation,
  computeTrafficLight,
  exportFecText,
  filterLaureatsForPublic,
  formatReceiptNumber,
  generateOhadaEntriesForDjomyPayment,
  generateOhadaEntriesForPayslipPayment,
  generateOhadaEntriesForPayslipValidation,
  markEndOfDayUnmarkedSessions,
  reconcileDjomyAndJournal,
  verifyLedgerBalance,
  type BulletinPaie,
  type DjomyTransaction,
  type LaureatExcellence,
  type ProgrammeSeance,
  type StaffMember,
} from './domain';

test('formatReceiptNumber pads sequential numbers cleanly', () => {
  assert.equal(formatReceiptNumber(1, 2026), 'REC-2026-000001');
  assert.equal(formatReceiptNumber(142, 2026), 'REC-2026-000142');
});

test('AM-03: end-of-day closes unmarked past sessions and computes traffic-light >2 weeks alert', () => {
  const sessions: ProgrammeSeance[] = [
    {
      id: 'S1',
      academicYear: '2026-2027',
      trimestre: 'T1',
      mois: 'Novembre',
      semaineNum: 1,
      jourDate: '2026-11-02',
      horaire: '08:00-10:00',
      classe: 'Terminale SM',
      matiere: 'Mathématiques',
      chapitre: 'Nombres complexes',
      objectif: 'Forme trigonométrique',
      teacherId: 'ENS-01',
      teacherName: 'M. Diallo',
      status: 'PLANIFIEE',
    },
    {
      id: 'S2',
      academicYear: '2026-2027',
      trimestre: 'T1',
      mois: 'Novembre',
      semaineNum: 1,
      jourDate: '2026-11-05',
      horaire: '08:00-10:00',
      classe: 'Terminale SM',
      matiere: 'Mathématiques',
      chapitre: 'Suites',
      objectif: 'Convergence',
      teacherId: 'ENS-01',
      teacherName: 'M. Diallo',
      status: 'PLANIFIEE',
    },
    {
      id: 'S3',
      academicYear: '2026-2027',
      trimestre: 'T1',
      mois: 'Novembre',
      semaineNum: 2,
      jourDate: '2026-11-10',
      horaire: '08:00-10:00',
      classe: 'Terminale SM',
      matiere: 'Mathématiques',
      chapitre: 'Limites',
      objectif: 'Asymptotes',
      teacherId: 'ENS-01',
      teacherName: 'M. Diallo',
      status: 'PLANIFIEE',
    },
    {
      id: 'S4',
      academicYear: '2026-2027',
      trimestre: 'T1',
      mois: 'Novembre',
      semaineNum: 2,
      jourDate: '2026-11-12',
      horaire: '08:00-10:00',
      classe: 'Terminale SM',
      matiere: 'Mathématiques',
      chapitre: 'Continuité',
      objectif: 'TVI',
      teacherId: 'ENS-01',
      teacherName: 'M. Diallo',
      status: 'PLANIFIEE',
    },
    {
      id: 'S5',
      academicYear: '2026-2027',
      trimestre: 'T1',
      mois: 'Novembre',
      semaineNum: 3,
      jourDate: '2026-11-17',
      horaire: '08:00-10:00',
      classe: 'Terminale SM',
      matiere: 'Mathématiques',
      chapitre: 'Dérivabilité',
      objectif: 'Tangentes',
      teacherId: 'ENS-01',
      teacherName: 'M. Diallo',
      status: 'PLANIFIEE',
    },
  ];

  const closed = markEndOfDayUnmarkedSessions(sessions, '2026-12-17');
  assert.equal(closed.every((s) => s.status === 'NON_EMARGEE'), true);

  const progress = computeTrafficLight(closed, '2026-12-17', 2);
  assert.equal(progress.length, 1);
  assert.equal(progress[0].delayWeeks, 2.5);
  assert.equal(progress[0].trafficLight, 'ROUGE');
  assert.equal(progress[0].alertOverTwoWeeks, true);
});

test('AM-02 & RG-07: payroll variables derive from émargement and produce balanced OHADA 66/42/43/52 entries', () => {
  const teacher: StaffMember = {
    id: 'RH-01',
    fullName: 'Mme Fatoumata Bah',
    roleTitle: 'Professeure de Physique',
    category: 'Enseignant',
    baseSalaryGnf: 3_500_000,
    sessionBonusGnf: 75_000,
    missedSessionDeductionGnf: 50_000,
    fixedAllowanceGnf: 300_000,
    teacherId: 'ENS-02',
  };

  const calc = computePayslipCalculation(teacher, 8, 1, 100_000, 0);
  // 3,500,000 + (300,000+100,000) + (8*75,000 = 600,000) = 4,500,000 gross
  assert.equal(calc.grossSalaryGnf, 4_500_000);
  assert.equal(calc.variablesPedagogiquesGnf, 600_000);
  assert.equal(calc.retenuesGnf, 50_000);
  assert.equal(calc.employeeSocialGnf, 225_000);
  assert.equal(calc.employerSocialGnf, 810_000);
  assert.equal(calc.netPayableGnf, 4_225_000);

  const bulletin: BulletinPaie = {
    id: 'BP-2026-12-RH01',
    staffId: teacher.id,
    staffName: teacher.fullName,
    roleTitle: teacher.roleTitle,
    periodMonth: '2026-12',
    ...calc,
    emargedSessionsCount: 8,
    unmarkedSessionsCount: 1,
    status: 'VALIDE',
    validatedAt: '2026-12-17T10:00:00Z',
  };

  const validationEntries = generateOhadaEntriesForPayslipValidation(bulletin, 10);
  const balance = verifyLedgerBalance(validationEntries);
  assert.equal(balance.isBalanced, true);
  assert.equal(balance.totalDebit, 5_310_000);
  assert.ok(validationEntries.some((e) => e.compteNum === '661'));
  assert.ok(validationEntries.some((e) => e.compteNum === '664'));
  assert.ok(validationEntries.some((e) => e.compteNum === '422'));
  assert.ok(validationEntries.some((e) => e.compteNum === '431'));

  const paidBulletin: BulletinPaie = {
    ...bulletin,
    status: 'PAYE',
    paidAt: '2026-12-17T11:00:00Z',
  };
  const paymentEntries = generateOhadaEntriesForPayslipPayment(paidBulletin, 11);
  assert.equal(verifyLedgerBalance(paymentEntries).isBalanced, true);
  assert.ok(paymentEntries.some((e) => e.compteNum === '521'));

  const fec = exportFecText([...validationEntries, ...paymentEntries]);
  assert.ok(fec.startsWith('JournalCode|JournalLib|EcritureNum|'));
  assert.ok(fec.includes('|661|'));
  assert.ok(fec.includes('|521|'));
});

test('AM-01: DJOMY payment generates balanced OHADA entry and passes daily reconciliation', () => {
  const tx: DjomyTransaction = {
    id: 'TX-1',
    referenceDjomy: 'DJM-2026-9988',
    studentId: 'ELV-2026-001',
    studentName: 'Aïssatou Camara',
    feeId: 'FEE-T2',
    feeLabel: 'Scolarité Trimestre 2',
    amountGnf: 1_850_000,
    channel: 'ORANGE_MONEY',
    status: 'CONFIRME',
    paymentLink: 'https://pay.djomy.africa/tx/DJM-2026-9988',
    qrPayload: 'DJOMY:DJM-2026-9988:1850000',
    webhookVerified: true,
    webhookSignatureValid: true,
    createdAt: '2026-12-17T09:00:00Z',
    confirmedAt: '2026-12-17T09:01:00Z',
    receiptNumber: 'REC-2026-000001',
  };

  const entries = generateOhadaEntriesForDjomyPayment(tx, 'REC-2026-000001', 1);
  assert.equal(verifyLedgerBalance(entries).isBalanced, true);

  const report = reconcileDjomyAndJournal([tx], entries, '2026-12-17');
  assert.equal(report.status, 'CONFORME');
  assert.equal(report.discrepancyGnf, 0);
  assert.equal(report.djomyTotalGnf, 1_850_000);
});

test('RF-02: Livre d excellence masks name and photo when consent is withdrawn', () => {
  const list: LaureatExcellence[] = [
    {
      id: 'L1',
      studentId: 'ELV-2026-001',
      fullName: 'Aïssatou Camara',
      cohortYear: 2026,
      cycle: 'Lycée',
      examOrClass: 'Baccalauréat SM',
      mention: 'Très Bien',
      averageOutOf20: 17.85,
      distinctionNote: 'Majore nationale sciences',
      photoUrl: '/src/assets/images/portrait_laureate_honneur_1797453814564.jpg',
      consentGranted: false,
    },
  ];
  const publicList = filterLaureatsForPublic(list);
  assert.equal(publicList[0].photoUrl, undefined);
  assert.ok(publicList[0].fullName.includes('anonymisé'));
});
