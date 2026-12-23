import { defineConfig } from 'drizzle-kit';

// Only writes migration files. Wrangler applies them: `pnpm db:migrate`.
export default defineConfig({
  schema: './src/modules/**/schema.ts',
  out: './db/migrations',
  dialect: 'sqlite',
  casing: 'snake_case',
  strict: true,
  verbose: true,
});
