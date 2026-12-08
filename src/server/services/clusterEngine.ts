import synsetsData from '../data/synsets.json';
import { containsProfanity } from './profanityList';

const synsets = synsetsData as Record<string, string>;

export class GuessValidationError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'GuessValidationError';
    this.statusCode = statusCode;
  }
}

const KEEP_PLURAL_OR_IRREGULAR: Record<string, string> = {
  movies: 'movie',
  cookies: 'cookie',
  brownies: 'brownie',
  calories: 'calorie',
  series: 'series',
  species: 'species',
  glasses: 'glasses',
  sunglasses: 'sunglasses',
  pants: 'pants',
  jeans: 'jeans',
  shorts: 'shorts',
  scissors: 'scissors',
  headphones: 'headphones',
  earphones: 'earphones',
  earbuds: 'earbuds',
  airpods: 'airpods',
  fries: 'fries',
  chips: 'chips',
  crisps: 'crisps',
  news: 'news',
  bus: 'bus',
  grass: 'grass',
  boss: 'boss',
  coffee: 'coffee',
  keys: 'keys',
  dishes: 'dishes',
  trousers: 'trousers',
  spectacles: 'spectacles',
  shades: 'shades',
};

function singularizeToken(word: string): string {
  if (word in KEEP_PLURAL_OR_IRREGULAR) {
    return KEEP_PLURAL_OR_IRREGULAR[word];
  }
  if (word.length <= 3) return word;

  if (/(ches|shes|xes|zes|ses)$/.test(word) && word.length > 4) {
    return word.slice(0, -2);
  }
  if (/[^aeiou]ies$/.test(word) && word.length > 4) {
    return `${word.slice(0, -3)}y`;
  }
  if (/[^aeiou]s$/.test(word) || /[aeiou]s$/.test(word)) {
    if (!word.endsWith('ss') && !word.endsWith('us') && !word.endsWith('is')) {
      return word.slice(0, -1);
    }
  }
  return word;
}

export interface NormalizedGuessResult {
  rawDisplay: string;
  canonical: string;
}

/**
 * Step 1: Normalize, validate length/word-count, filter profanity,
 * strip leading articles, and apply lightweight singularization.
 */
export function normalizeAndFilterGuess(rawInput: string): NormalizedGuessResult {
  if (typeof rawInput !== 'string') {
    throw new GuessValidationError('Please enter a guess.');
  }

  const trimmedRaw = rawInput.trim();
  if (!trimmedRaw) {
    throw new GuessValidationError('Please enter a word before locking in.');
  }
  if (trimmedRaw.length > 25) {
    throw new GuessValidationError('Keep your guess to 25 characters or fewer.');
  }

  const cleaned = trimmedRaw
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    throw new GuessValidationError('Please enter letters or numbers.');
  }
  if (cleaned.length > 25) {
    throw new GuessValidationError('Keep your guess to 25 characters or fewer.');
  }

  const rawWords = cleaned.split(' ').filter(Boolean);
  if (rawWords.length === 0 || rawWords.length > 3) {
    throw new GuessValidationError('Please enter 1 to 3 words max.');
  }

  if (containsProfanity(cleaned)) {
    throw new GuessValidationError('Please choose a different word');
  }

  // Strip leading articles: a / an / the
  const withoutArticle = cleaned.replace(/^(a|an|the)\s+/i, '').trim();
  const displayBase = withoutArticle || cleaned;

  const words = displayBase.split(' ').filter(Boolean);
  const lastIndex = words.length - 1;
  words[lastIndex] = singularizeToken(words[lastIndex]);
  const canonical = words.join(' ');

  return {
    rawDisplay: displayBase,
    canonical,
  };
}

/**
 * Standard Levenshtein edit distance for Step 3 typo fallback.
 */
export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j += 1) {
    prev[j] = j;
  }

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
    }
    for (let j = 0; j <= b.length; j += 1) {
      prev[j] = curr[j];
    }
  }

  return prev[b.length];
}

export function lookupSynset(term: string): string | undefined {
  const lower = term.toLowerCase().trim();
  if (synsets[lower]) return synsets[lower];
  const noHyphen = lower.replace(/-/g, ' ');
  if (synsets[noHyphen]) return synsets[noHyphen];
  const compact = lower.replace(/[\s-]+/g, '');
  if (synsets[compact]) return synsets[compact];
  return undefined;
}

export interface ExistingClusterCandidate {
  clusterId: string;
  votes: number;
  createdAt: number;
  variants?: string[];
}

export interface ClusterResolution {
  clusterId: string;
  rawDisplay: string;
  canonical: string;
  matchedBy: 'exact' | 'synset' | 'typo' | 'new';
  isNewCluster: boolean;
}

/**
 * Deterministic 4-step waterfall word clustering engine:
 * 1. Normalize & Filter
 * 2. Offline WordNet Synset Check (synsets.json)
 * 3. Typo Fallback (Levenshtein <= 1 for length >= 5)
 * 4. Create New Cluster
 */
export function resolveClusterFromCandidates(
  rawGuess: string,
  existingClusters: ExistingClusterCandidate[]
): ClusterResolution {
  const { rawDisplay, canonical } = normalizeAndFilterGuess(rawGuess);

  // Exact cluster match first
  const exact = existingClusters.find(
    (c) =>
      c.clusterId === canonical ||
      c.variants?.some((v) => v.toLowerCase() === canonical)
  );
  if (exact) {
    return {
      clusterId: exact.clusterId,
      rawDisplay,
      canonical,
      matchedBy: 'exact',
      isNewCluster: false,
    };
  }

  // Sort candidates deterministically so ties break consistently
  const sorted = [...existingClusters].sort((a, b) => {
    if (b.votes !== a.votes) return b.votes - a.votes;
    if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
    return a.clusterId.localeCompare(b.clusterId);
  });

  // Step 2: Offline Synset Check
  const guessSynset = lookupSynset(canonical) ?? lookupSynset(rawDisplay);
  if (guessSynset) {
    for (const candidate of sorted) {
      const candidateSynset = lookupSynset(candidate.clusterId);
      if (candidateSynset && candidateSynset === guessSynset) {
        return {
          clusterId: candidate.clusterId,
          rawDisplay,
          canonical,
          matchedBy: 'synset',
          isNewCluster: false,
        };
      }
      if (candidate.variants) {
        const variantMatch = candidate.variants.some(
          (v) => lookupSynset(v) === guessSynset
        );
        if (variantMatch) {
          return {
            clusterId: candidate.clusterId,
            rawDisplay,
            canonical,
            matchedBy: 'synset',
            isNewCluster: false,
          };
        }
      }
    }
  }

  // Step 3: Typo Fallback (Levenshtein distance <= 1 when length >= 5)
  if (canonical.length >= 5) {
    for (const candidate of sorted) {
      if (Math.abs(candidate.clusterId.length - canonical.length) > 1) {
        continue;
      }
      if (levenshteinDistance(canonical, candidate.clusterId) <= 1) {
        return {
          clusterId: candidate.clusterId,
          rawDisplay,
          canonical,
          matchedBy: 'typo',
          isNewCluster: false,
        };
      }
    }
  }

  // Step 4: Create New Cluster
  return {
    clusterId: canonical,
    rawDisplay,
    canonical,
    matchedBy: 'new',
    isNewCluster: true,
  };
}

/**
 * Formats cluster display headline (uppercase) and up to 2 secondary variants
 * ordered by vote count.
 */
export function formatClusterDisplay(
  clusterId: string,
  variantCounts: Record<string, number>
): { label: string; variants: string[] } {
  const entries = Object.entries(variantCounts).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return a[0].localeCompare(b[0]);
  });

  if (entries.length === 0) {
    return {
      label: clusterId.toUpperCase(),
      variants: [],
    };
  }

  const headlineRaw = entries[0][0];
  const variants = entries
    .slice(1)
    .map(([word]) => word)
    .filter((word) => word.toLowerCase() !== headlineRaw.toLowerCase())
    .slice(0, 2);

  return {
    label: headlineRaw.toUpperCase(),
    variants,
  };
}
