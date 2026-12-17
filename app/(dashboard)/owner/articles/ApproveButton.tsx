'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { Loader2 } from 'lucide-react';

export default function ApproveButton({ slug, status }: { slug: string; status: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  if (status !== 'pending') return null;

  const act = async (action: 'approve' | 'reject') => {
    let reason = '';
    if (action === 'reject') {
      const answer = window.prompt('Rejection reason (optional):');
      if (answer === null) return;
      reason = answer;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/articles/${slug}/approve`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        credentials: 'include', body: JSON.stringify({ action, reason }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Action failed');
      toast.success(action === 'approve' ? 'Article published' : 'Article rejected');
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || 'Failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      <button type="button" disabled={loading} onClick={() => act('approve')}
        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold disabled:opacity-60">Approve</button>
      <button type="button" disabled={loading} onClick={() => act('reject')}
        className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 text-xs font-bold disabled:opacity-60">Reject</button>
    </div>
  );
}
