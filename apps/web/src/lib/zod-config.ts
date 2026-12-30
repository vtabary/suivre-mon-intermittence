import { config } from 'zod';

// Zod would otherwise try to compile code, which the Content-Security-Policy of the server refuses.
// It tries when a schema is created: this file must be imported before all of them.
config({ jitless: true });
