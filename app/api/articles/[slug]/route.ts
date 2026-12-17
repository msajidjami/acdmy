import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

import connectDB from '@/app/lib/dbConnect';
import Article from '@/models/Article';
import Comment from '@/models/Comment';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ slug: string }> };

const fail = (error: string, status: number) =>
  NextResponse.json({ success: false, error }, { status });

/* ---------- Helpers ---------- */
async function getUserId(): Promise<string | null> {
  const token = (await cookies()).get('token')?.value;
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { userId?: string };
    return decoded.userId ? String(decoded.userId) : null;
  } catch {
    return null;
  }
}

/* اردو slug کو decode کرکے slug یا _id سے تلاش */
async function findArticle(ctx: Ctx) {
  let { slug } = await ctx.params;
  try { slug = decodeURIComponent(slug); } catch {}
  await connectDB();

  let article = await Article.findOne({ slug });
  if (!article && mongoose.Types.ObjectId.isValid(slug)) {
    article = await Article.findById(slug);
  }
  return article;
}

const text = (value: unknown, max: number) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

/* صرف http(s) یا اپنی سائٹ کا راستہ (/api/uploads/...) قبول کریں */
const safeUrl = (value: unknown) => {
  const url = text(value, 500);
  return /^(https?:\/\/|\/(?!\/))/i.test(url) ? url : '';
};

/* ---------- GET: published سب کے لیے، باقی صرف مالک کے لیے ---------- */
export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const article = await findArticle(ctx);
    const userId = await getUserId();

    if (!article || (article.status !== 'published' && String(article.authorId) !== userId)) {
      return fail('Article not found', 404);
    }
    return NextResponse.json({ success: true, data: article.toObject() });
  } catch (error) {
    console.error('GET /api/articles/[slug] error:', error);
    return fail('Internal server error', 500);
  }
}

/* ---------- PUT: صرف مالک ---------- */
export async function PUT(req: NextRequest, ctx: Ctx) {
  try {
    const userId = await getUserId();
    if (!userId) return fail('Unauthorized', 401);

    const article = await findArticle(ctx);
    if (!article) return fail('Article not found', 404);
    if (String(article.authorId) !== userId) return fail('Forbidden', 403);

    const body = await req.json();
    const title = String(body.title || '').trim();
    const content = String(body.content || '').trim();
    if (title.length < 5) return fail('Title must be at least 5 characters', 400);
    if (content.length < 300) return fail('Content must be at least 300 characters', 400);

    article.title = title;
    article.content = content;
    article.language = body.language || 'en';
    article.category = text(body.category, 60) || 'General';
    article.tags = Array.isArray(body.tags) ? body.tags : [];

    // تھمبنل، لکھنے والا، اکیڈمی اور SEO
    article.thumbnail = safeUrl(body.thumbnail);

    const writer = text(body.authorName, 80);
    if (writer) {
      article.authorName = writer;
      article.author = writer;
    }

    const excerpt = text(body.excerpt, 200);
    if (excerpt) article.excerpt = excerpt;

    article.set({
      academyName: text(body.academyName, 120),
      academyUrl: safeUrl(body.academyUrl),
      'seo.metaTitle': text(body.metaTitle, 60),
      'seo.metaDescription': text(body.metaDescription, 160),
    });

    // published یا rejected دوبارہ review پر جائے
    if (article.status === 'published' || article.status === 'rejected') {
      article.status = 'pending';
    }

    await article.save();

    return NextResponse.json({
      success: true,
      data: article,
      message: 'Article updated successfully',
    });
  } catch (error) {
    console.error('PUT /api/articles/[slug] error:', error);
    return fail('Internal server error', 500);
  }
}

/* ---------- DELETE: صرف مالک ---------- */
export async function DELETE(_req: NextRequest, ctx: Ctx) {
  try {
    const userId = await getUserId();
    if (!userId) return fail('Unauthorized', 401);

    const article = await findArticle(ctx);
    if (!article) return fail('Article not found', 404);
    if (String(article.authorId) !== userId) return fail('Forbidden', 403);

    await Article.deleteOne({ _id: article._id });
    await Comment.deleteMany({ articleId: article._id });

    return NextResponse.json({ success: true, message: 'Article deleted successfully' });
  } catch (error) {
    console.error('DELETE /api/articles/[slug] error:', error);
    return fail('Internal server error', 500);
  }
}