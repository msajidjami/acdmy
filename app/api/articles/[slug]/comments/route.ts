import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { randomUUID } from 'crypto';
import jwt from 'jsonwebtoken';
import connectDB from '@/app/lib/dbConnect';
import Article from '@/models/Article';
import Comment from '@/models/Comment';

type Ctx = { params: Promise<{ slug: string }> };

const fail = (error: string, status: number) => NextResponse.json({ success: false, error }, { status });
const isId = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{24}$/i.test(v);

async function findArticle(ctx: Ctx): Promise<any> {
  let { slug } = await ctx.params;
  try { slug = decodeURIComponent(slug); } catch {}
  await connectDB();
  return Article.findOne({ slug, status: 'published' }).select('_id authorId').lean();
}

export async function GET(_: Request, ctx: Ctx) {
  const article = await findArticle(ctx);
  if (!article) return fail('Not found', 404);
  const data = await Comment.find({ articleId: article._id })
    .sort({ createdAt: 1 }).limit(500).select('name text parentId createdAt').lean();
  return NextResponse.json({ success: true, data });
}

export async function POST(req: Request, ctx: Ctx) {
  const article = await findArticle(ctx);
  if (!article) return fail('Not found', 404);

  const body = await req.json().catch(() => ({}));
  const name = String(body.name || '').trim().slice(0, 60);
  const text = String(body.text || '').trim().slice(0, 1000);
  if (!name || !text) return fail('Name and comment are required', 400);

  let parentId = null;
  if (body.parentId) {
    if (!isId(body.parentId) || !(await Comment.exists({ _id: body.parentId, articleId: article._id }))) {
      return fail('Comment not found', 404);
    }
    parentId = body.parentId;
  }

  const visitorId = (await cookies()).get('visitorId')?.value || randomUUID();
  const recent = await Comment.exists({ visitorId, createdAt: { $gt: new Date(Date.now() - 10000) } });
  if (recent) return fail('Please wait 10 seconds', 429);

  await Comment.create({ articleId: article._id, parentId, name, text, visitorId });
  const res = NextResponse.json({ success: true });
  res.cookies.set('visitorId', visitorId, { httpOnly: true, sameSite: 'lax', maxAge: 31536000, path: '/' });
  return res;
}

export async function DELETE(req: Request, ctx: Ctx) {
  const article = await findArticle(ctx);
  if (!article) return fail('Not found', 404);
  try {
    const token = (await cookies()).get('token')?.value || '';
    const user = jwt.verify(token, process.env.JWT_SECRET!) as { userId?: string };
    if (String(user.userId) !== String(article.authorId)) return fail('Not allowed', 403);
  } catch {
    return fail('Login required', 401);
  }

  const id = new URL(req.url).searchParams.get('id');
  if (!isId(id)) return fail('Invalid id', 400);

  // کمنٹ کے ساتھ اس کے تمام جواب بھی حذف کریں
  const ids = [id];
  for (let i = 0; i < ids.length; i++) {
    const children = await Comment.find({ articleId: article._id, parentId: ids[i] }).select('_id').lean();
    ids.push(...children.map((c: any) => String(c._id)));
  }
  await Comment.deleteMany({ _id: { $in: ids }, articleId: article._id });
  return NextResponse.json({ success: true });
}