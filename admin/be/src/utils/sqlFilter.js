/*
 * Dựng WHERE an toàn: giá trị người dùng gửi luôn đi vào params ($1, $2…), không bao giờ ghép vào chuỗi SQL.
 * Phần chữ của điều kiện do code viết sẵn trong models/.
 */

/** "50%_a" → "%50\%\_a%": % và _ người dùng gõ là chữ thường, không phải ký tự đại diện của LIKE. */
function toLikePattern(text) {
  const escaped = text.replace(/[\\%_]/g, '\\$&');
  return `%${escaped}%`;
}

/**
 * filters: [[giá trị, placeholder => 'cột = ' + placeholder], …]; giá trị undefined thì bỏ điều kiện đó.
 * Trả về { where, params }.
 */
function buildWhere(filters) {
  const active = filters.filter(([value]) => value !== undefined);
  const conditions = active.map(([, toCondition], index) => toCondition(`$${index + 1}`));
  const params = active.map(([value]) => value);
  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  return { where, params };
}

export { buildWhere, toLikePattern };
