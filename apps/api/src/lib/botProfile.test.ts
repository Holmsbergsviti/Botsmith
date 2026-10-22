import { describe, expect, it, vi } from 'vitest';
import { syncProfile, type ProfileApi } from './botProfile.js';

const fakeApi = (fail: Partial<Record<keyof ProfileApi, string>> = {}) => {
  const calls: [string, string][] = [];
  const make = (name: keyof ProfileApi) => async (_token: string, text: string) => {
    calls.push([name, text]);
    if (fail[name]) throw new Error(fail[name]);
  };
  const api: ProfileApi = {
    setName: make('setName'),
    setDescription: make('setDescription'),
    setShortDescription: make('setShortDescription'),
    setPhoto: make('setPhoto'),
    removePhoto: async () => make('removePhoto')('t', ''),
  };
  return { api, calls };
};

describe('syncProfile', () => {
  it('sends only what changed', async () => {
    const { api, calls } = fakeApi();
    expect(await syncProfile('t', { description: 'Hello!' }, api)).toEqual([]);
    expect(calls).toEqual([['setDescription', 'Hello!']]);
  });

  it('sends the name, the start screen text and the about text', async () => {
    const { api, calls } = fakeApi();
    await syncProfile('t', { name: 'Shop', description: 'Welcome', shortDescription: 'Open daily' }, api);
    expect(calls).toEqual([['setName', 'Shop'], ['setDescription', 'Welcome'], ['setShortDescription', 'Open daily']]);
  });

  it('puts Telegram\'s own text back when a text is cleared', async () => {
    const { api, calls } = fakeApi();
    await syncProfile('t', { description: null, shortDescription: '' }, api);
    expect(calls).toEqual([['setDescription', ''], ['setShortDescription', '']]);
  });

  it('cuts a text to what Telegram allows', async () => {
    const { api, calls } = fakeApi();
    await syncProfile('t', { name: 'n'.repeat(100), description: 'd'.repeat(600), shortDescription: 's'.repeat(200) }, api);
    expect(calls.map(([, text]) => text.length)).toEqual([64, 512, 120]);
  });

  it('sets the profile picture from its link, and takes it off when the link is cleared', async () => {
    const { api, calls } = fakeApi();
    await syncProfile('t', { photoUrl: 'https://example.com/me.jpg' }, api);
    await syncProfile('t', { photoUrl: null }, api);
    expect(calls).toEqual([['setPhoto', 'https://example.com/me.jpg'], ['removePhoto', '']]);
  });

  it('says so when the picture cannot be set, and still sets the rest', async () => {
    const { api, calls } = fakeApi({ setPhoto: 'the picture must be a JPG or PNG' });
    const problems = await syncProfile('t', { description: 'Hi', photoUrl: 'https://example.com/me.gif' }, api);
    expect(problems).toEqual(['Profile picture: the picture must be a JPG or PNG']);
    expect(calls.map(([name]) => name)).toEqual(['setDescription', 'setPhoto']);
  });

  it('does nothing when nothing changed', async () => {
    const { api, calls } = fakeApi();
    expect(await syncProfile('t', {}, api)).toEqual([]);
    expect(calls).toEqual([]);
  });

  it('reports what could not be set and still sets the rest', async () => {
    const { api, calls } = fakeApi({ setName: 'Too many requests' });
    const problems = await syncProfile('t', { name: 'Shop', description: 'Hi' }, api);
    expect(problems).toEqual(['Name: Too many requests']);
    expect(calls.map(([name]) => name)).toEqual(['setName', 'setDescription']);
  });
});
