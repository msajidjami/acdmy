import { NextResponse } from 'next/server';
import connectDB from '@/app/lib/dbConnect';
import Upload from '@/models/Upload';

export const runtime = 'nodejs';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/i.test(id)) return new NextResponse('Not found', { status: 404 });

  await connectDB();
  const file: any = await Upload.findById(id);
  if (!file) return new NextResponse('Not found', { status: 404 });

  return new NextResponse(new Uint8Array(file.data), {
    headers: {
      'Content-Type': file.type,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}