import { defineConfig, devices } from '@playwright/test';

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
// import dotenv from 'dotenv';
// import path from 'path';
// dotenv.config({ path: path.resolve(__dirname, '.env') });

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './tests',
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 1 : 1,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : 1,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: [
    ['html', { open: 'never' }],
    ['blob', { outputDir: 'blob-report' }],
  ],
  /* 全局超时配置 */
  timeout: 300000, // 单个测试超时时间：300秒（5分钟）
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('')`. */
    // baseURL: 'http://localhost:3000',

    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',
    
    /* 导航和操作的超时时间 */
    navigationTimeout: 200000, // 页面导航超时：200秒
    actionTimeout: 200000, // 元素操作超时：200秒
    
    /* 浏览器启动参数 - 自动允许本地网络访问 */
    launchOptions: {
      args: [
        '--disable-features=BlockInsecurePrivateNetworkRequests',
        '--disable-features=PrivateNetworkAccessSendPreflights',
        '--disable-features=PrivateNetworkAccessRespectPreflightResults',
        '--disable-web-security',
        '--allow-insecure-localhost',
        '--unsafely-treat-insecure-origin-as-secure=https://occp-testing.resourcepro.com',
      ]
    },
  },

  /* Configure projects for major browsers */
  projects: [
   {
  name: 'chromium',
  use: { 
    ...devices['Desktop Chrome'],
    viewport: { width: 1900, height: 920 },
  },
  //dependencies: ['auto setup'],
  //testIgnore: 'tests/auto.setup.ts'
},
    
    {
      name: 'auto setup',
      testMatch:  'tests/auto.setup.ts',
      use: { ...devices['Desktop Chrome'] },
    }

    // {
    //   name: 'firefox',
    //   use: { ...devices['Desktop Firefox'] },
    // },

    // {
    //   name: 'webkit',
    //   use: { ...devices['Desktop Safari'] },
    // },

    /* Test against mobile viewports. */
    // {
    //   name: 'Mobile Chrome',
    //   use: { ...devices['Pixel 5'] },
    // },
    // {
    //   name: 'Mobile Safari',
    //   use: { ...devices['iPhone 12'] },
    // },

    /* Test against branded browsers. */
    // {
    //   name: 'Microsoft Edge',
    //   use: { ...devices['Desktop Edge'], channel: 'msedge' },
    // },
    // {
    //   name: 'Google Chrome',
    //   use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    // },
  ],

  /* Run your local dev server before starting the tests */
  // webServer: {
  //   command: 'npm run start',
  //   url: 'http://localhost:3000',
  //   reuseExistingServer: !process.env.CI,
  // },
});
