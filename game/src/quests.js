// quests.js — the Lantern Road story: five beacons to relight, the people
// who ask, and the rewards that make choosing a route matter.
import { BEACONS, landmarkById } from './world-data.js';

// Each stage: talk / travel / light steps with a world-space objective.
export const QUEST_STAGES = [
  {
    id: 'wren', title: 'The Lantern Road', giver: 'Lantern-keeper Wren',
    text: 'Speak with Wren by the Bramblewick well.',
    detail: '“The five road-beacons went dark in the ember rain. You carry the last living flame, {name}.”',
    target: { x: 850, y: 2385, label: 'Wren' }, reward: 0,
  },
  {
    id: 'cart', title: 'Wheels for the Road', giver: 'Lantern-keeper Wren',
    text: 'Take the wind-cart east of the village (E to climb aboard).',
    detail: '“She’s old, but the sail still catches. Roads are faster than fields — remember that.”',
    target: { x: 940, y: 2560, label: 'Wind-cart' }, reward: 20,
  },
  ...BEACONS.map((b, i) => {
    const lm = landmarkById(b.landmark);
    const lines = [
      'The Spire’s brazier waits above the meadows.',
      'The Chapel bell answers a lit flame, they say.',
      'The astronomers will see this one from their dome.',
      'Light Frostwatch and the whole north will know.',
      'Port Saffron last — then every road home is lit.',
    ];
    return {
      id: b.id, title: `Relight ${lm.name}`, giver: 'The Lantern Road',
      text: `Carry the flame to ${lm.name} and light its beacon (E).`,
      detail: lines[i],
      target: { x: b.x, y: b.y, label: lm.name },
      beacon: b.id, reward: 60 + i * 25,
    };
  }),
  {
    id: 'home', title: 'Every Road Home', giver: 'Lantern-keeper Wren',
    text: 'Return to Wren in Bramblewick.',
    detail: 'Five flames stand over the Vale again because you walked the road.',
    target: { x: 850, y: 2385, label: 'Wren' }, reward: 150,
  },
];

export class QuestLog {
  constructor() {
    this.stage = 0;
    this.litBeacons = new Set();
    this.finished = false;
  }

  current() { return this.finished ? null : QUEST_STAGES[this.stage]; }

  objective() {
    const q = this.current();
    return q ? { ...q.target, title: q.title, text: q.text } : null;
  }

  // Advance when the player reaches / uses the objective. Returns the
  // completed stage (for rewards and toasts) or null.
  tryAdvance(kind, payload) {
    const q = this.current();
    if (!q) return null;
    const matches =
      (q.id === 'wren' && kind === 'talk-wren') ||
      (q.id === 'cart' && kind === 'enter-cart') ||
      (q.beacon && kind === 'light-beacon' && payload === q.beacon) ||
      (q.id === 'home' && kind === 'talk-wren');
    if (!matches) return null;
    if (q.beacon) this.litBeacons.add(q.beacon);
    this.stage += 1;
    if (this.stage >= QUEST_STAGES.length) this.finished = true;
    return q;
  }

  serialize() {
    return { stage: this.stage, lit: [...this.litBeacons], finished: this.finished };
  }

  restore(data) {
    if (!data) return;
    this.stage = Math.min(data.stage || 0, QUEST_STAGES.length);
    this.litBeacons = new Set(data.lit || []);
    this.finished = !!data.finished;
  }
}
