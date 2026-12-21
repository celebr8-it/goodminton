export const firstName = (name = '') => name.trim().split(/\s+/)[0] || name;
