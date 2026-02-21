import { z } from 'zod';

export const chatMessageSchema = z.object({
  message: z.string().min(1).max(5000),
  conversationId: z.string().uuid().nullable().optional(), // Allow null, undefined, or valid UUID
  documentIds: z.array(z.string().uuid()).nullable().optional(), // Allow null, undefined, or array
});

export const validateChatMessage = (req, res, next) => {
  try {
    chatMessageSchema.parse(req.body);
    next();
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Validation failed',
        details: error.errors,
      });
    }
    next(error);
  }
};
