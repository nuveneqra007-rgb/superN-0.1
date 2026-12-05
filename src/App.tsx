import React, { useEffect, useState } from 'react';
import { BotFaction, BotSlotConfig, getBotArchetype } from './game/BotData';
import { LandingScreen } from './components/LandingScreen';
import { ModeSelectScreen, GameMode } from './components/ModeSelectScreen';
import { MainMenu } from './components/MainMenu';
import { WorldSelectScreen } from './components/WorldSelectScreen';
import { ArenaCanvas } from './components/ArenaCanvas';
import { ArsenalView } from './components/ArsenalView';
import { MobileOrientationGuard } from './components/MobileOrientationGuard';
import { PracticeProtagonistSelect } from './components/PracticeProtagonistSelect';
import { CampaignSelectScreen } from './components/CampaignSelectScreen';
import { getCampaignWorldByIndex, loadCampaignProgress } from './game/CampaignData';

export type Screen = 'landing' | 'mode' | 'practice-select' | 'campaign-select' | 'select' | 'world' | 'arena';
export type { GameMode };

const isAutostartRequested = (): boolean => {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
};

export const App: React.FC = () => {
  const autostart = isAutostartRequested();
  const [screen, setScreen] = useState<Screen>(autostart ? 'arena' : 'landing');
  const [gameMode, setGameMode] = useState<GameMode>('vsBot');
  const [isTransitioning, setIsTransitioning] = useState<boolean>(false);
  const [showArsenal, setShowArsenal] = useState<boolean>(false);

  const [playerFaction, setPlayerFaction] = useState<BotFaction>(BotFaction.Ninja);
  const [botFaction, setBotFaction] = useState<BotFaction>(BotFaction.Thug);
  const [botSlots, setBotSlots] = useState<BotSlotConfig[]>(
    autostart
      ? [{ faction: BotFaction.Soldier, difficulty: 'normal', team: 'independent' }]
      : [{ faction: 'RANDOM', difficulty: 'normal', team: 'independent' }]
  );
  const [rounds, setRounds] = useState<number>(5);
  const [selectedWorldId, setSelectedWorldId] = useState<string | null>(autostart ? 'classic' : null);
  const [campaignWorldIndex, setCampaignWorldIndex] = useState<number>(
    () => loadCampaignProgress().unlockedWorldIndex
  );
  const [campaignRunKey, setCampaignRunKey] = useState<number>(0);

  useEffect(() => {
    if (screen !== 'arena' || showArsenal) {
      document.body.dataset.state = 'title';
    } else if (!document.body.dataset.state || document.body.dataset.state === 'title') {
      document.body.dataset.state = 'playing';
    }
  }, [screen, showArsenal]);

  const transitionTo = (nextScreen: Screen) => {
    setIsTransitioning(true);
    setTimeout(() => {
      setScreen(nextScreen);
      setIsTransitioning(false);
    }, 300);
  };

  const handleEnterFromLanding = () => {
    transitionTo('mode');
  };

  const handleBackToLanding = () => {
    transitionTo('landing');
  };

  const handleConfirmMode = (mode: GameMode) => {
    setGameMode(mode);
    const isValidProtag =
      playerFaction === BotFaction.Ninja ||
      playerFaction === BotFaction.Gymrat ||
      playerFaction === BotFaction.Santa;

    if (mode === 'campaign') {
      if (!isValidProtag) {
        setPlayerFaction(BotFaction.Ninja);
      }
      const prog = loadCampaignProgress();
      setCampaignWorldIndex(prog.unlockedWorldIndex);
      setRounds(1);
      transitionTo('campaign-select');
      return;
    }

    if (mode === 'practice') {
      setSelectedWorldId('training');
      setRounds(999);
      if (!isValidProtag) {
        setPlayerFaction(BotFaction.Ninja);
      }
      setBotFaction(BotFaction.Thug);
      setBotSlots([{ faction: BotFaction.Thug, difficulty: 'normal', team: 'independent' }]);
      transitionTo('practice-select');
      return;
    }
    if (selectedWorldId === 'training') {
      setSelectedWorldId(null);
    }
    if (rounds === 999) {
      setRounds(5);
    }
    transitionTo('select');
  };

  const handleBackToMode = () => {
    transitionTo('mode');
  };

  const handleGoToWorldSelect = (player: BotFaction, bot: BotFaction, numRounds: number) => {
    setPlayerFaction(player);
    setBotFaction(bot);
    setRounds(numRounds);
    transitionTo('world');
  };

  const handleStartFightWithConfig = (
    player: BotFaction,
    bot: BotFaction,
    worldId: string,
    numRounds: number,
    slots?: BotSlotConfig[]
  ) => {
    setPlayerFaction(player);
    setBotFaction(bot);
    setSelectedWorldId(worldId);
    setRounds(numRounds);
    if (slots && slots.length > 0) {
      setBotSlots(slots);
    }
    transitionTo('arena');
  };

  const handleBackToSelect = () => {
    transitionTo('select');
  };

  const handleStartArena = () => {
    if (selectedWorldId) {
      transitionTo('arena');
    }
  };

  const handleEnterPracticeWithProtagonist = (protagonist: BotFaction) => {
    setPlayerFaction(protagonist);
    setSelectedWorldId('training');
    setRounds(999);
    setBotFaction(BotFaction.Thug);
    setBotSlots([{ faction: BotFaction.Thug, difficulty: 'normal', team: 'independent' }]);
    transitionTo('arena');
  };

  const handleStartCampaignWorld = (worldIndex: number) => {
    const world = getCampaignWorldByIndex(worldIndex);
    setGameMode('campaign');
    setCampaignWorldIndex(world.index);
    setSelectedWorldId(world.worldId);
    setBotFaction(world.boss.faction);
    setRounds(1);
    setCampaignRunKey((k) => k + 1);
    transitionTo('arena');
  };

  const handleAdvanceCampaignWorld = (nextWorldIndex: number) => {
    const world = getCampaignWorldByIndex(nextWorldIndex);
    setIsTransitioning(true);
    setTimeout(() => {
      setCampaignWorldIndex(world.index);
      setSelectedWorldId(world.worldId);
      setBotFaction(world.boss.faction);
      setCampaignRunKey((k) => k + 1);
      setScreen('arena');
      setIsTransitioning(false);
    }, 260);
  };

  const handleExitToWorldSelect = () => {
    if (gameMode === 'practice') {
      transitionTo('practice-select');
      return;
    }
    if (gameMode === 'campaign') {
      transitionTo('campaign-select');
      return;
    }
    transitionTo('select');
  };

  const handleOpenArsenal = () => {
    setShowArsenal(true);
  };

  const handleCloseArsenal = () => {
    setShowArsenal(false);
  };

  const pArch = getBotArchetype(playerFaction);
  const bArch = getBotArchetype(botFaction);

  return (
    <MobileOrientationGuard>
      <div className="w-screen h-dvh bg-neutral-950 text-neutral-100 flex flex-col justify-center items-center overflow-hidden">
      <div
        className={`w-full h-full flex flex-col justify-center items-center transition-opacity duration-300 ${
          isTransitioning ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        {screen === 'landing' ? (
          <LandingScreen onEnter={handleEnterFromLanding} />
        ) : showArsenal ? (
          <ArsenalView onBackToMenu={handleCloseArsenal} />
        ) : screen === 'mode' ? (
          <ModeSelectScreen
            selectedMode={gameMode}
            onSelectMode={setGameMode}
            onConfirmMode={handleConfirmMode}
            onBackToLanding={handleBackToLanding}
          />
        ) : screen === 'practice-select' ? (
          <PracticeProtagonistSelect
            selectedFaction={playerFaction}
            onSelectFaction={setPlayerFaction}
            onConfirmEnter={handleEnterPracticeWithProtagonist}
            onBack={handleBackToMode}
          />
        ) : screen === 'campaign-select' ? (
          <CampaignSelectScreen
            playerFaction={playerFaction}
            onChangePlayerFaction={setPlayerFaction}
            initialWorldIndex={campaignWorldIndex}
            onStartWorld={handleStartCampaignWorld}
            onBack={handleBackToMode}
          />
        ) : screen === 'select' || screen === 'world' ? (
          <MainMenu
            gameMode={gameMode}
            selectedPlayerFaction={playerFaction}
            onSelectPlayerFaction={setPlayerFaction}
            selectedBotFaction={botFaction}
            onSelectBotFaction={setBotFaction}
            rounds={rounds}
            onSelectRounds={setRounds}
            onGoToWorldSelect={handleGoToWorldSelect}
            onStartFightWithConfig={handleStartFightWithConfig}
            initialShowMatchSetup={screen === 'world'}
            onOpenArsenal={handleOpenArsenal}
            onBackToLanding={handleBackToMode}
          />
        ) : (
          <ArenaCanvas
            key={gameMode === 'campaign' ? `campaign-${campaignWorldIndex}-${campaignRunKey}` : 'arena'}
            gameMode={gameMode}
            playerFaction={playerFaction}
            botFaction={botFaction}
            botSlots={botSlots}
            maxRounds={rounds}
            worldId={selectedWorldId || 'classic'}
            campaignWorldIndex={gameMode === 'campaign' ? campaignWorldIndex : undefined}
            onCampaignNextWorld={handleAdvanceCampaignWorld}
            onExitToMenu={handleExitToWorldSelect}
          />
        )}
      </div>
    </div>
    </MobileOrientationGuard>
  );
};

export default App;
