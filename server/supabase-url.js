// Connection string comes from the environment only. Do not hardcode it.
export const supabaseUrl = process.env.DATABASE_URL?.trim() || "";

