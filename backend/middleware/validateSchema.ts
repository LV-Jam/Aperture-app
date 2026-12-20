import type { RequestHandler } from "express";
import type { z } from "zod";

export function validateSchema(schema: z.ZodType): RequestHandler {
  return (request, response, next) => {
    const result = schema.safeParse(request.body);
    if (!result.success) {
      response.status(400).json({
        error: "Invalid request body",
        details: result.error.issues.map(({ path, message }) => ({
          path: path.join("."),
          message,
        })),
      });
      return;
    }

    request.body = result.data;
    next();
  };
}
