import { useCallback, useEffect, useMemo, useRef } from 'react'

import { useTrackWaveformPeaks } from '@audius/common/api'
import type { ID } from '@audius/common/models'
import { makeWaveformPeaks, resampleWaveformPeaks } from '@audius/common/utils'
import { StyleSheet } from 'react-native'
import TrackPlayer from 'react-native-track-player'
import { WebView } from 'react-native-webview'
import type { WebViewMessageEvent } from 'react-native-webview'

import { usePlaybackSeconds } from 'app/components/now-playing-drawer/WaveformScrubber'

import { butterchurnPresetsSource, butterchurnSource } from './visualizerLibs'

const FALLBACK_PEAK_COUNT = 750
const LOOKAHEAD_S = 0.25
const KICK_GAIN = 5
const MAX_DECODE_S = 420

const html = `<!doctype html>
<html>
<head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>
html,body{margin:0;height:100%;background:#000;overflow:hidden}
canvas{width:100%;height:100%;display:block}
#tint{position:fixed;top:0;left:0;right:0;bottom:0;mix-blend-mode:color;opacity:0;transition:opacity 1.5s;background-size:300% 300%;animation:drift 28s ease-in-out infinite alternate}
#shade{position:fixed;top:0;left:0;right:0;bottom:0;background:linear-gradient(to bottom,rgba(0,0,0,.3) 0%,rgba(0,0,0,.3) 30%,rgba(0,0,0,.62) 42%,rgba(0,0,0,.62) 100%)}
#shade.wide{background:linear-gradient(to right,rgba(0,0,0,.2) 0%,rgba(0,0,0,.2) 45%,rgba(0,0,0,.55) 58%,rgba(0,0,0,.55) 100%)}
@keyframes drift{from{background-position:0% 0%}to{background-position:100% 100%}}
</style>
</head>
<body>
<canvas id="c"></canvas>
<div id="tint"></div>
<div id="shade"></div>
<script>${butterchurnSource}</script>
<script>${butterchurnPresetsSource}</script>
<script>
(function () {
  var target = 0, level = 0, kick = 0, playing = false, raf = null, clock = 0;
  var canvas = document.getElementById('c');
  var dpr = Math.min(2, window.devicePixelRatio || 1);
  var lib = window.butterchurn && (window.butterchurn.default || window.butterchurn);
  var pack = window.butterchurnPresetsMinimal;
  if (!lib || !pack) return;
  var presets = (pack.default || pack).getPresets();
  var keys = Object.keys(presets).sort();
  var tint = document.getElementById('tint');
  var width = Math.max(1, window.innerWidth * dpr);
  var height = Math.max(1, window.innerHeight * dpr);
  canvas.width = width;
  canvas.height = height;
  var visualizer = lib.createVisualizer(null, canvas, { width: width, height: height, pixelRatio: dpr });
  var current = null, base = 0, cuts = 0;
  function post(message) {
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(message));
  }
  var palette = [];
  function paint() {
    if (!palette.length) {
      tint.style.opacity = 0;
      return;
    }
    var stops = palette.concat(palette[0]);
    tint.style.backgroundImage = 'linear-gradient(' + (160 + cuts * 70) + 'deg,' + stops.join(',') + ')';
    tint.style.opacity = 1;
  }
  function cut() {
    cuts += 1;
    palette = palette.slice(1).concat(palette.slice(0, 1));
    paint();
    current = keys[(base + cuts * 7) % keys.length];
    visualizer.loadPreset(presets[current], 0.6);
  }
  window.setTrack = function (trackId, colors) {
    var nextBase = Math.abs(trackId) % keys.length;
    var next = keys[nextBase];
    if (nextBase !== base || current === null) {
      base = nextBase;
      cuts = 0;
      visualizer.loadPreset(presets[next], current === null ? 0 : 2.7);
      current = next;
    }
    palette = colors;
    paint();
  };
  window.setWide = function (isWide) {
    document.getElementById('shade').className = isWide ? 'wide' : '';
  };
  window.addEventListener('resize', function () {
    canvas.width = Math.max(1, window.innerWidth * dpr);
    canvas.height = Math.max(1, window.innerHeight * dpr);
    visualizer.setRendererSize(canvas.width, canvas.height);
  });
  var SIZE = 1024;
  var mono = new Uint8Array(SIZE), left = new Uint8Array(SIZE), right = new Uint8Array(SIZE);
  var RATE = 44100, MAX_DRIFT_S = 0.12;
  var BEAT_RATIO = 1.5, BEAT_GAP_MS = 180, DROP_RATIO = 1.7, DROP_GAP_MS = 8000;
  var bassAverage = 0, fastLoudness = 0, slowLoudness = 0, peakLoudness = 0.05;
  var beat = 0, drop = 0, lastBeatAt = 0, lastDropAt = 0, lowpass = 0;
  var CHILL_RMS = 0.08, INTENSE_RMS = 0.24, MIN_INTENSITY = 0.3, intensity = 1;
  var pcmUrl = null, pcmLeft = null, pcmRight = null, position = 0, positionAt = 0;
  window.setAudio = function (url) {
    if (url === pcmUrl) return;
    pcmUrl = url;
    pcmLeft = pcmRight = null;
    intensity = 1;
    var Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!url || !Offline) return;
    fetch(url)
      .then(function (response) { return response.arrayBuffer(); })
      .then(function (encoded) {
        return new Promise(function (resolve, reject) {
          new Offline(2, 1, RATE).decodeAudioData(encoded, resolve, reject);
        });
      })
      .then(function (audio) {
        if (url !== pcmUrl) return;
        var a = audio.getChannelData(0);
        var b = audio.numberOfChannels > 1 ? audio.getChannelData(1) : a;
        var l = new Uint8Array(a.length), r = new Uint8Array(a.length);
        var total = 0;
        for (var i = 0; i < a.length; i++) {
          l[i] = 128 + 127 * Math.max(-1, Math.min(1, a[i]));
          r[i] = 128 + 127 * Math.max(-1, Math.min(1, b[i]));
          total += a[i] * a[i];
        }
        var rms = Math.sqrt(total / Math.max(1, a.length));
        post({ type: 'audio', decoded: true });
        intensity = Math.max(MIN_INTENSITY, Math.min(1, (rms - CHILL_RMS) / (INTENSE_RMS - CHILL_RMS)));
        pcmLeft = l;
        pcmRight = r;
      })
      .catch(function () { post({ type: 'audio', decoded: false }); });
  };
  function fillFromAudio() {
    var seconds = position + (playing ? (performance.now() - positionAt) / 1000 : 0);
    var start = Math.floor(seconds * RATE) - SIZE;
    var now = performance.now();
    var energy = 0, bass = 0;
    for (var i = 0; i < SIZE; i++) {
      var at = start + i;
      var inRange = playing && at >= 0 && at < pcmLeft.length;
      var sample = inRange ? (pcmLeft[at] + pcmRight[at] - 256) / 254 : 0;
      lowpass += (sample - lowpass) * 0.02;
      energy += sample * sample;
      bass += lowpass * lowpass;
    }
    var loudness = Math.sqrt(energy / SIZE);
    bass = Math.sqrt(bass / SIZE);
    fastLoudness += (loudness - fastLoudness) * 0.15;
    slowLoudness += (loudness - slowLoudness) * 0.004;
    peakLoudness = Math.max(peakLoudness * 0.9995, fastLoudness);
    if (bass > bassAverage * BEAT_RATIO && bass > 0.03 && now - lastBeatAt > BEAT_GAP_MS) {
      beat = Math.min(1, bass / (bassAverage * BEAT_RATIO + 0.001) - 0.4);
      lastBeatAt = now;
      post({ type: 'beat', strength: beat * intensity });
    }
    bassAverage += (bass - bassAverage) * 0.05;
    if (fastLoudness > slowLoudness * DROP_RATIO && fastLoudness > 0.12 && now - lastDropAt > DROP_GAP_MS) {
      drop = 1;
      lastDropAt = now;
      cut();
      post({ type: 'drop', strength: intensity });
    }
    var gain = (0.6 + 1.6 * Math.min(1, fastLoudness / peakLoudness) + drop) * intensity;
    for (var j = 0; j < SIZE; j++) {
      var index = start + j;
      var ok = playing && index >= 0 && index < pcmLeft.length;
      left[j] = ok ? Math.max(0, Math.min(255, 128 + (pcmLeft[index] - 128) * gain)) : 128;
      right[j] = ok ? Math.max(0, Math.min(255, 128 + (pcmRight[index] - 128) * gain)) : 128;
      mono[j] = (left[j] + right[j]) / 2;
    }
  }
  function fillFromLevel() {
    for (var i = 0; i < SIZE; i++) {
      var x = (clock + i) / 44100;
      var bass = Math.sin(6.2832 * 60 * x) * (0.45 + kick * 0.55);
      var mid = Math.sin(6.2832 * 440 * x + Math.sin(x * 3)) * 0.25;
      var treble = (Math.random() - 0.5) * 0.3;
      var sample = level * (bass + mid + treble);
      var l = 128 + 127 * Math.max(-1, Math.min(1, sample));
      var r = 128 + 127 * Math.max(-1, Math.min(1, level * (bass - mid + treble)));
      left[i] = l;
      right[i] = r;
      mono[i] = (l + r) / 2;
    }
    clock += 735;
  }
  function frame() {
    level += (target - level) * 0.18;
    kick *= 0.88;
    if (pcmLeft) {
      fillFromAudio();
    } else {
      fillFromLevel();
      beat = Math.max(beat, kick);
    }
    canvas.style.transform = 'scale(' + (1 + (0.05 * beat + 0.18 * drop) * intensity).toFixed(3) + ')';
    canvas.style.filter = 'brightness(' + (1 + (0.3 * beat + 0.9 * drop) * intensity).toFixed(2) + ')';
    beat *= 0.86;
    drop *= 0.975;
    visualizer.render({ audioLevels: { timeByteArray: mono, timeByteArrayL: left, timeByteArrayR: right } });
    raf = playing || level > 0.01 ? requestAnimationFrame(frame) : null;
  }
  window.setLevel = function (nextLevel, nextKick, isPlaying, seconds) {
    var now = performance.now();
    var expected = position + (playing ? (now - positionAt) / 1000 : 0);
    if (!isPlaying || !playing || Math.abs(expected - seconds) > MAX_DRIFT_S) {
      position = seconds;
      positionAt = now;
    }
    target = nextLevel;
    if (nextKick > kick) kick = nextKick;
    playing = isPlaying;
    if (raf === null && playing) raf = requestAnimationFrame(frame);
  };
  frame();
})();
</script>
</body>
</html>`

const envelopeAt = (peaks: number[], fraction: number) => {
  if (!peaks.length) return 0
  const at = Math.min(1, Math.max(0, fraction)) * (peaks.length - 1)
  const index = Math.floor(at)
  const next = Math.min(peaks.length - 1, index + 1)
  return peaks[index] + (peaks[next] - peaks[index]) * (at - index)
}

type VisualizerProps = {
  trackId: ID
  duration: number
  mediaKey: string
  isPlaying: boolean
  colors: string[]
  isWide?: boolean
  onPulse?: (strength: number, isDrop: boolean) => void
}

export const Visualizer = (props: VisualizerProps) => {
  const { trackId, duration, mediaKey, isPlaying, colors, isWide, onPulse } =
    props
  const webViewRef = useRef<WebView>(null)
  const position = usePlaybackSeconds(isPlaying, mediaKey)
  const { data: realPeaks, isFetched } = useTrackWaveformPeaks(trackId, true)

  const peaks = useMemo(() => {
    if (!isFetched) return []
    return realPeaks
      ? resampleWaveformPeaks(realPeaks, realPeaks.length)
      : makeWaveformPeaks(trackId, FALLBACK_PEAK_COUNT)
  }, [trackId, realPeaks, isFetched])

  const lastEnvelope = useRef(0)

  useEffect(() => {
    const envelope =
      isPlaying && duration
        ? envelopeAt(peaks, (position + LOOKAHEAD_S) / duration)
        : 0
    const kick = Math.min(
      1,
      Math.max(0, envelope - lastEnvelope.current) * KICK_GAIN
    )
    lastEnvelope.current = envelope
    webViewRef.current?.injectJavaScript(
      `window.setLevel&&window.setLevel(${envelope.toFixed(3)},${kick.toFixed(3)},${isPlaying},${position.toFixed(3)});true;`
    )
  }, [position, duration, peaks, isPlaying])

  const colorsKey = colors.join('|')
  const applyTrack = useCallback(() => {
    webViewRef.current?.injectJavaScript(
      `window.setWide&&window.setWide(${!!isWide});window.setTrack&&window.setTrack(${trackId},${JSON.stringify(colorsKey ? colorsKey.split('|') : [])});true;`
    )
  }, [trackId, colorsKey, isWide])

  useEffect(applyTrack, [applyTrack])

  const applyAudio = useCallback(async () => {
    const active = await TrackPlayer.getActiveTrack()
    const url = typeof active?.url === 'string' ? active.url : ''
    const canDecode =
      url.startsWith('http') && duration > 0 && duration <= MAX_DECODE_S
    webViewRef.current?.injectJavaScript(
      `window.setAudio&&window.setAudio(${JSON.stringify(canDecode ? url : '')});true;`
    )
  }, [duration])

  useEffect(() => {
    applyAudio()
  }, [applyAudio, trackId, mediaKey, isPlaying])

  const handleMessage = useCallback(
    (event: WebViewMessageEvent) => {
      try {
        const message = JSON.parse(event.nativeEvent.data)
        if (message.type === 'beat' || message.type === 'drop') {
          onPulse?.(message.strength, message.type === 'drop')
        }
      } catch {}
    },
    [onPulse]
  )

  const handleLoadEnd = useCallback(() => {
    applyTrack()
    applyAudio()
  }, [applyTrack, applyAudio])

  return (
    <WebView
      ref={webViewRef}
      source={{ html, baseUrl: 'https://audius.co' }}
      originWhitelist={['*']}
      onLoadEnd={handleLoadEnd}
      onMessage={handleMessage}
      pointerEvents='none'
      scrollEnabled={false}
      bounces={false}
      overScrollMode='never'
      style={styles.webView}
      containerStyle={StyleSheet.absoluteFill}
    />
  )
}

const styles = StyleSheet.create({
  webView: {
    flex: 1,
    backgroundColor: 'transparent'
  }
})
