import Link from 'next/link';
import { cookies } from 'next/headers';
import connectDB from '@/app/lib/dbConnect';
import Article from '@/models/Article';
import { PROFILE_COOKIE, parseProfile, sortByScore } from '@/app/lib/recommendation';
import ArticleCard, { LANG } from '@/app/components/articles/ArticleCard';

export const metadata = {
  title: 'Blog | ilmora786',
  description: 'Read authentic Islamic articles in English, Urdu, and Arabic.',
};
export const dynamic = 'force-dynamic';

const PAGE_SIZE = 12;
const FIELDS = 'title slug excerpt thumbnail language category author authorName academyName uniqueViews views publishedAt createdAt tags';
const control = 'rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900';
const grid = 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3';

type Props = { searchParams: Promise<{ category?: string; language?: string; q?: string; page?: string }> };

export default async function BlogPage({ searchParams }: Props) {
  const p = await searchParams;
  const category = p.category || 'all';
  const language = p.language || 'all';
  const q = (p.q || '').trim().slice(0, 100);
  const profile = parseProfile((await cookies()).get(PROFILE_COOKIE)?.value);
  await connectDB();

  const query: Record<string, unknown> = { status: 'published' };
  if (category !== 'all') query.category = category;
  if (language !== 'all') query.language = language;
  if (q) {
    const safe = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.$or = ['title', 'excerpt', 'tags'].map((k) => ({ [k]: { $regex: safe, $options: 'i' } }));
  }
  const filtered = category !== 'all' || language !== 'all' || q !== '';

  const [all, categories, trending, latest] = await Promise.all([
    Article.find(query).select(FIELDS).lean(),
    Article.distinct('category', { status: 'published' }),
    Article.find({ status: 'published', publishedAt: { $gte: new Date(Date.now() - 7 * 86400000) } })
      .sort({ uniqueViews: -1, views: -1 }).limit(3).select(FIELDS).lean(),
    Article.find({ status: 'published' }).sort({ publishedAt: -1 }).limit(3).select(FIELDS).lean(),
  ]);

  const sorted: any[] = sortByScore(all as any, profile);
  const pages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number(p.page) || 1));
  const personal = Object.keys(profile.categories).length + Object.keys(profile.languages).length > 0;

  const href = (n: number) => {
    const s = new URLSearchParams({
      ...(category !== 'all' && { category }),
      ...(language !== 'all' && { language }),
      ...(q && { q }),
      ...(n > 1 && { page: String(n) }),
    });
    return s.size ? `/blog?${s}` : '/blog';
  };

  const section = (title: string, items: any[], ranked = false) =>
    items.length > 0 && (
      <section>
        <h2 className="mb-4 border-s-4 border-emerald-600 ps-3 text-xl font-bold text-slate-900">{title}</h2>
        <div className={grid}>
          {items.map((a, i) => <ArticleCard key={String(a._id)} article={a} rank={ranked ? i + 1 : undefined} />)}
        </div>
      </section>
    );

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-emerald-900 px-4 py-14 text-center text-white">
        <h1 className="font-serif text-4xl font-bold sm:text-5xl">Articles & Insights</h1>
        <p className="mt-3 text-emerald-100">
          {personal ? 'Sorted for you, based on what you read' : 'Islamic articles from academies around the world'}
        </p>
      </header>

      <div className="sticky top-20 z-30 border-b border-slate-200 bg-white">
        <form action="/blog" className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-3 sm:flex-row">
          <input name="q" defaultValue={q} placeholder="Search articles and tags" aria-label="Search" className={`${control} flex-1`} />
          <select name="category" defaultValue={category} aria-label="Category" className={control}>
            <option value="all">All categories</option>
            {categories.map((c: string) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select name="language" defaultValue={language} aria-label="Language" className={control}>
            <option value="all">All languages</option>
            {Object.entries(LANG).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <button className="rounded-xl bg-emerald-700 px-6 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">Search</button>
          {filtered && <Link href="/blog" className={`${control} text-center`}>Clear</Link>}
        </form>
        <nav className="mx-auto flex max-w-6xl gap-2 px-4 pb-3">
          {[['all', 'All'], ...Object.entries(LANG)].map(([k, v]) => (
            <Link key={k} href={k === 'all' ? '/blog' : `/blog?language=${k}`}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${language === k ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-700'}`}>{v}</Link>
          ))}
        </nav>
      </div>

      <main className="mx-auto max-w-6xl space-y-12 px-4 py-10">
        {!filtered && section('Trending this week', trending, true)}
        {!filtered && section('Latest articles', latest)}
        {sorted.length ? (
          section(q ? `Results for “${q}” (${sorted.length})` : `${personal ? 'Recommended for you' : 'All articles'} (${sorted.length})`,
            sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE))
        ) : (
          <p className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-600">No articles found. Try another search or filter.</p>
        )}
        {pages > 1 && (
          <nav className="flex items-center justify-center gap-4 text-sm font-semibold text-slate-700">
            {page > 1 && <Link href={href(page - 1)} className={control}>Previous</Link>}
            <span>Page {page} of {pages}</span>
            {page < pages && <Link href={href(page + 1)} className={control}>Next</Link>}
          </nav>
        )}
      </main>
    </div>
  );
}
