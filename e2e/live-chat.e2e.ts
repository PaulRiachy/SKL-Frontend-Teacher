// C51: Teacher chat through the real hub on the local backend (hybrid build). The other side is a direct REST call.
// `$env:SKL_LIVE_PASSWORD` = DEVELOPMENT_SEED_PASSWORD of Apex-School-Backend/.env (never in the repo).
import { by, device, element, waitFor } from 'detox';
import { openFromDrawer, visible } from './helpers';

const BASE = 'http://localhost:5000';
const PASSWORD = process.env.SKL_LIVE_PASSWORD ?? '';
const ME = 'teacher@skl.test';

async function login(email: string): Promise<string> {
  const r = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD, device: { platform: 'android', locale: 'en' } }),
  });
  return ((await r.json()) as { accessToken: string }).accessToken;
}

interface Item { conversationId: string; with: { role: string; name: string } }

/** The first thread of the signed-in user, and a message sent into it by the person on the other side. */
async function otherSideSends(text: string): Promise<string> {
  const mine = await login(ME);
  const list = (await (await fetch(`${BASE}/conversations`, { headers: { authorization: `Bearer ${mine}` } })).json()) as { items: Item[] };
  const item = list.items.find(i => i.conversationId === process.env.SKL_LIVE_THREAD) ?? list.items[0];
  const sender = await login(`${item.with.role}@skl.test`);
  const r = await fetch(`${BASE}/conversations/${item.conversationId}/messages`, {
    method: 'POST',
    headers: { authorization: `Bearer ${sender}`, 'content-type': 'application/json', 'idempotency-key': `${Date.now()}-${Math.random()}` },
    body: JSON.stringify({ text }),
  });
  if (r.status !== 201) {
    throw new Error(`send ${r.status}`);
  }
  return item.conversationId;
}

const seen = (text: string, ms = 20000) => waitFor(element(by.text(text))).toBeVisible().withTimeout(ms);

describe('Teacher chat on the local backend', () => {
  let thread = '';
  beforeAll(async () => {
    if (!PASSWORD) {
      throw new Error('Set SKL_LIVE_PASSWORD');
    }
    await device.launchApp({ newInstance: true, launchArgs: { resetDb: true } });
    await visible('signIn.email', 60000);
    await element(by.id('signIn.email')).replaceText(ME);
    await element(by.id('signIn.password')).replaceText(PASSWORD);
    await element(by.id('signIn.submit')).tap();
    await visible('home.hero.menu', 60000);
    await openFromDrawer('messages');
  });

  it('a message arrives in the open thread over the hub', async () => {
    await visible('messages.list', 30000);
    const mine = await login(ME);
    const list = (await (await fetch(`${BASE}/conversations`, { headers: { authorization: `Bearer ${mine}` } })).json()) as { items: Item[] };
    thread = list.items[0].conversationId;
    await element(by.id(`messages.row.${thread}`)).tap();
    await visible('chat.composer.input', 30000);
    const text = `hub live ${Date.now()}`;
    await otherSideSends(text);
    await seen(text);
  });

  it('a message sent in the background is there after resume', async () => {
    await device.sendToHome();
    const text = `background ${Date.now()}`;
    await otherSideSends(text);
    await device.launchApp({ newInstance: false });
    await seen(text, 25000);
  });
});
