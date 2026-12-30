const CARD_ASPECTS = [
  ["aspect-[4/5]", "aspect-[3/2]"],
  ["aspect-square", "aspect-[4/5]"],
  ["aspect-[3/4]", "aspect-[4/3]"],
  ["aspect-[4/3]", "aspect-square"],
  ["aspect-[5/4]", "aspect-[3/4]"],
] as const;

export function GallerySkeleton() {
  return (
    <div
      data-gallery-skeleton
      aria-hidden="true"
      className="grid grid-cols-2 items-start gap-5 sm:grid-cols-3 lg:grid-cols-5 xl:gap-6"
    >
      {CARD_ASPECTS.map((column, index) => (
        <div
          key={index}
          className={`space-y-5 xl:space-y-6 ${
            index >= 3 ? "hidden lg:block" : index === 2 ? "hidden sm:block" : ""
          }`}
        >
          {column.map(aspect => (
            <div key={aspect} className={`w-full rounded-[6px] bg-[#f3f3f6] motion-safe:animate-pulse ${aspect}`} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function ThemeRailSkeleton() {
  return (
    <div aria-hidden="true" className="mt-1">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="h-7 w-24 rounded-full bg-[#f3f3f6] motion-safe:animate-pulse" />
        <div className="flex items-center gap-1.5">
          <div className="h-8 w-8 rounded-full bg-[#f3f3f6] motion-safe:animate-pulse" />
          <div className="h-8 w-8 rounded-full bg-[#f3f3f6] motion-safe:animate-pulse" />
        </div>
      </div>

      <div className="-mx-1 flex gap-5 overflow-hidden px-1 py-1.5 lg:gap-6">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className="w-[86%] shrink-0 sm:w-[calc((100%-20px)/2)] lg:w-[calc((100%-48px)/3)]"
          >
            <div className="aspect-[2.3/1] w-full rounded-[15px] bg-[#f3f3f6] motion-safe:animate-pulse" />
            <div className="mt-2.5 flex h-5 items-center justify-between gap-2 px-1">
              <div className="h-4 w-2/5 rounded-full bg-[#f3f3f6] motion-safe:animate-pulse" />
              <div className="h-3.5 w-16 shrink-0 rounded-full bg-[#f3f3f6] motion-safe:animate-pulse" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function FilterSkeleton() {
  return (
    <div aria-hidden="true" className="flex min-w-0 flex-wrap items-center gap-2">
      <div className="h-10 min-w-0 flex-1 rounded-full bg-[#f3f3f6] motion-safe:animate-pulse sm:h-9 sm:w-56 sm:flex-none" />
      <div className="order-last h-10 w-full rounded-full bg-[#f3f3f6] motion-safe:animate-pulse sm:order-none sm:h-9 sm:w-52" />
      <div className="h-10 w-24 shrink-0 rounded-full bg-[#f3f3f6] motion-safe:animate-pulse sm:h-9" />
    </div>
  );
}
