import { Schema, model } from 'mongoose';

const feedbackSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    response: {
      type: String,
      required: true,
      enum: [
        'too_easy',
        'just_right',
        'too_difficult',
        'more_running',
      ],
    },
  },
  { timestamps: true },
);

export const Feedback = model('Feedback', feedbackSchema);
