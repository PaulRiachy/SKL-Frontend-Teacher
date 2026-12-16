// Storybook RN mode (C09): every story renders inside the app providers, with the Light/Dark and
// EN/FR/AR bar from the shared decorator (dev/StoryDecorator.tsx).
import type { Preview } from '@storybook/react-native';
import { createStoryDecorator } from '@skl/shared/dev/StoryDecorator';
import { APP_ROLE } from '../src/config';

const preview: Preview = {
  decorators: [createStoryDecorator(APP_ROLE)],
  parameters: {
    controls: { matchers: { color: /(background|color)$/i } },
  },
};

export default preview;
