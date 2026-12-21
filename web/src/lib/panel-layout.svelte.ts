const key = 'crewstead-panel-activity-bar';

/**
 * Experimental: the chat's details panel as an activity bar, a strip of icons each opening one view,
 * as in VS Code, in place of its tabs. Off until chosen in Appearance; remembered on this device.
 */
class PanelLayoutSetting {
  activityBar = $state(false);

  constructor() {
    try {
      this.activityBar = globalThis.localStorage?.getItem(key) === '1';
    } catch {
      // Without storage the default applies.
    }
  }

  set(on: boolean) {
    this.activityBar = on;
    try {
      if (on) localStorage.setItem(key, '1');
      else localStorage.removeItem(key);
    } catch {
      // Kept for this page only.
    }
  }
}

export const panelLayout = new PanelLayoutSetting();
