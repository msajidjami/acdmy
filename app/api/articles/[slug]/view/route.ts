import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import crypto from 'crypto';
import mongoose from 'mongoose';
import connectDB from '@/app/lib/dbConnect';
import Article from '@/models/Article';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type View = {
  _id: string;
  articleId: string;
  visitorId: string;
  fingerprint: string;
  createdAt: Date;
};

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    let { slug } = await params;
    try { slug = decodeURIComponent(slug); } catch {}
    await connectDB();

    const article: any = await Article.findOne({ slug, status: 'published' })
      .select('_id')
      .lean();
    if (!article) {
      return NextResponse.json({ success: false, error: 'Article not found' }, { status: 404 });
    }

    const saved = (await cookies()).get('visitorId')?.value;
    const visitorId = saved || crypto.randomUUID();
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const fingerprint = crypto
      .createHash('sha256')
      .update(`${ip}|${req.headers.get('user-agent') || ''}`)
      .digest('hex')
      .slice(0, 32);

    // views کا ریکارڈ الگ collection میں
    const views = mongoose.connection.db!.collection<View>('articleviews');
    const articleId = String(article._id);

    let isNew = false;
    const seen = await views.findOne({ articleId, $or: [{ visitorId }, { fingerprint }] });
    if (!seen) {
      try {
        await views.insertOne({
          _id: `${articleId}:${fingerprint}`,
          articleId,
          visitorId,
          fingerprint,
          createdAt: new Date(),
        });
        isNew = true;
      } catch (error: any) {
        // ایک ساتھ دو requests آئیں تو دوبارہ نہ گنیں
        if (error?.code !== 11000) throw error;
      }
    }

    await Article.updateOne(
      { _id: article._id },
      { $inc: { views: 1, uniqueViews: isNew ? 1 : 0 } },
      { timestamps: false }
    );

    const res = NextResponse.json({ success: true, isNew });
    if (!saved) {
      res.cookies.set('visitorId', visitorId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 365,
      });
    }
    return res;
  } catch (error) {
    console.error('POST view error:', error);
    return NextResponse.json({ success: false, error: 'Server error' }, { status: 500 });
  }
}