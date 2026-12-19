const {defineConfig}=require('@playwright/test');
module.exports=defineConfig({
 testDir:'./tests',testMatch:['pro-visual.spec.cjs','pro-routes.spec.cjs'],workers:2,retries:0,
 snapshotPathTemplate:'tests/studio-candidates/{platform}/{arg}{ext}',
 outputDir:'artifacts/studio',reporter:'line',timeout:30000,
 expect:{timeout:7000,toHaveScreenshot:{maxDiffPixelRatio:.003,threshold:.16,animations:'disabled'}},
 use:{headless:true,serviceWorkers:'block',timezoneId:'America/Los_Angeles',locale:'en-US',launchOptions:{executablePath:process.env.PRO_CHROME||undefined}}
});
