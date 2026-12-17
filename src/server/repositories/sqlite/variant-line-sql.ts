/*
 * Общие фрагменты SQL для строки корзины (VariantLineRow): используются и корзиной
 * пользователя, и предпросмотром гостевой корзины. Алиас варианта — v.
 * Статус товара и is_active нужны, чтобы показать позицию как «Недоступно».
 */
export const VARIANT_LINE_COLUMNS = `
  v.id AS variant_id, v.size, v.stock, v.is_active, v.color_id,
  pc.name AS color_name, pc.hex AS color_hex,
  p.id AS product_id, p.slug AS product_slug, p.name AS product_name, p.status AS product_status,
  p.price_kop,
  img.file_name AS image_file, img.alt AS image_alt
`;

/** Фото позиции: первое фото выбранного цвета, иначе первое фото товара. */
export const VARIANT_IMAGE_JOIN = `
  LEFT JOIN product_images img ON img.id = (
    SELECT i.id FROM product_images i
    WHERE i.product_id = v.product_id
    ORDER BY (i.color_id = v.color_id) DESC, i.sort_order, i.id
    LIMIT 1
  )
`;

export const VARIANT_LINE_JOINS = `
  JOIN products p ON p.id = v.product_id
  JOIN product_colors pc ON pc.id = v.color_id
  ${VARIANT_IMAGE_JOIN}
`;
