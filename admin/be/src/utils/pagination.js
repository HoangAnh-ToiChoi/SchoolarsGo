function toOffset({ page, limit }) {
  return (page - 1) * limit;
}

function toPageMeta({ page, limit }, total) {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}

export { toOffset, toPageMeta };
