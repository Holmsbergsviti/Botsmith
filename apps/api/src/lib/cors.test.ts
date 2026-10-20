import { describe, expect, it } from 'vitest';
import { isAllowedOrigin } from './cors';

const prod = { NODE_ENV: 'production', WEB_URL: 'https://botsmither.netlify.app' } as NodeJS.ProcessEnv;

describe('isAllowedOrigin', () => {
  it('allows requests without an Origin header', () => {
    expect(isAllowedOrigin(undefined, prod)).toBe(true);
  });
  it('allows everything until an address is configured', () => {
    expect(isAllowedOrigin('https://evil.example', { NODE_ENV: 'production' } as NodeJS.ProcessEnv)).toBe(true);
  });
  it('allows the site, its previews and listed extras, nothing else', () => {
    expect(isAllowedOrigin('https://botsmither.netlify.app', prod)).toBe(true);
    expect(isAllowedOrigin('https://deploy-preview-12--botsmither.netlify.app', prod)).toBe(true);
    expect(isAllowedOrigin('https://deploy-preview-12--other.netlify.app', prod)).toBe(false);
    expect(isAllowedOrigin('https://evil.example', prod)).toBe(false);
    expect(isAllowedOrigin('https://app.example.com', { ...prod, CORS_ORIGINS: 'https://app.example.com, https://b.io' })).toBe(true);
  });
  it('allows localhost only outside production', () => {
    expect(isAllowedOrigin('http://localhost:5173', prod)).toBe(false);
    expect(isAllowedOrigin('http://localhost:5173', { ...prod, NODE_ENV: 'development' } as NodeJS.ProcessEnv)).toBe(true);
  });
});
