import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { randomUUID } from 'crypto';
import connectDB from '@/app/lib/dbConnect';
import Article from '@/models/Article';
import ArticleLike from '@/models/ArticleLike';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ slug: string }> };

async function handle(ctx: Ctx, toggle: boolean) {
  try {
    let { slug } = await ctx.params;
    try { slug = decodeURIComponent(slug); } catch {}
    await connectDB();

    const article: any = await Article.findOne({ slug, status: 'published' })
      .select('_id')
      .lean();
    if (!article) {
      return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
    }

    const visitorId = (await cookies()).get('visitorId')?.value || randomUUID();
    const articleId = article._id;

    if (toggle) {
      // پہلے سے like ہو تو ہٹائیں، ورنہ نیا بنائیں
      const removed = await ArticleLike.deleteOne({ articleId, visitorId });
      if (!removed.deletedCount) {
        try {
          await ArticleLike.create({ articleId, visitorId });
        } catch (error: any) {
          // دو بار تیز کلک: like پہلے ہی محفوظ ہے
          if (error?.code !== 11000) throw error;
        }
      }
    }

    const [likes, existing] = await Promise.all([
      ArticleLike.countDocuments({ articleId }),
      ArticleLike.exists({ articleId, visitorId }),
    ]);

    const res = NextResponse.json({ success: true, likes, liked: Boolean(existing) });
    res.cookies.set('visitorId', visitorId, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 365,
      path: '/',
    });
    return res;
  } catch (error) {
    console.error('Like error:', error);
    return NextResponse.json({ success: false, error: 'Like failed' }, { status: 500 });
  }
}

export const GET = (_: Request, ctx: Ctx) => handle(ctx, false);
export const POST = (_: Request, ctx: Ctx) => handle(ctx, true);