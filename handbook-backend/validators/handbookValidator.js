import { z } from 'zod';

export const createHandbookSchema = z.object({
  documentIds: z.array(z.string().uuid()).min(1),
  title: z.string().min(1).max(255).optional(),
  sections: z.array(z.string()).optional(),
});

export const validateCreateHandbook = (req, res, next) => {
  try {
    createHandbookSchema.parse(req.body);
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
