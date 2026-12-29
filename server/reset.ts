import { rmSync } from 'node:fs';
// Deletes only this project's demonstration database. The next start creates it again.
rmSync(new URL('../data', import.meta.url), { recursive: true, force: true });
console.log('Demonstration data cleared. Start the portal to create it again.');
