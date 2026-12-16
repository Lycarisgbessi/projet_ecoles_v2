import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  BulletinPaie,
  ContactMessage,
  DjomyTransaction,
  EcritureComptable,
  ExpenseRecord,
  LaureatExcellence,
  OfficialFeeItem,
  ParentNotification,
  ProgrammeSeance,
  ReceiptRecord,
  ResultatExamen,
  StaffMember,
  StudentRecord,
} from '../src/shared/domain.ts';
import {
  computePayslipCalculation,
  generateOhadaEntriesForDjomyPayment,
  generateOhadaEntriesForExpense,
  generateOhadaEntriesForPayslipValidation,
} from '../src/shared/domain.ts';

export interface TeacherCredential {
  teacherId: string;
  teacherName: string;
  subjectLabel: string;
  passcodeHash: string;
}

export interface PendingOtp {
  studentId: string;
  otpHash: string;
  salt: string;
  expiresAt: number;
}

export interface PlatformDatabase {
  directionPasswordHash: string | null;
  teacherCredentials: TeacherCredential[];
  receiptSeq: number;
  ecritureSeq: number;
  referenceDate: string;
  examResults: ResultatExamen[];
  laureats: LaureatExcellence[];
  officialFees: OfficialFeeItem[];
  students: StudentRecord[];
  transactions: DjomyTransaction[];
  receipts: ReceiptRecord[];
  seances: ProgrammeSeance[];
  staff: StaffMember[];
  bulletins: BulletinPaie[];
  ecritures: EcritureComptable[];
  expenses: ExpenseRecord[];
  notifications: ParentNotification[];
  contactMessages: ContactMessage[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'platform-db.json');

const pendingOtps = new Map<string, PendingOtp>();

function createInitialDatabase(): PlatformDatabase {
  const referenceDate = '2026-12-17';

  const examResults: ResultatExamen[] = [
    { id: 'EX-2026-BAC', year: 2026, exam: 'Baccalauréat', cycle: 'Lycée', candidatesCount: 148, admittedCount: 136, successRatePercent: 91.9, mentionsPercent: 58.1 },
    { id: 'EX-2026-BEPC', year: 2026, exam: 'BEPC', cycle: 'Collège', candidatesCount: 185, admittedCount: 175, successRatePercent: 94.6, mentionsPercent: 64.3 },
    { id: 'EX-2026-CEPE', year: 2026, exam: 'CEPE', cycle: 'Primaire', candidatesCount: 210, admittedCount: 207, successRatePercent: 98.6, mentionsPercent: 79.0 },
    { id: 'EX-2025-BAC', year: 2025, exam: 'Baccalauréat', cycle: 'Lycée', candidatesCount: 140, admittedCount: 126, successRatePercent: 90.0, mentionsPercent: 54.3 },
    { id: 'EX-2025-BEPC', year: 2025, exam: 'BEPC', cycle: 'Collège', candidatesCount: 172, admittedCount: 160, successRatePercent: 93.0, mentionsPercent: 61.0 },
    { id: 'EX-2025-CEPE', year: 2025, exam: 'CEPE', cycle: 'Primaire', candidatesCount: 198, admittedCount: 194, successRatePercent: 98.0, mentionsPercent: 75.2 },
    { id: 'EX-2024-BAC', year: 2024, exam: 'Baccalauréat', cycle: 'Lycée', candidatesCount: 132, admittedCount: 117, successRatePercent: 88.6, mentionsPercent: 50.8 },
    { id: 'EX-2024-BEPC', year: 2024, exam: 'BEPC', cycle: 'Collège', candidatesCount: 165, admittedCount: 151, successRatePercent: 91.5, mentionsPercent: 58.2 },
    { id: 'EX-2024-CEPE', year: 2024, exam: 'CEPE', cycle: 'Primaire', candidatesCount: 190, admittedCount: 185, successRatePercent: 97.4, mentionsPercent: 72.1 },
    { id: 'EX-2023-BAC', year: 2023, exam: 'Baccalauréat', cycle: 'Lycée', candidatesCount: 125, admittedCount: 109, successRatePercent: 87.2, mentionsPercent: 48.0 },
  ];

  const laureats: LaureatExcellence[] = [
    {
      id: 'LAU-2026-01',
      studentId: 'ELV-2026-001',
      fullName: 'Aïssatou Camara',
      cohortYear: 2026,
      cycle: 'Lycée',
      examOrClass: 'Baccalauréat Sciences Mathématiques',
      mention: 'Très Bien',
      averageOutOf20: 18.42,
      distinctionNote: '1ère nationale — Olympiades de Mathématiques et Bourse d’Excellence.',
      photoUrl: '/src/assets/images/portrait_laureate_honneur_1797453814564.jpg',
      consentGranted: true,
    },
    {
      id: 'LAU-2025-01',
      studentId: 'ELV-2025-014',
      fullName: 'Thierno Amadou Diallo',
      cohortYear: 2025,
      cycle: 'Lycée',
      examOrClass: 'Baccalauréat Sciences Expérimentales',
      mention: 'Très Bien',
      averageOutOf20: 17.95,
      distinctionNote: 'Major régional en Sciences Physiques et Biologie.',
      consentGranted: true,
    },
    {
      id: 'LAU-2024-02',
      studentId: 'ELV-2024-031',
      fullName: 'Fatoumata Binta Barry',
      cohortYear: 2024,
      cycle: 'Collège',
      examOrClass: 'BEPC',
      mention: 'Très Bien',
      averageOutOf20: 18.10,
      distinctionNote: 'Prix d’éloquence francophone et major de promotion Collège.',
      consentGranted: true,
    },
    {
      id: 'LAU-2023-03',
      studentId: 'ELV-2023-009',
      fullName: 'Sékouba Kaba',
      cohortYear: 2023,
      cycle: 'Lycée',
      examOrClass: 'Baccalauréat Sciences Sociales',
      mention: 'Bien',
      averageOutOf20: 16.75,
      distinctionNote: 'Lauréat concours inter-lycées de dissertation économique.',
      consentGranted: false,
    },
    {
      id: 'LAU-2019-01',
      studentId: 'ELV-2019-002',
      fullName: 'Mariam Soumah',
      cohortYear: 2019,
      cycle: 'Lycée',
      examOrClass: 'Baccalauréat Sciences Mathématiques',
      mention: 'Très Bien',
      averageOutOf20: 17.64,
      distinctionNote: 'Aujourd’hui ingénieure en génie civil — promotion historique 2019.',
      consentGranted: true,
    },
    {
      id: 'LAU-2014-01',
      studentId: 'ELV-2014-005',
      fullName: 'Ousmane Keïta',
      cohortYear: 2014,
      cycle: 'Lycée',
      examOrClass: 'Baccalauréat Sciences Mathématiques',
      mention: 'Très Bien',
      averageOutOf20: 17.30,
      distinctionNote: 'Première promotion fondatrice du Groupe Scolaire Horizon Excellence.',
      consentGranted: true,
    },
  ];

  const officialFees: OfficialFeeItem[] = [
    { id: 'OF-MAT-INS', cycle: 'Maternelle', label: 'Inscription & Dossier annuel', period: 'Annuel', amountGnf: 650_000, dueDate: '2026-09-15' },
    { id: 'OF-MAT-TRI', cycle: 'Maternelle', label: 'Scolarité trimestrielle Maternelle', period: 'Par trimestre', amountGnf: 1_200_000, dueDate: '2026-12-20' },
    { id: 'OF-PRI-INS', cycle: 'Primaire', label: 'Inscription & Fournitures de base', period: 'Annuel', amountGnf: 750_000, dueDate: '2026-09-15' },
    { id: 'OF-PRI-TRI', cycle: 'Primaire', label: 'Scolarité trimestrielle Primaire', period: 'Par trimestre', amountGnf: 1_450_000, dueDate: '2026-12-20' },
    { id: 'OF-COL-INS', cycle: 'Collège', label: 'Inscription & Accès Labo', period: 'Annuel', amountGnf: 850_000, dueDate: '2026-09-15' },
    { id: 'OF-COL-TRI', cycle: 'Collège', label: 'Scolarité trimestrielle Collège', period: 'Par trimestre', amountGnf: 1_650_000, dueDate: '2026-12-20' },
    { id: 'OF-LYC-INS', cycle: 'Lycée', label: 'Inscription & Préparation Examens', period: 'Annuel', amountGnf: 950_000, dueDate: '2026-09-15' },
    { id: 'OF-LYC-TRI', cycle: 'Lycée', label: 'Scolarité trimestrielle Lycée', period: 'Par trimestre', amountGnf: 1_850_000, dueDate: '2026-12-20' },
    { id: 'OF-OPT-CAN', cycle: 'Primaire', label: 'Cantine scolaire (optionnelle)', period: 'Par trimestre', amountGnf: 600_000, dueDate: '2026-12-20' },
    { id: 'OF-OPT-TRS', cycle: 'Collège', label: 'Transport scolaire aller-retour (optionnel)', period: 'Par trimestre', amountGnf: 550_000, dueDate: '2026-12-20' },
  ];

  const students: StudentRecord[] = [
    {
      id: 'ELV-2026-001',
      fullName: 'Aïssatou Camara',
      cycle: 'Lycée',
      className: 'Terminale SM',
      parentName: 'M. Lansana Camara',
      parentPhoneMasked: '+224 622 •• •• 48',
      academicYear: '2026-2027',
      excellenceConsent: true,
      fees: [
        { id: 'FEE-001-INS', label: 'Inscription & Préparation Examens', amountGnf: 950_000, paidGnf: 950_000, dueDate: '2026-09-15', status: 'PAYE' },
        { id: 'FEE-001-T1', label: 'Scolarité Trimestre 1', amountGnf: 1_850_000, paidGnf: 1_850_000, dueDate: '2026-10-10', status: 'PAYE' },
        { id: 'FEE-001-T2', label: 'Scolarité Trimestre 2', amountGnf: 1_850_000, paidGnf: 0, dueDate: '2026-12-20', status: 'IMPAYE' },
      ],
      grades: [
        { subject: 'Mathématiques', coefficient: 5, noteOutOf20: 18.75, classAverageOutOf20: 13.40, teacherComment: 'Maîtrise remarquable des complexes et de l’analyse.' },
        { subject: 'Physique-Chimie', coefficient: 4, noteOutOf20: 18.20, classAverageOutOf20: 12.85, teacherComment: 'Démarche expérimentale rigoureuse.' },
        { subject: 'Français & Philosophie', coefficient: 3, noteOutOf20: 17.50, classAverageOutOf20: 13.10, teacherComment: 'Argumentation structurée et précise.' },
        { subject: 'Anglais', coefficient: 2, noteOutOf20: 18.00, classAverageOutOf20: 14.00, teacherComment: 'Expression orale et écrite fluide.' },
      ],
      termSummary: {
        termLabel: 'Trimestre 1 — 2026/2027',
        averageOutOf20: 18.21,
        rank: 1,
        classSize: 34,
        attendanceRatePercent: 99.2,
        generalAppreciation: 'Félicitations du Conseil de Classe. Travail exemplaire et régulier.',
      },
    },
    {
      id: 'ELV-2026-002',
      fullName: 'Mamadou Oury Bah',
      cycle: 'Collège',
      className: '3ème A',
      parentName: 'Mme Hadja Mariama Bah',
      parentPhoneMasked: '+224 628 •• •• 19',
      academicYear: '2026-2027',
      excellenceConsent: true,
      fees: [
        { id: 'FEE-002-INS', label: 'Inscription & Accès Labo', amountGnf: 850_000, paidGnf: 850_000, dueDate: '2026-09-15', status: 'PAYE' },
        { id: 'FEE-002-T1', label: 'Scolarité Trimestre 1', amountGnf: 1_650_000, paidGnf: 1_650_000, dueDate: '2026-10-10', status: 'PAYE' },
        { id: 'FEE-002-T2', label: 'Scolarité Trimestre 2', amountGnf: 1_650_000, paidGnf: 0, dueDate: '2026-12-20', status: 'IMPAYE' },
      ],
      grades: [
        { subject: 'Mathématiques', coefficient: 4, noteOutOf20: 15.50, classAverageOutOf20: 12.60, teacherComment: 'Bons progrès en géométrie analytique.' },
        { subject: 'Français', coefficient: 4, noteOutOf20: 16.00, classAverageOutOf20: 13.05, teacherComment: 'Rédactions soignées et vocabulaire riche.' },
        { subject: 'Sciences Physiques', coefficient: 3, noteOutOf20: 14.80, classAverageOutOf20: 12.20, teacherComment: 'Participation active en TP.' },
        { subject: 'Histoire-Géographie', coefficient: 2, noteOutOf20: 16.50, classAverageOutOf20: 13.50, teacherComment: 'Excellente culture générale.' },
      ],
      termSummary: {
        termLabel: 'Trimestre 1 — 2026/2027',
        averageOutOf20: 15.65,
        rank: 4,
        classSize: 38,
        attendanceRatePercent: 97.5,
        generalAppreciation: 'Tableau d’honneur. Poursuivre les efforts en Sciences Physiques.',
      },
    },
    {
      id: 'ELV-2026-003',
      fullName: 'Mariama Kouyaté',
      cycle: 'Primaire',
      className: 'CM2 A',
      parentName: 'M. Fodé Kouyaté',
      parentPhoneMasked: '+224 664 •• •• 73',
      academicYear: '2026-2027',
      excellenceConsent: true,
      fees: [
        { id: 'FEE-003-INS', label: 'Inscription & Fournitures', amountGnf: 750_000, paidGnf: 750_000, dueDate: '2026-09-15', status: 'PAYE' },
        { id: 'FEE-003-T1', label: 'Scolarité Trimestre 1', amountGnf: 1_450_000, paidGnf: 1_450_000, dueDate: '2026-10-10', status: 'PAYE' },
        { id: 'FEE-003-CAN', label: 'Cantine Trimestre 2', amountGnf: 600_000, paidGnf: 0, dueDate: '2026-12-20', status: 'IMPAYE' },
      ],
      grades: [
        { subject: 'Calcul & Problèmes', coefficient: 3, noteOutOf20: 17.00, classAverageOutOf20: 14.10, teacherComment: 'Raisonnement rapide et précis.' },
        { subject: 'Français & Dictée', coefficient: 3, noteOutOf20: 16.50, classAverageOutOf20: 13.80, teacherComment: 'Très bonne maîtrise de l’orthographe.' },
        { subject: 'Sciences d’Observation', coefficient: 2, noteOutOf20: 17.50, classAverageOutOf20: 14.50, teacherComment: 'Curiosité scientifique remarquée.' },
      ],
      termSummary: {
        termLabel: 'Trimestre 1 — 2026/2027',
        averageOutOf20: 16.94,
        rank: 2,
        classSize: 32,
        attendanceRatePercent: 98.8,
        generalAppreciation: 'Très bon trimestre. Élève sérieuse et bienveillante.',
      },
    },
    {
      id: 'ELV-2026-004',
      fullName: 'Ibrahima Sory Condé',
      cycle: 'Lycée',
      className: '1ère SS',
      parentName: 'Mme Aminata Condé',
      parentPhoneMasked: '+224 621 •• •• 82',
      academicYear: '2026-2027',
      excellenceConsent: false,
      fees: [
        { id: 'FEE-004-INS', label: 'Inscription & Préparation', amountGnf: 950_000, paidGnf: 950_000, dueDate: '2026-09-15', status: 'PAYE' },
        { id: 'FEE-004-T1', label: 'Scolarité Trimestre 1', amountGnf: 1_850_000, paidGnf: 1_000_000, dueDate: '2026-10-10', status: 'PARTIEL' },
      ],
      grades: [
        { subject: 'Économie & Gestion', coefficient: 4, noteOutOf20: 14.90, classAverageOutOf20: 12.70, teacherComment: 'Bon sens de l’analyse.' },
        { subject: 'Histoire-Géographie', coefficient: 4, noteOutOf20: 15.20, classAverageOutOf20: 13.00, teacherComment: 'Devoirs synthétiques et clairs.' },
        { subject: 'Mathématiques Appliquées', coefficient: 3, noteOutOf20: 13.60, classAverageOutOf20: 11.90, teacherComment: 'Ensemble satisfaisant.' },
      ],
      termSummary: {
        termLabel: 'Trimestre 1 — 2026/2027',
        averageOutOf20: 14.66,
        rank: 6,
        classSize: 36,
        attendanceRatePercent: 95.4,
        generalAppreciation: 'Résultats honorables. Régulariser les exercices de mathématiques.',
      },
    },
  ];

  // Seed 3 confirmed DJOMY transactions dated 2026-12-17 so daily reconciliation works immediately
  const transactions: DjomyTransaction[] = [
    {
      id: 'TX-SEED-001',
      referenceDjomy: 'DJM-2026-84101',
      studentId: 'ELV-2026-001',
      studentName: 'Aïssatou Camara',
      feeId: 'FEE-001-T1',
      feeLabel: 'Scolarité Trimestre 1',
      amountGnf: 1_850_000,
      channel: 'ORANGE_MONEY',
      status: 'CONFIRME',
      paymentLink: 'https://pay.djomy.africa/checkout/DJM-2026-84101',
      qrPayload: 'DJOMY|DJM-2026-84101|ELV-2026-001|1850000|GNF',
      webhookVerified: true,
      webhookSignatureValid: true,
      createdAt: '2026-12-17T08:12:00.000Z',
      confirmedAt: '2026-12-17T08:12:45.000Z',
      receiptNumber: 'REC-2026-000001',
    },
    {
      id: 'TX-SEED-002',
      referenceDjomy: 'DJM-2026-84102',
      studentId: 'ELV-2026-002',
      studentName: 'Mamadou Oury Bah',
      feeId: 'FEE-002-T1',
      feeLabel: 'Scolarité Trimestre 1',
      amountGnf: 1_650_000,
      channel: 'MTN_MOMO',
      status: 'CONFIRME',
      paymentLink: 'https://pay.djomy.africa/checkout/DJM-2026-84102',
      qrPayload: 'DJOMY|DJM-2026-84102|ELV-2026-002|1650000|GNF',
      webhookVerified: true,
      webhookSignatureValid: true,
      createdAt: '2026-12-17T09:05:00.000Z',
      confirmedAt: '2026-12-17T09:05:32.000Z',
      receiptNumber: 'REC-2026-000002',
    },
    {
      id: 'TX-SEED-003',
      referenceDjomy: 'DJM-2026-84103',
      studentId: 'ELV-2026-003',
      studentName: 'Mariama Kouyaté',
      feeId: 'FEE-003-T1',
      feeLabel: 'Scolarité Trimestre 1',
      amountGnf: 1_450_000,
      channel: 'CARTE_BANCAIRE',
      status: 'CONFIRME',
      paymentLink: 'https://pay.djomy.africa/checkout/DJM-2026-84103',
      qrPayload: 'DJOMY|DJM-2026-84103|ELV-2026-003|1450000|GNF',
      webhookVerified: true,
      webhookSignatureValid: true,
      createdAt: '2026-12-17T10:18:00.000Z',
      confirmedAt: '2026-12-17T10:18:19.000Z',
      receiptNumber: 'REC-2026-000003',
    },
  ];

  const receipts: ReceiptRecord[] = [
    {
      receiptNumber: 'REC-2026-000001',
      transactionId: 'TX-SEED-001',
      referenceDjomy: 'DJM-2026-84101',
      studentId: 'ELV-2026-001',
      studentName: 'Aïssatou Camara',
      className: 'Terminale SM',
      feeLabel: 'Scolarité Trimestre 1',
      amountGnf: 1_850_000,
      channel: 'ORANGE_MONEY',
      issuedAt: '2026-12-17T08:12:45.000Z',
      integrityDigest: crypto.createHash('sha256').update('REC-2026-000001:DJM-2026-84101').digest('hex').slice(0, 16),
    },
    {
      receiptNumber: 'REC-2026-000002',
      transactionId: 'TX-SEED-002',
      referenceDjomy: 'DJM-2026-84102',
      studentId: 'ELV-2026-002',
      studentName: 'Mamadou Oury Bah',
      className: '3ème A',
      feeLabel: 'Scolarité Trimestre 1',
      amountGnf: 1_650_000,
      channel: 'MTN_MOMO',
      issuedAt: '2026-12-17T09:05:32.000Z',
      integrityDigest: crypto.createHash('sha256').update('REC-2026-000002:DJM-2026-84102').digest('hex').slice(0, 16),
    },
    {
      receiptNumber: 'REC-2026-000003',
      transactionId: 'TX-SEED-003',
      referenceDjomy: 'DJM-2026-84103',
      studentId: 'ELV-2026-003',
      studentName: 'Mariama Kouyaté',
      className: 'CM2 A',
      feeLabel: 'Scolarité Trimestre 1',
      amountGnf: 1_450_000,
      channel: 'CARTE_BANCAIRE',
      issuedAt: '2026-12-17T10:18:19.000Z',
      integrityDigest: crypto.createHash('sha256').update('REC-2026-000003:DJM-2026-84103').digest('hex').slice(0, 16),
    },
  ];

  // AM-03: Programme décomposé à la séance horaire
  const seances: ProgrammeSeance[] = [
    // Terminale SM — Mathématiques (VERT: à jour, 2 séances cette semaine dont 1 à émarger aujourd'hui)
    {
      id: 'SEA-01',
      academicYear: '2026-2027',
      trimestre: 'T1',
      mois: 'Décembre',
      semaineNum: 10,
      jourDate: '2026-12-08',
      horaire: '08:00 - 10:00',
      classe: 'Terminale SM',
      matiere: 'Mathématiques',
      chapitre: 'Nombres complexes — Module et argument',
      objectif: 'Forme trigonométrique et formule de Moivre',
      teacherId: 'ENS-01',
      teacherName: 'M. Boubacar Diallo',
      status: 'EMARGEE',
      emargement: {
        signedAt: '2026-12-08T10:02:00.000Z',
        teacherId: 'ENS-01',
        teacherName: 'M. Boubacar Diallo',
        immutableHash: 'EM-98A4F102',
      },
    },
    {
      id: 'SEA-02',
      academicYear: '2026-2027',
      trimestre: 'T1',
      mois: 'Décembre',
      semaineNum: 10,
      jourDate: '2026-12-10',
      horaire: '08:00 - 10:00',
      classe: 'Terminale SM',
      matiere: 'Mathématiques',
      chapitre: 'Équations du second degré dans C',
      objectif: 'Résolution et interprétation géométrique',
      teacherId: 'ENS-01',
      teacherName: 'M. Boubacar Diallo',
      status: 'EMARGEE',
      emargement: {
        signedAt: '2026-12-10T10:04:00.000Z',
        teacherId: 'ENS-01',
        teacherName: 'M. Boubacar Diallo',
        immutableHash: 'EM-71C9B204',
      },
    },
    {
      id: 'SEA-03',
      academicYear: '2026-2027',
      trimestre: 'T1',
      mois: 'Décembre',
      semaineNum: 11,
      jourDate: '2026-12-15',
      horaire: '08:00 - 10:00',
      classe: 'Terminale SM',
      matiere: 'Mathématiques',
      chapitre: 'Limites et continuité',
      objectif: 'Théorème des valeurs intermédiaires',
      teacherId: 'ENS-01',
      teacherName: 'M. Boubacar Diallo',
      status: 'EMARGEE',
      emargement: {
        signedAt: '2026-12-15T10:01:00.000Z',
        teacherId: 'ENS-01',
        teacherName: 'M. Boubacar Diallo',
        immutableHash: 'EM-44D2E819',
      },
    },
    {
      id: 'SEA-04',
      academicYear: '2026-2027',
      trimestre: 'T1',
      mois: 'Décembre',
      semaineNum: 11,
      jourDate: '2026-12-17',
      horaire: '10:15 - 12:15',
      classe: 'Terminale SM',
      matiere: 'Mathématiques',
      chapitre: 'Dérivabilité et étude de fonctions',
      objectif: 'Courbes paramétrées et asymptotes obliques',
      teacherId: 'ENS-01',
      teacherName: 'M. Boubacar Diallo',
      status: 'PLANIFIEE',
    },
    {
      id: 'SEA-05',
      academicYear: '2026-2027',
      trimestre: 'T1',
      mois: 'Décembre',
      semaineNum: 12,
      jourDate: '2026-12-19',
      horaire: '08:00 - 10:00',
      classe: 'Terminale SM',
      matiere: 'Mathématiques',
      chapitre: 'Primitives et intégrales',
      objectif: 'Calcul d’aires planes',
      teacherId: 'ENS-01',
      teacherName: 'M. Boubacar Diallo',
      status: 'PLANIFIEE',
    },

    // Terminale SM — Physique-Chimie (ROUGE: > 2 semaines de retard = 5 séances non émargées)
    {
      id: 'SEA-06',
      academicYear: '2026-2027',
      trimestre: 'T1',
      mois: 'Novembre',
      semaineNum: 8,
      jourDate: '2026-11-24',
      horaire: '14:00 - 16:00',
      classe: 'Terminale SM',
      matiere: 'Physique-Chimie',
      chapitre: 'Cinématique du point matériel',
      objectif: 'Vecteurs vitesse et accélération',
      teacherId: 'ENS-02',
      teacherName: 'Mme Fatoumata Bah',
      status: 'EMARGEE',
      emargement: {
        signedAt: '2026-11-24T16:05:00.000Z',
        teacherId: 'ENS-02',
        teacherName: 'Mme Fatoumata Bah',
        immutableHash: 'EM-10A22F90',
      },
    },
    {
      id: 'SEA-07',
      academicYear: '2026-2027',
      trimestre: 'T1',
      mois: 'Novembre',
      semaineNum: 9,
      jourDate: '2026-11-28',
      horaire: '14:00 - 16:00',
      classe: 'Terminale SM',
      matiere: 'Physique-Chimie',
      chapitre: 'Lois de Newton et dynamique',
      objectif: 'Chute libre avec frottement',
      teacherId: 'ENS-02',
      teacherName: 'Mme Fatoumata Bah',
      status: 'NON_EMARGEE',
      postponeReason: 'Congrès scientifique régional — report demandé',
    },
    {
      id: 'SEA-08',
      academicYear: '2026-2027',
      trimestre: 'T1',
      mois: 'Décembre',
      semaineNum: 9,
      jourDate: '2026-12-01',
      horaire: '14:00 - 16:00',
      classe: 'Terminale SM',
      matiere: 'Physique-Chimie',
      chapitre: 'Mouvement des satellites',
      objectif: 'Lois de Kepler',
      teacherId: 'ENS-02',
      teacherName: 'Mme Fatoumata Bah',
      status: 'NON_EMARGEE',
      postponeReason: 'Matériel laboratoire en maintenance',
    },
    {
      id: 'SEA-09',
      academicYear: '2026-2027',
      trimestre: 'T1',
      mois: 'Décembre',
      semaineNum: 10,
      jourDate: '2026-12-05',
      horaire: '14:00 - 16:00',
      classe: 'Terminale SM',
      matiere: 'Physique-Chimie',
      chapitre: 'Dipôle RC et circuits transitoires',
      objectif: 'Constante de temps tau',
      teacherId: 'ENS-02',
      teacherName: 'Mme Fatoumata Bah',
      status: 'NON_EMARGEE',
    },
    {
      id: 'SEA-10',
      academicYear: '2026-2027',
      trimestre: 'T1',
      mois: 'Décembre',
      semaineNum: 10,
      jourDate: '2026-12-09',
      horaire: '14:00 - 16:00',
      classe: 'Terminale SM',
      matiere: 'Physique-Chimie',
      chapitre: 'Oscillations électriques RLC',
      objectif: 'Résonance en intensité',
      teacherId: 'ENS-02',
      teacherName: 'Mme Fatoumata Bah',
      status: 'NON_EMARGEE',
    },
    {
      id: 'SEA-11',
      academicYear: '2026-2027',
      trimestre: 'T1',
      mois: 'Décembre',
      semaineNum: 11,
      jourDate: '2026-12-12',
      horaire: '14:00 - 16:00',
      classe: 'Terminale SM',
      matiere: 'Physique-Chimie',
      chapitre: 'Acides et bases en solution aqueuse',
      objectif: 'Calcul de pH et dosage',
      teacherId: 'ENS-02',
      teacherName: 'Mme Fatoumata Bah',
      status: 'NON_EMARGEE',
    },
    {
      id: 'SEA-12',
      academicYear: '2026-2027',
      trimestre: 'T1',
      mois: 'Décembre',
      semaineNum: 11,
      jourDate: '2026-12-17',
      horaire: '14:00 - 16:00',
      classe: 'Terminale SM',
      matiere: 'Physique-Chimie',
      chapitre: 'Cinétique chimique — Rattrapage',
      objectif: 'Temps de demi-réaction',
      teacherId: 'ENS-02',
      teacherName: 'Mme Fatoumata Bah',
      status: 'PLANIFIEE',
    },

    // 3ème A — Français (ORANGE: 1 semaine de retard)
    {
      id: 'SEA-13',
      academicYear: '2026-2027',
      trimestre: 'T1',
      mois: 'Décembre',
      semaineNum: 10,
      jourDate: '2026-12-07',
      horaire: '08:00 - 10:00',
      classe: '3ème A',
      matiere: 'Français',
      chapitre: 'Le texte argumentatif',
      objectif: 'Connecteurs logiques et thèse/antithèse',
      teacherId: 'ENS-03',
      teacherName: 'M. Alpha Condé',
      status: 'EMARGEE',
      emargement: {
        signedAt: '2026-12-07T10:00:00.000Z',
        teacherId: 'ENS-03',
        teacherName: 'M. Alpha Condé',
        immutableHash: 'EM-33B19D02',
      },
    },
    {
      id: 'SEA-14',
      academicYear: '2026-2027',
      trimestre: 'T1',
      mois: 'Décembre',
      semaineNum: 10,
      jourDate: '2026-12-11',
      horaire: '10:15 - 12:15',
      classe: '3ème A',
      matiere: 'Français',
      chapitre: 'Figures de style et poésie africaine',
      objectif: 'Analyse de texte littéraire',
      teacherId: 'ENS-03',
      teacherName: 'M. Alpha Condé',
      status: 'NON_EMARGEE',
      postponeReason: 'Devoir surveillé BEPC blanc organisé sur le créneau',
    },
    {
      id: 'SEA-15',
      academicYear: '2026-2027',
      trimestre: 'T1',
      mois: 'Décembre',
      semaineNum: 11,
      jourDate: '2026-12-14',
      horaire: '08:00 - 10:00',
      classe: '3ème A',
      matiere: 'Français',
      chapitre: 'La concordance des temps',
      objectif: 'Subjonctif et conditionnel',
      teacherId: 'ENS-03',
      teacherName: 'M. Alpha Condé',
      status: 'NON_EMARGEE',
    },
    {
      id: 'SEA-16',
      academicYear: '2026-2027',
      trimestre: 'T1',
      mois: 'Décembre',
      semaineNum: 11,
      jourDate: '2026-12-17',
      horaire: '15:00 - 17:00',
      classe: '3ème A',
      matiere: 'Français',
      chapitre: 'Méthodologie de la rédaction BEPC',
      objectif: 'Plan détaillé et introduction',
      teacherId: 'ENS-03',
      teacherName: 'M. Alpha Condé',
      status: 'PLANIFIEE',
    },
  ];

  const staff: StaffMember[] = [
    {
      id: 'RH-001',
      fullName: 'M. Boubacar Diallo',
      roleTitle: 'Professeur Principal Mathématiques (Lycée)',
      category: 'Enseignant',
      baseSalaryGnf: 3_800_000,
      sessionBonusGnf: 80_000,
      missedSessionDeductionGnf: 60_000,
      fixedAllowanceGnf: 350_000,
      teacherId: 'ENS-01',
    },
    {
      id: 'RH-002',
      fullName: 'Mme Fatoumata Bah',
      roleTitle: 'Professeure de Physique-Chimie',
      category: 'Enseignant',
      baseSalaryGnf: 3_500_000,
      sessionBonusGnf: 75_000,
      missedSessionDeductionGnf: 50_000,
      fixedAllowanceGnf: 300_000,
      teacherId: 'ENS-02',
    },
    {
      id: 'RH-003',
      fullName: 'M. Alpha Condé',
      roleTitle: 'Professeur de Français (Collège)',
      category: 'Enseignant',
      baseSalaryGnf: 3_100_000,
      sessionBonusGnf: 65_000,
      missedSessionDeductionGnf: 45_000,
      fixedAllowanceGnf: 250_000,
      teacherId: 'ENS-03',
    },
    {
      id: 'RH-004',
      fullName: 'M. Mamadou Saliou Sow',
      roleTitle: 'Directeur des Études & Gouvernance',
      category: 'Administration',
      baseSalaryGnf: 5_200_000,
      sessionBonusGnf: 0,
      missedSessionDeductionGnf: 0,
      fixedAllowanceGnf: 800_000,
    },
  ];

  // Build seed validated payslip for RH-004 (Administration) + draft for teachers
  const calcDir = computePayslipCalculation(staff[3], 0, 0, 0, 0);
  const seedBulletinDir: BulletinPaie = {
    id: 'BP-2026-11-RH004',
    staffId: staff[3].id,
    staffName: staff[3].fullName,
    roleTitle: staff[3].roleTitle,
    periodMonth: '2026-11',
    ...calcDir,
    emargedSessionsCount: 0,
    unmarkedSessionsCount: 0,
    status: 'VALIDE',
    validatedAt: '2026-11-30T16:00:00.000Z',
  };

  const expenses: ExpenseRecord[] = [
    {
      id: 'DEP-2026-001',
      date: '2026-12-10',
      vendor: 'LaboScience Afrique',
      category: 'Fournitures pédagogiques',
      compteCharge: '605',
      compteLib: 'Autres achats et fournitures scolaires',
      description: 'Réactifs chimie et verrerie laboratoire Terminale SM',
      amountGnf: 920_000,
      status: 'VALIDEE',
      validatedBy: 'Direction Générale',
    },
    {
      id: 'DEP-2026-002',
      date: '2026-12-14',
      vendor: 'Énergie Guinée Services',
      category: 'Entretien & Énergie',
      compteCharge: '624',
      compteLib: 'Entretien, réparations et maintenance campus',
      description: 'Maintenance groupe électrogène et climatisation bibliothèque',
      amountGnf: 640_000,
      status: 'VALIDEE',
      validatedBy: 'Direction Générale',
    },
  ];

  let ecSeq = 1;
  const ecritures: EcritureComptable[] = [];
  for (const tx of transactions) {
    ecritures.push(...generateOhadaEntriesForDjomyPayment(tx, tx.receiptNumber!, ecSeq++));
  }
  ecritures.push(...generateOhadaEntriesForPayslipValidation(seedBulletinDir, ecSeq++));
  for (const exp of expenses) {
    ecritures.push(...generateOhadaEntriesForExpense(exp, ecSeq++));
  }

  const notifications: ParentNotification[] = [
    {
      id: 'NOTIF-001',
      title: 'Ouverture des paiements Trimestre 2 via DJOMY Africa',
      message: 'Les règlements du 2ème trimestre sont désormais disponibles par Orange Money, MTN MoMo et carte bancaire avec reçu instantané.',
      targetScope: 'TOUS',
      targetValue: 'Tous les cycles',
      channel: 'PWA_PUSH',
      sentAt: '2026-12-10T09:00:00.000Z',
      recipientCount: 543,
      category: 'FINANCE',
    },
    {
      id: 'NOTIF-002',
      title: 'Publication des bulletins du Trimestre 1',
      message: 'Les bulletins officiels du Trimestre 1 sont téléchargeables au format PDF depuis votre Espace Parents sécurisé.',
      targetScope: 'TOUS',
      targetValue: 'Tous les cycles',
      channel: 'PORTAIL',
      sentAt: '2026-12-15T17:30:00.000Z',
      recipientCount: 543,
      category: 'PEDAGOGIE',
    },
    {
      id: 'NOTIF-003',
      title: 'Rappel échéance scolarité — 20 décembre 2026',
      message: 'Merci de régulariser les soldes du Trimestre 2 avant le 20 décembre via votre lien DJOMY Africa.',
      targetScope: 'IMPAYES',
      targetValue: 'Comptes avec solde ouvert',
      channel: 'PWA_PUSH',
      sentAt: '2026-12-16T11:00:00.000Z',
      recipientCount: 112,
      category: 'FINANCE',
    },
  ];

  return {
    directionPasswordHash: null,
    teacherCredentials: [],
    receiptSeq: receipts.length,
    ecritureSeq: ecSeq - 1,
    referenceDate,
    examResults,
    laureats,
    officialFees,
    students,
    transactions,
    receipts,
    seances,
    staff,
    bulletins: [seedBulletinDir],
    ecritures,
    expenses,
    notifications,
    contactMessages: [],
  };
}

let cachedDb: PlatformDatabase | null = null;

export function loadDb(): PlatformDatabase {
  if (cachedDb) return cachedDb;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      cachedDb = JSON.parse(raw) as PlatformDatabase;
      return cachedDb;
    } catch {
      // Fallback cleanly to fresh DB if file corrupted
    }
  }
  cachedDb = createInitialDatabase();
  saveDb(cachedDb);
  return cachedDb;
}

export function saveDb(db: PlatformDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  cachedDb = db;
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

export function getPendingOtpStore(): Map<string, PendingOtp> {
  return pendingOtps;
}
