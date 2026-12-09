import mongoose from 'mongoose';

export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function isValidId(id) {
  return typeof id === 'string'
    ? mongoose.isValidObjectId(id)
    : mongoose.isValidObjectId(String(id ?? ''));
}

export function toObjectId(id) {
  return new mongoose.Types.ObjectId(String(id));
}

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function parseListQuery(
  query,
  allowedSortFields,
  defaultSortKey,
  defaultDirection = 'ASC'
) {
  const rawPage = Number(query.page ?? 1);
  const rawPageSize = Number(query.pageSize ?? 20);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const pageSize =
    Number.isFinite(rawPageSize) && rawPageSize >= 1 && rawPageSize <= 100
      ? Math.floor(rawPageSize)
      : 20;
  const offset = (page - 1) * pageSize;

  const search = typeof query.search === 'string' ? query.search.trim() : '';

  const requestedSortBy = typeof query.sortBy === 'string' ? query.sortBy : defaultSortKey;
  const sortBy = allowedSortFields[requestedSortBy] || allowedSortFields[defaultSortKey];

  const requestedDir = typeof query.sortDirection === 'string' ? query.sortDirection.toUpperCase() : '';
  const sortDirection =
    requestedDir === 'ASC' || requestedDir === 'DESC' ? requestedDir : defaultDirection;

  return {
    page,
    pageSize,
    offset,
    search,
    sortBy,
    sortDirection,
    sortOrder: sortDirection === 'DESC' ? -1 : 1,
  };
}

export function buildPaginatedResponse(items, totalCount, page, pageSize) {
  return {
    items,
    pagination: {
      page,
      pageSize,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    },
  };
}
