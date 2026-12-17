import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import crypto from 'crypto';
import connectDB from '@/app/lib/dbConnect';
import Article from '@/models/Article';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_VIEWERS = 5000;

export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    let { slug } = await params;
    try { slug = decodeURIComponent(slug); } catch {}
    await connectDB();

    const article: any = await Article.findOne({ slug, status: 'published' }).select('_id').lean();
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

    // نیا دیکھنے والا ہو تو دونوں گنتیاں بڑھیں
    const first = await Article.updateOne(
      { _id: article._id, viewerIds: { $nin: [visitorId, fingerprint] } },
      {
        $inc: { views: 1, uniqueViews: 1 },
        $push: { viewerIds: { $each: [visitorId, fingerprint], $slice: -MAX_VIEWERS } },
      },
      { timestamps: false }
    );
    if (!first.modifiedCount) {
      await Article.updateOne({ _id: article._id }, { $inc: { views: 1 } }, { timestamps: false });
    }

    const res = NextResponse.json({ success: true, isNew: first.modifiedCount > 0 });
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
