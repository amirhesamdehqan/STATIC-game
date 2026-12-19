/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { StaticGameEngine } from './game/engine';
import {
  GameMode,
  GameSettings,
  HudSnapshot,
  SaveData,
  SessionSummary,
  UpgradeLevels,
} from './game/types';
import { DEFAULT_SAVE, loadTutorialStep } from './game/storage';
import { Language, loadLanguage, saveLanguage } from './game/i18n';
import { TitleScreen } from './components/TitleScreen';
import { Hud } from './components/Hud';
import { MobileControls } from './components/MobileControls';
import { UpgradesModal } from './components/UpgradesModal';
import { RegionArchiveModal } from './components/RegionArchiveModal';
import { TutorialOverlay } from './components/TutorialOverlay';
import { CreditsScreen } from './components/CreditsScreen';
import { StoryScreen } from './components/StoryScreen';
import {
  GameOverModal,
  HighScoresModal,
  HowToPlayModal,
  PauseModal,
  SettingsModal,
} from './components/Modals';

type OverlayType =
  | 'none'
  | 'story'
  | 'help'
  | 'settings'
  | 'scores'
  | 'upgrades'
  | 'archive'
  | 'credits';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<StaticGameEngine | null>(null);

  const [language, setLanguage] = useState<Language>(() => loadLanguage());
  const [mode, setMode] = useState<GameMode>(GameMode.TITLE);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [save, setSave] = useState<SaveData>(DEFAULT_SAVE);
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const [overlay, setOverlay] = useState<OverlayType>('none');
  const [showRadarDetails, setShowRadarDetails] = useState(false);
  const [savedTutorialStep, setSavedTutorialStep] = useState<number>(() => loadTutorialStep());

  // Sync HTML dir/lang, localStorage, and live engine language immediately without restarting
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'fa' ? 'rtl' : 'ltr';
    saveLanguage(language);
    engineRef.current?.setLanguage(language);
  }, [language]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new StaticGameEngine(canvas, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onModeChange: (nextMode) => {
        setMode(nextMode);
        if (nextMode === GameMode.PLAYING || nextMode === GameMode.TUTORIAL) {
          setOverlay('none');
        }
        if (nextMode === GameMode.TITLE) {
          setSavedTutorialStep(engine.getSavedTutorialStep());
        }
      },
      onGameOver: (sessionSummary) => setSummary(sessionSummary),
      onSaveChange: (nextSave) => setSave(nextSave),
    });

    engine.setLanguage(loadLanguage());
    engineRef.current = engine;
    engine.start();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handlePlay = () => {
    setOverlay('none');
    engineRef.current?.startNewGame();
  };

  const handleContinue = () => {
    setOverlay('none');
    engineRef.current?.continueSavedGame();
  };

  const handleStartTutorial = (returnToPause = false) => {
    setOverlay('none');
    engineRef.current?.startTutorial(0, returnToPause);
  };

  const handleResumeTutorial = () => {
    setOverlay('none');
    engineRef.current?.resumeTutorial(false);
  };

  const handleDismissPrompt = () => {
    engineRef.current?.markTutorialPromptSeen();
  };

  const handleResume = () => {
    setOverlay('none');
    engineRef.current?.resumeGame();
  };

  const handlePause = () => {
    engineRef.current?.pauseGame();
  };

  const handleMainMenu = () => {
    setOverlay('none');
    engineRef.current?.returnToMenu();
  };

  const handleToggleMute = () => {
    engineRef.current?.toggleMute();
  };

  const handleUpdateSettings = (partial: Partial<GameSettings>) => {
    engineRef.current?.updateSettings(partial);
  };

  const handleClearRecords = () => {
    engineRef.current?.clearRecords();
  };

  const handleVirtualMove = (x: number, y: number) => {
    engineRef.current?.setVirtualMove(x, y);
  };

  const handlePulse = () => {
    engineRef.current?.triggerNoisePulse();
  };

  const handleInteract = () => {
    engineRef.current?.triggerInteract();
  };

  const handlePurchaseUpgrade = (key: keyof UpgradeLevels): boolean => {
    return engineRef.current?.purchaseUpgrade(key) ?? false;
  };

  const handleOpenHelpFromHud = () => {
    if (mode === GameMode.PLAYING) {
      engineRef.current?.pauseGame();
    }
    setOverlay('help');
  };

  useEffect(() => {
    engineRef.current?.setOverlayOpen(overlay !== 'none');
  }, [overlay]);

  // Allow Enter / Space to start from Title/Game Over and TAB to toggle radar detail
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (overlay !== 'none') {
        if (e.code === 'Escape') setOverlay('none');
        return;
      }
      if (mode === GameMode.TUTORIAL && e.code === 'Escape') {
        e.preventDefault();
        engineRef.current?.exitTutorial(false);
        return;
      }
      if (e.code === 'Tab' && (mode === GameMode.PLAYING || mode === GameMode.TUTORIAL)) {
        e.preventDefault();
        setShowRadarDetails((prev) => !prev);
        return;
      }
      if (
        mode === GameMode.TITLE &&
        save.tutorialPromptSeen &&
        (e.code === 'Enter' || e.code === 'Space')
      ) {
        e.preventDefault();
        engineRef.current?.startNewGame();
      } else if (mode === GameMode.GAME_OVER && e.code === 'Enter') {
        e.preventDefault();
        engineRef.current?.startNewGame();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, overlay, save.tutorialPromptSeen]);

  const showFirstTimePrompt =
    mode === GameMode.TITLE &&
    overlay === 'none' &&
    !save.tutorialCompleted &&
    !save.tutorialPromptSeen;

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#050505]">
      {/* Isolated real-time CRT static canvas */}
      <canvas ref={canvasRef} className="block h-full w-full" />

      {/* Title screen */}
      {mode === GameMode.TITLE && overlay === 'none' && (
        <TitleScreen
          language={language}
          save={save}
          savedTutorialStep={savedTutorialStep}
          onNewGame={handlePlay}
          onContinue={handleContinue}
          onOpenStory={() => setOverlay('story')}
          onOpenTutorial={() => handleStartTutorial(false)}
          onResumeTutorial={handleResumeTutorial}
          onOpenSettings={() => setOverlay('settings')}
          onOpenArchive={() => setOverlay('archive')}
          onOpenStats={() => setOverlay('scores')}
          onOpenCredits={() => setOverlay('credits')}
          onOpenUpgrades={() => setOverlay('upgrades')}
          onToggleMute={handleToggleMute}
          showFirstTimePrompt={showFirstTimePrompt}
          onDismissPrompt={handleDismissPrompt}
        />
      )}

      {/* Active gameplay HUD + mobile touch controls */}
      {mode === GameMode.PLAYING && hud && (
        <>
          <Hud
            language={language}
            hud={hud}
            showDetails={showRadarDetails}
            onToggleDetails={() => setShowRadarDetails((prev) => !prev)}
            onPause={handlePause}
            onToggleMute={handleToggleMute}
            onPulse={handlePulse}
            onInteract={handleInteract}
            onOpenUpgrades={() => {
              engineRef.current?.pauseGame();
              setOverlay('upgrades');
            }}
            onOpenHelp={handleOpenHelpFromHud}
          />
          <MobileControls
            language={language}
            pulseReady={hud.pulseCooldown <= 0.05}
            pulseCooldown={hud.pulseCooldown}
            interactPrompt={hud.interactPrompt}
            onMove={handleVirtualMove}
            onPulse={handlePulse}
            onInteract={handleInteract}
          />
        </>
      )}

      {/* Live interactive 10-step tutorial mode using the actual engine, AI, and controls */}
      {mode === GameMode.TUTORIAL && hud && hud.tutorial && (
        <>
          <Hud
            language={language}
            hud={hud}
            showDetails={showRadarDetails}
            onToggleDetails={() => setShowRadarDetails((prev) => !prev)}
            onPause={() => engineRef.current?.exitTutorial(false)}
            onToggleMute={handleToggleMute}
            onPulse={handlePulse}
            onInteract={handleInteract}
            onOpenUpgrades={() => setOverlay('upgrades')}
            onOpenHelp={handleOpenHelpFromHud}
          />
          <TutorialOverlay
            language={language}
            tutorial={hud.tutorial}
            onPrev={() => engineRef.current?.setTutorialStep(hud.tutorial!.stepIndex - 1)}
            onNext={() => engineRef.current?.setTutorialStep(hud.tutorial!.stepIndex + 1)}
            onSkipStep={() => engineRef.current?.setTutorialStep(hud.tutorial!.stepIndex + 1)}
            onRetry={() => engineRef.current?.retryTutorialStep()}
            onRestart={() => engineRef.current?.setTutorialStep(0)}
            onTogglePalette={() => engineRef.current?.toggleTutorialFrequencyPalette()}
            onSandboxUpgrade={(key) =>
              engineRef.current?.purchaseTutorialSandboxUpgrade(key) ?? false
            }
            onExit={() => engineRef.current?.exitTutorial(false)}
            onEnterWorld={() => engineRef.current?.exitTutorial(true)}
            onReplay={() => engineRef.current?.setTutorialStep(0)}
          />
          <MobileControls
            language={language}
            pulseReady={hud.pulseCooldown <= 0.05}
            pulseCooldown={hud.pulseCooldown}
            interactPrompt={hud.interactPrompt}
            onMove={handleVirtualMove}
            onPulse={handlePulse}
            onInteract={handleInteract}
          />
        </>
      )}

      {/* Pause modal */}
      {mode === GameMode.PAUSED && overlay === 'none' && (
        <PauseModal
          language={language}
          onResume={handleResume}
          onRestart={handlePlay}
          onOpenTutorial={() => handleStartTutorial(true)}
          onOpenUpgrades={() => setOverlay('upgrades')}
          onOpenSettings={() => setOverlay('settings')}
          onMainMenu={handleMainMenu}
        />
      )}

      {/* Game Over modal */}
      {mode === GameMode.GAME_OVER && summary && overlay === 'none' && (
        <GameOverModal
          language={language}
          rankIndex={save.rankIndex}
          summary={summary}
          onRetry={handlePlay}
          onOpenSettings={() => setOverlay('settings')}
          onMainMenu={handleMainMenu}
        />
      )}

      {/* Shared secondary overlays */}
      {overlay === 'upgrades' && (
        <UpgradesModal
          language={language}
          save={save}
          onPurchase={handlePurchaseUpgrade}
          onClose={() => setOverlay('none')}
        />
      )}
      {overlay === 'archive' && (
        <RegionArchiveModal
          language={language}
          save={save}
          onClose={() => setOverlay('none')}
        />
      )}
      {overlay === 'help' && (
        <HowToPlayModal language={language} onClose={() => setOverlay('none')} />
      )}
      {overlay === 'settings' && (
        <SettingsModal
          language={language}
          onLanguageChange={setLanguage}
          settings={save.settings}
          onChange={handleUpdateSettings}
          onClose={() => setOverlay('none')}
        />
      )}
      {overlay === 'scores' && (
        <HighScoresModal
          language={language}
          save={save}
          onClear={handleClearRecords}
          onClose={() => setOverlay('none')}
        />
      )}
      {overlay === 'story' && (
        <StoryScreen language={language} onBack={() => setOverlay('none')} />
      )}
      {overlay === 'credits' && (
        <CreditsScreen language={language} onBack={() => setOverlay('none')} />
      )}
    </main>
  );
}

