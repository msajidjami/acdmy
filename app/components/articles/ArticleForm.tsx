'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { Loader2, Save } from 'lucide-react';
import ArticleContent from './ArticleContent';
import ImageUpload from './ImageUpload';

const EMPTY = {
  title: '', content: '', language: 'en', category: 'General', tags: '',
  authorName: '', academyName: '', academyUrl: '', thumbnail: '',
  excerpt: '', metaTitle: '', metaDescription: '',
};

const TOOLS: [string, string][] = [
  ['Heading', '\n## Heading\n'],
  ['Bold', '**bold text**'],
  ['List', '\n- First point\n- Second point\n'],
  ['Table', '\n| Name | Detail |\n|---|---|\n| A | B |\n'],
  ['Diagram', '\n```mermaid\nflowchart TD\n  A["Start"] --> B["Next step"]\n```\n'],
];

const input = 'w-full px-4 py-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40';

export default function ArticleForm({ slug }: { slug?: string }) {
  const router = useRouter();
  const area = useRef<HTMLTextAreaElement>(null);
  const [f, setF] = useState(EMPTY);
  const [loading, setLoading] = useState(Boolean(slug));
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(false);
  const [notice, setNotice] = useState('');

  const set = (key: keyof typeof EMPTY, value: string) =>
    setF((old) => ({ ...old, [key]: value }));
  const dir = f.language === 'en' ? 'ltr' : 'rtl';

  useEffect(() => {
    if (!slug) return;
    (async () => {
      try {
        const res = await fetch(`/api/articles/${slug}`, { credentials: 'include' });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load');
        const a = data.data;
        const next = { ...EMPTY };
        (Object.keys(EMPTY) as (keyof typeof EMPTY)[]).forEach((k) => {
          if (typeof a[k] === 'string') next[k] = a[k];
        });
        next.tags = (a.tags || []).join(', ');
        next.metaTitle = a.seo?.metaTitle || '';
        next.metaDescription = a.seo?.metaDescription || '';
        setF(next);
        setLoading(false);
      } catch (err: any) {
        toast.error(err?.message || 'Failed to load');
        router.push('/owner/articles');
      }
    })();
  }, [slug, router]);

  /* تحریر میں cursor والی جگہ پر متن یا تصویر ڈالیں */
  const insert = (snippet: string) => {
    const el = area.current;
    const start = el?.selectionStart;
    const end = el?.selectionEnd;
    setF((old) => ({
      ...old,
      content:
        old.content.slice(0, start ?? old.content.length) +
        snippet +
        old.content.slice(end ?? old.content.length),
    }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (f.title.trim().length < 5) return void toast.error('Title must be at least 5 characters');
    if (f.content.trim().length < 300) return void toast.error('Content must be at least 300 characters');

    setSaving(true);
    setNotice('');
    try {
      const res = await fetch(slug ? `/api/articles/${slug}` : '/api/articles', {
        method: slug ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          ...f,
          title: f.title.trim(),
          content: f.content.trim(),
          category: f.category.trim() || 'General',
          tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean),
        }),
      });
      const data = await res.json();
      if (res.status === 422) {
        setNotice(`AI score ${data.aiScore ?? 0}/100. ${(data.aiReasons || []).join(' ')}`);
        return;
      }
      if (!res.ok) throw new Error(data.error || 'Save failed');
      toast.success(data.data?.status === 'pending' ? 'Submitted for review' : 'Article saved');
      router.push('/owner/articles');
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader2 className="mx-auto my-20 h-8 w-8 animate-spin text-emerald-600" />;

  const field = (key: keyof typeof EMPTY, label: string, placeholder = '', max?: number) => (
    <label className="block text-sm font-semibold text-slate-700">
      {label}{max ? ` (${f[key].length}/${max})` : ''}
      <input className={`${input} mt-1.5 font-normal`} value={f[key]} placeholder={placeholder}
        maxLength={max} onChange={(e) => set(key, e.target.value)} />
    </label>
  );

  return (
    <form onSubmit={submit} className="max-w-4xl mx-auto space-y-5 rounded-3xl bg-white border border-slate-200 p-5 sm:p-8">
      <h1 className="text-2xl font-bold text-slate-900">{slug ? 'Edit Article' : 'Write New Article'}</h1>
      {notice && <p className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-700">{notice}</p>}

      {field('title', 'Title *', 'Article title')}

      <div className="space-y-3 rounded-2xl border-2 border-dashed border-emerald-300 p-4">
        <p className="text-sm font-semibold text-slate-700">تھمبنل تصویر</p>
        {f.thumbnail && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={f.thumbnail} alt="Thumbnail preview" className="aspect-video w-full max-w-sm rounded-xl object-cover" />
        )}
        <div className="flex items-center gap-3">
          <ImageUpload label={f.thumbnail ? 'تصویر بدلیں' : 'تصویر اپلوڈ کریں'}
            onUpload={(url) => set('thumbnail', url)} />
          {f.thumbnail && (
            <button type="button" onClick={() => set('thumbnail', '')} className="text-sm font-semibold text-rose-600">
              ہٹائیں
            </button>
          )}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <label className="block text-sm font-semibold text-slate-700">
          Language
          <select className={`${input} mt-1.5 font-normal`} value={f.language}
            onChange={(e) => set('language', e.target.value)}>
            <option value="en">English</option>
            <option value="ur">اردو</option>
            <option value="ar">العربية</option>
          </select>
        </label>
        {field('category', 'Category', 'Quran, Hadith, Fiqh')}
        {field('authorName', 'Writer name / لکھنے والے کا نام')}
        {field('academyName', 'Academy name / اکیڈمی کا نام')}
        {field('academyUrl', 'Academy link', 'https://...')}
      </div>

      <div>
        <div className="flex flex-wrap items-center gap-2 mb-2">
          {!preview && TOOLS.map(([label, snippet]) => (
            <button key={label} type="button" onClick={() => insert(snippet)}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold">{label}</button>
          ))}
          {!preview && (
            <ImageUpload label="مضمون میں تصویر" onUpload={(url) => insert(`\n\n![تصویر](${url})\n\n`)} />
          )}
          <button type="button" onClick={() => setPreview(!preview)}
            className="ml-auto px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold">
            {preview ? 'Back to writing' : 'Preview'}
          </button>
        </div>
        {preview ? (
          <div dir={dir} className="prose max-w-none min-h-80 rounded-xl border border-slate-200 p-4">
            <ArticleContent content={f.content} />
          </div>
        ) : (
          <textarea ref={area} dir={dir} rows={18} className={`${input} leading-relaxed`}
            value={f.content} onChange={(e) => set('content', e.target.value)}
            placeholder="Write here, or paste Markdown (tables and mermaid diagrams work)" />
        )}
        <p className="mt-1 text-xs text-slate-400">{f.content.length} characters (minimum 300)</p>
      </div>

      {field('tags', 'Tags (comma-separated)', 'quran, tafsir')}
      <fieldset className="space-y-4 rounded-2xl border border-slate-200 p-4">
        <legend className="px-2 text-sm font-bold text-emerald-700">SEO</legend>
        {field('metaTitle', 'SEO title', 'Shown in Google results', 60)}
        {field('metaDescription', 'SEO description', 'One or two clear sentences', 160)}
        {field('excerpt', 'Short summary', 'Shown on article cards', 200)}
      </fieldset>

      <div className="flex gap-3">
        <button type="submit" disabled={saving}
          className="flex-1 inline-flex justify-center items-center gap-2 py-3.5 rounded-xl bg-emerald-600 text-white font-bold disabled:opacity-60">
          {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />}
          {slug ? 'Save Changes' : 'Publish Article'}
        </button>
        <Link href="/owner/articles" className="px-6 py-3.5 rounded-xl border border-slate-200 font-semibold">Cancel</Link>
      </div>
    </form>
  );
}