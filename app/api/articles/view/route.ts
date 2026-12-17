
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

export async function POST(req: NextRequest) {
  try {
    // Slug Request Body سے حاصل کریں
    const body = await req.json();
    let slug = String(body?.slug || '').trim();

    if (!slug) {
      return NextResponse.json(
        { success: false, error: 'Article slug is required' },
        { status: 400 }
      );
    }

    try {
      slug = decodeURIComponent(slug);
    } catch {
      // پہلے سے درست Slug برقرار رکھیں
    }

    await connectDB();

    // Published Article تلاش کریں
    const article = await Article.findOne({
      slug,
      status: 'published',
    })
      .select('_id')
      .lean();

    if (!article) {
      return NextResponse.json(
        { success: false, error: 'Article not found' },
        { status: 404 }
      );
    }

    const cookieStore = await cookies();
    const saved = cookieStore.get('visitorId')?.value;

    const visitorId = saved || crypto.randomUUID();

    const ip =
      req.headers
        .get('x-forwarded-for')
        ?.split(',')[0]
        ?.trim() || 'unknown';

    const fingerprint = crypto
      .createHash('sha256')
      .update(`${ip}|${req.headers.get('user-agent') || ''}`)
      .digest('hex')
      .slice(0, 32);

    if (!mongoose.connection.db) {
      throw new Error('MongoDB connection is not available');
    }

    // الگ Article Views Collection
    const views = mongoose.connection.db.collection<View>(
      'articleviews'
    );

    const articleId = String(article._id);

    let isNew = false;

    const seen = await views.findOne({
      articleId,
      $or: [{ visitorId }, { fingerprint }],
    });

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
      } catch (error: unknown) {
        const mongoError = error as { code?: number };

        if (mongoError.code !== 11000) {
          throw error;
        }
      }
    }

    // Article Views اپڈیٹ کریں
    await Article.updateOne(
      { _id: article._id },
      {
        $inc: {
          views: 1,
          uniqueViews: isNew ? 1 : 0,
        },
      },
      { timestamps: false }
    );

    const response = NextResponse.json({
      success: true,
      isNew,
    });

    // ایک سال کے لیے Visitor Cookie
    if (!saved) {
      response.cookies.set('visitorId', visitorId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 365,
      });
    }

    return response;
  } catch (error) {
    console.error('POST view error:', error);

    return NextResponse.json(
      { success: false, error: 'Server error' },
      { status: 500 }
    );
  }
}
