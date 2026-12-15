import path from 'node:path';
import { validateContent } from '../src/lib/validate-content';

const targetDir = process.argv[2]
  ? path.resolve(process.cwd(), process.argv[2])
  : path.resolve(process.cwd(), 'content', 'games');

const result = validateContent(targetDir);

if (result.valid) {
  console.log(`Content validation passed (${result.gameCount} games checked).`);
  process.exit(0);
}

console.error(`Content validation failed with ${result.issues.length} issue(s):`);
for (const issue of result.issues) {
  console.error(`- [${issue.gameId}] ${issue.file} (${issue.code}): ${issue.message}`);
}
process.exit(1);
