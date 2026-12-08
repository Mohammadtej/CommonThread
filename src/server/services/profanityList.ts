const BLOCKED_TERMS = new Set([
  'anal',
  'anus',
  'arse',
  'ass',
  'asshole',
  'bastard',
  'bitch',
  'bitches',
  'blowjob',
  'bollocks',
  'boner',
  'boob',
  'boobs',
  'bullshit',
  'chink',
  'clit',
  'cock',
  'coon',
  'crap',
  'cum',
  'cunt',
  'damn',
  'dick',
  'dildo',
  'dyke',
  'fag',
  'faggot',
  'fags',
  'fuck',
  'fucked',
  'fucker',
  'fuckers',
  'fucking',
  'fucks',
  'goddamn',
  'handjob',
  'hentai',
  'homo',
  'hooker',
  'horny',
  'jackass',
  'jerkoff',
  'jizz',
  'kike',
  'kkk',
  'kys',
  'motherfucker',
  'nazi',
  'nigga',
  'niggas',
  'nigger',
  'niggers',
  'nude',
  'nudes',
  'orgasm',
  'penis',
  'piss',
  'porn',
  'porno',
  'prick',
  'pussy',
  'rape',
  'rapist',
  'retard',
  'retarded',
  'scrotum',
  'semen',
  'sex',
  'shit',
  'shits',
  'shitty',
  'skank',
  'slut',
  'sluts',
  'spic',
  'spunk',
  'stfu',
  'suicide',
  'testicle',
  'tit',
  'tits',
  'titties',
  'tranny',
  'twat',
  'vagina',
  'wank',
  'wanker',
  'wetback',
  'whore',
  'whores',
]);

const LEET_MAP: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '@': 'a',
  '$': 's',
};

function deLeet(token: string): string {
  return token.replace(/[013457@$]/g, (ch) => LEET_MAP[ch] ?? ch);
}

/**
 * Checks whether any token or collapsed phrase in the normalized guess
 * matches the embedded profanity/slur blocklist.
 */
export function containsProfanity(normalizedInput: string): boolean {
  const cleaned = normalizedInput.toLowerCase().trim();
  if (!cleaned) return false;

  const tokens = cleaned.split(/[\s-]+/).filter(Boolean);
  for (const token of tokens) {
    if (BLOCKED_TERMS.has(token) || BLOCKED_TERMS.has(deLeet(token))) {
      return true;
    }
  }

  const joined = tokens.join('');
  if (BLOCKED_TERMS.has(joined) || BLOCKED_TERMS.has(deLeet(joined))) {
    return true;
  }

  return false;
}
