const dangerousKeys = new Set(["__proto__", "constructor", "prototype"]);

const sanitizeValue = (value) => {
    if (!value || typeof value !== "object") return value;

    if (Array.isArray(value)) {
        return value.map(sanitizeValue);
    }

    return Object.entries(value).reduce((clean, [key, entry]) => {
        if (dangerousKeys.has(key) || key.startsWith("$")) return clean;
        clean[key] = sanitizeValue(entry);
        return clean;
    }, {});
};

export const sanitizeRequest = (req, _res, next) => {
    if (req.body && typeof req.body === "object") {
        req.body = sanitizeValue(req.body);
    }

    if (req.query && typeof req.query === "object") {
        const cleanQuery = sanitizeValue(req.query);
        Object.keys(req.query).forEach((key) => delete req.query[key]);
        Object.assign(req.query, cleanQuery);
    }

    if (req.params && typeof req.params === "object") {
        const cleanParams = sanitizeValue(req.params);
        Object.keys(req.params).forEach((key) => delete req.params[key]);
        Object.assign(req.params, cleanParams);
    }
    next();
};
