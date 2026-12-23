// rejected là { "tên luật": số học bổng bị luật đó loại }
export function countRejected(rejected) {
  return Object.values(rejected ?? {}).reduce((sum, count) => sum + (Number(count) || 0), 0);
}
