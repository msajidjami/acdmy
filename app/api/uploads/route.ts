import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import jwt from 'jsonwebtoken';
import connectDB from '@/app/lib/dbConnect';
import Upload from '@/models/Upload';

export const runtime = 'nodejs';

const fail = (error: string, status: number) =>
  NextResponse.json({ success: false, error }, { status });

export async function POST(req: Request) {
  let userId = '';
  try {
    const token = (await cookies()).get('token')?.value || '';
    const user = jwt.verify(token, process.env.JWT_SECRET!) as { userId?: string };
    userId = String(user.userId || '');
  } catch {}
  if (!userId) return fail('Login required', 401);

  const file = (await req.formData()).get('file');
  if (!(file instanceof File)) return fail('No image selected', 400);
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return fail('Only JPG, PNG or WebP images', 400);
  }
  if (file.size > 2 * 1024 * 1024) return fail('Image is larger than 2 MB', 400);

  await connectDB();
  const saved = await Upload.create({
    ownerId: userId,
    type: file.type,
    data: Buffer.from(await file.arrayBuffer()),
  });
  return NextResponse.json({ success: true, url: `/api/uploads/${saved._id}` });
}