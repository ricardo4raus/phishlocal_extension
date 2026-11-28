/*
 * The AI's answer: its JSON schema, a strict reader, and how it combines with the rules.
 *
 * The answer comes from a model that read attacker-written text, so it is untrusted output
 * (OWASP LLM05): it is checked field by field, links and addresses in it are removed, and it can
 * never make an email look safer than the rules say (OWASP LLM01).
 */
import type { Finding } from '../rules';
import { EMAIL_ADDRESS, FULL_LINK, FULL_URL, normalizeText, replacePhoneNumbers } from './patterns';

export const RISKS = ['safe', 'suspicious', 'dangerous'] as const;
export type Risk = (typeof RISKS)[number];

export const MAX_REASONS = 5;
/** Longest reason or advice that is shown. */
export const MAX_AI_TEXT = 300;

/**
 * JSON Schema for the answer: on-device `responseConstraint`, later the cloud's schema too. Only
 * basic keywords (type, properties, required, enum, items), because Chrome's Prompt API supports
 * only part of JSON Schema; parseVerdict() enforces the limits.
 */
export const VERDICT_SCHEMA = {
  type: 'object',
  properties: {
    risk: { type: 'string', enum: [...RISKS] },
    reasons: { type: 'array', items: { type: 'string' } },
    advice: { type: 'string' },
  },
  required: ['risk', 'reasons', 'advice'],
};

export interface AiVerdict {
  risk: Risk;
  reasons: string[];
  advice: string;
}

/**
 * Full links, email addresses and phone numbers are removed from AI text: an injection in the
 * email could make the model repeat "verify at https://evil.example" or a phone number. Reasons
 * keep bare domains ("the link goes to paypa1.com" is the explanation users need); advice drops
 * them too, because advice should never send anyone anywhere.
 */
const BARE_DOMAIN = /\b[\w-]+(?:\.[\w-]+)*\.[a-z]{2,24}\b(?:\/\S*)?/gi;

/** A link that ends the text (not global: used with test()). */
const LINK_AT_END = new RegExp(String.raw`(?:${FULL_URL.source})$`, 'i');

/** The text without its last word (a cut leaves a partial one). */
const dropLastWord = (words: string): string => words.replace(/\S*$/u, '').trimEnd();

/** A partial last word up to this long is dropped at a cut; a longer one is text without spaces. */
const MAX_PARTIAL_WORD = 30;

/**
 * The end of a cut: cutting a word could leave a piece that reads as a domain ("co.ukddri…" from
 * a 30-letter ending; found by the monkey test). A short partial word is dropped. A longer one
 * (text without spaces, e.g. Japanese, where "。" reads as ".") is kept up to its last sentence
 * end, a "." followed by no letter or digit of a domain, so its end can form no domain or address
 * (found in review: a whole Japanese reason became "…", then only its first sentence stayed).
 * Without one, it is kept up to its first "." or "@".
 */
function cutEnd(cut: string): string {
  const last = /\S*$/u.exec(cut)?.[0] ?? '';
  if (last.length <= MAX_PARTIAL_WORD) return dropLastWord(cut);
  const start = cut.length - last.length;
  const sentenceEnds = [...last.matchAll(/\.(?=[^A-Za-z\d-])/gu)];
  const lastEnd = sentenceEnds.at(-1)?.index;
  // Up to and with the ".": what follows it there (a sentence) and here ("…") ends any domain.
  if (lastEnd !== undefined) return cut.slice(0, start + lastEnd + 1);
  const end = last.search(/[.@]/u);
  return end < 0 ? cut : cut.slice(0, start + end).trimEnd();
}

/** Model output is short; longer text is cut before the patterns run. */
const MAX_RAW_AI_TEXT = 2_000;

export interface CleanOptions {
  /** Keep bare domains (reasons: yes; advice: no). */
  keepDomains?: boolean;
  /**
   * Email addresses of the email itself (sender, Reply-To), lowercase. They stay readable: the
   * user sees them anyway, and "the sender address x is unusual" needs them.
   */
  knownAddresses?: ReadonlySet<string>;
}

export function cleanAiText(
  text: string,
  { keepDomains = true, knownAddresses = new Set() }: CleanOptions = {},
): string {
  // Normalized first (see normalizeText), so split or disguised numbers and links are caught.
  // Links first, so no other pattern breaks one up; a link leaves a country code glued to its end
  // to the phone number after it (FULL_LINK, shared with the privacy filter; found by the monkey
  // test, and in review that numbers first let "a123456789://…" keep its path).
  let cleaned = replacePhoneNumbers(
    normalizeText(text.slice(0, MAX_RAW_AI_TEXT))
      .replaceAll(FULL_LINK, '[removed]')
      .replaceAll(EMAIL_ADDRESS, (address) =>
        knownAddresses.has(address.toLowerCase()) ? address : '[removed]',
      ),
    '[removed]',
  );
  if (!keepDomains) cleaned = cleaned.replaceAll(BARE_DOMAIN, '[removed]');
  cleaned = cleaned.trim();
  if (cleaned.length <= MAX_AI_TEXT) return cleaned;
  let kept = cutEnd(cleaned.slice(0, MAX_AI_TEXT - 1));
  // "https:// x" is no link, but with the ellipsis right after it, "https://…" reads as one.
  while (LINK_AT_END.test(`${kept}…`)) kept = dropLastWord(kept);
  return `${kept}…`;
}

const isRisk = (value: unknown): value is Risk =>
  typeof value === 'string' && (RISKS as readonly string[]).includes(value);

/**
 * Reads the model's answer, or undefined if it is not the expected JSON. `knownAddresses`: the
 * email's own addresses, which may stay in the reasons.
 */
export function parseVerdict(
  text: string,
  knownAddresses: ReadonlySet<string> = new Set(),
): AiVerdict | undefined {
  // Models sometimes wrap JSON in a code fence despite the constraint.
  const json = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    return undefined;
  }
  if (typeof value !== 'object' || value === null) return undefined;
  const { risk, reasons, advice } = value as Record<string, unknown>;
  if (!isRisk(risk) || typeof advice !== 'string' || !Array.isArray(reasons)) return undefined;
  if (!reasons.every((reason) => typeof reason === 'string')) return undefined;
  return {
    risk,
    reasons: (reasons as string[])
      .slice(0, MAX_REASONS)
      .map((reason) => cleanAiText(reason, { knownAddresses }))
      .filter((reason) => reason !== ''),
    advice: cleanAiText(advice, { keepDomains: false }),
  };
}

/** The risk the rules alone stand for: any danger finding is dangerous, any warning suspicious. */
export function ruleRisk(findings: readonly Finding[]): Risk {
  if (findings.some((finding) => finding.severity === 'danger')) return 'dangerous';
  if (findings.some((finding) => finding.severity === 'warning')) return 'suspicious';
  return 'safe';
}

const LEVEL: Record<Risk, number> = { safe: 0, suspicious: 1, dangerous: 2 };

/**
 * The overall risk: the higher of AI and rules. The AI can raise it, never lower it, with two
 * exceptions for false alarms, both only when the rules found no warning:
 * - the sender is confirmed (DMARC pass): the AI alone cannot raise it. Gemini Nano flags real
 *   security notices from Google and others as suspicious (measured in Chrome); phishing from a
 *   confirmed but hijacked sender almost always trips the rules too (requests for identity,
 *   log-in or card details, payments);
 * - nothing is asked: the email has no links and the rules found no pressure, threat, request
 *   for data or payment, not even as a note. Then an AI "suspicious" alone is a note; its
 *   "dangerous" still stands. Nano called a developer's error log sent to oneself suspicious
 *   (measured 22 Nov 2026). Scams that work by reply mostly use such words (a password request,
 *   a transfer under time pressure: then the AI's verdict stands); one the rules miss entirely
 *   (a gift-card request in other words) shows as safe with the AI's points as notes, unless
 *   Nano is sure it is dangerous.
 * - sent to oneself (`EmailHeaders.sentToSelf`): the same for an AI "suspicious", also with
 *   links (a note to oneself with a link). Missing sender checks are expected there.
 */
export function overallRisk(
  ai: Risk | undefined,
  rules: Risk,
  {
    senderConfirmed = false,
    nothingAsked = false,
    sentToSelf = false,
  }: { senderConfirmed?: boolean; nothingAsked?: boolean; sentToSelf?: boolean } = {},
): Risk {
  if (ai === undefined) return rules;
  if (rules === 'safe' && senderConfirmed) return rules;
  if (rules === 'safe' && (nothingAsked || sentToSelf) && ai === 'suspicious') return rules;
  return LEVEL[ai] > LEVEL[rules] ? ai : rules;
}
