import { join } from 'node:path';

// Tests must use the tracked demo roster, never a private household roster.
process.env.BURROW_FAMILY_CONFIG = join(import.meta.dir, '../data/family.json');
