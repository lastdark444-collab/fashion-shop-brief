import { z } from "@/shared/schemas/zod";

export const orderIdSchema = z.object({
  id: z.coerce.number().int().positive(),
});
