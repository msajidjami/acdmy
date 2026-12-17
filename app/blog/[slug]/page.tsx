import { cache } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cookies } from 'next/headers';
import jwt from 'jsonwebtoken';
import connectDB from '@/app/lib/dbConnect';
import Article from '@/models/Article';
import { PROFILE_COOKIE, parseProfile, sortByScore } from '@/app/lib/recommendation';
import ViewTracker from './ViewTracker';
import ArticleContent from '@/app/components/articles/ArticleContent';
import ArticleSocial from '@/app/components/articles/ArticleSocial';
import ArticleCard, { ArticleCover, LANG, isRtl, titleFont, plain, fmtDate } from '@/app/components/articles/ArticleCard';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

const load = cache(async (raw: string) => {
  let slug = raw;
  try { slug = decodeURIComponent(raw); } catch {}
  const slugs = [...new Set([slug, slug.normalize('NFC'), raw, slug.toLowerCase()])];
  await connectDB();

  let userId: string | null = null;
  try {
    const token = (await cookies()).get('token')?.value || '';
    const user = jwt.verify(token, process.env.JWT_SECRET!) as { userId?: string };
    userId = user.userId ? String(user.userId) : null;
  } catch {}

  let article: any = await Article.findOne({ slug: { $in: slugs }, status: 'published' }).lean();
  let preview = false;
  if (!article && userId) {
    article = await Article.findOne({ slug: { $in: slugs }, authorId: userId }).lean();
    preview = Boolean(article);
  }
  return { article, preview, userId };
});

const linkFor = (slug: string) => `${process.env.NEXT_PUBLIC_SITE_URL}/blog/${encodeURIComponent(slug)}`;

export async function generateMetadata({ params }: Props) {
  const { article: a, preview } = await load((await params).slug);
  if (!a) return { title: 'Article not found | ilmora786' };
  const title = a.seo?.metaTitle || `${a.title} | ilmora786`;
  const description = a.seo?.metaDescription || plain(a.excerpt).slice(0, 160);
  const url = linkFor(a.slug);
  const images = a.thumbnail ? [a.thumbnail] : [];
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: preview ? { index: false, follow: false } : undefined,
    openGraph: { type: 'article', title, description, url, images },
    twitter: { card: 'summary_large_image', title, description, images },
  };
}

function relatedScore(a: any, b: any) {
  const tags: string[] = b.tags || [];
  const shared = (a.tags || []).filter((t: string) => tags.includes(t)).length;
  return (a.category === b.category ? 50 : 0) + (a.language === b.language ? 25 : 0) + shared * 10;
}

function SideList({ title, items }: { title: string; items: any[] }) {
  if (!items.length) return null;
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <h2 className="mb-3 border-s-4 border-amber-500 ps-3 font-bold text-slate-900">{title}</h2>
      <div className="space-y-3">
        {items.map((r) => (
          <Link key={String(r._id)} href={`/blog/${encodeURIComponent(r.slug)}`} className="group flex gap-3">
            <div className="w-24 shrink-0">
              <ArticleCover article={r} className="rounded-lg text-[8px]" />
            </div>
            <div className="min-w-0">
              <p dir="auto" className={`line-clamp-2 text-sm font-semibold text-slate-800 group-hover:text-emerald-700 ${titleFont(r.language)}`}>{r.title}</p>
              <p className="text-xs text-slate-500">{r.uniqueViews || r.views || 0} views</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default async function ArticlePage({ params }: Props) {
  const { article: a, preview, userId } = await load((await params).slug);
  if (!a) notFound();

  const profile = parseProfile((await cookies()).get(PROFILE_COOKIE)?.value);
  const [pool, popular, categories] = await Promise.all([
    Article.find({ status: 'published', _id: { $ne: a._id } })
      .sort({ publishedAt: -1 }).limit(60).select('-content').lean(),
    Article.find({ status: 'published', _id: { $ne: a._id } })
      .sort({ uniqueViews: -1 }).limit(5).select('-content').lean(),
    Article.distinct('category', { status: 'published' }),
  ]);
  const forYou: any[] = sortByScore([...pool] as any, profile).slice(0, 5);
  const related = [...(pool as any[])].sort((x, y) => relatedScore(y, a) - relatedScore(x, a)).slice(0, 4);

  const rtl = isRtl(a.language);
  const dir = rtl ? 'rtl' : 'ltr';
  const minutes = Math.max(1, Math.ceil(plain(a.content).split(' ').length / 200));
  const writer = a.authorName || a.author;
  const fontClass = a.language === 'ur' ? 'prose-urdu font-urdu' : a.language === 'ar' ? 'prose-arabic font-arabic' : '';

  return (
    <div className="min-h-screen bg-slate-50">
      {!preview && (
        <ViewTracker key={`view-${a.slug}`} slug={a.slug} category={a.category} language={a.language} />
      )}
      {preview && (
        <p className="border-b border-amber-300 bg-amber-50 p-3 text-center text-sm text-amber-900">
          Preview only, not published ({a.status}).{' '}
          <Link href="/owner/articles" className="font-bold underline">Manage</Link>
        </p>
      )}

      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <main className="min-w-0 space-y-8">
          <Link href="/blog" className="text-sm font-semibold text-emerald-700 hover:underline">
            {rtl ? 'واپس بلاگ پر' : 'Back to Blog'}
          </Link>

          <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <ArticleCover article={a} className="text-2xl sm:text-4xl" />
            <header dir={dir} className="border-b border-slate-100 p-5 sm:p-10">
              <p className="text-sm font-semibold text-amber-700">{a.category}، {LANG[a.language]}</p>
              <h1 className={`mt-3 text-2xl font-bold text-slate-900 sm:text-4xl ${titleFont(a.language)}`}>{a.title}</h1>
              <div className="mt-5 text-sm text-slate-600">
                <p className="font-bold text-slate-900">{writer}</p>
                {a.academyName && (a.academyUrl ? (
                  <a href={a.academyUrl} className="font-bold text-emerald-700 underline">{a.academyName}</a>
                ) : (
                  <p className="font-bold text-emerald-700">{a.academyName}</p>
                ))}
                <p className="mt-1">
                  {fmtDate(a.publishedAt || a.createdAt)} | {rtl ? `${minutes} منٹ` : `${minutes} min read`} |{' '}
                  {a.uniqueViews || a.views || 0} {rtl ? 'مناظر' : 'views'}
                </p>
              </div>
            </header>

            <div
              dir={dir}
              className={`prose prose-slate max-w-none p-5 sm:prose-lg sm:p-10 prose-headings:text-emerald-900 prose-a:text-emerald-700 prose-th:bg-emerald-50 prose-th:p-3 prose-td:p-3 prose-img:rounded-xl
                [&_.mermaid]:my-6 [&_.mermaid]:flex [&_.mermaid]:justify-center [&_.mermaid]:overflow-x-auto
                [&_.mermaid]:rounded-2xl [&_.mermaid]:border [&_.mermaid]:border-emerald-100 [&_.mermaid]:bg-slate-50/60 [&_.mermaid]:p-4
                [&_.mermaid_svg]:max-w-full [&_.mermaid_svg]:h-auto [&_.mermaid_svg]:[direction:ltr] ${fontClass}`}
            >
              <ArticleContent content={a.content} />
            </div>

            {a.tags?.length > 0 && (
              <div dir={dir} className="flex flex-wrap gap-2 border-t border-slate-100 p-5">
                {a.tags.map((t: string, i: number) => (
                  <Link key={`${t}-${i}`} href={`/blog?q=${encodeURIComponent(t)}`}
                    className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">#{t}</Link>
                ))}
              </div>
            )}
          </article>

          {!preview && (
            <ArticleSocial key={`social-${a.slug}`} slug={a.slug} title={a.title}
              canDelete={userId === String(a.authorId)} />
          )}

          {related.length > 0 && (
            <section>
              <h2 className="mb-4 text-xl font-bold text-slate-900">{rtl ? 'متعلقہ مضامین' : 'Related articles'}</h2>
              <div className="grid gap-5 sm:grid-cols-2">
                {related.map((r) => <ArticleCard key={String(r._id)} article={r} />)}
              </div>
            </section>
          )}
        </main>

        <aside className="space-y-6">
          <SideList title={rtl ? 'آپ کے لیے' : 'For you'} items={forYou} />
          <SideList title={rtl ? 'مقبول مضامین' : 'Popular'} items={popular} />
          <div className="rounded-2xl bg-emerald-900 p-4">
            <h2 className="mb-3 font-bold text-white">{rtl ? 'موضوعات' : 'Categories'}</h2>
            <div className="flex flex-wrap gap-2">
              {categories.map((c: string) => (
                <Link key={c} href={`/blog?category=${encodeURIComponent(c)}`}
                  className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-emerald-900">{c}</Link>
              ))}
            </div>
          </div>
        </aside>
      </div>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: a.title,
        inLanguage: a.language,
        image: a.thumbnail || undefined,
        mainEntityOfPage: linkFor(a.slug),
        datePublished: a.publishedAt || a.createdAt,
        dateModified: a.updatedAt,
        author: { '@type': 'Person', name: writer },
        publisher: a.academyName
          ? { '@type': 'Organization', name: a.academyName, url: a.academyUrl || undefined }
          : undefined,
      }).replace(/</g, '\\u003c') }} />
    </div>
  );
}