import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, ExternalLink, FileDown, ShieldAlert, Smartphone } from 'lucide-react';
import {
  formatGnf,
  type DjomyChannel,
  type DjomyTransaction,
  type ReceiptRecord,
  type StudentFeeLine,
} from '../shared/domain';
import { downloadReceiptPdf } from '../utils/pdf';
import { QrCodeMatrix } from './QrCodeMatrix';

interface StudentPaymentInfo {
  id: string;
  fullName: string;
  cycle: string;
  className: string;
  academicYear: string;
  fees: StudentFeeLine[];
}

interface DjomyPaymentPortalProps {
  initialStudentId?: string;
}

const CHANNELS: Array<{ id: DjomyChannel; label: string; detail: string }> = [
  { id: 'ORANGE_MONEY', label: 'Orange Money', detail: 'Portefeuille mobile régional' },
  { id: 'MTN_MOMO', label: 'MTN MoMo', detail: 'Mobile Money instantané' },
  { id: 'CARTE_BANCAIRE', label: 'Carte Bancaire', detail: 'Visa · Mastercard 3DS' },
  { id: 'OPERATEUR_REGIONAL', label: 'Opérateur Régional', detail: 'Canaux UEMOA / Guinée' },
];

export const DjomyPaymentPortal: React.FC<DjomyPaymentPortalProps> = ({ initialStudentId }) => {
  const [studentIdInput, setStudentIdInput] = useState(initialStudentId || 'ELV-2026-001');
  const [student, setStudent] = useState<StudentPaymentInfo | null>(null);
  const [transactions, setTransactions] = useState<DjomyTransaction[]>([]);
  const [receipts, setReceipts] = useState<ReceiptRecord[]>([]);
  const [selectedFeeId, setSelectedFeeId] = useState<string>('');
  const [selectedChannel, setSelectedChannel] = useState<DjomyChannel>('ORANGE_MONEY');
  const [activeTx, setActiveTx] = useState<DjomyTransaction | null>(null);
  const [latestReceipt, setLatestReceipt] = useState<ReceiptRecord | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'info' | 'error' | 'success'; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const lookupStudent = useCallback(async (targetId?: string) => {
    const idToQuery = (targetId ?? studentIdInput).trim().toUpperCase();
    if (!idToQuery) return;
    setLoading(true);
    setStatusMessage(null);
    setActiveTx(null);
    setLatestReceipt(null);
    try {
      const res = await fetch(`/api/payments/student/${encodeURIComponent(idToQuery)}`);
      const data = await res.json();
      if (!res.ok) {
        setStudent(null);
        setStatusMessage({ type: 'error', text: data.error || 'Élève introuvable.' });
        return;
      }
      setStudent(data.student);
      setTransactions(data.transactions ?? []);
      setReceipts(data.receipts ?? []);
      const firstOpen = (data.student.fees as StudentFeeLine[]).find((f) => f.status !== 'PAYE');
      setSelectedFeeId(firstOpen?.id ?? '');
    } catch {
      setStatusMessage({ type: 'error', text: 'Erreur de connexion au serveur de paiement.' });
    } finally {
      setLoading(false);
    }
  }, [studentIdInput]);

  useEffect(() => {
    const target = initialStudentId || 'ELV-2026-001';
    setStudentIdInput(target);
    void lookupStudent(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialStudentId]);

  const handleInitiate = async () => {
    if (!student || !selectedFeeId) return;
    setLoading(true);
    setStatusMessage(null);
    setLatestReceipt(null);
    try {
      const res = await fetch('/api/payments/djomy/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: student.id,
          feeId: selectedFeeId,
          channel: selectedChannel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMessage({ type: 'error', text: data.error || 'Impossible d’initier la session DJOMY.' });
        return;
      }
      setActiveTx(data.transaction);
      setStatusMessage({
        type: 'info',
        text: `Session DJOMY Africa créée (${data.transaction.referenceDjomy}). En attente de confirmation webhook signée.`,
      });
    } catch {
      setStatusMessage({ type: 'error', text: 'Erreur réseau lors de l’initialisation DJOMY.' });
    } finally {
      setLoading(false);
    }
  };

  const handleWebhookSimulation = async (simulateInvalidSignature: boolean) => {
    if (!activeTx) return;
    setLoading(true);
    try {
      const res = await fetch('/api/payments/djomy/sandbox-confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          referenceDjomy: activeTx.referenceDjomy,
          simulateInvalidSignature,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMessage({
          type: 'error',
          text: `${data.error} (Rejet de sécurité vérifié)`,
        });
        return;
      }
      setActiveTx(data.transaction);
      if (data.receipt) {
        setLatestReceipt(data.receipt);
      }
      setStatusMessage({
        type: 'success',
        text: `Webhook HMAC vérifié · Reçu officiel ${data.receipt?.receiptNumber} émis et écriture OHADA générée.`,
      });
      // Refresh student balances
      await lookupStudent(student?.id);
      setActiveTx(data.transaction);
      setLatestReceipt(data.receipt ?? null);
    } catch {
      setStatusMessage({ type: 'error', text: 'Erreur lors de la vérification webhook.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="space-y-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-slate-500">
            Agrégateur unifié exclusif : DJOMY Africa · developers.djomy.africa
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Paiement de scolarité & Reçus certifiés
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Réglez les frais scolaires par Orange Money, MTN MoMo ou carte bancaire. Chaque transaction
            confirmée par webhook signé HMAC génère un reçu PDF numéroté et son écriture comptable.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500 mr-1">Matricules de test :</span>
          {['ELV-2026-001', 'ELV-2026-002', 'ELV-2026-004'].map((sampleId) => (
            <button
              key={sampleId}
              type="button"
              onClick={() => {
                setStudentIdInput(sampleId);
                void lookupStudent(sampleId);
              }}
              className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-mono text-slate-700 hover:border-[#1E3A8A] hover:text-[#1E3A8A]"
            >
              {sampleId}
            </button>
          ))}
        </div>
      </div>

      {/* Step 1: Lookup */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
          <div className="flex-1 max-w-sm">
            <label htmlFor="djomy-student-id" className="block text-xs font-medium text-slate-700 mb-1">
              Matricule de l’élève
            </label>
            <input
              id="djomy-student-id"
              type="text"
              value={studentIdInput}
              onChange={(e) => setStudentIdInput(e.target.value)}
              placeholder="Ex: ELV-2026-001"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono uppercase text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => void lookupStudent()}
            disabled={loading}
            className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {loading ? 'Chargement...' : 'Charger le dossier financier'}
          </button>
        </div>

        {statusMessage && (
          <div
            role={statusMessage.type === 'error' ? 'alert' : 'status'}
            className={`rounded-lg border px-4 py-3 text-sm ${
              statusMessage.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-800'
                : statusMessage.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-slate-200 bg-slate-50 text-slate-800'
            }`}
          >
            {statusMessage.text}
          </div>
        )}
      </div>

      {student && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Fees & Channel Selection */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{student.fullName}</h2>
                <p className="text-xs text-slate-500">
                  {student.id} · {student.className} ({student.cycle}) · {student.academicYear}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">1. Sélectionner l’échéance à régler</p>
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {student.fees.map((fee) => {
                  const remaining = Math.max(0, fee.amountGnf - fee.paidGnf);
                  const isPaid = remaining === 0;
                  return (
                    <label
                      key={fee.id}
                      className={`flex items-center justify-between gap-4 p-3.5 cursor-pointer ${
                        isPaid ? 'bg-slate-50/70 opacity-75 cursor-not-allowed' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="fee-selection"
                          disabled={isPaid}
                          checked={selectedFeeId === fee.id}
                          onChange={() => setSelectedFeeId(fee.id)}
                          className="h-4 w-4 text-[#1E3A8A]"
                        />
                        <div>
                          <p className="text-sm font-medium text-slate-900">{fee.label}</p>
                          <p className="text-xs text-slate-500">
                            Échéance {fee.dueDate} · Statut :{' '}
                            <span
                              className={
                                fee.status === 'PAYE'
                                  ? 'text-[#059669] font-medium'
                                  : fee.status === 'PARTIEL'
                                    ? 'text-[#D97706] font-medium'
                                    : 'text-[#DC2626] font-medium'
                              }
                            >
                              {fee.status === 'PAYE'
                                ? 'Soldé'
                                : fee.status === 'PARTIEL'
                                  ? 'Partiel'
                                  : 'À régler'}
                            </span>
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-mono tabular-nums font-bold text-slate-900">
                          {isPaid ? formatGnf(fee.amountGnf) : formatGnf(remaining)}
                        </p>
                        {!isPaid && fee.paidGnf > 0 && (
                          <p className="text-[11px] font-mono text-slate-500">
                            Déjà versé : {formatGnf(fee.paidGnf)}
                          </p>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">2. Choisir le canal DJOMY Africa</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {CHANNELS.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setSelectedChannel(ch.id)}
                    className={`flex items-start gap-3 rounded-lg border p-3 text-left transition-colors ${
                      selectedChannel === ch.id
                        ? 'border-[#1E3A8A] bg-blue-50/40'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    {ch.id === 'CARTE_BANCAIRE' ? (
                      <CreditCard className="w-4 h-4 text-[#1E3A8A] mt-0.5 shrink-0" />
                    ) : (
                      <Smartphone className="w-4 h-4 text-[#1E3A8A] mt-0.5 shrink-0" />
                    )}
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{ch.label}</p>
                      <p className="text-xs text-slate-500">{ch.detail}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleInitiate()}
              disabled={loading || !selectedFeeId}
              className="w-full rounded-lg bg-[#1E3A8A] px-5 py-3 text-sm font-medium text-white hover:bg-[#172E6E] disabled:opacity-50 transition-colors"
            >
              Générer le lien et QR Code DJOMY Africa
            </button>
          </div>

          {/* Right: Active DJOMY Checkout & Receipts */}
          <div className="lg:col-span-5 space-y-6">
            {activeTx ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900">Session DJOMY Africa</h3>
                  <span
                    className={`text-xs font-semibold ${
                      activeTx.status === 'CONFIRME' ? 'text-[#059669]' : 'text-[#D97706]'
                    }`}
                  >
                    {activeTx.status === 'CONFIRME' ? 'Confirmée par Webhook' : 'En attente de paiement'}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-5 rounded-lg border border-slate-100 bg-slate-50 p-4">
                  <QrCodeMatrix payload={activeTx.qrPayload} size={136} />
                  <div className="space-y-1.5 text-xs">
                    <p className="text-slate-500">Référence DJOMY</p>
                    <p className="font-mono font-bold text-slate-900 text-sm">{activeTx.referenceDjomy}</p>
                    <p className="text-slate-500 pt-1">Montant</p>
                    <p className="font-mono tabular-nums font-bold text-slate-900 text-base">
                      {formatGnf(activeTx.amountGnf)}
                    </p>
                    <a
                      href={activeTx.paymentLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 pt-1 text-[#1E3A8A] font-medium hover:underline"
                    >
                      Lien de paiement DJOMY
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>

                {activeTx.status === 'EN_ATTENTE' && (
                  <div className="space-y-2.5 pt-2 border-t border-slate-100">
                    <p className="text-xs font-medium text-slate-600">
                      Recette & Vérification signature Webhook HMAC-SHA256 :
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <button
                        type="button"
                        onClick={() => void handleWebhookSimulation(false)}
                        disabled={loading}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#059669] px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Confirmer via Webhook signé
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleWebhookSimulation(true)}
                        disabled={loading}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800 hover:bg-red-100"
                      >
                        <ShieldAlert className="w-4 h-4" />
                        Tester signature invalide
                      </button>
                    </div>
                  </div>
                )}

                {latestReceipt && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-emerald-900">
                        Reçu officiel {latestReceipt.receiptNumber}
                      </p>
                      <p className="text-[11px] font-mono text-emerald-800">
                        Empreinte : {latestReceipt.integrityDigest}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => downloadReceiptPdf(latestReceipt)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 shrink-0"
                    >
                      <FileDown className="w-4 h-4" />
                      Reçu PDF
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-2">
                <h3 className="text-base font-bold text-slate-900">Guichet DJOMY prêt</h3>
                <p className="text-sm text-slate-600">
                  Sélectionnez une échéance ouverte à gauche puis cliquez sur « Générer le lien et QR Code
                  DJOMY Africa » pour obtenir votre référence de paiement.
                </p>
              </div>
            )}

            {/* Existing Receipts */}
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                Historique des reçus émis ({receipts.length})
              </h3>
              {receipts.length === 0 ? (
                <p className="text-xs text-slate-500">Aucun reçu enregistré pour cet élève.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {receipts.map((rec) => (
                    <div key={rec.receiptNumber} className="py-2.5 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-mono font-semibold text-slate-900">{rec.receiptNumber}</p>
                        <p className="text-xs text-slate-600">
                          {rec.feeLabel} · {formatGnf(rec.amountGnf)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => downloadReceiptPdf(rec)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        PDF
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {transactions.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
                <p className="text-xs font-semibold text-slate-700">Traçabilité transactions DJOMY</p>
                <div className="space-y-1.5 text-xs text-slate-600">
                  {transactions.slice(0, 4).map((t) => (
                    <div key={t.id} className="flex items-center justify-between font-mono tabular-nums">
                      <span>{t.referenceDjomy}</span>
                      <span>{t.status}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
