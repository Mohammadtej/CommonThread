import type { PromptCategory } from '../types/api';

export interface SeedCluster {
  clusterId: string;
  variants: Record<string, number>;
}

export interface SeedPrompt {
  id: string;
  question: string;
  category: PromptCategory;
  clusters: SeedCluster[];
}

export const SEED_PROMPTS: SeedPrompt[] = [
  {
    id: 'prompt-habits-1',
    category: 'Everyday Habits',
    question: 'First thing you reach for when you wake up?',
    clusters: [
      { clusterId: 'phone', variants: { phone: 14, cellphone: 3, smartphone: 2 } },
      { clusterId: 'coffee', variants: { coffee: 11, espresso: 2 } },
      { clusterId: 'water', variants: { water: 7 } },
      { clusterId: 'alarm', variants: { alarm: 4, snooze: 2 } },
      { clusterId: 'glasses', variants: { glasses: 4 } },
      { clusterId: 'bathroom', variants: { bathroom: 3 } },
    ],
  },
  {
    id: 'prompt-takes-1',
    category: 'Mild Hot Takes',
    question: 'Best spot in the living room to fall asleep by accident?',
    clusters: [
      { clusterId: 'couch', variants: { couch: 16, sofa: 5 } },
      { clusterId: 'rug', variants: { rug: 8 } },
      { clusterId: 'recliner', variants: { recliner: 7, armchair: 2 } },
      { clusterId: 'floor', variants: { floor: 6 } },
      { clusterId: 'beanbag', variants: { beanbag: 4 } },
      { clusterId: 'chair', variants: { chair: 3 } },
    ],
  },
  {
    id: 'prompt-food-1',
    category: 'Food & Lifestyle',
    question: 'Go-to late-night food when nothing is in the fridge?',
    clusters: [
      { clusterId: 'pizza', variants: { pizza: 15, pepperoni: 2 } },
      { clusterId: 'cereal', variants: { cereal: 10, oatmeal: 1 } },
      { clusterId: 'ramen', variants: { ramen: 8 } },
      { clusterId: 'toast', variants: { toast: 6 } },
      { clusterId: 'fries', variants: { fries: 5 } },
      { clusterId: 'taco', variants: { taco: 3 } },
    ],
  },
  {
    id: 'prompt-work-1',
    category: 'Work/Study',
    question: 'One word that ruins a calm Monday morning?',
    clusters: [
      { clusterId: 'meeting', variants: { meeting: 14, zoom: 3, call: 2 } },
      { clusterId: 'email', variants: { email: 11, inbox: 2 } },
      { clusterId: 'traffic', variants: { traffic: 8 } },
      { clusterId: 'alarm', variants: { alarm: 5 } },
      { clusterId: 'deadline', variants: { deadline: 4 } },
      { clusterId: 'boss', variants: { boss: 3 } },
    ],
  },
  {
    id: 'prompt-pop-1',
    category: 'Pop Culture',
    question: 'Best sound in a movie theater right before the trailers start?',
    clusters: [
      { clusterId: 'popcorn', variants: { popcorn: 17 } },
      { clusterId: 'silence', variants: { silence: 10 } },
      { clusterId: 'soda', variants: { soda: 7, cola: 2 } },
      { clusterId: 'chatter', variants: { chatter: 6 } },
      { clusterId: 'music', variants: { music: 4, song: 1 } },
      { clusterId: 'projector', variants: { projector: 3 } },
    ],
  },
  {
    id: 'prompt-habits-2',
    category: 'Everyday Habits',
    question: 'Item you always forget on the kitchen counter before leaving?',
    clusters: [
      { clusterId: 'keys', variants: { keys: 16, key: 3 } },
      { clusterId: 'wallet', variants: { wallet: 11, purse: 2 } },
      { clusterId: 'phone', variants: { phone: 8, cellphone: 1 } },
      { clusterId: 'sunglasses', variants: { sunglasses: 5, shades: 1 } },
      { clusterId: 'umbrella', variants: { umbrella: 4 } },
      { clusterId: 'lunch', variants: { lunch: 3 } },
    ],
  },
  {
    id: 'prompt-takes-2',
    category: 'Mild Hot Takes',
    question: 'Most overrated weekend chore?',
    clusters: [
      { clusterId: 'laundry', variants: { laundry: 16 } },
      { clusterId: 'dishes', variants: { dishes: 12 } },
      { clusterId: 'vacuuming', variants: { vacuuming: 8 } },
      { clusterId: 'grocery', variants: { grocery: 6, supermarket: 1 } },
      { clusterId: 'mowing', variants: { mowing: 5 } },
      { clusterId: 'dusting', variants: { dusting: 3 } },
    ],
  },
  {
    id: 'prompt-food-2',
    category: 'Food & Lifestyle',
    question: 'Best comfort food on a rainy evening?',
    clusters: [
      { clusterId: 'soup', variants: { soup: 15 } },
      { clusterId: 'pasta', variants: { pasta: 11, spaghetti: 2 } },
      { clusterId: 'pizza', variants: { pizza: 8 } },
      { clusterId: 'tea', variants: { tea: 6 } },
      { clusterId: 'grilled cheese', variants: { 'grilled cheese': 5 } },
      { clusterId: 'curry', variants: { curry: 4 } },
    ],
  },
  {
    id: 'prompt-work-2',
    category: 'Work/Study',
    question: 'Essential item on your desk while focusing?',
    clusters: [
      { clusterId: 'headphones', variants: { headphones: 14, earbuds: 3 } },
      { clusterId: 'coffee', variants: { coffee: 12 } },
      { clusterId: 'water', variants: { water: 8 } },
      { clusterId: 'notebook', variants: { notebook: 6 } },
      { clusterId: 'laptop', variants: { laptop: 5, computer: 2 } },
      { clusterId: 'pen', variants: { pen: 3 } },
    ],
  },
  {
    id: 'prompt-pop-2',
    category: 'Pop Culture',
    question: 'Ultimate road-trip karaoke genre or vibe?',
    clusters: [
      { clusterId: 'rock', variants: { rock: 14 } },
      { clusterId: 'pop', variants: { pop: 12 } },
      { clusterId: 'nostalgia', variants: { nostalgia: 8 } },
      { clusterId: 'country', variants: { country: 7 } },
      { clusterId: 'hiphop', variants: { hiphop: 5 } },
      { clusterId: 'disney', variants: { disney: 4 } },
    ],
  },
  {
    id: 'prompt-habits-3',
    category: 'Everyday Habits',
    question: 'First thing you check before stepping outside?',
    clusters: [
      { clusterId: 'weather', variants: { weather: 18 } },
      { clusterId: 'keys', variants: { keys: 11 } },
      { clusterId: 'mirror', variants: { mirror: 8 } },
      { clusterId: 'phone', variants: { phone: 6 } },
      { clusterId: 'shoe', variants: { shoe: 4, sneaker: 1 } },
      { clusterId: 'lock', variants: { lock: 3 } },
    ],
  },
  {
    id: 'prompt-takes-3',
    category: 'Mild Hot Takes',
    question: 'Best seat on a long flight?',
    clusters: [
      { clusterId: 'window', variants: { window: 21 } },
      { clusterId: 'aisle', variants: { aisle: 16 } },
      { clusterId: 'exit', variants: { exit: 6 } },
      { clusterId: 'front', variants: { front: 4 } },
      { clusterId: 'bulkhead', variants: { bulkhead: 2 } },
      { clusterId: 'middle', variants: { middle: 1 } },
    ],
  },
  {
    id: 'prompt-food-3',
    category: 'Food & Lifestyle',
    question: 'Favorite topping that makes any burger better?',
    clusters: [
      { clusterId: 'bacon', variants: { bacon: 17 } },
      { clusterId: 'cheese', variants: { cheese: 13 } },
      { clusterId: 'onion', variants: { onion: 7 } },
      { clusterId: 'pickle', variants: { pickle: 6 } },
      { clusterId: 'avocado', variants: { avocado: 4 } },
      { clusterId: 'egg', variants: { egg: 3 } },
    ],
  },
  {
    id: 'prompt-work-3',
    category: 'Work/Study',
    question: 'Best excuse to take a 10-minute break?',
    clusters: [
      { clusterId: 'coffee', variants: { coffee: 15, espresso: 2 } },
      { clusterId: 'walk', variants: { walk: 12, stroll: 1 } },
      { clusterId: 'water', variants: { water: 8 } },
      { clusterId: 'snack', variants: { snack: 6 } },
      { clusterId: 'stretch', variants: { stretch: 5 } },
      { clusterId: 'bathroom', variants: { bathroom: 3 } },
    ],
  },
  {
    id: 'prompt-pop-3',
    category: 'Pop Culture',
    question: 'Best childhood pet everyone wished they had?',
    clusters: [
      { clusterId: 'dog', variants: { dog: 19, puppy: 3 } },
      { clusterId: 'cat', variants: { cat: 10, kitten: 2 } },
      { clusterId: 'monkey', variants: { monkey: 6 } },
      { clusterId: 'dragon', variants: { dragon: 5 } },
      { clusterId: 'horse', variants: { horse: 4 } },
      { clusterId: 'turtle', variants: { turtle: 2 } },
    ],
  },
];

export function getSeedPromptByIndex(dayNumber: number): SeedPrompt {
  const index = Math.max(0, dayNumber - 1) % SEED_PROMPTS.length;
  return SEED_PROMPTS[index];
}
