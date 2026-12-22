const parsePagination = (query = {}, defaults = { page: 1, limit: 12, maxLimit: 100 }) => {
  const d = { page: 1, limit: 12, maxLimit: 100, ...defaults };
  const page = Math.max(1, parseInt(query.page, 10) || d.page);
  const limit = Math.min(Math.max(1, parseInt(query.limit, 10) || d.limit), d.maxLimit);
  return { page, limit, skip: (page - 1) * limit };
};

const paginatedResponse = (data, total, page, limit) => ({
  data,
  pagination: { total, page, limit, pages: Math.ceil(total / limit) },
});

module.exports = { parsePagination, paginatedResponse };
