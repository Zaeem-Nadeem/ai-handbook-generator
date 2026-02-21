import { z } from 'zod';

export const uploadSchema = z.object({
  name: z.string().min(1).max(255),
  size: z.number().int().positive(),
});

export const validateUpload = (req, res, next) => {
  try {
    uploadSchema.parse({
      name: req.file?.originalname || req.body.name,
      size: req.file?.size || req.body.size,
    });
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
