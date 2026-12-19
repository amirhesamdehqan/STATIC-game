export interface TutorialStepDef {
  index: number;
  title: string;
  body: string[];
  controls: string;
  requiresAction: boolean;
  actionGoal: string;
  allowRetry: boolean;
}

export const TUTORIAL_STEPS: TutorialStepDef[] = [
  {
    index: 0,
    title: 'MOVEMENT',
    body: [
      'Your character is constructed from animated static particles that respond to every step.',
      'Move in four directions with WASD, Arrow keys, or the mobile joystick. The camera follows smoothly once you cross the center dead zone.',
    ],
    controls: 'WASD / Arrows · Mobile Joystick',
    requiresAction: true,
    actionGoal: 'Move around the safe signal clearing',
    allowRetry: false,
  },
  {
    index: 1,
    title: 'STATIC CAMOUFLAGE',
    body: [
      'Stop moving completely until you dissolve into the TV snow and reach HIDDEN · IMMUNE.',
      'Then move again and watch your particle silhouette reappear through the static.',
    ],
    controls: 'Stop still, then move again',
    requiresAction: true,
    actionGoal: 'Stage 1/2: Stop moving until fully hidden',
    allowRetry: true,
  },
  {
    index: 2,
    title: 'ENEMY VISION',
    body: [
      'Enemies only see inside their forward vision cone with clear line of sight. Walls block vision, and their backs are true blind spots.',
      'Walk behind the enemy without being detected, then watch its cone slowly turn toward you.',
    ],
    controls: 'Walk behind the enemy (outside its cone)',
    requiresAction: true,
    actionGoal: 'Stage 1/2: Move safely behind the enemy',
    allowRetry: true,
  },
  {
    index: 3,
    title: 'STEALTH APPROACH',
    body: [
      'Check an enemy’s facing cone, then approach from behind until its white rear outline appears.',
      'Left-click (or tap) the highlighted target to smoothly walk in and execute it. Right-click, manual movement, or the target turning safely cancels the approach.',
    ],
    controls: 'Left-Click target behind · Right-Click Cancel',
    requiresAction: true,
    actionGoal: 'Execute the harmless tutorial target from behind',
    allowRetry: true,
  },
  {
    index: 4,
    title: 'NOISE PULSE',
    body: [
      'Unleash a 250-unit shockwave to eliminate every suspicious, searching, investigating, or chasing enemy inside its radius.',
      'Watch the cooldown bar below after pulsing—you must eliminate at least one tutorial target to pass.',
    ],
    controls: 'SPACE · Mobile Pulse Button',
    requiresAction: true,
    actionGoal: 'Eliminate a tutorial target with Noise Pulse',
    allowRetry: true,
  },
  {
    index: 5,
    title: 'SIGNAL CORES',
    body: [
      'Signal Cores power your main objectives. Your top-left objective tracker displays how many cores you need before the Signal Transmitter unlocks.',
      'Walk close to a core and press E (or tap USE on mobile) to collect it.',
    ],
    controls: 'E / Mobile USE near core',
    requiresAction: true,
    actionGoal: 'Collect the tutorial Signal Core',
    allowRetry: true,
  },
  {
    index: 6,
    title: 'SIGNAL RADAR & UNKNOWN SIGNALS',
    body: [
      'The analog radar (bottom-right) shows direction and signal strength for cores, transmitters, anomalies, and unknown beacons.',
      'Distant signals appear muted at the radar edge. As you approach, visual and audio feedback grows stronger.',
    ],
    controls: 'Follow radar blip · TAB expand',
    requiresAction: true,
    actionGoal: 'Move toward the pulsing Unknown Signal',
    allowRetry: true,
  },
  {
    index: 7,
    title: 'FREQUENCY WORLDS',
    body: [
      'Each region shifts the noise palette, player/enemy particles, AND real gameplay: freezing zones, radar decoys, solar scans, and shifting paths.',
      'Switch frequency below to preview another world’s palette and active enemy behavior.',
    ],
    controls: 'Switch frequency preview below',
    requiresAction: true,
    actionGoal: 'Preview an alternate Frequency World',
    allowRetry: false,
  },
  {
    index: 8,
    title: 'MISSIONS & UPGRADES',
    body: [
      'Complete missions to earn Signal Data and unlock upgrades. Try buying a test upgrade below—this sandbox does not affect your permanent save.',
    ],
    controls: 'Sandbox Upgrade Test',
    requiresAction: false,
    actionGoal: 'Test a sandbox upgrade or continue',
    allowRetry: false,
  },
  {
    index: 9,
    title: 'READY TO EXPLORE',
    body: [
      'Move: WASD / Arrows · Pulse: SPACE · Interact: E · Execute: Left-Click behind · Cancel: Right-Click · Radar: TAB · Pause: ESC.',
    ],
    controls: 'Tutorial complete',
    requiresAction: false,
    actionGoal: '',
    allowRetry: false,
  },
];

export const FINAL_TUTORIAL_QUOTE =
  'YOU ARE NOT INVISIBLE TO THE WORLD.\nYOU ARE INVISIBLE TO WHAT CANNOT SEE YOU.';
