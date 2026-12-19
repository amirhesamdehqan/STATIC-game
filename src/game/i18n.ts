import {
  ActiveMission,
  EnemyType,
  EventType,
  MissionType,
  ObjectiveKind,
  UnknownSignalKind,
  UpgradeLevels,
} from './types';
import { RegionBehavior } from './regions';

export type Language = 'en' | 'fa';

const LANG_STORAGE_KEY = 'static_the_invisible_lang_v1';

export function loadLanguage(): Language {
  try {
    const raw = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (raw === 'fa' || raw === 'en') return raw;
  } catch {
    // ignore storage access issues
  }
  return 'en';
}

export function saveLanguage(lang: Language): void {
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // ignore storage access issues
  }
}

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string): string {
  return input.replace(/\d/g, (d) => PERSIAN_DIGITS[d.charCodeAt(0) - 48]);
}

export function formatNum(val: number | string, lang: Language): string {
  const s = String(val);
  return lang === 'fa' ? toPersianDigits(s) : s;
}

export function formatScoreLocalized(score: number, lang: Language): string {
  const raw = Math.floor(score).toLocaleString(lang === 'fa' ? 'fa-IR' : 'en-US');
  return raw;
}

export function formatTimeLocalized(seconds: number, lang: Language): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  const raw = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return lang === 'fa' ? toPersianDigits(raw) : raw;
}

export const translations = {
  en: {
    // App & brand
    game_title: 'STATIC',
    game_subtitle: 'THE INVISIBLE',
    game_tagline:
      'Move and you emerge from the snow. Stop completely to vanish—and stay outside every hunter’s forward vision cone.',
    endless_survival: 'ENDLESS STATIC SURVIVAL',
    best: 'BEST',
    data: 'DATA',
    new_badge: 'NEW',

    // Main Menu
    new_game: 'NEW GAME',
    continue: 'CONTINUE',
    story: 'STORY',
    first_time_guide: 'FIRST-TIME GUIDE',
    resume_tutorial: 'RESUME TUTORIAL',
    restart_tutorial: 'RESTART TUTORIAL',
    settings: 'SETTINGS',
    region_archive: 'REGION ARCHIVE',
    statistics: 'STATISTICS',
    credits: 'CREDITS',
    upgrades: 'UPGRADES',
    controls_footer:
      'WASD / Arrows Move · Space Pulse · E Interact · Click Execute · Tab Radar · Esc Pause',

    // First-time prompt
    first_signal_detected: 'FIRST SIGNAL DETECTED',
    play_guide_title: 'PLAY THE FIRST-TIME GUIDE?',
    play_guide_body:
      'Learn movement, static camouflage, directional enemy blind spots, stealth execution, Noise Pulse, and Signal Radar inside a safe 10-step arena. You can skip or replay it anytime.',
    start_guide: 'START FIRST-TIME GUIDE',
    skip_enter_menu: 'SKIP & ENTER MENU',

    // Credits
    credits_title: 'CREDITS',
    credits_line_1: 'Created by Amir Hesam Dehghan',
    credits_line_2: 'Made using Google AI Studio',
    credits_tagline: 'Every hidden signal leaves a trace in the static.',
    back: 'BACK',
    back_to_menu: 'BACK TO MAIN MENU',

    // Story Screen
    story_kicker: 'TRANSMISSION OVERVIEW',
    story_title: 'STORY — STATIC: THE INVISIBLE',
    story_howto_title: 'SO, WHAT DO YOU ACTUALLY DO?',
    story_language_note: 'Change language anytime in Settings → Language.',

    // Settings language description
    language_setting_desc: 'Updates all menus, story, tutorial, radar, and HUD immediately.',

    // Region Archive enhanced labels
    discovered_section: 'DISCOVERED REGIONS ({n})',
    undiscovered_section: 'UNDISCOVERED REGIONS ({n})',
    trait_enemy: 'UNIQUE ENEMY',
    trait_hazard: 'HAZARD',
    trait_vision: 'VISION',
    trait_speed: 'SPEED',
    trait_radar: 'RADAR',
    frozen_status: 'SLOWED · FROST',

    // New hazard toasts
    toast_frozen_wave: 'FROST WAVE · MOVEMENT SLOWED',
    toast_illusion_node: 'ILLUSION SIGNAL DISSOLVED',

    // Tutorial sandbox & 2-stage additions
    tut_sandbox_title: 'SANDBOX UPGRADES (NO SAVE IMPACT)',
    tut_sandbox_data: 'SANDBOX DATA',
    tut_hide_then_move: 'Hidden! Now move to reappear',
    tut_blindspot_turn: 'Blind spot verified — watch the enemy turn',
    tut_pulse_closer: 'Move closer to the targets & pulse again',
    tut_sandbox_done: 'Sandbox upgrade tested',
    tut_restart: 'RESTART',
    tut_stage_hide: 'Stage 1/2: Stop moving until hidden',
    tut_stage_move: 'Stage 2/2: Move again to become visible',
    tut_stage_behind: 'Stage 1/2: Walk behind the enemy undetected',
    tut_stage_turn: 'Stage 2/2: Observe its forward vision cone turning',

    // HUD
    current_objective: 'CURRENT OBJECTIVE',
    signal_status: 'SIGNAL STATUS',
    cores: 'CORES',
    scanning_frequency: 'Scanning frequency...',
    transmitter_label: 'TRANSMITTER',
    signal_locked: 'SIGNAL LOCKED',
    unknown_label: 'UNKNOWN',
    reward_label: 'REWARD',
    pts: 'PTS',
    diff: 'DIFF',
    rec: 'REC',
    cleared: 'CLEARED',
    stl: 'STL',
    hidden_immune: 'HIDDEN · IMMUNE',
    fading: 'FADING',
    visible: 'VISIBLE',
    pulse: 'PULSE',
    ready: 'READY',
    stb: 'STB',
    approaching_target: 'APPROACHING TARGET · RIGHT-CLICK CANCEL',
    approaching_short: 'APPROACHING TARGET',
    click_to_execute: 'CLICK TARGET TO EXECUTE',
    collect: 'COLLECT',
    activate: 'ACTIVATE',
    inspect: 'INSPECT',
    need_core: 'NEED {n} CORE',
    need_cores: 'NEED {n} CORES',
    use_btn: 'USE',
    rng: 'RNG',
    tab_close: 'TAB CLOSE',
    tab_detail: 'TAB DETAIL',
    in_sec: 'IN {s}S',
    entering_frequency: 'ENTERING FREQUENCY WORLD',
    new_frequency_archived: 'NEW FREQUENCY ARCHIVED',
    unknown_signal_short: '??? UNKNOWN SIGNAL',
    unknown_dist: '??? {d}m',
    overdrive: 'OVERDRIVE',

    // Canvas labels
    canvas_execute: 'EXECUTE',
    canvas_approaching: 'APPROACHING',
    canvas_collect_core: '[E] COLLECT CORE',
    canvas_activate: '[E] ACTIVATE',
    canvas_inspect: '[E] INSPECT',

    // Toasts / Notifications
    toast_follow_radar: 'FOLLOW THE RADAR TO SIGNAL CORES',
    toast_signal_restored: 'SIGNAL RESTORED · CONTINUING RUN',
    toast_approach_canceled: 'APPROACH CANCELED',
    toast_stealth_locked: 'STEALTH APPROACH LOCKED',
    toast_target_alerted: 'TARGET ALERTED · CANNOT EXECUTE',
    toast_approach_behind: 'APPROACH FROM BEHIND TO EXECUTE',
    toast_target_turned: 'TARGET TURNED · APPROACH CANCELED',
    toast_promoted: 'PROMOTED · {rank}',
    toast_clean_execution: 'CLEAN EXECUTION',
    toast_elite_erased: 'ELITE ERASED +{score}',
    toast_stealth_execution: 'STEALTH EXECUTION +{data} DATA',
    toast_need_cores: 'NEED {n} CORES',
    toast_capacity_full: 'ENERGY CAPACITY FULL · FIND TRANSMITTER',
    toast_cores_ready: 'CORES READY · LOCATE TRANSMITTER',
    toast_transmission_restored: 'TRANSMISSION RESTORED',
    toast_mission_complete: 'MISSION COMPLETE',
    toast_mission_done_data: '{headline} · +{data} DATA',
    toast_elite_eliminated: 'ELITE SIGNAL ELIMINATED',
    toast_pulse_cleared_tut: 'PULSE CLEARED {n} TARGETS',
    toast_pulse_discharged: 'PULSE DISCHARGED',
    toast_signals_destroyed: '{n} SIGNAL(S) DESTROYED +{bonus}',
    toast_signals_scanned: '{n} SIGNAL(S) SCANNED',
    toast_pulse_empty: 'PULSE CLEARED · NO TARGETS IN RANGE',
    toast_static_destabilizing: 'LOCAL STATIC DESTABILIZING',
    toast_signal_trace: 'SIGNAL TRACE DETECTED',
    toast_hunters_drawn: 'HUNTERS DRAWN TO AREA',
    toast_fragment_pickup: 'SIGNAL FRAGMENT · PULSE CHARGED',
    toast_stability_pickup: 'STABILITY SHARD · RESIST 10S',
    toast_cell_pickup: 'STATIC CELL · SHIELD READY',
    toast_interference_rising: 'INTERFERENCE RISING · DIFF {d}',
    toast_new_record: 'NEW PERSONAL RECORD',
    toast_event_incoming: '{label} INCOMING',
    toast_event_survived: '{label} SURVIVED',
    toast_watcher_locked: 'WATCHER LOCKED ON',
    toast_signal_evaded: 'SIGNAL LOST · EVADED +{pts}',
    toast_shield_discharged: 'STATIC CELL DISCHARGED',
    toast_unknown_signal_detected: 'UNKNOWN SIGNAL DETECTED',

    // Pause Menu
    paused: 'PAUSED',
    resume: 'RESUME',
    tutorial: 'TUTORIAL',
    restart_run: 'RESTART RUN',
    main_menu: 'MAIN MENU',

    // Game Over
    signal_lost: 'SIGNAL LOST',
    caught_by: 'CAUGHT BY {enemy}',
    connection_terminated: 'CONNECTION TERMINATED',
    new_record: 'NEW RECORD',
    final_score: 'FINAL SCORE',
    survival_time: 'SURVIVAL TIME',
    rank: 'RANK',
    signal_data_earned: 'SIGNAL DATA EARNED',
    cores_collected: 'CORES COLLECTED',
    transmitters_activated: 'TRANSMITTERS ACTIVATED',
    missions_completed: 'MISSIONS COMPLETED',
    stealth_kills: 'STEALTH KILLS',
    enemies_cleared: 'ENEMIES CLEARED',
    max_difficulty: 'MAX DIFFICULTY',
    distance: 'DISTANCE',
    personal_best: 'PERSONAL BEST',
    try_again: 'TRY AGAIN',
    sound: 'SOUND',

    // Settings
    master_volume: 'MASTER VOLUME',
    sound_effects: 'SOUND EFFECTS',
    static_ambience: 'STATIC AMBIENCE',
    screen_effects: 'SCREEN EFFECTS',
    visual_noise: 'VISUAL NOISE',
    control_sensitivity: 'CONTROL SENSITIVITY',
    mute_all_audio: 'MUTE ALL AUDIO',
    reduced_flashing: 'REDUCED FLASHING MODE',
    language_label: 'LANGUAGE',
    done: 'DONE',

    // Statistics
    current_rank: 'CURRENT RANK',
    signal_data: 'SIGNAL DATA',
    best_score: 'BEST SCORE',
    longest_survival: 'LONGEST SURVIVAL',
    highest_difficulty: 'HIGHEST DIFFICULTY',
    enemies_eliminated: 'ENEMIES ELIMINATED',
    regions_discovered: 'REGIONS DISCOVERED',
    total_distance: 'TOTAL DISTANCE',
    runs_played: 'RUNS PLAYED',
    close: 'CLOSE',
    reset: 'RESET',
    return_btn: 'RETURN',

    // Upgrades
    signal_upgrades: 'SIGNAL UPGRADES',
    maxed: 'MAXED',
    buy: 'BUY · {cost}',

    // Region Archive
    archive_summary: '{worlds} FREQUENCY WORLDS · {signals} UNKNOWN SIGNALS · {logs} LOGS',
    frequency_worlds_tab: 'FREQUENCY WORLDS ({n})',
    transmissions_tab: 'TRANSMISSIONS ({n})',
    undiscovered_frequency: 'UNDISCOVERED FREQUENCY',
    signal_locked_badge: 'SIGNAL LOCKED',
    undiscovered_desc:
      'Travel across the endless static world to tune into and archive this frequency.',
    procedural_section: 'DISCOVERED PROCEDURAL FREQUENCIES ({n})',
    no_lore_yet:
      'No Lost Transmissions decoded yet. Follow Unknown Signals across the static to recover hidden broadcast logs.',
    stat_cores: '{n} cores',
    stat_missions: '{n} missions',
    stat_events: '{n} events',
    stat_elites: '{n} elites',

    // How to play
    how_to_play: 'HOW TO PLAY',
    htp_cores_title: 'SIGNAL CORES & MISSIONS',
    htp_cores_body:
      'Follow your Signal Radar (bottom-right) to locate Signal Cores, Transmitters, Lost Beacons, and Anomalies. Press E near an objective to collect or activate it. Every completed mission spawns a new challenge and awards Signal Data and Rank XP.',
    htp_vision_title: 'DIRECTIONAL ENEMY VISION & BLIND SPOTS',
    htp_vision_body:
      'Every enemy only detects inside its forward field-of-view cone with clear line of sight. Walls block vision, and an enemy’s back is a genuine blind spot—you can safely move behind an unaware hunter unless its cone turns onto you.',
    htp_stealth_title: 'STEALTH EXECUTION (LEFT-CLICK / RIGHT-CLICK CANCEL)',
    htp_stealth_body:
      'Enemies display a white rear outline when you are behind them. Left-click a valid rear target to smoothly approach and disintegrate it for bonus score and Signal Data. Moving manually, right-clicking, or losing line of sight cancels the approach.',
    htp_hidden_title: 'MOVEMENT & HIDDEN IMMUNITY',
    htp_hidden_body:
      'Moving pulls your particle silhouette out of the TV static so hunters can spot you. Stopping completely fades you back into the snow—once fully hidden, enemies lose lock and cannot target, attack, or damage you.',
    htp_pulse_title: 'NOISE PULSE (SPACE · 250U RADIUS)',
    htp_pulse_body:
      'Unleashes a shockwave that disintegrates every eligible active enemy inside its radius. Enemies outside survive. Press TAB to expand the Signal Radar and mission readout.',
    htp_enemies_title: 'ANOMALIES & REGIONS',
    htp_seeker_listener: 'SEEKER & LISTENER',
    htp_seeker_listener_desc: 'Seekers chase moving silhouettes. Listeners react to pulses and disturbances.',
    htp_watcher: 'WATCHER',
    htp_watcher_desc: 'Stationary sweeping cone. Locking on alerts every nearby hunter.',
    htp_phantom_glitch: 'PHANTOM & GLITCH',
    htp_phantom_glitch_desc: 'Phantoms fade through static. Glitches telegraph warps and disrupt stealth.',
    htp_elites: 'ELITES',
    htp_elites_desc: 'Marked with a red diamond crest. Worth extra score, Data, and Rank XP.',
    htp_upgrades_title: 'UPGRADES & RESOURCES',
    htp_upgrades_body:
      'Spend collected Signal Data in Upgrades to improve speed, Pulse cooldown, camouflage, radar range, stealth lock range, core capacity, and stability. Pick up Signal Fragments, Stability Shards, and Static Cells while exploring.',

    // Tutorial UI
    step_of: 'STEP {cur} OF {total}',
    exit: 'EXIT',
    tut_saw_warning:
      'Entered forward cone — notice detection triggered. Try looping behind its back.',
    switch_frequency: 'SWITCH FREQUENCY',
    retry: 'RETRY',
    skip_step: 'SKIP STEP',
    continue_btn: 'CONTINUE',
    enter_signal_world: 'ENTER THE SIGNAL WORLD',
    replay_tutorial: 'REPLAY TUTORIAL',

    // Tutorial dynamic labels
    tut_move_done: 'Movement verified',
    tut_hide_done: 'Static camouflage active',
    tut_blindspot_done: 'Safely inside rear blind spot',
    tut_execute_done: 'Stealth execution complete',
    tut_pulse_done: 'Noise Pulse activated',
    tut_core_done: 'Tutorial Signal Core collected',
    tut_signal_done: 'Unknown Signal located',
    tut_palette_done: 'Tuned to {name}',

    // Misc aria labels
    aria_mute: 'Mute audio',
    aria_unmute: 'Unmute audio',
    aria_pause: 'Pause game',
    aria_help: 'Open Help Guide',
    aria_close: 'Close',
    aria_pulse: 'Trigger Noise Pulse',
    aria_radar: 'Signal Radar',
    aria_expand_radar: 'Expand radar',
    aria_collapse_radar: 'Collapse radar',
    meter_unit: 'm',
    unit_suffix: 'u',
    level_of: 'Level {lvl} of {max}',
    error_context: 'Could not acquire 2D rendering context',
  },

  fa: {
    // App & brand
    game_title: 'استاتیک',
    game_subtitle: 'نامرئی',
    game_tagline:
      'با حرکت کردن از میان برفک آشکار می‌شوی. با توقف کامل ناپدید شو — و خارج از مخروط دید رو‌به‌جلوی شکارچیان بمان.',
    endless_survival: 'بقای بی‌پایان در برفک',
    best: 'رکورد',
    data: 'داده',
    new_badge: 'جدید',

    // Main Menu
    new_game: 'بازی جدید',
    continue: 'ادامه',
    story: 'داستان بازی',
    first_time_guide: 'راهنمای اولیه',
    resume_tutorial: 'ادامه آموزش',
    restart_tutorial: 'شروع دوباره آموزش',
    settings: 'تنظیمات',
    region_archive: 'آرشیو مناطق',
    statistics: 'آمار و رکوردها',
    credits: 'سازندگان',
    upgrades: 'ارتقاها',
    controls_footer:
      'WASD / جهت‌ها: حرکت · Space: پالس · E: تعامل · کلیک: حذف مخفی · Tab: رادار · Esc: توقف',

    // First-time prompt
    first_signal_detected: 'اولین سیگنال شناسایی شد',
    play_guide_title: 'آیا راهنمای اولیه را بازی می‌کنید؟',
    play_guide_body:
      'حرکت، استتار در برفک، نقاط کور دید دشمنان، حذف مخفیانه، پالس نویز و رادار سیگنال را در یک محیط امن ۱۰ مرحله‌ای یاد بگیرید. هر زمان می‌توانید آن را رد یا تکرار کنید.',
    start_guide: 'شروع راهنمای اولیه',
    skip_enter_menu: 'رد شدن و ورود به منو',

    // Credits
    credits_title: 'سازندگان',
    credits_line_1: 'ساخته شده توسط امیر حسام دهقان',
    credits_line_2: 'با استفاده از Google AI Studio',
    credits_tagline: 'هر سیگنال پنهان، ردی در میان برفک باقی می‌گذارد.',
    back: 'بازگشت',
    back_to_menu: 'بازگشت به منوی اصلی',

    // Story Screen
    story_kicker: 'خلاصه داستان و هدف بازی',
    story_title: 'داستان بازی — STATIC: THE INVISIBLE',
    story_howto_title: 'خب، توی بازی باید چیکار کنی؟',
    story_language_note: 'تغییر زبان فقط از بخش تنظیمات ← زبان انجام می‌شود.',

    // Settings language description
    language_setting_desc: 'تمام منوها، داستان، آموزش، رادار و رابط بازی بلافاصله تغییر می‌کنند.',

    // Region Archive enhanced labels
    discovered_section: 'مناطق کشف‌شده ({n})',
    undiscovered_section: 'مناطق کشف‌نشده ({n})',
    trait_enemy: 'دشمن ویژه',
    trait_hazard: 'خطر محیطی',
    trait_vision: 'دید',
    trait_speed: 'سرعت',
    trait_radar: 'رادار',
    frozen_status: 'کُندشده · یخ‌بندان',

    // New hazard toasts
    toast_frozen_wave: 'موج یخ‌بندان · حرکت کُند شد',
    toast_illusion_node: 'سیگنال توهمی محو شد',

    // Tutorial sandbox & 2-stage additions
    tut_sandbox_title: 'ارتقاهای تمرینی (بدون اثر روی ذخیره اصلی)',
    tut_sandbox_data: 'داده تمرینی',
    tut_hide_then_move: 'پنهان شدی! حالا حرکت کن تا دوباره دیده شوی',
    tut_blindspot_turn: 'نقطه کور تأیید شد — چرخش دشمن را ببین',
    tut_pulse_closer: 'به هدف‌ها نزدیک‌تر شو و دوباره پالس بزن',
    tut_sandbox_done: 'ارتقای تمرینی آزمایش شد',
    tut_restart: 'شروع مجدد',
    tut_stage_hide: 'مرحله ۱/۲: بایست تا کاملاً پنهان شوی',
    tut_stage_move: 'مرحله ۲/۲: دوباره حرکت کن تا نمایان شوی',
    tut_stage_behind: 'مرحله ۱/۲: بی‌سروصدا به پشت دشمن برو',
    tut_stage_turn: 'مرحله ۲/۲: چرخش مخروط دید دشمن را ببین',

    // HUD
    current_objective: 'هدف فعلی',
    signal_status: 'وضعیت سیگنال',
    cores: 'هسته‌ها',
    scanning_frequency: 'در حال اسکن فرکانس...',
    transmitter_label: 'فرستنده',
    signal_locked: 'سیگنال قفل شد',
    unknown_label: 'نامشخص',
    reward_label: 'پاداش',
    pts: 'امتیاز',
    diff: 'دشواری',
    rec: 'رکورد',
    cleared: 'پاک‌سازی',
    stl: 'مخفی',
    hidden_immune: 'پنهان · ایمن',
    fading: 'در حال محو شدن',
    visible: 'قابل مشاهده',
    pulse: 'پالس',
    ready: 'آماده',
    stb: 'پایداری',
    approaching_target: 'نزدیک شدن به هدف · کلیک راست برای لغو',
    approaching_short: 'نزدیک شدن به هدف',
    click_to_execute: 'برای حذف مخفی کلیک کنید',
    collect: 'جمع‌آوری',
    activate: 'فعال‌سازی',
    inspect: 'بررسی',
    need_core: 'نیاز به {n} هسته',
    need_cores: 'نیاز به {n} هسته',
    use_btn: 'اجرا',
    rng: 'برد',
    tab_close: 'TAB بستن',
    tab_detail: 'TAB جزئیات',
    in_sec: 'در {s} ثانیه',
    entering_frequency: 'ورود به دنیای فرکانس',
    new_frequency_archived: 'فرکانس جدید آرشیو شد',
    unknown_signal_short: '؟؟؟ سیگنال ناشناخته',
    unknown_dist: '؟؟؟ {d} متر',
    overdrive: 'قدرت مضاعف',

    // Canvas labels
    canvas_execute: 'حذف مخفی',
    canvas_approaching: 'در حال نزدیک شدن',
    canvas_collect_core: '[E] جمع‌آوری هسته',
    canvas_activate: '[E] فعال‌سازی',
    canvas_inspect: '[E] بررسی',

    // Toasts / Notifications
    toast_follow_radar: 'رادار را به سوی هسته‌های سیگنال دنبال کنید',
    toast_signal_restored: 'سیگنال بازیابی شد · ادامه بازی',
    toast_approach_canceled: 'نزدیک شدن لغو شد',
    toast_stealth_locked: 'هدف برای حذف مخفی قفل شد',
    toast_target_alerted: 'هدف هوشیار است · امکان حذف نیست',
    toast_approach_behind: 'برای حذف مخفی از پشت نزدیک شوید',
    toast_target_turned: 'هدف چرخید · نزدیک شدن لغو شد',
    toast_promoted: 'ارتقای رتبه · {rank}',
    toast_clean_execution: 'حذف مخفیانه موفق',
    toast_elite_erased: 'دشمن نخبه نابود شد +{score}',
    toast_stealth_execution: 'حذف مخفیانه +{data} داده',
    toast_need_cores: 'نیاز به {n} هسته دارید',
    toast_capacity_full: 'ظرفیت انرژی پر است · فرستنده را پیدا کنید',
    toast_cores_ready: 'هسته‌ها آماده‌اند · فرستنده را بیابید',
    toast_transmission_restored: 'مخابره بازیابی شد',
    toast_mission_complete: 'مأموریت کامل شد',
    toast_mission_done_data: '{headline} · +{data} داده',
    toast_elite_eliminated: 'سیگنال نخبه نابود شد',
    toast_pulse_cleared_tut: 'پالس {n} هدف را پاک‌سازی کرد',
    toast_pulse_discharged: 'پالس فعال شد',
    toast_signals_destroyed: '{n} سیگنال نابود شد +{bonus}',
    toast_signals_scanned: '{n} سیگنال اسکن شد',
    toast_pulse_empty: 'پالس ارسال شد · هدفی در برد نبود',
    toast_static_destabilizing: 'برفک محیط در حال ناپایداری است',
    toast_signal_trace: 'رد سیگنال شناسایی شد',
    toast_hunters_drawn: 'شکارچیان به منطقه جذب شدند',
    toast_fragment_pickup: 'تکه سیگنال · پالس شارژ شد',
    toast_stability_pickup: 'بلور پایداری · مقاومت ۱۰ ثانیه‌ای',
    toast_cell_pickup: 'سلول استاتیک · سپر آماده است',
    toast_interference_rising: 'تداخل در حال افزایش · دشواری {d}',
    toast_new_record: 'رکورد شخصی جدید',
    toast_event_incoming: '{label} در راه است',
    toast_event_survived: 'از {label} جان سالم به در بردید',
    toast_watcher_locked: 'دیده‌بان قفل کرد',
    toast_signal_evaded: 'سیگنال گم شد · فرار موفق +{pts}',
    toast_shield_discharged: 'سلول استاتیک تخلیه شد',
    toast_unknown_signal_detected: 'سیگنال ناشناخته شناسایی شد',

    // Pause Menu
    paused: 'توقف',
    resume: 'ادامه بازی',
    tutorial: 'آموزش',
    restart_run: 'شروع مجدد',
    main_menu: 'منوی اصلی',

    // Game Over
    signal_lost: 'سیگنال قطع شد',
    caught_by: 'شکار شده توسط {enemy}',
    connection_terminated: 'اتصال قطع گردید',
    new_record: 'رکورد جدید',
    final_score: 'امتیاز نهایی',
    survival_time: 'زمان بقا',
    rank: 'رتبه',
    signal_data_earned: 'داده سیگنال کسب‌شده',
    cores_collected: 'هسته‌های جمع‌آوری‌شده',
    transmitters_activated: 'فرستنده‌های فعال‌شده',
    missions_completed: 'مأموریت‌های کامل‌شده',
    stealth_kills: 'حذف‌های مخفیانه',
    enemies_cleared: 'دشمنان نابودشده',
    max_difficulty: 'بیشترین دشواری',
    distance: 'مسافت',
    personal_best: 'بهترین رکورد',
    try_again: 'تلاش دوباره',
    sound: 'صدا',

    // Settings
    master_volume: 'صدای اصلی',
    sound_effects: 'جلوه‌های صوتی',
    static_ambience: 'صدای محیط برفک',
    screen_effects: 'جلوه‌های تصویری',
    visual_noise: 'شدت برفک تصویر',
    control_sensitivity: 'حساسیت کنترل',
    mute_all_audio: 'قطع کامل صدا',
    reduced_flashing: 'حالت کاهش چشمک‌زدن',
    language_label: 'زبان',
    done: 'تأیید',

    // Statistics
    current_rank: 'رتبه فعلی',
    signal_data: 'داده سیگنال',
    best_score: 'بهترین امتیاز',
    longest_survival: 'طولانی‌ترین بقا',
    highest_difficulty: 'بالاترین دشواری',
    enemies_eliminated: 'دشمنان حذف‌شده',
    regions_discovered: 'مناطق کشف‌شده',
    total_distance: 'مجموع مسافت',
    runs_played: 'تعداد بازی‌ها',
    close: 'بستن',
    reset: 'بازنشانی',
    return_btn: 'بازگشت',

    // Upgrades
    signal_upgrades: 'ارتقاهای سیگنال',
    maxed: 'حداکثر',
    buy: 'خرید · {cost}',

    // Region Archive
    archive_summary: '{worlds} دنیای فرکانس · {signals} سیگنال ناشناخته · {logs} گزارش',
    frequency_worlds_tab: 'دنیاهای فرکانس ({n})',
    transmissions_tab: 'مخابره‌های گمشده ({n})',
    undiscovered_frequency: 'فرکانس کشف‌نشده',
    signal_locked_badge: 'سیگنال قفل است',
    undiscovered_desc:
      'در دنیای بی‌پایان برفک پیش بروید تا با این فرکانس هم‌موج شوید و آن را ثبت کنید.',
    procedural_section: 'فرکانس‌های رویه‌ای کشف‌شده ({n})',
    no_lore_yet:
      'هنوز هیچ مخابره گمشده‌ای رمزگشایی نشده است. سیگنال‌های ناشناخته را دنبال کنید تا گزارش‌های پنهان را بیابید.',
    stat_cores: '{n} هسته',
    stat_missions: '{n} مأموریت',
    stat_events: '{n} رویداد',
    stat_elites: '{n} نخبه',

    // How to play
    how_to_play: 'راهنمای بازی',
    htp_cores_title: 'هسته‌های سیگنال و مأموریت‌ها',
    htp_cores_body:
      'رادار سیگنال را دنبال کنید تا هسته‌ها، فرستنده‌ها، فانوس‌های گمشده و ناهنجاری‌ها را پیدا کنید. نزدیک هدف دکمه E را بزنید تا جمع‌آوری یا فعال شود. هر مأموریت کامل‌شده داده سیگنال و امتیاز رتبه می‌دهد.',
    htp_vision_title: 'دید جهت‌دار دشمن و نقاط کور',
    htp_vision_body:
      'هر دشمن فقط درون مخروط دید رو‌به‌جلوی خود و با خط دید باز متوجه حضور شما می‌شود. دیوارها مانع دید می‌شوند و پشت سر هر دشمن نقطه کور واقعی است — حتی هنگام حرکت می‌توانید پشت سر دشمنان ناآگاه بمانید.',
    htp_stealth_title: 'حذف مخفیانه (کلیک چپ / کلیک راست برای لغو)',
    htp_stealth_body:
      'وقتی پشت سر دشمن باشید خط‌دور سفید دور او روشن می‌شود. روی هدف کلیک چپ کنید تا آرام نزدیک شده و او را نابود کنید. حرکت دستی، کلیک راست یا قطع خط دید عملیات را لغو می‌کند.',
    htp_hidden_title: 'حرکت و ایمنی در حالت پنهان',
    htp_hidden_body:
      'حرکت کردن پیکره ذره‌ای شما را از میان برفک آشکار می‌کند. توقف کامل شما را در برفک محو می‌سازد و پس از پنهان شدن کامل، دشمنان قفل را از دست داده و نمی‌توانند آسیبی برسانند.',
    htp_pulse_title: 'پالس نویز (SPACE · شعاع ۲۵۰ واحد)',
    htp_pulse_body:
      'موجی می‌فرستد که تمام دشمنان مشکوک، جست‌وجوگر یا در حال تعقیب را درون شعاع خود نابود می‌کند. برای بزرگ‌نمایی رادار و جزئیات مأموریت دکمه TAB را بزنید.',
    htp_enemies_title: 'ناهنجاری‌ها و دشمنان',
    htp_seeker_listener: 'جوینده و شنونده',
    htp_seeker_listener_desc: 'جوینده‌ها سایه‌های متحرک را دنبال می‌کنند. شنونده‌ها به پالس و اختلال حساسند.',
    htp_watcher: 'دیده‌بان',
    htp_watcher_desc: 'مخروط چرخان ثابت دارد. با قفل کردن روی شما، همه شکارچیان اطراف را باخبر می‌کند.',
    htp_phantom_glitch: 'شبح و گلیچ',
    htp_phantom_glitch_desc: 'اشباح در برفک محو می‌شوند. گلیچ‌ها جابه‌جا می‌شوند و استتار را مختل می‌کنند.',
    htp_elites: 'نخبه‌ها',
    htp_elites_desc: 'با نشان لوزی قرمز مشخص می‌شوند و امتیاز، داده و تجربه بیشتری می‌دهند.',
    htp_upgrades_title: 'ارتقاها و منابع',
    htp_upgrades_body:
      'داده‌های سیگنال را برای افزایش سرعت، کاهش زمان پالس، استتار سریع‌تر، برد رادار، برد حذف مخفی، ظرفیت هسته و پایداری خرج کنید. در مسیر تکه‌های سیگنال، بلورهای پایداری و سلول‌های استاتیک را بردارید.',

    // Tutorial UI
    step_of: 'مرحله {cur} از {total}',
    exit: 'خروج',
    tut_saw_warning:
      'وارد مخروط دید جلو شدید — شناسایی فعال شد. سعی کنید از پشت دشمن عبور کنید.',
    switch_frequency: 'تغییر فرکانس',
    retry: 'تکرار مرحله',
    skip_step: 'رد کردن مرحله',
    continue_btn: 'ادامه',
    enter_signal_world: 'ورود به دنیای سیگنال',
    replay_tutorial: 'تکرار آموزش',

    // Tutorial dynamic labels
    tut_move_done: 'حرکت تأیید شد',
    tut_hide_done: 'استتار استاتیک فعال است',
    tut_blindspot_done: 'در نقطه کور امن پشت دشمن قرار دارید',
    tut_execute_done: 'حذف مخفیانه انجام شد',
    tut_pulse_done: 'پالس نویز فعال شد',
    tut_core_done: 'هسته سیگنال آموزشی جمع‌آوری شد',
    tut_signal_done: 'سیگنال ناشناخته پیدا شد',
    tut_palette_done: 'هم‌موج شده با {name}',

    // Misc aria labels
    aria_mute: 'قطع صدا',
    aria_unmute: 'وصل صدا',
    aria_pause: 'توقف بازی',
    aria_help: 'باز کردن راهنما',
    aria_close: 'بستن',
    aria_pulse: 'فعال‌سازی پالس نویز',
    aria_radar: 'رادار سیگنال',
    aria_expand_radar: 'بزرگ‌نمایی رادار',
    aria_collapse_radar: 'کوچک‌نمایی رادار',
    meter_unit: 'متر',
    unit_suffix: 'و',
    level_of: 'سطح {lvl} از {max}',
    error_context: 'امکان ایجاد بستر رسم دو‌بعدی وجود ندارد',
  },
} as const;

export type TranslationKey = keyof (typeof translations)['en'];

export function t(
  lang: Language,
  key: TranslationKey,
  vars?: Record<string, string | number>
): string {
  const dict = translations[lang] as Record<string, string>;
  const fallback = translations.en as Record<string, string>;
  let text = dict[key] ?? fallback[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      const rendered = typeof v === 'number' ? formatNum(v, lang) : v;
      text = text.replaceAll(`{${k}}`, rendered);
    }
  }
  return text;
}

export const ENEMY_NAMES: Record<Language, Record<EnemyType, string>> = {
  en: {
    [EnemyType.SEEKER]: 'THE SEEKER',
    [EnemyType.LISTENER]: 'THE LISTENER',
    [EnemyType.WATCHER]: 'THE WATCHER',
    [EnemyType.PHANTOM]: 'THE PHANTOM',
    [EnemyType.GLITCH]: 'THE GLITCH',
  },
  fa: {
    [EnemyType.SEEKER]: 'جوینده',
    [EnemyType.LISTENER]: 'شنونده',
    [EnemyType.WATCHER]: 'دیده‌بان',
    [EnemyType.PHANTOM]: 'شبح',
    [EnemyType.GLITCH]: 'گلیچ',
  },
};

export function getEnemyName(type: EnemyType, lang: Language): string {
  return ENEMY_NAMES[lang][type] ?? ENEMY_NAMES.en[type];
}

const RANK_TITLES_FA = [
  'کاشف سیگنال',
  'کاوشگر استاتیک',
  'شکارچی سیگنال',
  'رهرو شبح',
  'استاد فرکانس',
  'بازمانده استاتیک',
];

const EXTRA_RANKS_FA = [
  'شبح نویز',
  'معمار سیگنال',
  'تنظیم‌کننده خلأ',
  'طیف مخابره',
  'فرمانروای استاتیک',
];

const RANK_TITLES_EN = [
  'SIGNAL DISCOVERER',
  'STATIC EXPLORER',
  'SIGNAL HUNTER',
  'GHOST WALKER',
  'FREQUENCY MASTER',
  'STATIC SURVIVOR',
];

const EXTRA_RANKS_EN = [
  'NOISE PHANTOM',
  'SIGNAL ARCHITECT',
  'VOID TUNER',
  'BROADCAST SPECTER',
  'STATIC SOVEREIGN',
];

export function getLocalizedRankTitle(rankIndex: number, lang: Language): string {
  const idx = Math.max(0, Math.floor(rankIndex));
  if (lang === 'fa') {
    if (idx < RANK_TITLES_FA.length) {
      return `رتبه ${formatNum(idx + 1, lang)} · ${RANK_TITLES_FA[idx]}`;
    }
    const extra = idx - RANK_TITLES_FA.length;
    const label = EXTRA_RANKS_FA[extra % EXTRA_RANKS_FA.length];
    const tier = Math.floor(extra / EXTRA_RANKS_FA.length) + 1;
    return `رتبه ${formatNum(idx + 1, lang)} · ${label} ${formatNum(tier, lang)}`;
  }
  if (idx < RANK_TITLES_EN.length) {
    return `RANK ${idx + 1} · ${RANK_TITLES_EN[idx]}`;
  }
  const extra = idx - RANK_TITLES_EN.length;
  const label = EXTRA_RANKS_EN[extra % EXTRA_RANKS_EN.length];
  const tier = Math.floor(extra / EXTRA_RANKS_EN.length) + 1;
  return `RANK ${idx + 1} · ${label} ${tier}`;
}

export function getLocalizedUpgrade(
  key: keyof UpgradeLevels,
  level: number,
  lang: Language
): { title: string; description: string; effect: string } {
  const fa: Record<keyof UpgradeLevels, { title: string; description: string; effect: string }> = {
    movementControl: {
      title: 'کنترل حرکت',
      description: 'واکنش حرکتی را بهتر کرده و سرعت پایه را کمی افزایش می‌دهد.',
      effect: `+${formatNum(level * 4, lang)}٪ سرعت`,
    },
    signalControl: {
      title: 'کنترل سیگنال',
      description: 'زمان آماده‌سازی پالس نویز را برای پاک‌سازی سریع‌تر کاهش می‌دهد.',
      effect: `${formatNum((15 - level * 1.1).toFixed(1), lang)} ثانیه`,
    },
    staticCamouflage: {
      title: 'استتار استاتیک',
      description: 'محو شدن در برفک پس از توقف را سریع‌تر می‌کند.',
      effect: `+${formatNum(level * 16, lang)}٪ سرعت محو`,
    },
    signalRadar: {
      title: 'رادار سیگنال',
      description: 'برد گیرنده را برای یافتن اهداف دورتر گسترش می‌دهد.',
      effect: `برد ${formatNum(Math.round(780 + level * 210), lang)}`,
    },
    stealthMastery: {
      title: 'مهارت مخفی‌کاری',
      description: 'زاویه و فاصله قفل کردن برای حذف مخفیانه از پشت را بیشتر می‌کند.',
      effect: `برد قفل ${formatNum(195 + level * 22, lang)}`,
    },
    energyCapacity: {
      title: 'ظرفیت انرژی',
      description: 'تعداد هسته‌های سیگنال قابل حمل هم‌زمان را افزایش می‌دهد.',
      effect: `حداکثر ${formatNum(3 + level, lang)} هسته`,
    },
    particleStability: {
      title: 'پایداری ذرات',
      description: 'اختلال دید در میدان‌های اعوجاج و گلیچ را کاهش می‌دهد.',
      effect: `-${formatNum(level * 15, lang)}٪ اختلال`,
    },
  };

  const en: Record<keyof UpgradeLevels, { title: string; description: string; effect: string }> = {
    movementControl: {
      title: 'MOVEMENT CONTROL',
      description: 'Improves responsiveness and slightly raises base movement speed.',
      effect: `+${level * 4}% speed`,
    },
    signalControl: {
      title: 'SIGNAL CONTROL',
      description: 'Reduces Noise Pulse cooldown for faster area clears.',
      effect: `${(15 - level * 1.1).toFixed(1)}s cooldown`,
    },
    staticCamouflage: {
      title: 'STATIC CAMOUFLAGE',
      description: 'Faster fade into the TV snow when you stop moving.',
      effect: `+${level * 16}% fade speed`,
    },
    signalRadar: {
      title: 'SIGNAL RADAR',
      description: 'Expands analog receiver range for distant objectives.',
      effect: `${Math.round(780 + level * 210)}u range`,
    },
    stealthMastery: {
      title: 'STEALTH MASTERY',
      description: 'Widens rear execution angle and approach interaction range.',
      effect: `${195 + level * 22}u lock range`,
    },
    energyCapacity: {
      title: 'ENERGY CAPACITY',
      description: 'Increases the number of Signal Cores you can carry at once.',
      effect: `${3 + level} max cores`,
    },
    particleStability: {
      title: 'PARTICLE STABILITY',
      description: 'Reduces visibility scrambling inside distortion and glitch fields.',
      effect: `-${level * 15}% disruption`,
    },
  };

  return lang === 'fa' ? fa[key] : en[key];
}

export function getLocalizedEventLabel(type: EventType, lang: Language): string {
  const map: Record<Language, Record<EventType, string>> = {
    en: {
      [EventType.STATIC_STORM]: 'STATIC STORM',
      [EventType.SIGNAL_BLACKOUT]: 'SIGNAL BLACKOUT',
      [EventType.FALSE_SIGNAL]: 'FALSE SIGNAL',
      [EventType.SILENCE_WINDOW]: 'SILENCE WINDOW',
      [EventType.DISTORTION_ZONE]: 'DISTORTION SURGE',
      [EventType.PHANTOM_WAVE]: 'PHANTOM WAVE',
    },
    fa: {
      [EventType.STATIC_STORM]: 'طوفان برفک',
      [EventType.SIGNAL_BLACKOUT]: 'خاموشی سیگنال',
      [EventType.FALSE_SIGNAL]: 'سیگنال جعلی',
      [EventType.SILENCE_WINDOW]: 'پنجره سکوت',
      [EventType.DISTORTION_ZONE]: 'موج اعوجاج',
      [EventType.PHANTOM_WAVE]: 'هجوم اشباح',
    },
  };
  return map[lang][type] ?? map.en[type];
}

export function getLocalizedObjectiveLabel(kind: ObjectiveKind, lang: Language): string {
  const map: Record<Language, Record<ObjectiveKind, string>> = {
    en: {
      [ObjectiveKind.SIGNAL_CORE]: 'SIGNAL CORE',
      [ObjectiveKind.TRANSMITTER]: 'SIGNAL TRANSMITTER',
      [ObjectiveKind.LOST_BEACON]: 'LOST SIGNAL',
      [ObjectiveKind.ANOMALY]: 'SIGNAL ANOMALY',
      [ObjectiveKind.MISSION_FRAGMENT]: 'STABILIZATION NODE',
    },
    fa: {
      [ObjectiveKind.SIGNAL_CORE]: 'هسته سیگنال',
      [ObjectiveKind.TRANSMITTER]: 'فرستنده سیگنال',
      [ObjectiveKind.LOST_BEACON]: 'سیگنال گمشده',
      [ObjectiveKind.ANOMALY]: 'ناهنجاری سیگنال',
      [ObjectiveKind.MISSION_FRAGMENT]: 'گره پایدارساز',
    },
  };
  return map[lang][kind];
}

const CORE_WORLD_FA: Record<
  string,
  {
    name: string;
    description: string;
    quote: string;
    difficultyLabel: string;
    specialEventLabel: string;
    missionPrefix: string;
  }
> = {
  dead_frequency: {
    name: 'فرکانس مرده',
    description: 'پخش دیجیتال متروکه در میان برفک نقره‌ای و تک‌رنگ.',
    quote: 'هر کانال متروکه هنوز آخرین شنونده‌اش را به یاد دارد.',
    difficultyLabel: 'مبتدی',
    specialEventLabel: 'سیگنال‌های ضعیف پراکنده',
    missionPrefix: 'استاتیک',
  },
  frozen_signal: {
    name: 'سیگنال یخ‌زده',
    description: 'سرمه‌ای عمیق و فیروزه‌ای سرد که پژواک‌ها در آن سریع قفل می‌شوند.',
    quote: 'مخابره در میدانی بی‌پایان از فرکانس‌های منجمد در حال محو شدن است.',
    difficultyLabel: 'متوسط',
    specialEventLabel: 'طوفان سیگنال یخ‌زده',
    missionPrefix: 'یخ‌زده',
  },
  corrupted_frequency: {
    name: 'فرکانس مخدوش',
    description: 'تداخل بنفش و ارغوانی ناپایدار که پژواک‌های فریبنده می‌سازد.',
    quote: 'هر فانوس روی رادارت نمی‌خواهد پیدا شود.',
    difficultyLabel: 'خطرناک',
    specialEventLabel: 'موج سیگنال جعلی',
    missionPrefix: 'مخدوش',
  },
  solar_distortion: {
    name: 'اعوجاج خورشیدی',
    description: 'موج‌های کهربایی و طلایی سوزان که ذخایر ارزشمند را احاطه کرده‌اند.',
    quote: 'سیگنال بیش‌ازحد روشن‌تر از تاریکی می‌سوزد.',
    difficultyLabel: 'بسیار خطرناک',
    specialEventLabel: 'تداخل خورشیدی',
    missionPrefix: 'خورشیدی',
  },
  lost_dimension: {
    name: 'بُعد گمشده',
    description: 'خلأ دیجیتال زمردی با پژواک‌های بعدی و ناهنجاری‌های نادر.',
    quote: 'میان دو کانال مرده مکانی نهفته که نباید وجود داشته باشد.',
    difficultyLabel: 'فوق‌العاده',
    specialEventLabel: 'پژواک بُعدی',
    missionPrefix: 'بُعدی',
  },
};

const PROC_PREFIX_FA: Record<string, string> = {
  ABYSSAL: 'ژرف',
  COBALT: 'کبالتی',
  CRIMSON: 'سرخ‌فام',
  SPECTRAL: 'طیفی',
  ASTRAL: 'اختری',
  HOLLOW: 'تهی',
  OXIDE: 'زنگ‌زده',
  PRISM: 'منشوری',
  ECLIPSE: 'خسوفی',
  PHANTOM: 'شبحی',
  SAPPHIRE: 'یاقوتی',
  EMBER: 'اخگری',
  SUBZERO: 'یخ‌بندان',
  OBSIDIAN: 'ابسیدین',
  GHOST: 'شبح‌وار',
  FRACTAL: 'فراکتالی',
  INDIGO: 'نیلی',
  VELVET: 'مخملی',
};

const PROC_SUFFIX_FA: Record<string, string> = {
  ECHO: 'پژواک',
  DRIFT: 'رانش',
  BAND: 'باند',
  STATIC: 'برفک',
  HORIZON: 'افق',
  PULSE: 'پالس',
  VOID: 'خلأ',
  CHANNEL: 'کانال',
  RELIC: 'اثر',
  SIGNAL: 'سیگنال',
  FIELD: 'میدان',
  SPECTRUM: 'طیف',
  SHARD: 'تکه',
  MATRIX: 'ماتریس',
};

const DIFF_LABEL_FA: Record<string, string> = {
  BEGINNER: 'مبتدی',
  MODERATE: 'متوسط',
  HAZARDOUS: 'خطرناک',
  DANGEROUS: 'بسیار خطرناک',
  EXTREME: 'فوق‌العاده',
  ABYSSAL: 'مهلک',
  UNKNOWN: 'ناشناخته',
};

const PROC_EVENT_FA: Record<string, string> = {
  'Harmonic Surge': 'موج هارمونیک',
  'Spectrum Tear': 'شکاف طیف',
  'Phase Collapse': 'فروپاشی فاز',
  'Echo Cascade': 'آبشار پژواک',
  'Carrier Wave Rift': 'شکاف موج حامل',
  'Phantom Interference': 'تداخل شبحی',
  'Static Drift': 'رانش استاتیک',
};

const PROC_QUOTES_FA: Record<string, string> = {
  'A frequency no receiver was ever built to decode.':
    'فرکانسی که هیچ گیرنده‌ای برای رمزگشایی آن ساخته نشد.',
  'Old static never vanishes—it only changes color.':
    'برفک قدیمی هرگز ناپدید نمی‌شود؛ فقط رنگش عوض می‌شود.',
  'Something out here broadcasts our footsteps back to us.':
    'چیزی در این بیرون صدای قدم‌های ما را دوباره پخش می‌کند.',
  'Tune carefully; even silence has layers on this band.':
    'با دقت تنظیم کن؛ حتی سکوت هم روی این باند لایه‌هایی دارد.',
  'Every new spectrum hides another fragment of the source.':
    'هر طیف تازه تکه‌ای دیگر از سرچشمه را پنهان می‌کند.',
};

export function translateDifficultyLabel(label: string, lang: Language): string {
  if (lang === 'en') return label;
  return DIFF_LABEL_FA[label] ?? label;
}

export function translateRegionName(id: string, fallbackName: string, lang: Language): string {
  if (lang === 'en') return fallbackName;
  if (CORE_WORLD_FA[id]) return CORE_WORLD_FA[id].name;
  const parts = fallbackName.split(' ');
  if (parts.length === 2) {
    const p = PROC_PREFIX_FA[parts[0].toUpperCase()];
    const s = PROC_SUFFIX_FA[parts[1].toUpperCase()];
    if (p && s) return `${s} ${p}`;
  }
  return fallbackName;
}

export function translateRegionDescription(
  id: string,
  fallbackDesc: string,
  specialEventLabel: string,
  lang: Language
): string {
  if (lang === 'en') return fallbackDesc;
  if (CORE_WORLD_FA[id]) return CORE_WORLD_FA[id].description;
  const ev = PROC_EVENT_FA[specialEventLabel] ?? specialEventLabel;
  return `ناحیه فرکانسی ناشناخته با ناهنجاری فعال: ${ev}.`;
}

export function translateRegionQuote(id: string, fallbackQuote: string, lang: Language): string {
  if (lang === 'en') return fallbackQuote;
  if (CORE_WORLD_FA[id]) return CORE_WORLD_FA[id].quote;
  return PROC_QUOTES_FA[fallbackQuote] ?? fallbackQuote;
}

export function translateSpecialEvent(id: string, fallback: string, lang: Language): string {
  if (lang === 'en') return fallback;
  if (CORE_WORLD_FA[id]) return CORE_WORLD_FA[id].specialEventLabel;
  return PROC_EVENT_FA[fallback] ?? fallback;
}

export function getMissionDisplay(
  mission: ActiveMission,
  lang: Language
): { title: string; subtitle: string } {
  if (lang === 'en') {
    return { title: mission.title, subtitle: mission.subtitle };
  }
  if (mission.phase === 'deliver') {
    return {
      title: 'یافتن فرستنده',
      subtitle: 'هسته‌های جمع‌آوری‌شده را برای بازیابی مخابره برسانید',
    };
  }
  switch (mission.type) {
    case MissionType.SIGNAL_RECOVERY:
      return {
        title: `یافتن ${formatNum(mission.target, lang)} هسته سیگنال`,
        subtitle: 'هسته‌ها را جمع‌آوری کرده سپس فرستنده را فعال کنید',
      };
    case MissionType.TRANSMITTER_ACTIVATION:
      return {
        title: 'بازیابی فرستنده',
        subtitle: '۱ هسته راه‌انداز را به برج برسانید',
      };
    case MissionType.LOST_SIGNAL:
      return {
        title: 'ردیابی سیگنال گمشده',
        subtitle: 'پژواک ضعیف رادار را دنبال کنید',
      };
    case MissionType.DANGEROUS_TERRITORY:
      return {
        title: 'نفوذ به منطقه خطرناک',
        subtitle: 'هسته انرژی تحت حفاظت را به دست آورید',
      };
    case MissionType.SIGNAL_STABILIZATION:
      return {
        title: `پایدارسازی ${formatNum(mission.target, lang)} گره`,
        subtitle: 'پخش‌های پراکنده استاتیک را همگام کنید',
      };
    case MissionType.ANOMALY_INVESTIGATION:
      return {
        title: 'بررسی ناهنجاری',
        subtitle: 'شکاف ناپایدار مخابره را آرام کنید',
      };
    case MissionType.ELITE_HUNT:
      return {
        title: 'حذف سیگنال نخبه',
        subtitle: 'شکارچی نشان‌دار را مخفیانه یا با پالس نابود کنید',
      };
  }
}

export function getLocalizedBehaviorDesc(behavior: RegionBehavior, lang: Language): string {
  if (lang === 'en') {
    const m: Record<RegionBehavior, string> = {
      baseline: 'Steady patrols drifting through the frequency.',
      fast_investigate: 'Hunters investigate disturbances aggressively.',
      decoy_maker: 'Signal echoes generate misleading radar blips.',
      resource_guard: 'Dense enemy groups guard rare caches.',
      erratic_patrol: 'Unpredictable weaving patrols roam this band.',
    };
    return m[behavior];
  }
  const m: Record<RegionBehavior, string> = {
    baseline: 'گشت‌های آرام در این فرکانس حرکت می‌کنند.',
    fast_investigate: 'شکارچیان اختلالات را با سرعت بررسی می‌کنند.',
    decoy_maker: 'پژواک‌های سیگنال امواج فریبنده تولید می‌کنند.',
    resource_guard: 'گروه‌های پرتعداد از ذخایر نادر محافظت می‌کنند.',
    erratic_patrol: 'گشت‌های غیرقابل‌پیش‌بینی در این باند می‌چرخند.',
  };
  return m[behavior];
}

const LORE_FA_MAP: Record<string, string> = {
  'LOG 01 — The signal was never lost. It simply shifted out of human hearing.':
    'گزارش ۰۱ — سیگنال هرگز گم نشد؛ فقط از محدوده شنوایی انسان خارج شد.',
  'LOG 02 — Every moving silhouette leaves a warm wake across the dead channel.':
    'گزارش ۰۲ — هر سایه متحرک ردی گرم بر روی کانال مرده بر جا می‌گذارد.',
  'LOG 03 — Early listeners swore the snow moved before the cameras were turned on.':
    'گزارش ۰۳ — اولین شنوندگان قسم می‌خوردند که برفک حتی پیش از روشن شدن دوربین‌ها حرکت می‌کرد.',
  'LOG 04 — When we tuned past channel zero, the colors started whispering back.':
    'گزارش ۰۴ — وقتی از کانال صفر فراتر رفتیم، رنگ‌ها شروع به نجوا کردند.',
  'LOG 05 — The Seekers are not hunting us. They are erasing interference.':
    'گزارش ۰۵ — جوینده‌ها ما را شکار نمی‌کنند؛ آن‌ها در حال پاک کردن تداخل‌اند.',
  'LOG 06 — A beacon built at the edge of two frequencies can fold time into echo.':
    'گزارش ۰۶ — فانوسی که بر مرز دو فرکانس ساخته شود می‌تواند زمان را به پژواک تا کند.',
  'LOG 07 — If your radar detects a pulse with no tower attached, hold your breath.':
    'گزارش ۰۷ — اگر رادارت پالسی بدون فرستنده تشخیص داد، نفست را حبس کن.',
  'LOG 08 — One listener vanished into the emerald band and still sends coordinates.':
    'گزارش ۰۸ — یک شنونده در باند زمردی ناپدید شد و هنوز مختصات می‌فرستد.',
  'LOG 09 — Stillness does not hide you. It reminds the world you were never there.':
    'گزارش ۰۹ — سکون تو را پنهان نمی‌کند؛ به دنیا یادآوری می‌کند که هرگز آنجا نبودی.',
  'LOG 10 — The broadcast keeps climbing higher frequencies because something answers it.':
    'گزارش ۱۰ — پخش پیوسته به فرکانس‌های بالاتر می‌رود چون چیزی به آن پاسخ می‌دهد.',
};

export function translateLoreFragment(text: string, lang: Language): string {
  if (lang === 'en') return text;
  return LORE_FA_MAP[text] ?? text;
}

export function getLocalizedDiscoveryMeta(
  kind: UnknownSignalKind,
  lang: Language,
  extra?: { loreText?: string; regionName?: string }
): { kicker: string; title: string; subtitle: string } {
  if (lang === 'fa') {
    switch (kind) {
      case UnknownSignalKind.RARE_ENERGY_CORE:
        return {
          kicker: 'سیگنال ناشناخته کشف شد',
          title: 'هسته انرژی نادر',
          subtitle: '+۶۵ داده سیگنال · موج انرژی پایدار شد',
        };
      case UnknownSignalKind.HIDDEN_REGION:
        return {
          kicker: 'فرکانس پنهان شناسایی شد',
          title: extra?.regionName ?? 'منطقه پنهان باز شد',
          subtitle: 'طیف استاتیک مخفی به آرشیو مناطق افزوده شد',
        };
      case UnknownSignalKind.ELITE_ENEMY:
        return {
          kicker: 'هشدار سیگنال',
          title: 'سیگنال نخبه ظاهر شد',
          subtitle: 'یک شکارچی باارزش در نزدیکی شما پدیدار شد',
        };
      case UnknownSignalKind.LOST_TRANSMISSION:
        return {
          kicker: 'مخابره گمشده رمزگشایی شد',
          title: 'گزارش آرشیو ذخیره شد',
          subtitle: extra?.loreText ? translateLoreFragment(extra.loreText, 'fa') : 'تکه مخابره ثبت شد',
        };
      case UnknownSignalKind.NEW_ABILITY:
        return {
          kicker: 'فرکانس آزمایشی',
          title: 'قدرت مضاعف سیگنال',
          subtitle: '۱۴ ثانیه: سرعت بیشتر · شارژ ۲ برابری پالس · سپر',
        };
      case UnknownSignalKind.ABANDONED_TRANSMITTER:
        return {
          kicker: 'سیگنال کشف شد',
          title: 'فرستنده متروکه',
          subtitle: 'برج خاموش متصل شد · +۵۰ داده سیگنال',
        };
      case UnknownSignalKind.STATIC_ANOMALY:
        return {
          kicker: 'شکاف اعوجاج',
          title: 'ناهنجاری استاتیک',
          subtitle: 'میدان محلی ناپایدار · +۴۰ داده سیگنال',
        };
      case UnknownSignalKind.SECRET_CACHE:
        return {
          kicker: 'ذخیره مخفی پیدا شد',
          title: 'مخزن تدارکات پنهان',
          subtitle: 'پایداری بازیابی شد · شارژ سپر · +۴۵ داده',
        };
    }
  }
  switch (kind) {
    case UnknownSignalKind.RARE_ENERGY_CORE:
      return {
        kicker: 'UNKNOWN SIGNAL DISCOVERED',
        title: 'RARE ENERGY CORE',
        subtitle: '+65 Signal Data · Energy surge stabilized',
      };
    case UnknownSignalKind.HIDDEN_REGION:
      return {
        kicker: 'HIDDEN FREQUENCY DETECTED',
        title: extra?.regionName ?? 'HIDDEN REGION UNLOCKED',
        subtitle: 'Secret static spectrum added to Region Archive',
      };
    case UnknownSignalKind.ELITE_ENEMY:
      return {
        kicker: 'SIGNAL WARNING',
        title: 'ELITE SIGNAL DETECTED',
        subtitle: 'High-value hunter materialized nearby',
      };
    case UnknownSignalKind.LOST_TRANSMISSION:
      return {
        kicker: 'LOST TRANSMISSION DECODED',
        title: 'ARCHIVE FRAGMENT SAVED',
        subtitle: extra?.loreText ?? 'Broadcast fragment archived',
      };
    case UnknownSignalKind.NEW_ABILITY:
      return {
        kicker: 'EXPERIMENTAL FREQUENCY',
        title: 'SIGNAL OVERDRIVE',
        subtitle: '14s: +Speed · 2x Pulse Recharge · Shield Charge',
      };
    case UnknownSignalKind.ABANDONED_TRANSMITTER:
      return {
        kicker: 'SIGNAL DISCOVERED',
        title: 'ABANDONED TRANSMITTER',
        subtitle: 'Dormant tower linked · +50 Signal Data',
      };
    case UnknownSignalKind.STATIC_ANOMALY:
      return {
        kicker: 'DISTORTION RIFT',
        title: 'STATIC ANOMALY',
        subtitle: 'Local field unstable · +40 Signal Data bonus',
      };
    case UnknownSignalKind.SECRET_CACHE:
      return {
        kicker: 'HIDDEN CACHE FOUND',
        title: 'SECRET SUPPLY CACHE',
        subtitle: 'Stability restored · Shield charge · +45 Data',
      };
  }
}

export interface LocalizedTutorialStep {
  title: string;
  body: string[];
  controls: string;
  actionGoal: string;
}

const TUTORIAL_STEPS_FA: LocalizedTutorialStep[] = [
  {
    title: 'حرکت',
    body: [
      'شخصیت شما از ذرات متحرک استاتیک ساخته شده که به هر قدم واکنش نشان می‌دهند.',
      'با کلیدهای WASD، جهت‌ها یا جوی‌استیک لمسی در چهار جهت حرکت کنید. پس از عبور از ناحیه مرکزی، دوربین نرم شما را دنبال می‌کند.',
    ],
    controls: 'WASD / جهت‌ها · جوی‌استیک موبایل',
    actionGoal: 'در محوطه امن سیگنال کمی حرکت کنید',
  },
  {
    title: 'استتار استاتیک',
    body: [
      'کاملاً متوقف شوید تا در برفک محو شده و به وضعیت «پنهان · ایمن» برسید.',
      'سپس دوباره حرکت کنید و ظاهر شدن دوباره ذرات شخصیتتان را ببینید.',
    ],
    controls: 'ابتدا بایستید، سپس حرکت کنید',
    actionGoal: 'مرحله ۱/۲: بایستید تا کاملاً پنهان شوید',
  },
  {
    title: 'دید دشمنان',
    body: [
      'هر دشمن فقط درون مخروط دید رو‌به‌جلوی خود و با خط دید باز می‌بیند. دیوارها مانع دید می‌شوند و پشت سر دشمن نقطه کور واقعی است.',
      'بی‌سروصدا به پشت دشمن بروید و سپس چرخش مخروط دید او را به سمت خودتان مشاهده کنید.',
    ],
    controls: 'از پشت دشمن عبور کنید (خارج از مخروط)',
    actionGoal: 'مرحله ۱/۲: با امنیت پشت دشمن بروید',
  },
  {
    title: 'حذف مخفیانه',
    body: [
      'به مخروط دید دشمن نگاه کنید و از پشت نزدیک شوید تا خط‌دور سفید دور او ظاهر شود.',
      'روی هدف علامت‌گذاری‌شده کلیک چپ کنید (یا ضربه بزنید) تا نرم نزدیک شده و او را حذف کنید. کلیک راست، حرکت دستی یا چرخیدن هدف عملیات را لغو می‌کند.',
    ],
    controls: 'کلیک چپ روی هدف از پشت · کلیک راست برای لغو',
    actionGoal: 'هدف تمرینی بی‌خطر را از پشت حذف کنید',
  },
  {
    title: 'پالس نویز',
    body: [
      'یک موج شوک با شعاع ۲۵۰ واحد بفرستید تا دشمنان مشکوک، جست‌وجوگر یا در حال تعقیب داخل محدوده نابود شوند.',
      'برای عبور از این مرحله باید دست‌کم یک هدف تمرینی را با پالس نویز حذف کنید.',
    ],
    controls: 'SPACE · دکمه پالس موبایل',
    actionGoal: 'یک هدف تمرینی را با پالس نویز حذف کنید',
  },
  {
    title: 'هسته‌های سیگنال',
    body: [
      'هسته‌های سیگنال اهداف اصلی شما را فعال می‌کنند. پنل بالا-چپ نشان می‌دهد پیش از باز شدن فرستنده چند هسته نیاز است.',
      'به یک هسته نزدیک شوید و کلید E (یا دکمه اجرا در موبایل) را بزنید تا آن را بردارید.',
    ],
    controls: 'E / دکمه اجرا نزدیک هسته',
    actionGoal: 'هسته سیگنال آموزشی را جمع‌آوری کنید',
  },
  {
    title: 'رادار و سیگنال‌های ناشناخته',
    body: [
      'رادار آنالوگ جهت و قدرت سیگنال هسته‌ها، فرستنده‌ها، ناهنجاری‌ها و سیگنال‌های ناشناخته را نمایش می‌دهد.',
      'سیگنال‌های دور با نور ملایم روی لبه رادار دیده می‌شوند و با نزدیک شدن، بازخورد تصویری و صوتی قوی‌تر می‌شود.',
    ],
    controls: 'نقطه رادار را دنبال کنید · TAB بزرگ‌نمایی',
    actionGoal: 'به سمت سیگنال ناشناخته تپنده بروید',
  },
  {
    title: 'دنیاهای فرکانس',
    body: [
      'هر منطقه علاوه بر تغییر رنگ برفک و ذرات، گیم‌پلی را هم تغییر می‌دهد: مناطق یخ‌بندان، سیگنال‌های فریبنده، اسکن خورشیدی و مسیرهای متغیر.',
      'فرکانس را تغییر دهید تا ظاهر و رفتار منطقه جدید را ببینید.',
    ],
    controls: 'پیش‌نمایش فرکانس پایین را تغییر دهید',
    actionGoal: 'یک دنیای فرکانس دیگر را امتحان کنید',
  },
  {
    title: 'مأموریت‌ها و ارتقاها',
    body: [
      'کامل کردن مأموریت‌ها به شما داده سیگنال می‌دهد. یکی از ارتقاهای تمرینی زیر را امتحان کنید — هیچ اثری روی ذخیره اصلی شما ندارد.',
    ],
    controls: 'آزمایش ارتقای تمرینی',
    actionGoal: 'یک ارتقای تمرینی را امتحان کنید یا ادامه دهید',
  },
  {
    title: 'آماده کاوش هستید',
    body: [
      'حرکت: WASD / جهت‌ها · پالس: SPACE · تعامل: E · حذف مخفی: کلیک چپ از پشت · لغو: کلیک راست · رادار: TAB · توقف: ESC.',
    ],
    controls: 'آموزش تکمیل شد',
    actionGoal: '',
  },
];

export const FINAL_TUTORIAL_QUOTE_LOC: Record<Language, string> = {
  en: 'YOU ARE NOT INVISIBLE TO THE WORLD.\nYOU ARE INVISIBLE TO WHAT CANNOT SEE YOU.',
  fa: 'تو از چشم دنیا نامرئی نیستی.\nتو فقط از چشم آنچه نمی‌تواند تو را ببیند نامرئی هستی.',
};

export function getLocalizedTutorialStep(
  index: number,
  lang: Language,
  enFallback: LocalizedTutorialStep
): LocalizedTutorialStep {
  if (lang === 'fa') {
    return TUTORIAL_STEPS_FA[index] ?? enFallback;
  }
  return enFallback;
}

// ---------- STORY SCREEN (EXACT REQUIRED PERSIAN TEXT + NATURAL ENGLISH) ----------

export const STORY_PARAGRAPHS: Record<Language, string[]> = {
  fa: [
    '«یه روز همه‌چیز عادی بود، تا اینکه سیگنال‌های دنیا شروع کردن به قطع و وصل شدن.',
    'اولش فقط تصویر تلویزیون‌ها خراب شد، ولی کم‌کم همه‌چیز تغییر کرد. شهرها، جاده‌ها و حتی آسمون انگار از یه نویز بی‌پایان ساخته شدن.',
    'تو توی این دنیای عجیب گیر افتادی؛ جایی که موجودات ناشناخته با استفاده از سیگنال‌ها حرکت می‌کنن و دنبال هر چیزی می‌گردن که بتونن ببینن.',
    'اما تو یه قابلیت خاص داری: وقتی حرکت نمی‌کنی، می‌تونی خودت رو با نویز محیط یکی کنی و از دید دشمن‌ها پنهان بشی.',
    'حالا باید توی این دنیای بی‌انتها بگردی، هسته‌های سیگنال رو پیدا کنی، فرستنده‌های خاموش رو دوباره روشن کنی و راه ورود به فرکانس‌های جدید رو کشف کنی.',
    'البته حواست باشه؛ هر منطقه قوانین خودش رو داره. بعضی دشمن‌ها از فاصله دور دنبالت می‌کنن، بعضی‌ها به صدا حساسن و بعضی‌ها حتی می‌تونن سیگنال‌های تقلبی درست کنن.',
    'با جمع‌آوری Signal Data می‌تونی توانایی‌هات رو ارتقا بدی و برای خطرهای بعدی آماده‌تر بشی.',
    'هیچ مقصد نهایی‌ای وجود نداره. هر فرکانسی که کشف می‌کنی، ممکنه تو رو به دنیای عجیب‌تری برسونه.',
    'پس حرکت کن، مخفی شو، سیگنال‌ها رو پیدا کن و سعی کن بفهمی واقعاً چه اتفاقی برای این دنیا افتاده...»',
  ],
  en: [
    'One day everything was completely normal—until the world’s signals started cutting in and out.',
    'At first it was just television screens turning to snow. Then slowly, everything changed. Cities, roads, and even the sky began to look like they were built out of endless static.',
    'Now you are trapped inside this strange broadcast world, where unknown entities travel along signals and hunt anything they can actually see.',
    'But you have one rare ability: the moment you stop moving, you blend straight into the surrounding noise and vanish from enemy sight.',
    'Explore this endless world, recover Signal Cores, power up silent transmitters, and uncover pathways into new frequencies.',
    'Just stay alert—every region plays by its own rules. Some hunters track from afar, some react to sound, and some even broadcast fake signals to throw you off.',
    'As you collect Signal Data, you can upgrade your abilities and prepare yourself for tougher frequencies ahead.',
    'There is no final destination. Every new frequency you discover may lead to an even stranger world.',
    'So move, hide, follow the signals, and try to uncover what really happened to this world...',
  ],
};

export const STORY_HOWTO_STEPS: Record<Language, string[]> = {
  fa: [
    'توی محیط حرکت کن و مناطق جدید رو کشف کن.',
    'وقتی دشمن پشتش به توئه، از پشتش رد شو.',
    'وقتی لازم شد ثابت بمون تا با نویز محیط مخفی بشی.',
    'هسته‌های سیگنال رو جمع کن.',
    'فرستنده‌ها رو پیدا کن و فعالشون کن.',
    'از Noise Pulse برای حذف دشمن‌های واجد شرایط داخل محدوده استفاده کن.',
    'از رادار برای پیدا کردن سیگنال‌های ناشناخته کمک بگیر.',
    'Signal Data جمع کن و توانایی‌هات رو ارتقا بده.',
    'وارد فرکانس‌های جدید شو و با خطرهای متفاوت روبه‌رو شو.',
    'تا جایی که می‌تونی پیش برو؛ این دنیا پایانی نداره.',
  ],
  en: [
    'Move through the static and explore new regions.',
    'When an enemy has its back turned, slip past behind it.',
    'Stand completely still whenever you need to vanish into the noise.',
    'Collect Signal Cores scattered across the world.',
    'Locate dormant Transmitters and bring them back online.',
    'Trigger Noise Pulse to eliminate eligible enemies inside its radius.',
    'Use the Signal Radar to track down Unknown Signals.',
    'Gather Signal Data and upgrade your abilities.',
    'Step into new Frequency Worlds and face their unique dangers.',
    'Keep pushing forward—there is no end to this broadcast.',
  ],
};

export function getUniqueEnemyRoleLabel(role: string | undefined, lang: Language): string {
  const map: Record<Language, Record<string, string>> = {
    en: {
      standard: 'SEEKER & LISTENER',
      frost_seeker: 'FROST SEEKER',
      mimic: 'MIMIC',
      solar_watcher: 'SOLAR WATCHER',
      phantom_echo: 'PHANTOM ECHO',
    },
    fa: {
      standard: 'جوینده و شنونده',
      frost_seeker: 'جوینده یخی',
      mimic: 'مقلد (فریب‌دهنده)',
      solar_watcher: 'دیده‌بان خورشیدی',
      phantom_echo: 'شبح پژواکی',
    },
  };
  return map[lang][role ?? 'standard'] ?? map[lang].standard;
}

export function getHazardTypeLabel(hazard: string | undefined, lang: Language): string {
  const map: Record<Language, Record<string, string>> = {
    en: {
      none: 'Clear Broadcast',
      freezing_zone: 'Freezing Zones',
      illusion_nodes: 'Illusion Nodes',
      solar_interference: 'Solar Interference',
      shifting_paths: 'Shifting Paths',
    },
    fa: {
      none: 'پخش عادی',
      freezing_zone: 'مناطق یخ‌بندان',
      illusion_nodes: 'نقاط توهمی',
      solar_interference: 'تداخل خورشیدی',
      shifting_paths: 'مسیرهای متغیر',
    },
  };
  return map[lang][hazard ?? 'none'] ?? map[lang].none;
}
