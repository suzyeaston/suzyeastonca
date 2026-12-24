export const MAX_TAKES = 12;
export const MAX_SECONDS = 30;
export const MAX_BYTES = 20 * 1024 * 1024;
export const SAMPLE_RATE = 48000;
// Allow a small codec tail, without padding or changing the captured material.
export const MAX_DECODED_SECONDS = MAX_SECONDS + 1;
export const clampGain = value => Math.min(1, Math.max(0, Number.isFinite(Number(value)) ? Number(value) : 0));

export function phaseOffset(elapsed, length) {
  return Number.isFinite(elapsed) && Number.isFinite(length) && length > 0
    ? ((elapsed % length) + length) % length : 0;
}
export function activeTakes(takes) {
  return takes.filter(take => !take.muted && take.buffer && clampGain(take.level) > 0);
}
export function safeMaster(takes) {
  return 0.85 / Math.max(1, activeTakes(takes).length);
}
export function mixDuration(takes) {
  return Math.max(0, ...activeTakes(takes).map(take => take.buffer.duration));
}
export function validateBlob(blob) {
  if (!blob || !blob.size || blob.size > MAX_BYTES) throw new Error('Choose a non-empty audio file under 20 MB.');
}
export function validateBuffer(buffer) {
  if (!buffer || !Number.isFinite(buffer.duration) || buffer.duration <= 0 ||
      buffer.duration > MAX_DECODED_SECONDS || buffer.numberOfChannels < 1 ||
      buffer.numberOfChannels > 2) {
    throw new Error('Choose mono or stereo audio up to 30 seconds.');
  }
  return buffer;
}
export function wavBuffer(buffer) {
  const channels = buffer.numberOfChannels;
  const totalSamples = buffer.length * channels;
  const bytes = new ArrayBuffer(44 + totalSamples * 2);
  const view = new DataView(bytes);
  const text = (offset, value) => [...value].forEach((char, i) => view.setUint8(offset + i, char.charCodeAt(0)));
  text(0, 'RIFF'); view.setUint32(4, 36 + totalSamples * 2, true);
  text(8, 'WAVE'); text(12, 'fmt '); view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); view.setUint16(22, channels, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true); view.setUint16(34, 16, true);
  text(36, 'data'); view.setUint32(40, totalSamples * 2, true);
  const data = Array.from({length: channels}, (_, i) => buffer.getChannelData(i));
  let offset = 44;
  for (let frame = 0; frame < buffer.length; frame++) {
    for (let channel = 0; channel < channels; channel++) {
      const sample = Math.min(1, Math.max(-1, data[channel][frame] || 0));
      view.setInt16(offset, Math.round(sample * (sample < 0 ? 32768 : 32767)), true);
      offset += 2;
    }
  }
  return bytes;
}
