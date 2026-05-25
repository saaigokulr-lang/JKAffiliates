import Link from 'next/link';

type LegacyBundleCardProps = {
  bundle: {
    name: string;
    category: string;
    items: number;
    price: string;
    original: string;
    saving: string;
    img: string;
    sources: string[];
    tag: string;
  };
};

export default function LegacyBundleCard({ bundle }: LegacyBundleCardProps) {
  return (
    <Link href="/" className="group block overflow-hidden rounded-[1.4rem] bg-[#111111] text-white transition hover:-translate-y-1 hover:shadow-[0_30px_90px_rgba(0,0,0,0.25)]">
      <div className="relative h-72 overflow-hidden bg-[#111111] transition-transform duration-700 group-hover:scale-105">
        <img
          src={bundle.img}
          alt={bundle.name}
          className="h-full w-full object-cover"
          loading="lazy"
        />
        <div className="pointer-events-none absolute inset-0 bg-black/40 transition-opacity duration-500 group-hover:opacity-100 opacity-0" />
        <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.25em] text-black">
          {bundle.tag}
        </span>
        <span className="absolute right-4 top-4 rounded-full bg-black/70 px-3 py-1 text-[0.65rem] uppercase tracking-[0.2em] text-white">
          {bundle.items} items
        </span>
      </div>

      <div className="space-y-3 border-t border-white/10 p-5 text-white">
        <div className="flex flex-wrap gap-2 text-[0.65rem] uppercase tracking-[0.18em] text-white/70">
          {bundle.sources.map((source) => (
            <span key={source}>{source}</span>
          ))}
        </div>
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[0.7rem] uppercase tracking-[0.16em] text-white/60">{bundle.category}</div>
            <h3 className="mt-2 text-lg font-semibold leading-tight">{bundle.name}</h3>
          </div>
          <div className="text-right">
            <div className="text-xl font-bold">{bundle.price}</div>
            <div className="text-[0.7rem] text-white/50 line-through">{bundle.original}</div>
          </div>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[0.75rem] font-semibold uppercase tracking-[0.18em] text-white">
          Save {bundle.saving}
        </div>
      </div>
    </Link>
  );
}
