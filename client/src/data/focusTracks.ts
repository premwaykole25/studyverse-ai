export type FocusCategoryId =
  | 'lofi'
  | 'rain'
  | 'piano'
  | 'nature'
  | 'whitenoise'
  | 'ambient';

export interface FocusCategory {
  id: FocusCategoryId;
  label: string;
  shortLabel: string;
  description: string;
}

export interface FocusTrack {
  id: string;
  title: string;
  subtitle: string;
  category: FocusCategoryId;
  src: string;
  durationLabel: string;
  license: string;
}

export const FOCUS_CATEGORIES: FocusCategory[] = [
  {
    id: 'lofi',
    label: 'Lo-fi Study Beats',
    shortLabel: 'Lo-fi',
    description: 'Warm electric piano chords & muted beats',
  },
  {
    id: 'rain',
    label: 'Rain Ambience',
    shortLabel: 'Rain',
    description: 'Gentle stereo rainfall for calm focus',
  },
  {
    id: 'piano',
    label: 'Peaceful Piano',
    shortLabel: 'Piano',
    description: 'Soft felt-piano arpeggios for reading',
  },
  {
    id: 'nature',
    label: 'Nature Sounds',
    shortLabel: 'Nature',
    description: 'Forest breeze, stream & soft harmonics',
  },
  {
    id: 'whitenoise',
    label: 'White Noise',
    shortLabel: 'Noise',
    description: 'Studio-smoothed acoustic masking',
  },
  {
    id: 'ambient',
    label: 'Deep Focus Ambient',
    shortLabel: 'Ambient',
    description: 'Slow-evolving harmonic synth pads',
  },
];

export const FOCUS_TRACKS: FocusTrack[] = [
  {
    id: 'lofi-midnight-desk',
    title: 'Midnight Study Desk',
    subtitle: '72 BPM Warm Rhodes & Vinyl',
    category: 'lofi',
    src: '/audio/lofi-midnight-desk.wav',
    durationLabel: 'Loop',
    license: 'StudyVerse Original Audio',
  },
  {
    id: 'lofi-warm-vinyl',
    title: 'Warm Vinyl Pages',
    subtitle: '68 BPM Soft Lo-fi Groove',
    category: 'lofi',
    src: '/audio/lofi-warm-vinyl.wav',
    durationLabel: 'Loop',
    license: 'StudyVerse Original Audio',
  },
  {
    id: 'rain-gentle-window',
    title: 'Rain on Windowpane',
    subtitle: 'Light Stereo Drizzle',
    category: 'rain',
    src: '/audio/rain-gentle-window.wav',
    durationLabel: 'Loop',
    license: 'StudyVerse Original Audio',
  },
  {
    id: 'rain-steady-roof',
    title: 'Steady Library Rain',
    subtitle: 'Deep Muffled Downpour',
    category: 'rain',
    src: '/audio/rain-steady-roof.wav',
    durationLabel: 'Loop',
    license: 'StudyVerse Original Audio',
  },
  {
    id: 'piano-morning-mist',
    title: 'Morning Mist Piano',
    subtitle: 'Gentle Major 7th Arpeggios',
    category: 'piano',
    src: '/audio/piano-morning-mist.wav',
    durationLabel: 'Loop',
    license: 'StudyVerse Original Audio',
  },
  {
    id: 'piano-quiet-library',
    title: 'Quiet Reading Hall',
    subtitle: 'Slow Felt Piano Voicings',
    category: 'piano',
    src: '/audio/piano-quiet-library.wav',
    durationLabel: 'Loop',
    license: 'StudyVerse Original Audio',
  },
  {
    id: 'nature-forest-breeze',
    title: 'Forest Canopy Breeze',
    subtitle: 'Wind & Soft Woodland Chimes',
    category: 'nature',
    src: '/audio/nature-forest-breeze.wav',
    durationLabel: 'Loop',
    license: 'StudyVerse Original Audio',
  },
  {
    id: 'nature-evening-stream',
    title: 'Evening Brook Stream',
    subtitle: 'Flowing Water & Calm Air',
    category: 'nature',
    src: '/audio/nature-evening-stream.wav',
    durationLabel: 'Loop',
    license: 'StudyVerse Original Audio',
  },
  {
    id: 'whitenoise-pure-soft',
    title: 'Soft Studio White Noise',
    subtitle: 'Filtered Distraction Masking',
    category: 'whitenoise',
    src: '/audio/whitenoise-pure-soft.wav',
    durationLabel: 'Loop',
    license: 'StudyVerse Original Audio',
  },
  {
    id: 'whitenoise-brown-focus',
    title: 'Deep Brown Focus Noise',
    subtitle: 'Warm Low-Frequency Calm',
    category: 'whitenoise',
    src: '/audio/whitenoise-brown-focus.wav',
    durationLabel: 'Loop',
    license: 'StudyVerse Original Audio',
  },
  {
    id: 'ambient-orbital-drift',
    title: 'Orbital Focus Drift',
    subtitle: 'Lush Harmonic Synth Pad',
    category: 'ambient',
    src: '/audio/ambient-orbital-drift.wav',
    durationLabel: 'Loop',
    license: 'StudyVerse Original Audio',
  },
  {
    id: 'ambient-midnight-pad',
    title: 'Deep Midnight Resonance',
    subtitle: 'Ultra-Calm Concentration Drone',
    category: 'ambient',
    src: '/audio/ambient-midnight-pad.wav',
    durationLabel: 'Loop',
    license: 'StudyVerse Original Audio',
  },
];
