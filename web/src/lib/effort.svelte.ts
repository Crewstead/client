import { DEFAULT_EFFORTS, type Effort, type Model } from '@crewstead/core/protocol';

const KEY = 'crewstead-effort';
export type EffortChoice = Effort | 'auto';
export const efforts: Array<{ value: EffortChoice; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: 'off', label: 'Off' },
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'xhigh', label: 'Extra high' },
  { value: 'max', label: 'Max' },
];
const choices = efforts.map((option) => option.value);

/** The choices a model offers: Auto and its own levels (Claude's go above high, without off). */
export const effortsFor = (model: Model | undefined) => {
  const levels: EffortChoice[] = ['auto', ...(model?.efforts ?? DEFAULT_EFFORTS)];
  return efforts.filter((option) => levels.includes(option.value));
};

function saved(): EffortChoice {
  try {
    const value = localStorage.getItem(KEY) as EffortChoice | null;
    return value && choices.includes(value) ? value : 'auto';
  } catch {
    return 'auto';
  }
}

/** The effort picked last on this device, which new chats start with; each chat keeps its own. */
class EffortSetting {
  value = $state<EffortChoice>(saved());
  set(next: EffortChoice) {
    this.value = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Without storage the choice lasts for this page only.
    }
  }
  /** What to send with a message: nothing for "auto", so the provider uses its default. */
  forRequest(): Effort | undefined {
    return this.value === 'auto' ? undefined : this.value;
  }
}

export const effortSetting = new EffortSetting();
