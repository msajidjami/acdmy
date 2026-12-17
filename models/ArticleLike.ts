import mongoose, { Schema, models } from 'mongoose';

const LikeSchema = new Schema({
  articleId: { type: Schema.Types.ObjectId, ref: 'Article', required: true },
  visitorId: { type: String, required: true },
});
LikeSchema.index({ articleId: 1, visitorId: 1 }, { unique: true });

export default models.ArticleLike || mongoose.model('ArticleLike', LikeSchema);