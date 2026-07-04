import { z } from 'zod'

export const videoSchema = z.object({
  prompt: z.string().min(3).max(500).trim(),
  aspect_ratio: z.enum(['16:9', '9:16', '1:1']).default('16:9'),
  duration: z.number().int().min(5).max(10).default(5),
  preset: z.string().optional()
})

export const imageSchema = z.object({
  prompt: z.string().min(3).max(500).trim(),
  aspect_ratio: z.enum(['16:9', '9:16', '1:1']).default('16:9')
})

export const uuidSchema = z.string().uuid()

export function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body)
    if (!result.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: result.error.flatten().fieldErrors
      })
    }
    req.body = result.data
    next()
  }
}

export function validateParam(name, schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.params[name])
    if (!result.success) {
      return res.status(400).json({ error: `Invalid ${name}` })
    }
    next()
  }
}
