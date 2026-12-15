import test from 'node:test';
import assert from 'node:assert/strict';
import { compareReleaseVersions } from '../src/release-notice.js';
test('release comparison handles semantic version components and rejects invalid metadata', () => {
  assert.equal(compareReleaseVersions('0.6.20','0.6.19'), 1);
  assert.equal(compareReleaseVersions('0.10.0','0.9.9'), 1);
  assert.equal(compareReleaseVersions('0.6.20','0.6.20'), 0);
  assert.equal(compareReleaseVersions('0.6.19','0.6.20'), -1);
  assert.equal(compareReleaseVersions('broken','0.6.20'), null);
});
