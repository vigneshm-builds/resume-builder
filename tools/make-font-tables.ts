import { fontTables } from './font-tables.ts';

await fontTables(process.argv.includes('--write'));
