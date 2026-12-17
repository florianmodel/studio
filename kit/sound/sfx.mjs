// studio kit: UI sound effects synthesised with ffmpeg, so every film has license-free, deterministic sounds.
// Usage: node kit/sound/sfx.mjs <out-dir>        writes click.wav, tick.wav, whoosh.wav, thump.wav, settle.wav
// Every sound is generated from a formula (aevalsrc) or seeded noise, so two runs give identical files.
// They are deliberately quiet and short (rule 19: subtle); set levels in the composition with data-volume.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2];
if (!out) throw new Error('Usage: node kit/sound/sfx.mjs <out-dir>');
mkdirSync(out, { recursive: true });

const SR = 48000;
const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
const sounds = {
  // trackpad click: a 2.4 kHz tick and a 5 ms filtered noise transient, 40 ms
  click: ['-f', 'lavfi', '-i',
    `aevalsrc='0.55*sin(2*PI*2400*t)*exp(-t*260)+0.35*sin(2*PI*900*t)*exp(-t*180)':s=${SR}:d=0.04`,
    '-af', 'highpass=f=300,afade=t=out:st=0.03:d=0.01'],
  // softer, higher tick for a menu or panel opening, 60 ms
  tick: ['-f', 'lavfi', '-i',
    `aevalsrc='0.4*sin(2*PI*1700*t)*exp(-t*90)+0.15*sin(2*PI*3400*t)*exp(-t*140)':s=${SR}:d=0.06`,
    '-af', 'afade=t=out:st=0.045:d=0.015'],
  // air whoosh for a morph: seeded pink noise, band-limited, swelling in and out over 0.5 s
  whoosh: ['-f', 'lavfi', '-i', `anoisesrc=color=pink:seed=7:r=${SR}:d=0.5:a=0.6`,
    '-af', 'highpass=f=350,lowpass=f=2600,afade=t=in:st=0:d=0.22:curve=qsin,afade=t=out:st=0.24:d=0.26:curve=qsin'],
  // low hit for a hard word cut: a 120→55 Hz drop, 180 ms, felt more than heard
  thump: ['-f', 'lavfi', '-i',
    `aevalsrc='0.9*sin(2*PI*(55*t+65/18*(1-exp(-18*t))))*exp(-t*16)':s=${SR}:d=0.18`,
    '-af', 'afade=t=in:st=0:d=0.003,afade=t=out:st=0.15:d=0.03'],
  // gentle two-note settle for the end card (E5 → A5), 0.7 s
  settle: ['-f', 'lavfi', '-i',
    `aevalsrc='0.3*sin(2*PI*659.25*t)*exp(-t*5)+0.3*between(t,0.09,1)*sin(2*PI*880*(t-0.09))*exp(-(t-0.09)*4.5)':s=${SR}:d=0.7`,
    '-af', 'lowpass=f=5000,afade=t=out:st=0.55:d=0.15'],
};
for (const [name, args] of Object.entries(sounds)) {
  ff([...args, '-ac', '2', '-c:a', 'pcm_s16le', join(out, `${name}.wav`)]);
  console.log('sfx', name);
}
