import { ButtonLink } from "../ui/Button";

/** Final call-to-action band in light green. */
export function CtaBand() {
  return (
    <section id="start" className="mx-auto max-w-[1040px] rounded-[36px] bg-sage px-8 py-16 text-center">
      <h2 className="mb-4 font-serif font-normal text-[36px] leading-tight md:text-[56px]">
        Your placement season, organised.
      </h2>
      <p className="mx-auto mb-8 max-w-[520px] text-lg leading-normal text-muted">
        Create your free account and keep every application, revision and mock in one place.
      </p>
      <ButtonLink to="/login" variant="primary">
        Get started
      </ButtonLink>
    </section>
  );
}
