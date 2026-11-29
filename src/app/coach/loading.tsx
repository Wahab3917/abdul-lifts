import { PageContainer } from "@/components/PageContainer";

/** Shown at once when the review queue opens. */
export default function CoachLoading() {
  return (
    <PageContainer className="lg:pt-10">
      <div role="status" aria-busy="true" aria-label="Loading reviews">
        <span className="skeleton mt-6 block h-5 w-48" />
        <span className="skeleton mt-3 block h-14 w-64" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="border-line flex items-center gap-4 border-b py-3 last:border-b-0">
            <span className="skeleton block aspect-[3/4] w-16 rounded-xl" />
            <div className="flex-1">
              <span className="skeleton block h-4 w-28" />
              <span className="skeleton mt-2 block h-5 w-56" />
              <span className="skeleton mt-2 block h-4 w-40" />
            </div>
          </div>
        ))}
      </div>
    </PageContainer>
  );
}
