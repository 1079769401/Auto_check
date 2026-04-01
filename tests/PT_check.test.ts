import { test, expect } from '@playwright/test';
import { time } from 'node:console';    

test('test', async ({ page }) => {
  // Recording...

  page.setDefaultTimeout(300_000); // Clicking and filling operations have timed out: 300 seconds
  page.setDefaultNavigationTimeout(300_000); // Navigation operations like goto, waitForURL have timed out: 300 seconds
  test.setTimeout(10 * 60 * 1000); // 10 minutes


  await page.goto('https://rspfd.resourcepro.com/adfs/ls/?wtrealm=https%3A%2F%2Fintranet.rspinternal.com&wa=wsignin1.0&wreply=https%3A%2F%2Fintranet.rspinternal.com%2Fsignin-wsfed&wctx=CfDJ8NuYgh_iOGVMmmFkVYKUJ56BAIkzZBxmtgdrx_cW_P-BMbbsfm49idArK_c36WBrvJmLtDegIYGG_Hsx70yC5XYYggnejmG89mUAoT_MiaExtKyHsHVJM6XAfJlaBEPN5xlaYdOKbNNq2aZ00ZzLjDaNOYYHPT6wrfnh2wZ-pox9ABcgKXtckvSZl6BsbYfgcERBgzhqWGn1DIL34NyeB57kfITjWMi4H6pCsgaA-xDn');
  await page.getByRole('textbox', { name: 'User Account' }).fill('David_Y_Wang');
  await page.getByRole('textbox', { name: 'Password' }).fill('W-zy13666301646');
  await page.getByRole('button', { name: 'Log in' }).click();


  await page.getByText('App', { exact: true }).click();
  const page1Promise = page.waitForEvent('popup');
  await page.getByRole('link', { name: 'Supervisor portal' }).click();
  const page1 = await page1Promise;

  // Wait for the popup page to load
  page1.setDefaultTimeout(300_000);
  page1.setDefaultNavigationTimeout(300_000);
  await page1.waitForLoadState('domcontentloaded');
  await page1.waitForLoadState('networkidle');

  await page1.getByRole('link', { name: 'New Client Management' }).click();

  await page1.locator('#iframepage').contentFrame().getByRole('button', { name: 'Create New Account' }).click();

  // Wait for the page to load
  await page1.waitForLoadState('networkidle');
  await page1.mouse.wheel(0, -10000);
  await page1.locator('#iframepage').contentFrame().getByText('Account Location', { exact: true }).click();

  // If it fails, output a screenshot and try again
  try {
    await page1.locator('#iframepage').contentFrame().locator('span').nth(1).click();
    await page1.locator('#iframepage').contentFrame().locator('div').filter({ hasText: /^CHN Huangdao$/ }).click({ timeout: 10000 });

  } catch (error) {
    await page1.locator('#iframepage').contentFrame().locator('span').nth(1).click();
    await page1.screenshot({ path: 'screenshot.png' });
    console.error('Error clicking the element:', error);
    throw error; // Rethrow the error to fail the test
  }

});