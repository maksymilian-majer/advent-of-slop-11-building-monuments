export function createWind() {
  const context = new AudioContext()
  const noise = context.createBuffer(1, context.sampleRate * 9, context.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const source = context.createBufferSource()
  source.buffer = noise
  source.loop = true

  const volume = context.createGain()
  volume.gain.value = 0
  volume.connect(context.destination)

  // Two slow, independent gusts keep the wind from repeating with the buffer.
  function layer(hz: number, rate: number, gain: number) {
    const filter = context.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = hz
    const gust = context.createOscillator()
    gust.frequency.value = rate
    const depth = context.createGain()
    depth.gain.value = hz * 0.45
    gust.connect(depth).connect(filter.frequency)
    gust.start()
    const level = context.createGain()
    level.gain.value = gain
    source.connect(filter).connect(level).connect(volume)
    return level.gain
  }
  layer(470, .087, .15)
  layer(185, .13, .29)
  const rumble = layer(79, .53, 0)
  source.start()
  return {
    async enable(on: boolean) {
      if (on) await context.resume()
      volume.gain.setTargetAtTime(on ? 1 : 0, context.currentTime, .14)
    },
    moving(on: boolean) {
      rumble.setTargetAtTime(on ? .9 : 0, context.currentTime, .35)
    },
  }
}
