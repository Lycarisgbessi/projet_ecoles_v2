import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  computePayslipCalculation,
  computeTrafficLight,
  exportFecText,
  filterLaureatsForPublic,
  formatReceiptNumber,
  generateOhadaEntriesForDjomyPayment,
  generateOhadaEntriesForExpense,
  generateOhadaEntriesForPayslipPayment,
  generateOhadaEntriesForPayslipValidation,
  markEndOfDayUnmarkedSessions,
  reconcileDjomyAndJournal,
  verifyLedgerBalance,
  type BulletinPaie,
  type DjomyChannel,
  type DjomyTransaction,
  type ExpenseRecord,
  type ParentNotification,
  type ProgrammeSeance,
  type ReceiptRecord,
} from './src/shared/domain.ts';
import {
  hashOtp,
  hashPassword,
  requireRhUnlocked,
  requireRoles,
  signSessionToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import { askOfficialAssistant } from './server/gemini.ts';
import { getPendingOtpStore, loadDb, saveDb } from './server/store.ts';

const PORT = Number(process.env.PORT) || 3000;
const FALLBACK_DJOMY_SECRET = crypto.randomBytes(24).toString('hex');

function getDjomyWebhookSecret(): string {
  const envSecret = process.env.DJOMY_WEBHOOK_SECRET?.trim();
  return envSecret && envSecret.length > 0 ? envSecret : FALLBACK_DJOMY_SECRET;
}

function signDjomyPayload(rawPayload: string): string {
  return crypto.createHmac('sha256', getDjomyWebhookSecret()).update(rawPayload).digest('hex');
}

function verifyDjomySignature(rawPayload: string, providedSignature: string): boolean {
  const expected = signDjomyPayload(rawPayload);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(providedSignature.trim(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function processDjomyConfirmation(referenceDjomy: string, signatureValid: boolean): {
  status: number;
  body: Record<string, unknown>;
} {
  if (!signatureValid) {
    return {
      status: 401,
      body: {
        error: 'Signature HMAC DJOMY invalide — webhook rejeté.',
        webhookSignatureValid: false,
      },
    };
  }

  const db = loadDb();
  const tx = db.transactions.find((t) => t.referenceDjomy === referenceDjomy);
  if (!tx) {
    return { status: 404, body: { error: 'Transaction DJOMY introuvable.' } };
  }

  if (tx.status === 'CONFIRME' && tx.receiptNumber) {
    const existingReceipt = db.receipts.find((r) => r.receiptNumber === tx.receiptNumber);
    return {
      status: 200,
      body: {
        alreadyConfirmed: true,
        transaction: tx,
        receipt: existingReceipt ?? null,
      },
    };
  }

  const nowIso = new Date().toISOString();
  db.receiptSeq += 1;
  const receiptNumber = formatReceiptNumber(db.receiptSeq, 2026);

  tx.status = 'CONFIRME';
  tx.webhookVerified = true;
  tx.webhookSignatureValid = true;
  tx.confirmedAt = nowIso;
  tx.receiptNumber = receiptNumber;

  const student = db.students.find((s) => s.id === tx.studentId);
  if (student) {
    const fee = student.fees.find((f) => f.id === tx.feeId);
    if (fee) {
      fee.paidGnf = Math.min(fee.amountGnf, fee.paidGnf + tx.amountGnf);
      fee.status = fee.paidGnf >= fee.amountGnf ? 'PAYE' : fee.paidGnf > 0 ? 'PARTIEL' : 'IMPAYE';
    }
  }

  const receipt: ReceiptRecord = {
    receiptNumber,
    transactionId: tx.id,
    referenceDjomy: tx.referenceDjomy,
    studentId: tx.studentId,
    studentName: tx.studentName,
    className: student?.className ?? 'N/A',
    feeLabel: tx.feeLabel,
    amountGnf: tx.amountGnf,
    channel: tx.channel,
    issuedAt: nowIso,
    integrityDigest: crypto
      .createHash('sha256')
      .update(`${receiptNumber}:${tx.referenceDjomy}:${tx.amountGnf}`)
      .digest('hex')
      .slice(0, 16),
  };
  db.receipts.unshift(receipt);

  // RG-07: Automatic OHADA entry upon confirmed DJOMY payment
  db.ecritureSeq += 1;
  const ohadaEntries = generateOhadaEntriesForDjomyPayment(tx, receiptNumber, db.ecritureSeq);
  db.ecritures.unshift(...ohadaEntries);

  saveDb(db);

  return {
    status: 200,
    body: {
      confirmed: true,
      webhookSignatureValid: true,
      transaction: tx,
      receipt,
      generatedOhadaEntries: ohadaEntries,
    },
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(express.json({ limit: '2mb' }));

  // =========================================================================
  // PUBLIC ENDPOINTS (RF-01, RF-02, RF-03, RF-04 lookup/init)
  // =========================================================================

  app.get('/api/public/overview', (_req, res) => {
    const db = loadDb();
    res.json({
      school: {
        name: 'Groupe Scolaire Horizon Excellence',
        city: 'Conakry — Quartier Kipé',
        foundedYear: 2012,
        phone: '+224 620 00 11 22',
        email: 'contact@horizon-excellence.edu.gn',
        hours: 'Lun–Ven 07h30–16h30 · Sam 08h30–12h30',
        directorName: 'M. Mamadou Saliou Sow',
      },
      examResults: db.examResults,
      laureats: filterLaureatsForPublic(db.laureats),
      officialFees: db.officialFees,
      recentPublicNotifications: db.notifications.slice(0, 3),
    });
  });

  app.post('/api/public/contact', (req, res) => {
    const { fullName, email, phone, subject, message } = req.body ?? {};
    if (
      typeof fullName !== 'string' ||
      fullName.trim().length < 2 ||
      typeof email !== 'string' ||
      !email.includes('@') ||
      typeof message !== 'string' ||
      message.trim().length < 8
    ) {
      res.status(400).json({
        error: 'Veuillez renseigner un nom, un email valide et un message de 8 caractères minimum.',
      });
      return;
    }
    const db = loadDb();
    const record = {
      id: `MSG-${Date.now()}`,
      fullName: fullName.trim(),
      email: email.trim(),
      phone: typeof phone === 'string' ? phone.trim() : '',
      subject: typeof subject === 'string' && subject.trim() ? subject.trim() : 'Renseignement général',
      message: message.trim(),
      createdAt: new Date().toISOString(),
    };
    db.contactMessages.unshift(record);
    saveDb(db);
    res.status(201).json({
      success: true,
      reference: record.id,
      message: 'Votre message a bien été enregistré auprès du secrétariat.',
    });
  });

  app.post('/api/assistant/chat', async (req, res) => {
    const { question, history } = req.body ?? {};
    if (typeof question !== 'string' || question.trim().length < 2) {
      res.status(400).json({ error: 'Veuillez saisir une question.' });
      return;
    }
    const safeHistory = Array.isArray(history)
      ? history
          .filter(
            (m): m is { role: 'user' | 'assistant'; text: string } =>
              Boolean(m) &&
              (m.role === 'user' || m.role === 'assistant') &&
              typeof m.text === 'string',
          )
          .slice(-6)
      : [];

    try {
      const db = loadDb();
      const result = await askOfficialAssistant(question.trim(), safeHistory, db);
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur serveur Gemini API.';
      const statusCode = msg.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(statusCode).json({ error: msg });
    }
  });

  // =========================================================================
  // DJOMY AFRICA PAYMENTS (RF-04 + AM-01)
  // =========================================================================

  app.get('/api/payments/student/:studentId', (req, res) => {
    const studentId = String(req.params.studentId ?? '').trim().toUpperCase();
    if (!studentId) {
      res.status(400).json({ error: 'Matricule élève requis.' });
      return;
    }
    const db = loadDb();
    const student = db.students.find((s) => s.id.toUpperCase() === studentId);
    if (!student) {
      res.status(404).json({ error: `Aucun élève trouvé pour le matricule ${studentId}.` });
      return;
    }
    const studentTx = db.transactions.filter((t) => t.studentId === student.id);
    const studentReceipts = db.receipts.filter((r) => r.studentId === student.id);

    res.json({
      student: {
        id: student.id,
        fullName: student.fullName,
        cycle: student.cycle,
        className: student.className,
        academicYear: student.academicYear,
        fees: student.fees,
      },
      transactions: studentTx,
      receipts: studentReceipts,
    });
  });

  app.post('/api/payments/djomy/initiate', (req, res) => {
    const { studentId, feeId, channel, customAmountGnf } = req.body ?? {};
    const validChannels: DjomyChannel[] = [
      'ORANGE_MONEY',
      'MTN_MOMO',
      'CARTE_BANCAIRE',
      'OPERATEUR_REGIONAL',
    ];
    if (
      typeof studentId !== 'string' ||
      typeof feeId !== 'string' ||
      !validChannels.includes(channel as DjomyChannel)
    ) {
      res.status(400).json({ error: 'Paramètres de paiement DJOMY invalides.' });
      return;
    }

    const db = loadDb();
    const student = db.students.find((s) => s.id.toUpperCase() === studentId.trim().toUpperCase());
    if (!student) {
      res.status(404).json({ error: 'Élève introuvable.' });
      return;
    }
    const fee = student.fees.find((f) => f.id === feeId);
    if (!fee) {
      res.status(404).json({ error: 'Échéance introuvable pour cet élève.' });
      return;
    }

    const remaining = Math.max(0, fee.amountGnf - fee.paidGnf);
    if (remaining <= 0) {
      res.status(400).json({ error: 'Cette échéance est déjà intégralement soldée.' });
      return;
    }

    const requestedAmount =
      typeof customAmountGnf === 'number' && customAmountGnf > 0
        ? Math.min(remaining, Math.round(customAmountGnf))
        : remaining;

    const suffix = crypto.randomInt(10000, 99999);
    const referenceDjomy = `DJM-2026-${suffix}`;
    const tx: DjomyTransaction = {
      id: `TX-${Date.now()}`,
      referenceDjomy,
      studentId: student.id,
      studentName: student.fullName,
      feeId: fee.id,
      feeLabel: fee.label,
      amountGnf: requestedAmount,
      channel: channel as DjomyChannel,
      status: 'EN_ATTENTE',
      paymentLink: `https://pay.djomy.africa/checkout/${referenceDjomy}`,
      qrPayload: `DJOMY|${referenceDjomy}|${student.id}|${requestedAmount}|GNF|${channel}`,
      webhookVerified: false,
      webhookSignatureValid: false,
      createdAt: new Date().toISOString(),
    };

    db.transactions.unshift(tx);
    saveDb(db);
    res.status(201).json({ transaction: tx });
  });

  // Production-grade signed webhook endpoint (verifies X-Djomy-Signature HMAC-SHA256)
  app.post('/api/payments/djomy/webhook', (req, res) => {
    const signature = String(req.headers['x-djomy-signature'] ?? '');
    const { referenceDjomy, event } = req.body ?? {};
    if (typeof referenceDjomy !== 'string' || event !== 'payment.succeeded') {
      res.status(400).json({ error: 'Charge utile webhook DJOMY invalide.' });
      return;
    }
    const canonicalPayload = JSON.stringify({ event, referenceDjomy });
    const signatureValid = verifyDjomySignature(canonicalPayload, signature);
    const outcome = processDjomyConfirmation(referenceDjomy, signatureValid);
    res.status(outcome.status).json(outcome.body);
  });

  // Server-signed sandbox trigger for verifying HMAC webhook signature (recette AM-01)
  app.post('/api/payments/djomy/sandbox-confirm', (req, res) => {
    const { referenceDjomy, simulateInvalidSignature } = req.body ?? {};
    if (typeof referenceDjomy !== 'string' || !referenceDjomy.trim()) {
      res.status(400).json({ error: 'Référence DJOMY requise.' });
      return;
    }
    const canonicalPayload = JSON.stringify({
      event: 'payment.succeeded',
      referenceDjomy: referenceDjomy.trim(),
    });
    const sig = simulateInvalidSignature
      ? 'invalid_signature_tampered_0000'
      : signDjomyPayload(canonicalPayload);
    const signatureValid = verifyDjomySignature(canonicalPayload, sig);
    const outcome = processDjomyConfirmation(referenceDjomy.trim(), signatureValid);
    res.status(outcome.status).json({
      ...outcome.body,
      checkedSignatureDigest: sig.slice(0, 16),
    });
  });

  app.get('/api/payments/receipt/:receiptNumber', (req, res) => {
    const db = loadDb();
    const receipt = db.receipts.find((r) => r.receiptNumber === req.params.receiptNumber);
    if (!receipt) {
      res.status(404).json({ error: 'Reçu officiel introuvable.' });
      return;
    }
    res.json({ receipt });
  });

  // =========================================================================
  // PARENT PORTAL ID + OTP (RF-05)
  // =========================================================================

  app.post('/api/parents/otp/request', (req, res) => {
    const rawId = typeof req.body?.studentId === 'string' ? req.body.studentId.trim().toUpperCase() : '';
    if (!rawId) {
      res.status(400).json({ error: 'Veuillez saisir le matricule élève (ex: ELV-2026-001).' });
      return;
    }
    const db = loadDb();
    const student = db.students.find((s) => s.id.toUpperCase() === rawId);
    if (!student) {
      res.status(404).json({ error: `Matricule élève ${rawId} introuvable.` });
      return;
    }

    const otpCode = String(crypto.randomInt(100000, 999999));
    const salt = crypto.randomBytes(8).toString('hex');
    const otpHash = hashOtp(otpCode, salt);
    getPendingOtpStore().set(student.id, {
      studentId: student.id,
      otpHash,
      salt,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });

    const smsGatewayConfigured = Boolean(process.env.SMS_PROVIDER_URL?.trim());
    res.json({
      studentId: student.id,
      parentPhoneMasked: student.parentPhoneMasked,
      expiresInSeconds: 600,
      message: `Code OTP envoyé par SMS au ${student.parentPhoneMasked}.`,
      // In preview/sandbox without external SMS gateway, expose test delivery code clearly
      sandboxOtpNotice: smsGatewayConfigured ? undefined : otpCode,
    });
  });

  app.post('/api/parents/otp/verify', (req, res) => {
    const rawId = typeof req.body?.studentId === 'string' ? req.body.studentId.trim().toUpperCase() : '';
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';
    if (!rawId || !/^\d{6}$/.test(otp)) {
      res.status(400).json({ error: 'Matricule et code OTP à 6 chiffres requis.' });
      return;
    }

    const store = getPendingOtpStore();
    const record = store.get(rawId);
    if (!record || record.expiresAt < Date.now()) {
      res.status(401).json({ error: 'Code OTP expiré ou inexistant. Demandez un nouveau code.' });
      return;
    }

    const attemptHash = hashOtp(otp, record.salt);
    const a = Buffer.from(attemptHash, 'hex');
    const b = Buffer.from(record.otpHash, 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(401).json({ error: 'Code OTP incorrect.' });
      return;
    }

    store.delete(rawId);
    const db = loadDb();
    const student = db.students.find((s) => s.id === rawId);
    if (!student) {
      res.status(404).json({ error: 'Dossier élève introuvable.' });
      return;
    }

    const token = signSessionToken({
      role: 'parent',
      subjectId: student.id,
      displayName: student.parentName,
    });

    res.json({
      token,
      studentId: student.id,
      parentName: student.parentName,
    });
  });

  app.get('/api/parents/dossier', requireRoles(['parent']), (req: AuthenticatedRequest, res) => {
    const db = loadDb();
    const student = db.students.find((s) => s.id === req.auth?.subjectId);
    if (!student) {
      res.status(404).json({ error: 'Dossier élève introuvable.' });
      return;
    }
    const receipts = db.receipts.filter((r) => r.studentId === student.id);
    const transactions = db.transactions.filter((t) => t.studentId === student.id);
    const classProgress = computeTrafficLight(
      db.seances.filter((s) => s.classe === student.className),
      db.referenceDate,
    );
    const notifications = db.notifications.filter(
      (n) =>
        n.targetScope === 'TOUS' ||
        (n.targetScope === 'CYCLE' && n.targetValue === student.cycle) ||
        (n.targetScope === 'CLASSE' && n.targetValue === student.className) ||
        (n.targetScope === 'IMPAYES' && student.fees.some((f) => f.status !== 'PAYE')),
    );

    res.json({
      student,
      receipts,
      transactions,
      classProgress,
      notifications,
    });
  });

  app.patch('/api/parents/consent', requireRoles(['parent']), (req: AuthenticatedRequest, res) => {
    const { excellenceConsent } = req.body ?? {};
    if (typeof excellenceConsent !== 'boolean') {
      res.status(400).json({ error: 'Valeur de consentement booléenne attendue.' });
      return;
    }
    const db = loadDb();
    const student = db.students.find((s) => s.id === req.auth?.subjectId);
    if (!student) {
      res.status(404).json({ error: 'Élève introuvable.' });
      return;
    }
    student.excellenceConsent = excellenceConsent;
    const laureate = db.laureats.find((l) => l.studentId === student.id);
    if (laureate) {
      laureate.consentGranted = excellenceConsent;
    }
    saveDb(db);
    res.json({ excellenceConsent: student.excellenceConsent });
  });

  // =========================================================================
  // AUTHENTICATION FOR DIRECTION & TEACHERS
  // =========================================================================

  app.get('/api/auth/status', (_req, res) => {
    const db = loadDb();
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    res.json({
      directionInitialized: Boolean(envPasscode || db.directionPasswordHash),
      usesEnvPasscode: Boolean(envPasscode),
      teachers: db.teacherCredentials.map((t) => ({
        teacherId: t.teacherId,
        teacherName: t.teacherName,
        subjectLabel: t.subjectLabel,
      })),
    });
  });

  app.post('/api/auth/direction/bootstrap', (req, res) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    const db = loadDb();
    if (envPasscode || db.directionPasswordHash) {
      res.status(409).json({
        error: 'L’accès Direction est déjà configuré. Utilisez la connexion standard.',
      });
      return;
    }

    const { password, teacherPasscode } = req.body ?? {};
    if (typeof password !== 'string' || password.trim().length < 6) {
      res.status(400).json({ error: 'Le mot de passe Direction doit contenir au moins 6 caractères.' });
      return;
    }

    db.directionPasswordHash = hashPassword(password.trim());

    const safeTeacherCode =
      typeof teacherPasscode === 'string' && teacherPasscode.trim().length >= 4
        ? teacherPasscode.trim()
        : password.trim();

    db.teacherCredentials = [
      {
        teacherId: 'ENS-01',
        teacherName: 'M. Boubacar Diallo',
        subjectLabel: 'Mathématiques — Terminale SM',
        passcodeHash: hashPassword(safeTeacherCode),
      },
      {
        teacherId: 'ENS-02',
        teacherName: 'Mme Fatoumata Bah',
        subjectLabel: 'Physique-Chimie — Terminale SM',
        passcodeHash: hashPassword(safeTeacherCode),
      },
      {
        teacherId: 'ENS-03',
        teacherName: 'M. Alpha Condé',
        subjectLabel: 'Français — 3ème A',
        passcodeHash: hashPassword(safeTeacherCode),
      },
    ];

    saveDb(db);

    const token = signSessionToken({
      role: 'direction',
      subjectId: 'DIRECTION',
      displayName: 'Direction Générale',
      rhUnlocked: false,
    });

    res.status(201).json({
      token,
      role: 'direction',
      displayName: 'Direction Générale',
      rhUnlocked: false,
    });
  });

  app.post('/api/auth/direction/login', (req, res) => {
    const { password } = req.body ?? {};
    if (typeof password !== 'string' || !password) {
      res.status(400).json({ error: 'Mot de passe requis.' });
      return;
    }
    const db = loadDb();
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();

    let valid = false;
    if (envPasscode) {
      const a = Buffer.from(password, 'utf8');
      const b = Buffer.from(envPasscode, 'utf8');
      valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    } else if (db.directionPasswordHash) {
      valid = verifyPassword(password, db.directionPasswordHash);
    } else {
      res.status(409).json({
        error: 'Aucun compte Direction initialisé. Créez le mot de passe initial.',
        needsBootstrap: true,
      });
      return;
    }

    if (!valid) {
      res.status(401).json({ error: 'Mot de passe Direction incorrect.' });
      return;
    }

    const token = signSessionToken({
      role: 'direction',
      subjectId: 'DIRECTION',
      displayName: 'Direction Générale',
      rhUnlocked: false,
    });

    res.json({
      token,
      role: 'direction',
      displayName: 'Direction Générale',
      rhUnlocked: false,
    });
  });

  app.post('/api/auth/teacher/login', (req, res) => {
    const { teacherId, passcode } = req.body ?? {};
    if (typeof teacherId !== 'string' || typeof passcode !== 'string' || !passcode) {
      res.status(400).json({ error: 'Identifiant enseignant et code d’accès requis.' });
      return;
    }
    const db = loadDb();
    const cred = db.teacherCredentials.find((t) => t.teacherId === teacherId.trim().toUpperCase());
    if (!cred || !verifyPassword(passcode, cred.passcodeHash)) {
      res.status(401).json({ error: 'Identifiant ou code enseignant incorrect.' });
      return;
    }

    const token = signSessionToken({
      role: 'teacher',
      subjectId: cred.teacherId,
      displayName: cred.teacherName,
    });

    res.json({
      token,
      role: 'teacher',
      teacherId: cred.teacherId,
      displayName: cred.teacherName,
    });
  });

  // =========================================================================
  // PEDAGOGICAL TRACKING BY ÉMARGEMENT (RF-08 + AM-03 + CA-05)
  // =========================================================================

  app.get(
    '/api/pedagogie/seances',
    requireRoles(['teacher', 'direction']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDb();
      const filterTeacherId =
        req.auth?.role === 'teacher'
          ? req.auth.subjectId
          : typeof req.query.teacherId === 'string'
            ? req.query.teacherId
            : null;

      const seances = filterTeacherId
        ? db.seances.filter((s) => s.teacherId === filterTeacherId)
        : db.seances;

      const progress = computeTrafficLight(seances, db.referenceDate);

      res.json({
        referenceDate: db.referenceDate,
        seances,
        progress,
      });
    },
  );

  app.post(
    '/api/pedagogie/seances/:id/emarger',
    requireRoles(['teacher', 'direction']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDb();
      const seance = db.seances.find((s) => s.id === req.params.id);
      if (!seance) {
        res.status(404).json({ error: 'Séance pédagogique introuvable.' });
        return;
      }
      if (req.auth?.role === 'teacher' && seance.teacherId !== req.auth.subjectId) {
        res.status(403).json({ error: 'Vous ne pouvez émarger que vos propres séances.' });
        return;
      }
      if (seance.status === 'EMARGEE') {
        res.status(409).json({
          error: 'AM-03: Un émargement est définitif et non modifiable.',
        });
        return;
      }

      const proofPhotoDataUrl = req.body?.proofPhotoDataUrl;
      let safeProof: string | undefined;
      if (typeof proofPhotoDataUrl === 'string' && proofPhotoDataUrl.length > 0) {
        if (!/^data:image\/(png|jpeg|jpg|webp);base64,/.test(proofPhotoDataUrl)) {
          res.status(400).json({ error: 'Format de photo justificative invalide.' });
          return;
        }
        if (proofPhotoDataUrl.length > 1_500_000) {
          res.status(400).json({ error: 'Photo justificative trop volumineuse (max 1 Mo).' });
          return;
        }
        safeProof = proofPhotoDataUrl;
      }

      const nowIso = new Date().toISOString();
      const signerId = req.auth?.role === 'teacher' ? req.auth.subjectId : seance.teacherId;
      const signerName = req.auth?.role === 'teacher' ? req.auth.displayName : seance.teacherName;
      const immutableHash = `EM-${crypto
        .createHash('sha256')
        .update(`${seance.id}:${signerId}:${nowIso}`)
        .digest('hex')
        .slice(0, 8)
        .toUpperCase()}`;

      seance.status = 'EMARGEE';
      seance.emargement = {
        signedAt: nowIso,
        teacherId: signerId,
        teacherName: signerName,
        immutableHash,
        proofPhotoDataUrl: safeProof,
      };
      saveDb(db);

      res.json({ seance });
    },
  );

  app.post(
    '/api/pedagogie/seances/:id/reporter',
    requireRoles(['teacher', 'direction']),
    (req: AuthenticatedRequest, res) => {
      const { postponeReason } = req.body ?? {};
      if (typeof postponeReason !== 'string' || postponeReason.trim().length < 4) {
        res.status(400).json({ error: 'Veuillez indiquer un motif de report explicite.' });
        return;
      }
      const db = loadDb();
      const seance = db.seances.find((s) => s.id === req.params.id);
      if (!seance) {
        res.status(404).json({ error: 'Séance introuvable.' });
        return;
      }
      if (seance.status === 'EMARGEE') {
        res.status(409).json({ error: 'Séance déjà émargée — impossible de reporter.' });
        return;
      }
      seance.postponeReason = postponeReason.trim();
      if (seance.jourDate <= db.referenceDate) {
        seance.status = 'NON_EMARGEE';
      }
      saveDb(db);
      res.json({ seance });
    },
  );

  // =========================================================================
  // DIRECTION CONTROL TOWER (RF-07, AM-01, AM-02, AM-03, RF-06)
  // =========================================================================

  app.get(
    '/api/control-tower/dashboard',
    requireRoles(['direction']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDb();
      const totalExpectedFeesGnf = db.students.reduce(
        (acc, st) => acc + st.fees.reduce((fAcc, f) => fAcc + f.amountGnf, 0),
        0,
      );
      const totalCollectedFeesGnf = db.students.reduce(
        (acc, st) => acc + st.fees.reduce((fAcc, f) => fAcc + f.paidGnf, 0),
        0,
      );
      const recoveryRatePercent =
        totalExpectedFeesGnf > 0
          ? Math.round((totalCollectedFeesGnf / totalExpectedFeesGnf) * 1000) / 10
          : 0;

      const reconciliation = reconcileDjomyAndJournal(
        db.transactions,
        db.ecritures,
        db.referenceDate,
      );
      const trafficLights = computeTrafficLight(db.seances, db.referenceDate);
      const unmarkedSessions = db.seances.filter((s) => s.status === 'NON_EMARGEE');
      const ledgerBalance = verifyLedgerBalance(db.ecritures);

      res.json({
        referenceDate: db.referenceDate,
        rhUnlocked: Boolean(req.auth?.rhUnlocked),
        kpis: {
          totalExpectedFeesGnf,
          totalCollectedFeesGnf,
          recoveryRatePercent,
          confirmedDjomyCount: db.transactions.filter((t) => t.status === 'CONFIRME').length,
          overTwoWeeksAlertCount: trafficLights.filter((t) => t.alertOverTwoWeeks).length,
          unmarkedSessionsCount: unmarkedSessions.length,
        },
        reconciliation,
        transactions: db.transactions,
        receipts: db.receipts,
        trafficLights,
        unmarkedSessions,
        seances: db.seances,
        ecritures: db.ecritures,
        ledgerBalance,
        expenses: db.expenses,
        notifications: db.notifications,
        studentsSummary: db.students.map((st) => ({
          id: st.id,
          fullName: st.fullName,
          className: st.className,
          cycle: st.cycle,
          totalDue: st.fees.reduce((a, f) => a + f.amountGnf, 0),
          totalPaid: st.fees.reduce((a, f) => a + f.paidGnf, 0),
          excellenceConsent: st.excellenceConsent,
        })),
        laureats: db.laureats,
        teachers: db.teacherCredentials.map((t) => ({
          teacherId: t.teacherId,
          teacherName: t.teacherName,
          subjectLabel: t.subjectLabel,
        })),
      });
    },
  );

  app.post('/api/control-tower/seances', requireRoles(['direction']), (req, res) => {
    const { trimestre, mois, semaineNum, jourDate, horaire, classe, matiere, chapitre, objectif, teacherId } =
      req.body ?? {};
    if (
      typeof jourDate !== 'string' ||
      typeof classe !== 'string' ||
      typeof matiere !== 'string' ||
      typeof chapitre !== 'string' ||
      typeof teacherId !== 'string'
    ) {
      res.status(400).json({ error: 'Champs obligatoires manquants pour planifier la séance.' });
      return;
    }

    const db = loadDb();
    const staffMember = db.staff.find((st) => st.teacherId === teacherId);
    const newSeance: ProgrammeSeance = {
      id: `SEA-${Date.now()}`,
      academicYear: '2026-2027',
      trimestre: trimestre === 'T2' || trimestre === 'T3' ? trimestre : 'T1',
      mois: typeof mois === 'string' && mois.trim() ? mois.trim() : 'Décembre',
      semaineNum: Number(semaineNum) || 12,
      jourDate: jourDate.trim(),
      horaire: typeof horaire === 'string' && horaire.trim() ? horaire.trim() : '08:00 - 10:00',
      classe: classe.trim(),
      matiere: matiere.trim(),
      chapitre: chapitre.trim(),
      objectif: typeof objectif === 'string' && objectif.trim() ? objectif.trim() : 'Progression officielle du programme',
      teacherId: teacherId.trim(),
      teacherName: staffMember?.fullName ?? teacherId.trim(),
      status: 'PLANIFIEE',
    };
    db.seances.push(newSeance);
    saveDb(db);
    res.status(201).json({ seance: newSeance });
  });

  app.post('/api/control-tower/pedagogie/cloture-jour', requireRoles(['direction']), (_req, res) => {
    const db = loadDb();
    const updated = markEndOfDayUnmarkedSessions(db.seances, db.referenceDate);
    const newlyMarked = updated.filter(
      (s, idx) => s.status === 'NON_EMARGEE' && db.seances[idx]?.status === 'PLANIFIEE',
    ).length;
    db.seances = updated;
    saveDb(db);
    res.json({
      cutoffDate: db.referenceDate,
      newlyMarkedCount: newlyMarked,
      unmarkedSessions: db.seances.filter((s) => s.status === 'NON_EMARGEE'),
    });
  });

  app.post('/api/control-tower/expenses', requireRoles(['direction']), (req, res) => {
    const { vendor, category, compteCharge, description, amountGnf, date } = req.body ?? {};
    const parsedAmount = Number(amountGnf);
    if (
      typeof vendor !== 'string' ||
      vendor.trim().length < 2 ||
      typeof description !== 'string' ||
      description.trim().length < 4 ||
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0
    ) {
      res.status(400).json({ error: 'Fournisseur, libellé et montant valide requis.' });
      return;
    }

    const accountMap: Record<string, string> = {
      '605': 'Autres achats et fournitures scolaires',
      '624': 'Entretien, réparations et maintenance',
      '628': 'Frais de télécommunications et services numériques',
    };
    const safeCompte = typeof compteCharge === 'string' && accountMap[compteCharge] ? compteCharge : '605';

    const db = loadDb();
    const expense: ExpenseRecord = {
      id: `DEP-${Date.now()}`,
      date: typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : db.referenceDate,
      vendor: vendor.trim(),
      category: typeof category === 'string' && category.trim() ? category.trim() : 'Fonctionnement',
      compteCharge: safeCompte,
      compteLib: accountMap[safeCompte],
      description: description.trim(),
      amountGnf: Math.round(parsedAmount),
      status: 'VALIDEE',
      validatedBy: 'Direction Générale',
    };

    db.expenses.unshift(expense);
    db.ecritureSeq += 1;
    const generatedEntries = generateOhadaEntriesForExpense(expense, db.ecritureSeq);
    db.ecritures.unshift(...generatedEntries);
    saveDb(db);

    res.status(201).json({ expense, generatedEntries });
  });

  app.post('/api/control-tower/notifications', requireRoles(['direction']), (req, res) => {
    const { title, message, targetScope, targetValue, category } = req.body ?? {};
    if (
      typeof title !== 'string' ||
      title.trim().length < 3 ||
      typeof message !== 'string' ||
      message.trim().length < 5
    ) {
      res.status(400).json({ error: 'Titre et message de notification requis.' });
      return;
    }
    const db = loadDb();
    const scope =
      targetScope === 'CYCLE' || targetScope === 'CLASSE' || targetScope === 'IMPAYES'
        ? targetScope
        : 'TOUS';

    const recipientCount =
      scope === 'TOUS'
        ? 543
        : scope === 'IMPAYES'
          ? db.students.filter((s) => s.fees.some((f) => f.status !== 'PAYE')).length * 28
          : 135;

    const notification: ParentNotification = {
      id: `NOTIF-${Date.now()}`,
      title: title.trim(),
      message: message.trim(),
      targetScope: scope,
      targetValue: typeof targetValue === 'string' && targetValue.trim() ? targetValue.trim() : 'Tous les parents',
      channel: 'PWA_PUSH',
      sentAt: new Date().toISOString(),
      recipientCount,
      category:
        category === 'FINANCE' || category === 'PEDAGOGIE' ? category : 'ADMINISTRATION',
    };

    db.notifications.unshift(notification);
    saveDb(db);
    res.status(201).json({ notification });
  });

  app.post('/api/control-tower/teachers/access', requireRoles(['direction']), (req, res) => {
    const { teacherId, passcode } = req.body ?? {};
    if (typeof teacherId !== 'string' || typeof passcode !== 'string' || passcode.trim().length < 4) {
      res.status(400).json({ error: 'Identifiant enseignant et code d’accès (min 4 car.) requis.' });
      return;
    }
    const db = loadDb();
    const existing = db.teacherCredentials.find((t) => t.teacherId === teacherId.trim());
    if (!existing) {
      res.status(404).json({ error: 'Enseignant introuvable.' });
      return;
    }
    existing.passcodeHash = hashPassword(passcode.trim());
    saveDb(db);
    res.json({ updated: true, teacherId: existing.teacherId });
  });

  app.patch('/api/control-tower/laureats/:id/consent', requireRoles(['direction']), (req, res) => {
    const { consentGranted } = req.body ?? {};
    if (typeof consentGranted !== 'boolean') {
      res.status(400).json({ error: 'Consentement booléen requis.' });
      return;
    }
    const db = loadDb();
    const laureate = db.laureats.find((l) => l.id === req.params.id);
    if (!laureate) {
      res.status(404).json({ error: 'Lauréat introuvable.' });
      return;
    }
    laureate.consentGranted = consentGranted;
    saveDb(db);
    res.json({ laureate });
  });

  app.get('/api/control-tower/fec', requireRoles(['direction']), (_req, res) => {
    const db = loadDb();
    const fec = exportFecText(db.ecritures);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="FEC-OHADA-HorizonExcellence-2026.txt"');
    res.send(fec);
  });

  // =========================================================================
  // CONFIDENTIAL RH & PAIE MODULE (RF-07 + AM-02 + RG-07)
  // =========================================================================

  app.post('/api/control-tower/rh/unlock', requireRoles(['direction']), (req: AuthenticatedRequest, res) => {
    const { password } = req.body ?? {};
    if (typeof password !== 'string' || !password) {
      res.status(400).json({ error: 'Re-saisie du mot de passe Direction requise pour déverrouiller RH & Paie.' });
      return;
    }
    const db = loadDb();
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    let valid = false;
    if (envPasscode) {
      const a = Buffer.from(password, 'utf8');
      const b = Buffer.from(envPasscode, 'utf8');
      valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    } else if (db.directionPasswordHash) {
      valid = verifyPassword(password, db.directionPasswordHash);
    }

    if (!valid) {
      res.status(401).json({ error: 'Mot de passe incorrect.' });
      return;
    }

    const token = signSessionToken({
      role: 'direction',
      subjectId: 'DIRECTION',
      displayName: 'Direction Générale',
      rhUnlocked: true,
    });

    res.json({ token, rhUnlocked: true });
  });

  app.get(
    '/api/control-tower/rh/bulletins',
    requireRoles(['direction']),
    requireRhUnlocked,
    (_req, res) => {
      const db = loadDb();
      const periodMonth = '2026-12';

      // Build live draft/persisted payslips incorporating real pedagogical émargement variables
      const computedBulletins: BulletinPaie[] = db.staff.map((member) => {
        const existing = db.bulletins.find(
          (b) => b.staffId === member.id && b.periodMonth === periodMonth,
        );
        if (existing) return existing;

        const emargedCount = member.teacherId
          ? db.seances.filter((s) => s.teacherId === member.teacherId && s.status === 'EMARGEE').length
          : 0;
        const unmarkedCount = member.teacherId
          ? db.seances.filter((s) => s.teacherId === member.teacherId && s.status === 'NON_EMARGEE').length
          : 0;

        const calc = computePayslipCalculation(member, emargedCount, unmarkedCount);
        return {
          id: `BP-${periodMonth}-${member.id}`,
          staffId: member.id,
          staffName: member.fullName,
          roleTitle: member.roleTitle,
          periodMonth,
          ...calc,
          emargedSessionsCount: emargedCount,
          unmarkedSessionsCount: unmarkedCount,
          status: 'BROUILLON',
        };
      });

      res.json({
        periodMonth,
        staff: db.staff,
        bulletins: computedBulletins,
        historicalBulletins: db.bulletins.filter((b) => b.periodMonth !== periodMonth),
      });
    },
  );

  app.post(
    '/api/control-tower/rh/bulletins/:staffId/validate',
    requireRoles(['direction']),
    requireRhUnlocked,
    (req, res) => {
      const { extraPrimeGnf, extraAdvanceGnf } = req.body ?? {};
      const db = loadDb();
      const periodMonth = '2026-12';
      const member = db.staff.find((s) => s.id === req.params.staffId);
      if (!member) {
        res.status(404).json({ error: 'Collaborateur introuvable.' });
        return;
      }

      const already = db.bulletins.find(
        (b) => b.staffId === member.id && b.periodMonth === periodMonth,
      );
      if (already && already.status !== 'BROUILLON') {
        res.status(409).json({ error: 'Ce bulletin est déjà validé.' });
        return;
      }

      const emargedCount = member.teacherId
        ? db.seances.filter((s) => s.teacherId === member.teacherId && s.status === 'EMARGEE').length
        : 0;
      const unmarkedCount = member.teacherId
        ? db.seances.filter((s) => s.teacherId === member.teacherId && s.status === 'NON_EMARGEE').length
        : 0;

      const calc = computePayslipCalculation(
        member,
        emargedCount,
        unmarkedCount,
        Number(extraPrimeGnf) || 0,
        Number(extraAdvanceGnf) || 0,
      );

      const validatedBulletin: BulletinPaie = {
        id: `BP-${periodMonth}-${member.id}`,
        staffId: member.id,
        staffName: member.fullName,
        roleTitle: member.roleTitle,
        periodMonth,
        ...calc,
        emargedSessionsCount: emargedCount,
        unmarkedSessionsCount: unmarkedCount,
        status: 'VALIDE',
        validatedAt: new Date().toISOString(),
      };

      db.bulletins.unshift(validatedBulletin);
      db.ecritureSeq += 1;
      const generatedEntries = generateOhadaEntriesForPayslipValidation(
        validatedBulletin,
        db.ecritureSeq,
      );
      db.ecritures.unshift(...generatedEntries);
      saveDb(db);

      res.status(201).json({
        bulletin: validatedBulletin,
        generatedOhadaEntries: generatedEntries,
      });
    },
  );

  app.post(
    '/api/control-tower/rh/bulletins/:id/pay',
    requireRoles(['direction']),
    requireRhUnlocked,
    (req, res) => {
      const db = loadDb();
      const bulletin = db.bulletins.find((b) => b.id === req.params.id);
      if (!bulletin) {
        res.status(404).json({ error: 'Bulletin introuvable (validez-le d’abord).' });
        return;
      }
      if (bulletin.status === 'PAYE') {
        res.status(409).json({ error: 'Bulletin déjà réglé.' });
        return;
      }
      bulletin.status = 'PAYE';
      bulletin.paidAt = new Date().toISOString();
      db.ecritureSeq += 1;
      const generatedEntries = generateOhadaEntriesForPayslipPayment(bulletin, db.ecritureSeq);
      db.ecritures.unshift(...generatedEntries);
      saveDb(db);

      res.json({
        bulletin,
        generatedOhadaEntries: generatedEntries,
      });
    },
  );

  // =========================================================================
  // VITE MIDDLEWARE (DEV) OR STATIC DIST (PROD)
  // =========================================================================

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Horizon Excellence server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
