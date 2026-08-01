import type { Preview } from '@storybook/angular'
import { applicationConfig } from '@storybook/angular';
import { provideAnimations } from '@angular/platform-browser/animations';

// Compodoc is disabled (see angular.json "compodoc": false) — its docgen
// output requires an ESM-only `uuid` build that crashes on this project's
// Node/npm combo. Auto-generated argTypes docs are opted out accordingly;
// stories still work, just write prop docs manually via argTypes if needed.

const preview: Preview = {
  decorators: [
    // Every story needs real Angular animations — Material's ripple, dialog
    // open/close, and mat-select overlay transitions rely on it.
    applicationConfig({
      providers: [provideAnimations()],
    }),
  ],
  parameters: {
    controls: {
      matchers: {
       color: /(background|color)$/i,
       date: /Date$/i,
      },
    },
  },
};

export default preview;
