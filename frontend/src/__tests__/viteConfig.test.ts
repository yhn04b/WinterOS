// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import viteConfig from '../../vite.config';

declare const process: {
  env: Record<string, string | undefined>;
};

describe('M1-P2-001 vite.config.ts proxy target', () => {
  const originalPort = process.env.WINTER_PORT;

  afterEach(() => {
    if (originalPort === undefined) {
      delete process.env.WINTER_PORT;
    } else {
      process.env.WINTER_PORT = originalPort;
    }
  });

  function resolveConfig() {
    if (typeof viteConfig === 'function') {
      return viteConfig({ mode: 'development', command: 'serve' });
    }
    return viteConfig;
  }

  it("preserves the original Host for restore Origin checks", () => {
    expect(resolveConfig()).toMatchObject({server: {proxy: {"/api": {changeOrigin: false}}}});
  });

  it('defaults /api proxy target to http://127.0.0.1:8000 when WINTER_PORT is unset', () => {
    delete process.env.WINTER_PORT;
    const cfg = resolveConfig() as {
      server?: { proxy?: Record<string, { target?: string }> };
    };
    expect(cfg.server?.proxy?.['/api']?.target).toBe('http://127.0.0.1:8000');
  });

  it('uses custom WINTER_PORT for /api proxy target', () => {
    process.env.WINTER_PORT = '8123';
    const cfg = resolveConfig() as {
      server?: { proxy?: Record<string, { target?: string }> };
    };
    expect(cfg.server?.proxy?.['/api']?.target).toBe('http://127.0.0.1:8123');
  });
});
