import { z } from "@/shared/schemas/zod";

export const favoriteSchema = z.object({
  productId: z.coerce
    .number({ error: "Некорректный товар" })
    .int({ error: "Некорректный товар" })
    .positive({ error: "Некорректный товар" }),
});

export type FavoriteInput = z.infer<typeof favoriteSchema>;
