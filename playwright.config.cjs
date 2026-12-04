'use strict';
const {defineConfig}=require('@playwright/test');
module.exports=defineConfig({
  testDir:'./browser-tests',
  testMatch:'*.spec.cjs',
  workers:1,
  retries:0,
  timeout:45000,
  expect:{timeout:10000},
  reporter:'list',
  use:{browserName:'chromium',viewport:{width:1100,height:900},deviceScaleFactor:1,
    trace:'retain-on-failure',screenshot:'only-on-failure'}
});
