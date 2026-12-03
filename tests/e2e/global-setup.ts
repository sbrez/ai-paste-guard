import { build } from 'wxt';

/** E2E tests run against the production build, exactly as it would be shipped. */
export default async function globalSetup(): Promise<void> {
  await build({ browser: 'chrome' });
}
