/* global AudioWorkletProcessor, registerProcessor */
// Voice input's audio worklet (docs/plan/39-voice-input.md): hands the microphone's samples, first
// channel only, to the page as they come, so it can cut and send pieces while the owner speaks.
class VoiceCapture extends AudioWorkletProcessor {
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (channel?.length) this.port.postMessage(channel.slice());
    return true;
  }
}
registerProcessor('voice-capture', VoiceCapture);
