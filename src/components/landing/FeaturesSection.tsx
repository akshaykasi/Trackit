import { Card } from "../ui/Card";

const features = [
  {
    dot: "bg-sage",
    title: "Placement pipeline",
    body: "Follow every company from wishlist to offer, with rounds, deadlines and notes.",
  },
  {
    dot: "bg-coral",
    title: "Prep tracks",
    body: "DSA, Java, SQL and aptitude topics with a problem log and coverage bars.",
  },
  {
    dot: "bg-moss",
    title: "Spaced revision",
    body: "Solved problems come back on a 1 / 3 / 7 / 14-day ladder, exactly when memory fades.",
  },
  {
    dot: "bg-sun",
    title: "Mock tests",
    body: "Log scores and see the trend, so you know you're improving.",
  },
];

/** Four feature cards: white, 28px radius, coloured dot. */
export function FeaturesSection() {
  return (
    <section id="features" className="mx-auto mb-24 max-w-[1040px]">
      <h2 className="mb-8 text-center font-serif font-normal text-[36px] leading-tight md:text-[56px]">
        Built for the way you prepare
      </h2>
      <div className="flex flex-wrap gap-4">
        {features.map((f) => (
          <Card key={f.title} className="flex-1 basis-[240px]">
            <span className={`dot block h-11 w-11 rounded-[14px] ${f.dot}`} aria-hidden="true" />
            <h3 className="mb-2 mt-4 text-[22px] font-bold">{f.title}</h3>
            <p className="text-base leading-normal text-muted">{f.body}</p>
          </Card>
        ))}
      </div>
    </section>
  );
}
