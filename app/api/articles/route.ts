import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import connectDB from '@/app/lib/dbConnect';
import Article from '@/models/Article';
import Comment from '@/models/Comment';
import { articleExtras } from '@/app/lib/articleInput';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ slug: string }> };

const fail = (error: string, status: number) =>
  NextResponse.json({ success: false, error }, { status });

async function getUserId() {
  try {
    const token = (await cookies()).get('token')?.value || '';
    const user = jwt.verify(token, process.env.JWT_SECRET!) as { userId?: string };
    return user.userId ? String(user.userId) : null;
  } catch {
    return null;
  }
}

async function find(ctx: Ctx) {
  let { slug } = await ctx.params;
  try { slug = decodeURIComponent(slug); } catch {}
  await connectDB();
  return (
    (await Article.findOne({ slug })) ||
    (mongoose.Types.ObjectId.isValid(slug) ? await Article.findById(slug) : null)
  );
}

/* published سب کے لیے، باقی صرف مالک کے لیے (edit صفحہ اسی پر چلتا ہے) */
export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const article = await find(ctx);
    const userId = await getUserId();
    if (!article || (article.status !== 'published' && String(article.authorId) !== userId)) {
      return fail('Article not found', 404);
    }
    return NextResponse.json({ success: true, data: article.toObject() });
  } catch (error) {
    console.error('GET article error:', error);
    return fail('Internal server error', 500);
  }
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  try {
    const userId = await getUserId();
    if (!userId) return fail('Unauthorized', 401);
    const article = await find(ctx);
    if (!article) return fail('Article not found', 404);
    if (String(article.authorId) !== userId) return fail('Forbidden', 403);

    const body = await req.json();
    const title = String(body.title || '').trim();
    const content = String(body.content || '').trim();
    if (title.length < 5) return fail('Title must be at least 5 characters', 400);
    if (content.length < 300) return fail('Content must be at least 300 characters', 400);

    article.set({
      title,
      content,
      language: body.language || 'en',
      category: body.category || 'General',
      tags: Array.isArray(body.tags) ? body.tags : [],
      ...articleExtras(body),
    });
    if (article.status === 'published' || article.status === 'rejected') {
      article.status = 'pending';
    }
    await article.save();

    return NextResponse.json({ success: true, data: article });
  } catch (error) {
    console.error('PUT article error:', error);
    return fail('Internal server error', 500);
  }
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  try {
    const userId = await getUserId();
    if (!userId) return fail('Unauthorized', 401);
    const article = await find(ctx);
    if (!article) return fail('Article not found', 404);
    if (String(article.authorId) !== userId) return fail('Forbidden', 403);

    await Article.deleteOne({ _id: article._id });
    await Comment.deleteMany({ articleId: article._id });
    return NextResponse.json({ success: true, message: 'Article deleted successfully' });
  } catch (error) {
    console.error('DELETE article error:', error);
    return fail('Internal server error', 500);
  }
}
