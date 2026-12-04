import { expect, test } from 'vitest';
import { isAllowedSapBrowserUrl } from '../src/network-policy.js';

test('allows the exact SAP for Me identity host over HTTPS', () => {
  const host = 'sapit-forme-prod.authentication.eu11.hana.ondemand.com';
  expect(isAllowedSapBrowserUrl('https://' + host + '/oauth/authorize')).toBe(true);
  expect(isAllowedSapBrowserUrl('http://' + host + '/oauth/authorize')).toBe(false);
  expect(isAllowedSapBrowserUrl('https://' + host + ':8443/')).toBe(false);
  expect(isAllowedSapBrowserUrl('https://another.authentication.eu11.hana.ondemand.com/')).toBe(false);
  expect(isAllowedSapBrowserUrl('https://' + host + '.example.com/')).toBe(false);
});