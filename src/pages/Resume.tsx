import { EMAIL, GITHUB, LINKEDIN } from '../components/Layout';

const SKILLS = [
  ['Languages', 'Java, Python, JavaScript, TypeScript, SQL, R, MATLAB'],
  ['Backend', 'Node.js, Express, Spring, FastAPI, Django, REST APIs, event-driven pipelines'],
  ['Cloud and data', 'AWS (Lambda), Docker, Kubernetes, PostgreSQL, Firebase, Git'],
  ['AI and ML', 'PyTorch, JAX, NumPy, SciPy, reinforcement learning, computer vision'],
  ['Testing and process', 'Jest, Mocha, Agile, Scrum'],
];

const JOBS = [
  {
    company: 'JPMorgan Chase',
    title: 'Associate Software Engineer II',
    where: 'Columbus, OH',
    dates: 'Jun 2022 – Present',
    points: [
      'Builds event-driven data pipelines in Node.js on AWS Lambda for high-volume, regulated business processes.',
      'Moves older applications to containerized services on AWS, using Docker and Kubernetes.',
      'Takes features from business requirements through design, testing and release, working with stakeholders along the way.',
    ],
  },
  {
    company: 'JPMorgan Chase',
    title: 'Software Engineering Consultant',
    where: 'Columbus, OH',
    dates: 'Jan 2022 – Jun 2022',
    points: [
      'Built new Java and Python services that reduced manual inspection in high-volume document processing.',
      'Built and extended automated document workflows, working with teams across the business.',
    ],
  },
  {
    company: 'Infosys',
    title: 'Software Engineer',
    where: 'Remote',
    dates: 'Jan 2021 – Jan 2022',
    points: [
      'Cut data ingestion turnaround by 50% and eliminated manual entry errors across 100K+ business records by building automated file-parsing and extraction tools.',
      'Designed and built REST APIs across distributed backend modules, supporting cross-service features at 99.9% uptime.',
      'Delivered three consecutive releases on time, with no critical rollbacks after launch, through Mocha unit tests and disciplined code review.',
    ],
  },
];

const PROJECTS = [
  {
    name: 'Redistricting simulator',
    href: 'https://connorryan.dev/redistricting/',
    tech: 'Python, Django, Celery, TypeScript',
    text: 'Draws electoral maps with several algorithms and scores them for fairness and compactness. The browser version tries 3 million moves in a few seconds to hit a chosen election result.',
  },
  {
    name: 'ProjectNadir',
    href: 'https://connorryan.dev/nadir/',
    tech: 'Python, SciPy, Nevergrad',
    text: 'A modular benchmark that runs 17 optimizers on 19 test functions, with experiments driven by configuration and a common interface for adding optimizers.',
  },
  {
    name: 'CoffeeShop',
    href: 'https://connorryan.dev/coffeeshop/',
    tech: 'Python, PyTorch',
    text: 'A framework for multi-agent reinforcement learning in which agents learn from each other’s experience, with controlled tests of when sharing helps and when it hurts.',
  },
  {
    name: 'ZetaStar',
    href: 'https://connorryan.dev/zetastar/',
    tech: 'Python',
    text: 'A StarCraft II bot that scouts its opponent, picks a build to match, and runs its economy and army through separately tested managers.',
  },
  {
    name: 'PlateScanner',
    tech: 'Python, computer vision, PostgreSQL, Firebase',
    text: 'A pipeline that detects and reads license plates in real time to track how full a parking lot is.',
  },
];

/** Also the source of public/connor-ryan-resume.pdf. Run scripts/resume.mjs after changing it. */
export default function Resume() {
  return (
    <article className="resume">
      <header>
        <div>
          <h1>Connor Ryan</h1>
          <p>Backend &amp; AI/ML Engineer, Columbus, OH</p>
        </div>
        <p className="contact">
          <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
          <a href="https://connorryan.dev">connorryan.dev</a>
          <a href={GITHUB}>github.com/ConnorMRyan</a>
          <a href={LINKEDIN}>linkedin.com/in/connor-ryan-50637a183</a>
        </p>
        <a className="download" href="/connor-ryan-resume.pdf" download>Download the PDF</a>
      </header>

      <p className="summary">
        Software engineer with a mathematics degree and enterprise experience building backend services, APIs and data
        pipelines in Java, Python and Node.js. Outside work, builds reinforcement learning, optimization and simulation
        projects, with the code and live demos online.
      </p>

      <h2>Experience</h2>
      {JOBS.map((j) => (
        <section key={j.title} className="entry">
          <h3>{j.title}, {j.company}</h3>
          <p className="when">{j.where} | {j.dates}</p>
          {j.points.length > 0 && <ul>{j.points.map((p) => <li key={p}>{p}</li>)}</ul>}
        </section>
      ))}

      <h2>Projects</h2>
      {PROJECTS.map((p) => (
        <section key={p.name} className="entry">
          <h3>{p.href ? <a href={p.href}>{p.name}</a> : p.name}</h3>
          <p className="when">{p.tech}</p>
          <p>{p.text}</p>
        </section>
      ))}

      <h2>Skills</h2>
      <dl>
        {SKILLS.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>

      <h2>Education</h2>
      <section className="entry">
        <h3>Bachelor’s degree in Mathematics, Muskingum University</h3>
        <p className="when">New Concord, OH | May 2020</p>
        <p>
          Coursework: algorithm analysis, mathematics of machine learning, linear algebra, statistics, calculus,
          principles of programming languages, Java, web development
        </p>
      </section>
    </article>
  );
}
