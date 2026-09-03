import 'dotenv/config';
import '@testing-library/jest-dom/vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

process.env.DATABASE_URL='file:./test.db';
const testDatabase=path.resolve(process.cwd(),'prisma/test.db');
if(!existsSync(testDatabase)){
 const migrations=['20260830080000_init','20260830170000_article_sections_custom_fields','20260831090000_publication_date_text','20260903090000_optional_mind_map_node_fields','20260903160000_mind_map_node_colors'].map(name=>readFileSync(path.resolve(process.cwd(),`prisma/migrations/${name}/migration.sql`),'utf8')).join('\n');
 execFileSync('sqlite3',[testDatabase],{input:migrations,stdio:['pipe','ignore','inherit']});
}
