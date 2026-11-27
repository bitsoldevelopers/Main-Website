import { Eyebrow } from "@/components/home/editorial";

// The same three moves every service page documents: audit, plan, run.
const steps = [
  {
    title: "Discovery",
    body: "We audit your current channels, workflows and numbers, and agree on the outcomes that matter before anything is built.",
    glyph: (
      <svg viewBox="0 0 40 40" className="h-9 w-9" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="step-a" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fe6192" />
            <stop offset="1" stopColor="#ffb7cc" />
          </linearGradient>
        </defs>
        <path d="M6 8l12 12L6 32V8z" fill="url(#step-a)" />
        <path d="M20 8l12 12-12 12V8z" fill="url(#step-a)" opacity="0.7" />
      </svg>
    ),
  },
  {
    title: "Strategy",
    body: "A written plan with channel mix, budget split and 90-day targets, so every rupee and every hour has a job.",
    glyph: (
      <svg viewBox="0 0 40 40" className="h-9 w-9" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="step-b" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#2a63f2" />
            <stop offset="1" stopColor="#fe6192" />
          </linearGradient>
        </defs>
        <rect x="6" y="6" width="18" height="18" rx="4" fill="url(#step-b)" opacity="0.85" />
        <circle cx="26" cy="26" r="9" fill="url(#step-b)" />
      </svg>
    ),
  },
  {
    title: "Build & run",
    body: "We launch, optimise daily and report monthly. What works gets more budget; what doesn't gets cut.",
    glyph: (
      <svg viewBox="0 0 40 40" className="h-9 w-9" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="step-c" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#7aa2ff" />
            <stop offset="1" stopColor="#0046de" />
          </linearGradient>
        </defs>
        <circle cx="13" cy="13" r="7" fill="url(#step-c)" />
        <circle cx="27" cy="13" r="7" fill="url(#step-c)" opacity="0.8" />
        <circle cx="13" cy="27" r="7" fill="url(#step-c)" opacity="0.8" />
        <circle cx="27" cy="27" r="7" fill="url(#step-c)" opacity="0.6" />
      </svg>
    ),
  },
];

/** "How we work": heading left, three columns with a round icon chip, a title in capitals and a line of copy. */
export default function ProcessSteps() {
  return (
    <section className="py-24 md:py-32">
      <div className="wrap">
        <div className="max-w-[560px]">
          <Eyebrow className="mb-7">How we work</Eyebrow>
          <h2 className="display-lg">
            From first call to launch in three steps
          </h2>
        </div>

        <ol className="mt-16 grid gap-12 md:grid-cols-3 md:gap-10 lg:gap-16">
          {steps.map((step) => (
            <li key={step.title}>
              <span className="flex h-24 w-24 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] shadow-[0_24px_50px_-24px_rgba(0,70,222,0.9)]">
                {step.glyph}
              </span>
              <h3 className="font-heading mt-8 text-[44px] md:text-[54px]">{step.title}</h3>
              <p className="mt-4 max-w-sm text-[17px] leading-relaxed text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
