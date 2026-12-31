import React, { Suspense, useEffect, useRef, useState } from 'react';
import { BotFaction, BotSlotConfig, getBotArchetype } from './game/BotData';
import { LandingScreen } from './components/LandingScreen';
import { ModeSelectScreen, GameMode } from './components/ModeSelectScreen';
import { MainMenu } from './components/MainMenu';
import { WorldSelectScreen } from './components/WorldSelectScreen';
import { ArsenalView } from './components/ArsenalView';
import { MobileOrientationGuard } from './components/MobileOrientationGuard';
import { PracticeProtagonistSelect } from './components/PracticeProtagonistSelect';
import { CampaignSelectScreen } from './components/CampaignSelectScreen';
import { getCampaignWorldByIndex, loadCampaignProgress } from './game/CampaignData';

const ArenaCanvas = React.lazy(() =>
  import('./components/ArenaCanvas').then((m) => ({ default: m.ArenaCanvas }))
);

export type Screen = 'landing' | 'mode' | 'practice-select' | 'campaign-select' | 'select' | 'world' | 'arena';
export type { GameMode };

const isAutostartRequested = (): boolean => {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
};

const getAutostartWorldId = (): string => {
  if (typeof window === 'undefined') return 'classic';
  const raw = new URLSearchParams(window.location.search).get('world');
  return raw && /^[a-z0-9_-]{1,32}$/i.test(raw) ? raw : 'classic';
};

const getAutostartBotFaction = (): BotFaction => {
  if (typeof window === 'undefined') return BotFaction.Soldier;
  const raw = (new URLSearchParams(window.location.search).get('bot') || '').toLowerCase();
  const map: Record<string, BotFaction> = {
    tank: BotFaction.Boss_Tank,
    assassin: BotFaction.Assassin,
    sniper: BotFaction.Sniper,
    metrocop: BotFaction.MetroCop,
    mutant: BotFaction.Mutant,
    soldier: BotFaction.Soldier,
  };
  return map[raw] ?? BotFaction.Soldier;
};

export const App: React.FC = () => {
  const autostart = isAutostartRequested();
  const [screen, setScreen] = useState<Screen>(autostart ? 'arena' : 'landing');
  const [gameMode, setGameMode] = useState<GameMode>('vsBot');
  const [isTransitioning, setIsTransitioning] = useState<boolean>(false);
  const [showArsenal, setShowArsenal] = useState<boolean>(false);

  const [playerFaction, setPlayerFaction] = useState<BotFaction>(BotFaction.Ninja);
  const [p2Faction, setP2Faction] = useState<BotFaction>(BotFaction.Gymrat);
  const [botFaction, setBotFaction] = useState<BotFaction>(BotFaction.Thug);
  const [botSlots, setBotSlots] = useState<BotSlotConfig[]>(
    autostart
      ? [{ faction: getAutostartBotFaction(), difficulty: 'normal', team: 'independent' }]
      : [{ faction: 'RANDOM', difficulty: 'normal', team: 'independent' }]
  );
  const [rounds, setRounds] = useState<number>(5);
  const [selectedWorldId, setSelectedWorldId] = useState<string | null>(
    autostart ? getAutostartWorldId() : null
  );
  const [campaignWorldIndex, setCampaignWorldIndex] = useState<number>(
    () => loadCampaignProgress().unlockedWorldIndex
  );
  const [campaignRunKey, setCampaignRunKey] = useState<number>(0);

  const preloadedAllPlayersRef = useRef(false);

  useEffect(() => {
    if (screen === 'landing' && !autostart) return;
    if (preloadedAllPlayersRef.current) return;
    preloadedAllPlayersRef.current = true;
    // Precargar los 3 protagonistas Rigby2D desde los menús sin arrastrar JSON al LandingScreen
    void import('./game/fighter/playerRigbyRenderer').then(({ preloadAllPlayerRigbySheets }) => {
      preloadAllPlayerRigbySheets();
    });
  }, [screen, autostart]);

  useEffect(() => {
    if (screen === 'landing' && !autostart) return;
    let cancelled = false;
    void Promise.all([
      import('./game/fighter/playerRigbyRenderer'),
      import('./game/fighter/botRigbyRenderer'),
      import('./game/fighter/botSpritePack'),
    ]).then(([playerMod, botMod, packMod]) => {
      if (cancelled) return;
      const preloadByFaction = (f: BotFaction | 'RANDOM' | undefined) => {
        if (!f || f === 'RANDOM') return;
        const pSlug = playerMod.toPlayerRigbySlug(f);
        if (pSlug) {
          playerMod.preloadPlayerRigbySheet(pSlug);
          return;
        }
        const bSlug = packMod.getBotSpriteSlug(f);
        if (bSlug) botMod.preloadBotRigbySheet(bSlug);
      };
      preloadByFaction(playerFaction);
      preloadByFaction(p2Faction);
      preloadByFaction(botFaction);
      botSlots.forEach((slot) => preloadByFaction(slot.faction));
      if (gameMode === 'campaign' || gameMode === 'campaignCoop') {
        const world = getCampaignWorldByIndex(campaignWorldIndex);
        world.stageEnemies.slice(0, world.maxSimultaneous).forEach((spec) => preloadByFaction(spec.faction));
        preloadByFaction(world.boss.faction);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [screen, autostart, playerFaction, p2Faction, botFaction, botSlots, gameMode, campaignWorldIndex]);

  useEffect(() => {
    if (screen !== 'arena' || showArsenal) {
      document.body.dataset.state = 'title';
    } else if (!document.body.dataset.state || document.body.dataset.state === 'title') {
      document.body.dataset.state = 'playing';
    }
  }, [screen, showArsenal]);

  const transitionTo = (nextScreen: Screen) => {
    if (nextScreen === 'arena') {
      // Entrada instantánea a la arena: sin espera artificial de 300ms bloqueando el control
      setIsTransitioning(false);
      setScreen('arena');
      return;
    }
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

  const isPlayableProtagonist = (f: BotFaction): boolean =>
    f === BotFaction.Ninja || f === BotFaction.Gymrat || f === BotFaction.Santa;

  const handleConfirmMode = (mode: GameMode) => {
    setGameMode(mode);
    const isValidProtag = isPlayableProtagonist(playerFaction);

    if (mode === 'campaign' || mode === 'campaignCoop') {
      const nextP1 = isValidProtag ? playerFaction : BotFaction.Ninja;
      if (!isValidProtag) {
        setPlayerFaction(nextP1);
      }
      if (mode === 'campaignCoop' && !isPlayableProtagonist(p2Faction)) {
        setP2Faction(nextP1 === BotFaction.Gymrat ? BotFaction.Santa : BotFaction.Gymrat);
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
    const activeCampaignMode: GameMode = gameMode === 'campaignCoop' ? 'campaignCoop' : 'campaign';
    setGameMode(activeCampaignMode);
    setCampaignWorldIndex(world.index);
    setSelectedWorldId(world.worldId);
    setBotFaction(activeCampaignMode === 'campaignCoop' ? p2Faction : world.boss.faction);
    setRounds(1);
    setCampaignRunKey((k) => k + 1);
    transitionTo('arena');
  };

  const handleAdvanceCampaignWorld = (nextWorldIndex: number) => {
    const world = getCampaignWorldByIndex(nextWorldIndex);
    const isCoopCamp = gameMode === 'campaignCoop';
    setIsTransitioning(true);
    setTimeout(() => {
      setCampaignWorldIndex(world.index);
      setSelectedWorldId(world.worldId);
      setBotFaction(isCoopCamp ? p2Faction : world.boss.faction);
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
    if (gameMode === 'campaign' || gameMode === 'campaignCoop') {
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

  const isCampaignMode = gameMode === 'campaign' || gameMode === 'campaignCoop';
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
            gameMode={gameMode === 'campaignCoop' ? 'campaignCoop' : 'campaign'}
            playerFaction={playerFaction}
            onChangePlayerFaction={setPlayerFaction}
            p2Faction={p2Faction}
            onChangeP2Faction={setP2Faction}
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
          <Suspense fallback={<div className="w-full h-full bg-[#05050a]" />}>
            <ArenaCanvas
              key={isCampaignMode ? `${gameMode}-${campaignWorldIndex}-${campaignRunKey}` : 'arena'}
              gameMode={gameMode}
              playerFaction={playerFaction}
              p2Faction={gameMode === 'campaignCoop' ? p2Faction : undefined}
              botFaction={gameMode === 'campaignCoop' ? p2Faction : botFaction}
              botSlots={botSlots}
              maxRounds={rounds}
              worldId={selectedWorldId || 'classic'}
              campaignWorldIndex={isCampaignMode ? campaignWorldIndex : undefined}
              onCampaignNextWorld={handleAdvanceCampaignWorld}
              onExitToMenu={handleExitToWorldSelect}
            />
          </Suspense>
        )}
      </div>
    </div>
    </MobileOrientationGuard>
  );
};

export default App;
