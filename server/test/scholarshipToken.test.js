import test from 'node:test';
import assert from 'node:assert/strict';

process.env.SCHOLARSHIP_TOKEN_SECRET = 'test-scholarship-secret';

const { signScholarshipToken, verifyScholarshipToken } = await import('../src/scholarship/token.js');

test('scholarship token round-trips the application id only', () => {
  const token = signScholarshipToken('6b1b1c2a-4f3e-4a1b-9c2d-0e1f2a3b4c5d');
  const body = JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString('utf8'));
  assert.deepEqual(Object.keys(body).sort(), ['applicationId', 'exp']);
  assert.equal(verifyScholarshipToken(token).applicationId, '6b1b1c2a-4f3e-4a1b-9c2d-0e1f2a3b4c5d');
});

test('a tampered scholarship token is rejected', () => {
  const token = signScholarshipToken('6b1b1c2a-4f3e-4a1b-9c2d-0e1f2a3b4c5d');
  const [payload, signature] = token.split('.');
  assert.throws(() => verifyScholarshipToken(`${payload}.${signature.slice(0, -1)}x`), (error) => error.statusCode === 401);
});
