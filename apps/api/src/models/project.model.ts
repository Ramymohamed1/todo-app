import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export interface IProject extends Document<Types.ObjectId> {
  name: string;
  color: string;
  owner: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const projectSchema = new Schema<IProject>(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    color: { type: String, default: '#4f6bed', maxlength: 20 },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        ret.id = String(ret._id);
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  },
);

projectSchema.index({ owner: 1, name: 1 }, { unique: true });

export const Project: Model<IProject> =
  (mongoose.models.Project as Model<IProject>) ??
  mongoose.model<IProject>('Project', projectSchema);
