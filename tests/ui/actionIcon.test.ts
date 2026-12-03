import { describe, expect, it, vi } from 'vitest';
import { showProtectionState, type ActionApi } from '../../src/ui/actionIcon';

vi.mock('../../src/ui/i18n', () => ({ t: (key: string) => key }));

function fakeAction() {
  return {
    setIcon: vi.fn<ActionApi['setIcon']>(() => Promise.resolve()),
    setTitle: vi.fn<ActionApi['setTitle']>(() => Promise.resolve()),
  };
}

describe('showProtectionState', () => {
  it('uses the colored icon and an "on" tooltip when active', async () => {
    const action = fakeAction();
    await showProtectionState(action, false);
    expect(action.setIcon).toHaveBeenCalledWith({
      path: {
        16: '/icons/active/16.png',
        32: '/icons/active/32.png',
        48: '/icons/active/48.png',
        128: '/icons/active/128.png',
      },
    });
    expect(action.setTitle).toHaveBeenCalledWith({ title: 'action_title_active' });
  });

  it('uses the grayscale icon and a "paused" tooltip when paused', async () => {
    const action = fakeAction();
    await showProtectionState(action, true);
    expect(Object.values(action.setIcon.mock.calls[0]?.[0].path ?? {})).toSatisfy((paths) =>
      (paths as string[]).every((p) => p.startsWith('/icons/paused/')),
    );
    expect(action.setTitle).toHaveBeenCalledWith({ title: 'action_title_paused' });
  });
});
