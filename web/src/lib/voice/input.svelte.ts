import type { ContextId, Model } from '@crewstead/core/protocol';
import { request, scoped } from '../api.ts';
import { SonioxStream, type Heard } from './soniox.ts';

/** Loudness samples kept for the waveform, one every TICK_MS: more than the widest box shows. */
const WAVE_BARS = 400;
const TICK_MS = 80;

/** The speech models here, one per connection (its id); none when the hub is out of reach. */
export const speechModels = (context: ContextId) =>
  request<{ models: Model[] }>(scoped('/speech', context)).then(
    (body) => body.models,
    () => [],
  );

/**
 * Voice input (docs/plan/39-voice-input.md): the hub gives a key good for one stream, the microphone's
 * sound streams to the provider, and its words come back as they are said: `final` ones stay,
 * `draft` ones are replaced by the next answer. Nothing is kept.
 */
export class VoiceInput {
  state = $state<'idle' | 'recording' | 'working'>('idle');
  /** Loudness, 0 to 1, of the recording's moments so far (the last WAVE_BARS), newest last. */
  levels = $state<number[]>([]);
  private words: Heard = { final: '', draft: '' };
  private failure = '';
  private provider?: SonioxStream;
  private media?: MediaStream;
  private audio?: AudioContext;
  private timer?: ReturnType<typeof setInterval>;
  /** The hub's stream, settled with how long it ran when it ends. */
  private open?: { id: string; seconds: number; started: number };

  /** `heard` gets the words so far each time they change. */
  constructor(private heard: (text: string) => void) {}

  private get text() {
    return (this.words.final + this.words.draft).trim();
  }

  async start(context: ContextId, connection: string, chat?: string) {
    if (this.state !== 'idle') return;
    try {
      this.media = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
    } catch {
      throw new Error('The microphone is not available: allow it for this page.');
    }
    this.state = 'recording';
    this.levels = [];
    this.words = { final: '', draft: '' };
    this.failure = '';
    try {
      const stream = await request<{
        id: string;
        url: string;
        key: string;
        model: string;
        seconds: number;
      }>('/speech/streams', {
        method: 'POST',
        body: JSON.stringify({ context, connection, ...(chat ? { chat } : {}) }),
      });
      this.open = { id: stream.id, seconds: stream.seconds, started: Date.now() };
      const audio = (this.audio = new AudioContext());
      const provider = (this.provider = new SonioxStream(
        stream,
        audio.sampleRate,
        (words) => {
          // A dropped stream's late words go nowhere.
          if (this.provider !== provider || this.state === 'idle') return;
          this.words = words;
          this.heard(this.text);
        },
        (message) => this.fail(message),
      ));
      const loudness = await this.listen(audio, this.media, (samples) => provider.send(samples));
      this.timer = setInterval(() => {
        this.levels = [...this.levels.slice(1 - WAVE_BARS), loudness()];
        // The hub's key is good for this long only.
        if (Date.now() - this.open!.started >= this.open!.seconds * 1000)
          void this.stop().catch(() => undefined);
      }, TICK_MS);
    } catch (error) {
      this.release();
      this.state = 'idle';
      throw error;
    }
  }

  private async listen(
    audio: AudioContext,
    media: MediaStream,
    sound: (samples: Float32Array) => void,
  ) {
    await audio.audioWorklet.addModule('/voice-capture.js');
    const source = audio.createMediaStreamSource(media);
    const capture = new AudioWorkletNode(audio, 'voice-capture');
    capture.port.onmessage = (event: MessageEvent<Float32Array>) => sound(event.data);
    source.connect(capture);
    const analyser = audio.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    const wave = new Uint8Array(analyser.fftSize);
    // The sound's RMS, scaled so speech fills most of the waveform's height.
    return () => {
      analyser.getByteTimeDomainData(wave);
      let sum = 0;
      for (const sample of wave) sum += ((sample - 128) / 128) ** 2;
      return Math.min(1, Math.sqrt(sum / wave.length) * 4);
    };
  }

  private fail(message: string) {
    this.failure ||= message;
    if (this.state === 'recording') void this.stop().catch(() => undefined);
  }

  /** Lets go of the microphone and tells the hub how long the stream ran. */
  private release() {
    clearInterval(this.timer);
    for (const track of this.media?.getTracks() ?? []) track.stop();
    void this.audio?.close();
    this.audio = undefined;
    const open = this.open;
    this.open = undefined;
    if (open)
      void request(`/speech/streams/${open.id}/end`, {
        method: 'POST',
        body: JSON.stringify({ seconds: (Date.now() - open.started) / 1000 }),
      }).catch(() => undefined);
  }

  /** Drops the stream; what was written of it stays with whoever took it. */
  cancel() {
    if (this.state === 'idle') return;
    this.provider?.close();
    this.provider = undefined;
    this.release();
    this.state = 'idle';
  }

  /** Stops, waits for the last words and returns all of them; throws when the stream failed. */
  async stop(): Promise<string> {
    if (this.state !== 'recording') return this.text;
    clearInterval(this.timer);
    for (const track of this.media?.getTracks() ?? []) track.stop();
    this.state = 'working';
    this.provider?.end();
    // The last words come within a moment; a stream that never says so is let go.
    await Promise.race([
      this.provider?.done,
      new Promise((resolve) => setTimeout(resolve, 10_000)),
    ]);
    this.provider?.close();
    this.release();
    this.state = 'idle';
    if (this.failure) throw new Error(this.failure);
    return this.text;
  }
}
