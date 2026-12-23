// Ο Chrome του υπολογιστή, χωρίς παράθυρο, με την κάρτα γραφικών.
import puppeteer from 'puppeteer-core';
export const open = (args = []) => puppeteer.launch({
  executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, protocolTimeout: 170000,
  args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', ...args],
});
