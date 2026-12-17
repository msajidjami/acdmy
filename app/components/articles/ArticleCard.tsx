import Link from 'next/link';
import { Eye } from 'lucide-react';

export const LANG: Record<string, string> = { en: 'English', ur: 'اردو', ar: 'العربية' };
export const isRtl = (l: string) => l === 'ur' || l === 'ar';
export const titleFont = (l: string) =>
  l === 'ur' ? 'font-urdu leading-loose' : l === 'ar' ? 'font-arabic leading-loose' : 'font-serif leading-snug';
export const plain = (s = '') =>
  s.replace(/```[\s\S]*?```/g, ' ').replace(/<[^>]*>|[#*_>|`]/g, ' ').replace(/\s+/g, ' ').trim();
export const fmtDate = (d: Date | string) =>
  new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

/* تصویر نہ ہو تو عنوان والا کور خود بن جاتا ہے */
export function ArticleCover({ article: a, className = '' }: { article: any; className?: string }) {
  if (a.thumbnail) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={a.thumbnail} alt={a.title} className={`aspect-video w-full object-cover ${className}`} />;
  }
  return (
    <div className={`flex aspect-video w-full items-center justify-center overflow-hidden bg-gradient-to-br from-emerald-900 to-teal-700 p-3 ${className}`}>
      <span dir="auto" className={`line-clamp-3 text-center font-bold text-white ${titleFont(a.language)}`}>{a.title}</span>
    </div>
  );
}

export default function ArticleCard({ article: a, rank }: { article: any; rank?: number }) {
  const dir = isRtl(a.language) ? 'rtl' : 'ltr';
  return (
    <Link href={`/blog/${encodeURIComponent(a.slug)}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:border-emerald-400 hover:shadow-lg">
      <div className="relative">
        <ArticleCover article={a} />
        {rank && (
          <span className="absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-amber-500 text-sm font-bold text-white">{rank}</span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="flex justify-between text-xs font-semibold text-emerald-700">
          <span>{a.category}</span><span className="text-slate-500">{LANG[a.language]}</span>
        </p>
        <h3 dir={dir} className={`line-clamp-2 font-bold text-slate-900 group-hover:text-emerald-700 ${titleFont(a.language)}`}>{a.title}</h3>
        <p dir={dir} className={`line-clamp-2 flex-1 text-sm text-slate-600 ${a.language === 'ur' ? 'font-urdu' : ''}`}>{plain(a.excerpt)}</p>
        <div className="border-t border-slate-100 pt-3 text-xs text-slate-500">
          <p className="truncate font-semibold text-slate-700">{a.authorName || a.author}</p>
          {a.academyName && <p className="truncate text-emerald-700">{a.academyName}</p>}
          <p className="mt-1 flex justify-between">
            <span>{fmtDate(a.publishedAt || a.createdAt)}</span>
            <span className="flex items-center gap-1"><Eye className="h-3 w-3" />{a.uniqueViews || a.views || 0}</span>
          </p>
        </div>
      </div>
    </Link>
  );
}