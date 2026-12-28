import { vi } from 'vitest';

// Vuetify reads it to place menus and dialogs, and happy-dom does not have it
vi.stubGlobal('visualViewport', null);
