import { jsPDF } from 'jspdf';
import {
  formatGnf,
  type BulletinPaie,
  type ReceiptRecord,
  type StudentRecord,
} from '../shared/domain';

export function downloadBulletinPdf(student: StudentRecord): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 34, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text('GROUPE SCOLAIRE HORIZON EXCELLENCE', 16, 14);
  doc.setFontSize(10);
  doc.text(`Bulletin Scolaire Officiel — ${student.termSummary.termLabel}`, 16, 22);
  doc.text(`Année scolaire ${student.academicYear} · Conakry`, 16, 28);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.text(`Élève : ${student.fullName}`, 16, 46);
  doc.text(`Matricule : ${student.id}`, 16, 53);
  doc.text(`Classe : ${student.className} (${student.cycle})`, 115, 46);
  doc.text(`Parent référent : ${student.parentName}`, 115, 53);

  doc.setDrawColor(226, 232, 240);
  doc.line(16, 59, 194, 59);

  let y = 68;
  doc.setFontSize(9.5);
  doc.setFillColor(241, 245, 249);
  doc.rect(16, y - 5, 178, 8, 'F');
  doc.text('Matière', 18, y);
  doc.text('Coeff.', 82, y);
  doc.text('Note / 20', 100, y);
  doc.text('Moy. Classe', 124, y);
  doc.text('Appréciation', 150, y);
  y += 9;

  for (const grade of student.grades) {
    doc.text(grade.subject.slice(0, 32), 18, y);
    doc.text(String(grade.coefficient), 85, y);
    doc.text(grade.noteOutOf20.toFixed(2), 102, y);
    doc.text(grade.classAverageOutOf20.toFixed(2), 128, y);
    const wrapped = doc.splitTextToSize(grade.teacherComment, 44) as string[];
    doc.text(wrapped[0] ?? '', 150, y);
    y += 9;
    doc.setDrawColor(241, 245, 249);
    doc.line(16, y - 4, 194, y - 4);
  }

  y += 6;
  doc.setFillColor(248, 250, 252);
  doc.rect(16, y, 178, 28, 'FD');
  doc.setFontSize(11);
  doc.text(`Moyenne Générale : ${student.termSummary.averageOutOf20.toFixed(2)} / 20`, 22, y + 9);
  doc.text(
    `Rang : ${student.termSummary.rank}e / ${student.termSummary.classSize} élèves`,
    115,
    y + 9,
  );
  doc.setFontSize(9.5);
  doc.text(`Assiduité : ${student.termSummary.attendanceRatePercent}%`, 22, y + 17);
  doc.text(`Décision : ${student.termSummary.generalAppreciation}`, 22, y + 23);

  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Document officiel émis par Horizon Excellence — Vérifiable via le matricule élève.',
    16,
    280,
  );
  doc.save(`Bulletin-${student.id}-T1.pdf`);
}

export function downloadReceiptPdf(receipt: ReceiptRecord): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a5' });
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 148, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.text('HORIZON EXCELLENCE — REÇU OFFICIEL', 12, 12);
  doc.setFontSize(9);
  doc.text(`Paiement certifié DJOMY Africa · N° ${receipt.receiptNumber}`, 12, 20);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  const rows: Array<[string, string]> = [
    ['Numéro de reçu', receipt.receiptNumber],
    ['Référence DJOMY', receipt.referenceDjomy],
    ['Canal de paiement', receipt.channel.replace('_', ' ')],
    ['Date d’émission', receipt.issuedAt.slice(0, 19).replace('T', ' ')],
    ['Matricule élève', receipt.studentId],
    ['Nom de l’élève', receipt.studentName],
    ['Classe', receipt.className],
    ['Libellé frais', receipt.feeLabel],
    ['Montant encaissé', formatGnf(receipt.amountGnf)],
    ['Empreinte intégrité', receipt.integrityDigest],
  ];

  let y = 42;
  for (const [label, value] of rows) {
    doc.setTextColor(100, 116, 139);
    doc.text(label, 12, y);
    doc.setTextColor(15, 23, 42);
    doc.text(value, 62, y);
    doc.setDrawColor(226, 232, 240);
    doc.line(12, y + 3, 136, y + 3);
    y += 11;
  }

  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Quittance générée automatiquement après confirmation webhook signée DJOMY.', 12, 190);
  doc.save(`${receipt.receiptNumber}.pdf`);
}

export function downloadPayslipPdf(bulletin: BulletinPaie): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 30, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text('BULLETIN DE PAIE — SYSCOHADA / OHADA', 16, 13);
  doc.setFontSize(9.5);
  doc.text(`Groupe Scolaire Horizon Excellence · Période : ${bulletin.periodMonth}`, 16, 22);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.text(`Collaborateur : ${bulletin.staffName}`, 16, 42);
  doc.text(`Fonction : ${bulletin.roleTitle}`, 16, 49);
  doc.text(`Identifiant RH : ${bulletin.staffId} · Statut : ${bulletin.status}`, 16, 56);

  const lines: Array<[string, string, string]> = [
    ['Compte 661 — Salaire de base', '-', formatGnf(bulletin.baseSalaryGnf)],
    ['Compte 661 — Primes et indemnités fixes', '-', formatGnf(bulletin.primesGnf)],
    [
      `Compte 661 — Variables pédagogiques (${bulletin.emargedSessionsCount} séances émargées)`,
      '+',
      formatGnf(bulletin.variablesPedagogiquesGnf),
    ],
    ['Salaire Brut Soumis à Cotisation', '=', formatGnf(bulletin.grossSalaryGnf)],
    ['Compte 431 — Retenue CNSS Salariale (5%)', '-', formatGnf(bulletin.employeeSocialGnf)],
    [
      `Compte 421 — Retenues (${bulletin.unmarkedSessionsCount} séance(s) non émargée(s))`,
      '-',
      formatGnf(bulletin.retenuesGnf),
    ],
    ['Compte 664 / 431 — Charges Patronales CNSS (18%, info)', 'Info', formatGnf(bulletin.employerSocialGnf)],
    ['Compte 422 — Net à Payer', '=', formatGnf(bulletin.netPayableGnf)],
  ];

  let y = 72;
  for (const [label, op, val] of lines) {
    doc.setFontSize(10);
    doc.text(label, 16, y);
    doc.text(op, 140, y);
    doc.text(val, 194, y, { align: 'right' });
    doc.setDrawColor(226, 232, 240);
    doc.line(16, y + 3, 194, y + 3);
    y += 11;
  }

  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Écritures générées automatiquement selon la règle RG-07 (comptes 66, 42, 43, 52).',
    16,
    276,
  );
  doc.save(`Bulletin-Paie-${bulletin.periodMonth}-${bulletin.staffId}.pdf`);
}
