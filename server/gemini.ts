import { GoogleGenAI } from '@google/genai';
import type { PlatformDatabase } from './store.ts';
import { formatGnf } from '../src/shared/domain.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY non configurée sur le serveur. Veuillez définir la clé dans Settings > Secrets.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function buildOfficialKnowledgeBase(db: PlatformDatabase): string {
  const feesLines = db.officialFees
    .map((f) => `- [${f.cycle}] ${f.label} (${f.period}) : ${formatGnf(f.amountGnf)} — Échéance : ${f.dueDate}`)
    .join('\n');

  const resultsLines = db.examResults
    .map(
      (r) =>
        `- ${r.year} | ${r.exam} (${r.cycle}) : ${r.successRatePercent}% de réussite (${r.admittedCount}/${r.candidatesCount} admis), ${r.mentionsPercent}% de mentions.`,
    )
    .join('\n');

  const cyclesInfo = [
    '- Maternelle (Petite, Moyenne, Grande Section) : Éveil linguistique, motricité, calcul sensoriel. Horaires 08h00-13h30.',
    '- Primaire (CP1 au CM2) : Français, Calcul, Sciences d’observation, Anglais précoce, préparation au CEPE. Horaires 07h45-14h00.',
    '- Collège (7ème à 10ème / 6ème à 3ème) : Mathématiques, Sciences Physiques, SVT, Français, Anglais, Histoire-Géographie, préparation au BEPC. Horaires 07h45-16h00.',
    '- Lycée (Seconde, 1ère, Terminales SM, SE, SS) : Filières Scientifiques et Sociales, laboratoires de physique-biologie, préparation au Baccalauréat. Horaires 07h45-17h00.',
  ].join('\n');

  return `BASE DE CONNAISSANCES OFFICIELLE — GROUPE SCOLAIRE HORIZON EXCELLENCE (Conakry, Quartier Kipé, Commune de Ratoma)
Téléphone secrétariat : +224 620 00 11 22 | Email officiel : contact@horizon-excellence.edu.gn
Horaires d'accueil secrétariat : Lundi à Vendredi 07h30 - 16h30, Samedi 08h30 - 12h30.

1. CYCLES & PROGRAMMES :
${cyclesInfo}

2. TARIFS OFFICIELS 2026-2027 (EN FRANCS GUINÉENS - GNF) :
${feesLines}

3. RÉSULTATS OFFICIELS AUX EXAMENS NATIONAUX :
${resultsLines}

4. PAIEMENTS OFFICIELS (DJOMY AFRICA UNIQUEMENT) :
- Agrégateur unique agréé : DJOMY Africa (developers.djomy.africa).
- Canaux acceptés : Orange Money, MTN MoMo, opérateurs régionaux et Cartes Bancaires (Visa/Mastercard).
- Chaque paiement validé génère automatiquement un reçu officiel numéroté (format REC-2026-XXXXXX) téléchargeable en PDF.
- Aucun paiement en espèces non enregistré ou via un autre agrégateur en ligne n'est accepté sur la plateforme.

5. ESPACE PARENTS & BULLETINS PDF :
- Connexion sécurisée par Matricule Élève (exemple format ELV-2026-001) + code OTP à usage unique envoyé par SMS au parent référent.
- Consultation des notes, moyennes, rang, bulletins PDF téléchargeables, reçus DJOMY et gestion du consentement pour le Livre d'Excellence.

6. SUIVI PÉDAGOGIQUE :
- Les enseignants émargement en un clic chaque séance planifiée du programme annuel officiel.
- Les parents et la direction suivent la progression réelle du programme.`;
}

export async function askOfficialAssistant(
  question: string,
  history: Array<{ role: 'user' | 'assistant'; text: string }>,
  db: PlatformDatabase,
): Promise<{ answer: string; sources: string[] }> {
  const ai = getAiClient();
  const kb = buildOfficialKnowledgeBase(db);

  const systemInstruction = `Tu es l'Assistant Institutionnel Officiel du Groupe Scolaire Horizon Excellence.
RÈGLE ANTI-INVENTION ABSOLUE (RF-03) :
1. Réponds UNIQUEMENT avec les faits, montants, pourcentages, dates et procédures explicitement présents dans la BASE DE CONNAISSANCES OFFICIELLE ci-dessous.
2. N'invente JAMAIS aucun montant, aucune réduction, aucune bourse non listée, aucune date non écrite, ni aucune note ou donnée personnelle d'un élève.
3. Si la question porte sur une information absente de la base officielle (ex: menu exact de demain, notes individuelles d'un élève, tarif d'un service inexistant, recrutement spécifique), réponds poliment et clairement : "Cette information ne figure pas dans la base de connaissances officielle de l'école. Je vous invite à contacter le secrétariat au +224 620 00 11 22 ou à consulter votre Espace Parents sécurisé."
4. Réponds en français clair, concis et structuré, sans inventer d'hypothèses.

${kb}`;

  const recentContext = history
    .slice(-4)
    .map((m) => `${m.role === 'user' ? 'Utilisateur' : 'Assistant'}: ${m.text}`)
    .join('\n');

  const promptInput = recentContext
    ? `Historique récent:\n${recentContext}\n\nQuestion actuelle: ${question}`
    : question;

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: promptInput,
    system_instruction: systemInstruction,
    generation_config: {
      thinking_level: 'low',
    },
    store: false,
  });

  const answer =
    interaction.output_text?.trim() ||
    'Je ne peux pas formuler de réponse pour le moment. Veuillez contacter le secrétariat officiel.';

  const sources: string[] = [];
  if (/tarif|prix|frais|gnf|inscription|scolarit|cantine|transport/i.test(question + answer)) {
    sources.push('Grille officielle des frais 2026-2027');
  }
  if (/djomy|orange|momo|mtn|carte|paiement|reçu/i.test(question + answer)) {
    sources.push('Procédure officielle DJOMY Africa');
  }
  if (/cepe|bepc|bac|résultat|taux|réussite|%/i.test(question + answer)) {
    sources.push('Statistiques officielles d’examens 2023-2026');
  }
  if (/parent|otp|bulletin|matricule/i.test(question + answer)) {
    sources.push('Protocole Espace Parents ID + OTP');
  }
  if (sources.length === 0) {
    sources.push('Référentiel Institutionnel Horizon Excellence');
  }

  return { answer, sources };
}
