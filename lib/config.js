export const DATABASE_URL = process.env.DATABASE_URL || '';
export const NEON_AUTH_BASE_URL = process.env.NEON_AUTH_BASE_URL || '';
export const DATA_DRIVER = 'neon';
export function hasNeon() { return Boolean(DATABASE_URL); }
