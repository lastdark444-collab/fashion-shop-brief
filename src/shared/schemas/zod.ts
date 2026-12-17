import { z } from "zod";
// Только русская локаль: z.locales.ru() затягивает в клиентский бандл все ~40 языков Zod.
import ru from "zod/v4/locales/ru.js";

// Стандартные сообщения Zod — по-русски (там, где у схемы нет своего текста).
z.config(ru());

export { z };
