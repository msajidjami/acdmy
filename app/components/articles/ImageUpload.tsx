'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { ImagePlus, Loader2 } from 'lucide-react';

/* تصویر کو چھوٹا کریں تاکہ صفحہ تیز کھلے */
async function shrink(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / image.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Image error'))), 'image/jpeg', 0.85)
  );
}

export default function ImageUpload({ label, onUpload }:
  { label: string; onUpload: (url: string) => void }) {
  const [busy, setBusy] = useState(false);

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const body = new FormData();
      body.append('file', await shrink(file), 'image.jpg');
      const res = await fetch('/api/uploads', { method: 'POST', body, credentials: 'include' });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      onUpload(data.url);
      toast.success('تصویر upload ہو گئی');
    } catch (err: any) {
      toast.error(err?.message || 'Upload failed');
    } finally {
      input.value = '';
      setBusy(false);
    }
  };

  return (
    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-800 hover:bg-emerald-100">
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
      {label}
      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} disabled={busy} className="sr-only" />
    </label>
  );
}