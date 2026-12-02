// Normalises CONTEXT_PATH to "/segment" form (leading slash, no trailing slash), or "" when unset.
function normalizeContextPath(value) {
    const trimmed = (value || '').trim().replace(/^\/+|\/+$/g, '');
    return trimmed ? `/${trimmed}` : '';
}

module.exports = {
    contextPath: normalizeContextPath(process.env.CONTEXT_PATH),
    normalizeContextPath,
};
