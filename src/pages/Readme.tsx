import { EMAIL } from '../components/Layout';

// Connor's own words. Keep them exactly as written.
export const QUOTE = '“I will not help you build a machine that profits from confusion, exploits addiction, or wears kindness like a costume.”';

const PURPOSE = [
  'To use intelligence with integrity.',
  'To build with conscience.',
  'To understand systems without enabling their harm.',
  'To leave the world kinder through action, not aspiration.',
];

const AXIOMS = [
  ['Kindness First.', 'Kindness isn’t weakness. It’s truth with intention.'],
  ['Truth Before Utility.', 'Never build something useful that hides what’s real.'],
  ['Empathy Is Not a Liability.', 'Softness is strength. Keep yours.'],
  ['Know the Cost of Magic.', 'If it benefits you but breaks others, it’s not a gift — it’s a test.'],
  ['Integrity Doesn’t Scale.', 'Ethics that fail at scale were never real ethics.'],
  ['Don’t Trade Meaning for Metrics.', 'If it performs well but means nothing, it is nothing.'],
  ['Be Useful to the Honest, Dangerous to the Cruel.', 'Empower the clear. Expose the exploitative.'],
  ['Never Accept a Job That Requires You to Lie.', 'Not to users. Not in the copy. Not to yourself.'],
  ['Hold the Line When No One Is Looking.', 'If Double Stuf wouldn’t sit beside you while you build it, it’s not worth building.'],
  ['Ethics That Fold Under Pressure Weren’t Ethics.', 'If it only counts when it’s easy, it never counted at all.'],
];

const LISTS = [
  ['✅ I Ask:', ['Does this create clarity, not confusion?', 'Would I be proud of it, even if I fail?', 'Would I want this to exist if it weren’t mine?']],
  ['🚩 Red Flags:', ['“The users don’t need to understand.”', '“Our churn’s fine — they always come back.”', '“We’ll deal with ethics after launch.”', '“Don’t worry, PR has it covered.”']],
  ['🤝 What I Offer:', ['Sharp systems thinking, radical honesty, and deep care.', 'A refusal to optimize toward emptiness.', 'A commitment to building work worth being proud of.']],
] as const;

export default function Readme() {
  return (
    <article className="readme">
      <header>
        <h1><span>ConnorRyan.Dev — </span>README for Future Employers</h1>
        <blockquote>{QUOTE}</blockquote>
      </header>
      <div className="readme-intro">
        <p>
          If you’re reading this, you might be considering working with me. Here’s what I value, what I won’t compromise, and
          how I evaluate the ethics of the systems I join.
        </p>
        <p>If that gives you pause — good. If it resonates — we might be just what each other need.</p>
      </div>
      <section>
        <h2>✨ Purpose</h2>
        <div className="purpose">{PURPOSE.map((line) => <p key={line}>{line}</p>)}</div>
      </section>
      <section>
        <h2>📜 Axioms</h2>
        <ol className="axioms" start={0}>
          {AXIOMS.map(([name, text], n) => (
            <li key={name}>
              <h3><span>{n}. </span>{name}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
        <figure className="double-stuf">
          <img src="/double-stuf.webp" width="960" height="960" loading="lazy" alt="Double Stuf, a fluffy black and white cat, lying across a keyboard lit in green with one white paw on the arrow keys." />
          <figcaption><b>Double Stuf</b>, my keyboard manager.</figcaption>
        </figure>
      </section>
      <div className="readme-lists">
        {LISTS.map(([name, items]) => (
          <section key={name}>
            <h2>{name}</h2>
            <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>
          </section>
        ))}
      </div>
      <div className="readme-sign">
        <p>This is my contract with the world. If it aligns with yours — let’s build.</p>
        <p><b>🐾 Connor Ryan</b><br /><a href={`mailto:${EMAIL}`}>Connor@ConnorRyan.Dev</a></p>
      </div>
    </article>
  );
}
