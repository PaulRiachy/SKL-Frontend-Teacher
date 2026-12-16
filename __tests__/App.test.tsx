/**
 * App smoke test (C08): the shared AppRoot boots with an empty Keychain and lands on #01 Sign in.
 *
 * @format
 */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

async function flush(ms = 20) {
  await ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setTimeout(resolve, ms));
  });
}

test('boots signed out to the sign-in screen', async () => {
  let renderer: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<App />);
  });
  for (let i = 0; i < 50 && renderer!.root.findAllByProps({ testID: 'signIn.submit' }).length === 0; i++) {
    await flush();
  }
  expect(renderer!.root.findAllByProps({ testID: 'signIn.email' }).length).toBeGreaterThan(0);
  expect(renderer!.root.findAllByProps({ testID: 'signIn.submit' }).length).toBeGreaterThan(0);
  await ReactTestRenderer.act(() => renderer!.unmount());
});
