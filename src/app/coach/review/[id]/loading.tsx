/** Shown at once when a set opens for review: the player, title and the form's first rows. */
export default function ReviewLoading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading review" className="lg:mx-auto lg:grid lg:max-w-[1440px] lg:grid-cols-[300px_minmax(0,1fr)_380px]">
      <div className="border-line hidden border-r px-8 py-8 lg:block">
        <span className="skeleton block h-4 w-20" />
        <span className="skeleton mt-3 block h-10 w-40" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <span key={i} className="skeleton mt-5 block h-4 w-full" />
        ))}
      </div>
      <div className="lg:px-10 lg:py-8">
        <span className="skeleton block aspect-[4/5] max-h-[56vh] w-full rounded-none lg:rounded-2xl" />
        <div className="px-safe mx-auto max-w-md lg:max-w-none lg:px-0">
          <span className="skeleton mt-6 block h-11 w-full rounded-xl" />
          <span className="skeleton mt-6 block h-10 w-64" />
          <span className="skeleton mt-3 block h-4 w-72" />
        </div>
      </div>
      <div className="px-safe mx-auto max-w-md pt-8 lg:max-w-none lg:px-8">
        <span className="skeleton block h-5 w-16" />
        <div className="mt-3 flex gap-4">
          {[0, 1, 2].map((i) => (
            <span key={i} className="skeleton block size-20 rounded-full lg:size-16" />
          ))}
        </div>
        <span className="skeleton mt-8 block h-5 w-24" />
        <span className="skeleton mt-3 block h-12 w-full rounded-lg" />
      </div>
    </div>
  );
}
