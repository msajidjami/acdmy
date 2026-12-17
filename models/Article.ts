import mongoose, { Schema, models, HydratedDocument, Types } from 'mongoose';

export type ArticleStatus = 'draft' | 'pending' | 'published' | 'rejected';

export interface IArticle {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  language: 'en' | 'ur' | 'ar';
  category: string;
  author: string;
  authorId: Types.ObjectId;
  authorName: string;
  authorAvatar: string;
  academyId?: Types.ObjectId | null;
  academyName: string;
  academyUrl: string;
  aiScore: number;
  aiStatus: 'passed' | 'warning' | 'rejected';
  aiReasons: string[];
  status: ArticleStatus;
  rejectionReason: string;
  thumbnail: string;
  views: number;
  uniqueViews: number;
  viewerIds: string[];
  likesCount: number;
  likedBy: string[];
  tags: string[];
  links: string[];
  seo?: { metaTitle?: string; metaDescription?: string; canonicalUrl?: string };
  publishedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const text = { type: String, default: '', trim: true };
const counter = { type: Number, default: 0 };
const privateList = { type: [String], default: [], select: false };

const ArticleSchema = new Schema<IArticle>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, unique: true, sparse: true, lowercase: true },
    excerpt: { type: String, default: '' },
    content: { type: String, required: true },
    language: { type: String, enum: ['en', 'ur', 'ar'], default: 'en' },
    category: { type: String, required: true, trim: true, default: 'General' },
    author: { type: String, required: true, trim: true, default: 'Anonymous' },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    authorName: text,
    authorAvatar: text,
    academyId: { type: Schema.Types.ObjectId, ref: 'Academy', default: null, index: true },
    academyName: text,
    academyUrl: text,
    aiScore: { type: Number, default: 0, min: 0, max: 100 },
    aiStatus: { type: String, enum: ['passed', 'warning', 'rejected'], default: 'passed', index: true },
    aiReasons: { type: [String], default: [] },
    status: { type: String, enum: ['draft', 'pending', 'published', 'rejected'], default: 'pending', index: true },
    rejectionReason: text,
    thumbnail: text,
    views: counter,
    uniqueViews: counter,
    viewerIds: privateList,
    likesCount: counter,
    likedBy: privateList,
    tags: { type: [String], default: [] },
    links: { type: [String], default: [] },
    seo: { metaTitle: text, metaDescription: text, canonicalUrl: text },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true, autoIndex: false }
);

ArticleSchema.index({ status: 1, publishedAt: -1 });
ArticleSchema.index({ authorId: 1, createdAt: -1 });
ArticleSchema.index({ category: 1, status: 1 });
ArticleSchema.index({ language: 1, status: 1 });

ArticleSchema.pre('save', function (this: HydratedDocument<IArticle>) {
  // slug صرف ایک بار بنتا ہے تاکہ پرانے لنک نہ ٹوٹیں
  if (!this.slug && this.title) {
    const base = this.title
      .trim()
      .replace(/[^\p{L}\p{M}\p{N}\s-]/gu, '')
      .replace(/\s+/g, '-')
      .toLowerCase()
      .slice(0, 80);
    this.slug = `${base || 'article'}-${String(this._id).slice(-6)}`;
  }

  if (!this.excerpt && this.content) {
    const plain = this.content
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/<[^>]*>|[#*_>|`]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    this.excerpt = plain.slice(0, 200) + (plain.length > 200 ? '…' : '');
  }

  if (this.status === 'published' && !this.publishedAt) {
    this.publishedAt = new Date();
  }
});

const Article = models.Article || mongoose.model<IArticle>('Article', ArticleSchema);

/* پرانا text index ہٹائیں (ur/ar کو سپورٹ نہیں کرتا) */
async function cleanupArticleIndexes() {
  try {
    const collection = mongoose.connection.db?.collection('articles');
    if (!collection) return;
    for (const idx of await collection.indexes()) {
      if (idx.name && Object.values(idx.key).includes('text')) {
        await collection.dropIndex(idx.name);
      }
    }
  } catch (error) {
    console.warn('Index cleanup skipped:', (error as Error).message);
  }
}

if (mongoose.connection.readyState === 1) cleanupArticleIndexes();
else mongoose.connection.once('connected', cleanupArticleIndexes);

export default Article;
