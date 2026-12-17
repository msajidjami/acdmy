import mongoose, { Schema, models } from 'mongoose';

const CommentSchema = new Schema(
  {
    articleId: { type: Schema.Types.ObjectId, ref: 'Article', required: true, index: true },
    parentId: { type: Schema.Types.ObjectId, ref: 'Comment', default: null },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    text: { type: String, required: true, trim: true, maxlength: 1000 },
    visitorId: { type: String, required: true, index: true },
  },
  { timestamps: true }
);

export default models.Comment || mongoose.model('Comment', CommentSchema);