'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { Heart, Share2, Reply, Trash2 } from 'lucide-react';

type Item = { _id: string; parentId?: string | null; name: string; text: string };

export default function ArticleSocial({ slug, title, canDelete }:
  { slug: string; title: string; canDelete: boolean }) {
  const base = `/api/articles/${encodeURIComponent(slug)}`;
  const [likes, setLikes] = useState(0);
  const [liked, setLiked] = useState(false);
  const [liking, setLiking] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const like = useCallback(async (method: 'GET' | 'POST') => {
    try {
      const res = await fetch(`${base}/like`, { method, cache: 'no-store' });
      const d = await res.json();
      if (!d.success) throw new Error(d.error);
      setLikes(d.likes);
      setLiked(d.liked);
    } catch {
      if (method === 'POST') toast.error('Like محفوظ نہیں ہوا');
    }
  }, [base]);

  const load = useCallback(async () => {
    const d = await fetch(`${base}/comments`, { cache: 'no-store' })
      .then((r) => r.json()).catch(() => null);
    if (d?.success) setItems(d.data);
  }, [base]);

  useEffect(() => { like('GET'); load(); }, [like, load]);

  const toggleLike = async () => {
    setLiking(true);
    await like('POST');
    setLiking(false);
  };

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else { await navigator.clipboard.writeText(url); toast.success('Link copied'); }
    } catch {}
  };

  const open = (id: string | null) => { setReplyTo(id); setText(''); };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`${base}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, text, parentId: replyTo }),
      });
      const d = await res.json();
      if (!d.success) throw new Error(d.error);
      open(null);
      await load();
    } catch (err: any) {
      toast.error(err?.message || 'Failed');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm('Delete this comment and its replies?')) return;
    await fetch(`${base}/comments?id=${id}`, { method: 'DELETE' });
    load();
  };

  const box = 'w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm';

  const form = (
    <form onSubmit={send} className="space-y-2">
      <input className={box} dir="auto" required maxLength={60} placeholder="آپ کا نام"
        value={name} onChange={(e) => setName(e.target.value)} />
      <textarea className={box} dir="auto" required maxLength={1000} rows={3}
        placeholder={replyTo ? 'اپنا جواب لکھیں' : 'اپنا تبصرہ لکھیں'}
        value={text} onChange={(e) => setText(e.target.value)} />
      <div className="flex gap-2">
        <button disabled={busy} className="rounded-lg bg-emerald-700 px-5 py-2 text-sm font-bold text-white disabled:opacity-60">
          بھیجیں
        </button>
        {replyTo && <button type="button" onClick={() => open(null)} className="px-4 text-sm">منسوخ</button>}
      </div>
    </form>
  );

  const thread = (parent: string | null, depth: number): React.ReactNode =>
    items.filter((c) => (c.parentId || null) === parent).map((c) => (
      <div key={c._id} className={depth > 0 && depth < 4 ? 'border-s-2 border-emerald-200 ps-3' : ''}>
        <div dir="auto" className="my-2 rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-sm font-bold text-emerald-800">{c.name}</p>
          <p className="whitespace-pre-wrap break-words text-sm text-slate-700">{c.text}</p>
          <div className="mt-2 flex gap-4 text-xs font-semibold">
            <button type="button" onClick={() => open(c._id)} className="flex items-center gap-1 text-emerald-700">
              <Reply className="h-3.5 w-3.5" /> جواب دیں
            </button>
            {canDelete && (
              <button type="button" onClick={() => remove(c._id)} className="flex items-center gap-1 text-rose-600">
                <Trash2 className="h-3.5 w-3.5" /> حذف
              </button>
            )}
          </div>
        </div>
        {replyTo === c._id && form}
        {thread(c._id, depth + 1)}
      </div>
    ));

  return (
    <section className="space-y-4">
      <div className="flex gap-3">
        <button type="button" onClick={toggleLike} disabled={liking} aria-pressed={liked}
          className={`flex items-center gap-2 rounded-full px-5 py-2 text-sm font-bold ${liked ? 'bg-rose-600 text-white' : 'bg-rose-50 text-rose-700'}`}>
          <Heart className={`h-4 w-4 ${liked ? 'fill-current' : ''}`} /> {likes} Like
        </button>
        <button type="button" onClick={share}
          className="flex items-center gap-2 rounded-full bg-slate-200 px-5 py-2 text-sm font-bold text-slate-700">
          <Share2 className="h-4 w-4" /> Share
        </button>
      </div>
      <h2 className="text-xl font-bold text-slate-900">تبصرے ({items.length})</h2>
      {!replyTo && form}
      {thread(null, 0)}
    </section>
  );
}