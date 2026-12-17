import mongoose, { Schema, models } from 'mongoose';

const UploadSchema = new Schema(
  {
    ownerId: { type: String, required: true, index: true },
    type: { type: String, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true }
);

export default models.Upload || mongoose.model('Upload', UploadSchema);