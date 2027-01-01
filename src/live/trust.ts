/**
 * Earned trust, as in CoffeeShop's core_marl/trust.py: believe what an agent claims only if copying it pays off.
 *
 * Each learner has one teacher at a time, and only one that claims to do better than it does. Getting at least halfway
 * to that claim earns the teacher trust. Getting worse, or running out of patience, costs it trust, and the learner
 * picks again, favoring trusted agents. Everyone shares the same trust scores.
 */
const PATIENCE = 24;
const RATE = 0.5;
const FLOOR = 0.05;

interface Lesson {
  teacher: number;
  start: number;
  age: number;
}

export class EarnedTrust {
  private readonly trust: number[];
  private readonly lessons: (Lesson | null)[];
  private readonly lowest: number[];
  private readonly random: () => number;

  constructor(agents: number, random: () => number) {
    this.trust = Array<number>(agents).fill(0.5);
    this.lessons = Array<Lesson | null>(agents).fill(null);
    this.lowest = Array<number>(agents).fill(Infinity);
    this.random = random;
  }

  private judge(teacher: number, good: boolean, weight = 1) {
    const now = this.trust[teacher];
    this.trust[teacher] = Math.max(FLOOR, now + RATE * weight * (+good - now));
  }

  /** Who this agent should copy this round, or -1. `claims` is how often each agent says it gets out. */
  teacher(agent: number, claims: number[]): number {
    const { trust } = this;
    const me = claims[agent];
    this.lowest[agent] = Math.min(me, this.lowest[agent]);
    const better = claims.flatMap((c, n) => (n !== agent && c > me + 0.05 * c ? [n] : []));

    let lesson = this.lessons[agent];
    if (lesson) {
      lesson.age++;
      const worse = lesson.start - me > 0.3 * (lesson.start - this.lowest[agent]) && lesson.start > this.lowest[agent];
      if (!worse && me >= lesson.start + 0.5 * (claims[lesson.teacher] - lesson.start)) this.judge(lesson.teacher, true);
      else if (worse || lesson.age >= PATIENCE) {
        this.judge(lesson.teacher, false, worse ? 1 : 1 - trust[lesson.teacher]);
        lesson = null;
      }
      if (lesson && Math.max(0, ...better.map((n) => trust[n])) >= 1.5 * trust[lesson.teacher]) lesson = null;
      if (lesson && !better.includes(lesson.teacher)) lesson = null;
    }
    if (!lesson && better.length) {
      let pick = this.random() * better.reduce((sum, n) => sum + trust[n] ** 2, 0);
      const teacher = better.find((n) => (pick -= trust[n] ** 2) <= 0) ?? better[better.length - 1];
      lesson = { teacher, start: me, age: 0 };
    }
    this.lessons[agent] = lesson;
    return lesson ? lesson.teacher : -1;
  }
}
