import bcrypt from 'bcryptjs';
import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export interface RefreshTokenRecord {
  tokenHash: string;
  expiresAt: Date;
  createdAt: Date;
}

export interface IUser extends Document<Types.ObjectId> {
  name: string;
  email: string;
  passwordHash: string;
  refreshTokens: RefreshTokenRecord[];
  /** A demo account created behind the scenes for one visitor. */
  isGuest: boolean;
  /** Last time the guest was seen, used to sweep accounts nobody returns to. */
  lastSeenAt: Date;
  /** Set while a reset is running, so two tabs cannot rebuild the data twice. */
  dataResetLockedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidate: string): Promise<boolean>;
}

const refreshTokenSchema = new Schema<RefreshTokenRecord>(
  {
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, required: true, select: false },
    refreshTokens: { type: [refreshTokenSchema], default: [] },
    isGuest: { type: Boolean, default: false, index: true },
    lastSeenAt: { type: Date, default: Date.now },
    dataResetLockedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        ret.id = String(ret._id);
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        delete ret.refreshTokens;
        delete ret.dataResetLockedAt;
        return ret;
      },
    },
  },
);

userSchema.methods.comparePassword = function comparePassword(this: IUser, candidate: string) {
  return bcrypt.compare(candidate, this.passwordHash);
};

export const User: Model<IUser> =
  (mongoose.models.User as Model<IUser>) ?? mongoose.model<IUser>('User', userSchema);
