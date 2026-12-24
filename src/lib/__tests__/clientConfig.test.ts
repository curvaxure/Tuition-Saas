import { clients } from '../../../clients/index.ts';
import { FEATURE_NAMES } from '../../../clients/types';
import { parseClientExtra } from '../clientConfig';

const demo = clients.demo;
const validExtra = {
  clientId: demo.id,
  appDomain: demo.appDomain,
  accent: demo.accent,
  features: demo.features,
};

describe('parseClientExtra', () => {
  it('reads a valid client extra', () => {
    expect(parseClientExtra(validExtra)).toEqual(validExtra);
  });

  it('treats a missing flag as off', () => {
    const { selfAbsence: _omit, ...rest } = demo.features;
    const parsed = parseClientExtra({ ...validExtra, features: rest });
    expect(parsed.features.selfAbsence).toBe(false);
  });

  it('rejects a build without client config', () => {
    expect(() => parseClientExtra(undefined)).toThrow();
    expect(() => parseClientExtra({ clientId: 'demo' })).toThrow();
    expect(() => parseClientExtra({ ...validExtra, appDomain: 'https://x.in' })).toThrow();
    expect(() =>
      parseClientExtra({ ...validExtra, accent: { light: demo.accent.light } }),
    ).toThrow();
  });
});

describe('client registry', () => {
  it.each(Object.entries(clients))('%s: id matches key and every flag is set', (key, config) => {
    expect(config.id).toBe(key);
    for (const name of FEATURE_NAMES) {
      expect(typeof config.features[name]).toBe('boolean');
    }
  });
});
