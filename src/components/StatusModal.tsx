import React from 'react';
import { getCharacterById } from '../game/characters';
import { TARGET_SCORE_OPTIONS } from '../game/rules';
import type {
  CameraMode,
  CareerStats,
  GraphicsQuality,
  HudSnapshot,
  StoryVictoryOutcome,
  TargetScoreOption,
} from '../game/types';

interface StatusModalProps {
  hud: HudSnapshot;
  stats: CareerStats;
  coins: number;
  targetScore: TargetScoreOption;
  cameraMode: CameraMode;
  shotMeterEnabled: boolean;
  skillsEnabled: boolean;
  quality: GraphicsQuality;
  storyOutcome?: StoryVictoryOutcome | null;
  onSelectTargetScore: (target: TargetScoreOption) => void;
  onSelectCameraMode: (cameraMode: CameraMode) => void;
  onToggleShotMeter: (enabled: boolean) => void;
  onToggleSkills: (enabled: boolean) => void;
  onSelectQuality: (quality: GraphicsQuality) => void;
  onResume: () => void;
  onRestart: () => void;
  onOpenShop: () => void;
  onReturnStoryMap?: () => void;
  onReturnDungeon?: () => void;
  onReturnTitle: () => void;
}

export const StatusModal: React.FC<StatusModalProps> = ({
  hud,
  stats,
  coins,
  targetScore,
  cameraMode,
  shotMeterEnabled,
  skillsEnabled,
  quality,
  storyOutcome,
  onSelectTargetScore,
  onSelectCameraMode,
  onToggleShotMeter,
  onToggleSkills,
  onSelectQuality,
  onResume,
  onRestart,
  onOpenShop,
  onReturnStoryMap,
  onReturnDungeon,
  onReturnTitle,
}) => {
  const isPaused = hud.phase === 'paused';
  const blueWon = hud.winner === 'blue';
  const ms = hud.matchStats;
  const fgMissed = Math.max(0, ms.shotsAttempted - ms.shotsMade);
  const isMyCourt = hud.mode === 'my_court';
  const isStory = hud.mode === 'story';
  const isDungeon = hud.mode === 'dungeon';
  const heading = isPaused
    ? isMyCourt
      ? 'MY COURT'
      : isStory
        ? 'STORY PAUSED'
        : isDungeon
          ? 'DUNGEON PAUSED'
          : 'PAUSED'
    : hud.mode === '2p'
      ? blueWon
        ? 'HOME WINS!'
        : 'AWAY WINS!'
      : blueWon
        ? isStory
          ? 'STAGE CLEARED!'
          : 'VICTORY!'
        : 'DEFEAT';

  const subtitle = isPaused
    ? isMyCourt
      ? `OPEN PRACTICE · ${hud.arenaName.toUpperCase()} · ${hud.courtSize.toUpperCase()} COURT`
      : isStory && hud.storyStageTitle
        ? `${hud.storyStageTitle.toUpperCase()} · FIRST TO ${hud.targetScore}`
        : isDungeon && hud.dungeonFloor
          ? `DUNGEON FLOOR ${hud.dungeonFloor} · FIRST TO ${hud.targetScore}`
          : `${hud.arenaName.toUpperCase()} · ${hud.courtSize.toUpperCase()} COURT`
    : hud.mode === '2p'
      ? `FINAL SCORE ${hud.blueScore} - ${hud.redScore}`
      : blueWon
        ? `BEAT ${hud.difficulty.toUpperCase()} CPU ${hud.blueScore} - ${hud.redScore}`
        : `${hud.difficulty.toUpperCase()} CPU WINS ${hud.redScore} - ${hud.blueScore}`;

  const headerBg = isPaused
    ? 'bg-[#132968]'
    : blueWon
      ? 'bg-[#15803d]'
      : 'bg-[#991b1b]';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={heading}
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 px-4"
    >
      <div className="w-full max-w-md border-2 border-white bg-[#0a0d16] text-center text-white pixel-box">
        {/* Header Bar */}
        <div className={`border-b-2 border-white px-5 py-3 ${headerBg}`}>
          <h2 className="font-pixel text-lg sm:text-xl tracking-wider text-white pixel-shadow">
            {heading}
          </h2>
          <p className="mt-1 font-arcade text-xs text-white/90">{subtitle}</p>
        </div>

        <div className="p-4 sm:p-5">
          {/* Full Tracked Box Score Grid */}
          <div className="grid grid-cols-3 gap-2">
            <div className="border-2 border-white/35 bg-[#05070c] py-2 px-1.5">
              <div className="font-pixel text-[8px] text-slate-400">POINTS</div>
              <div className="mt-1 font-score text-sm text-white">{ms.points}</div>
            </div>
            <div className="border-2 border-white/35 bg-[#05070c] py-2 px-1.5">
              <div className="font-pixel text-[8px] text-slate-400">BLOCKS</div>
              <div className="mt-1 font-score text-sm text-[#38bdf8]">{ms.blocks}</div>
            </div>
            <div className="border-2 border-white/35 bg-[#05070c] py-2 px-1.5">
              <div className="font-pixel text-[8px] text-slate-400">STEALS</div>
              <div className="mt-1 font-score text-sm text-[#4ade80]">{ms.steals}</div>
            </div>
            <div className="border-2 border-white/35 bg-[#05070c] py-2 px-1.5">
              <div className="font-pixel text-[8px] text-slate-400">DUNKS</div>
              <div className="mt-1 font-score text-sm text-[#fde047]">{ms.dunks}</div>
            </div>
            <div className="border-2 border-white/35 bg-[#05070c] py-2 px-1.5">
              <div className="font-pixel text-[8px] text-slate-400">FG M/MISS</div>
              <div className="mt-1 font-score text-sm text-white">
                {ms.shotsMade}/{fgMissed}
              </div>
            </div>
            <div className="border-2 border-white/35 bg-[#05070c] py-2 px-1.5">
              <div className="font-pixel text-[8px] text-slate-400">
                {isPaused ? 'AND-1S' : 'STREAK'}
              </div>
              <div className="mt-1 font-score text-sm text-[#c084fc]">
                {isPaused ? ms.andOnes : stats.winStreak}
              </div>
            </div>
          </div>

          {/* Story Mode Victory Reward + Boss Recruitment Card */}
          {!isPaused && isStory && storyOutcome && (
            <div
              data-testid="story-victory-outcome"
              className="mt-3 border-2 border-[#facc15] bg-[#161105] p-3 text-left space-y-1.5"
            >
              <div className="flex items-center justify-between font-pixel text-xs text-[#fde047]">
                <span>
                  {storyOutcome.firstClear ? 'FIRST CLEAR BONUS' : 'STAGE CLEAR'} +{storyOutcome.coinsAwarded}C
                </span>
                <span className="text-white">BAL {coins}C</span>
              </div>
              {storyOutcome.bossDropRolled && storyOutcome.bossCharId && (
                <div
                  className={`border px-2 py-1 font-pixel text-[10px] ${
                    storyOutcome.bossDropWon
                      ? 'border-emerald-400 bg-emerald-950/70 text-emerald-200'
                      : 'border-white/25 bg-[#0b0e18] text-slate-300'
                  }`}
                >
                  {storyOutcome.bossDropWon
                    ? storyOutcome.bossDuplicateRefund > 0
                      ? `BOSS DUPE BONUS: +${storyOutcome.bossDuplicateRefund}C (${getCharacterById(storyOutcome.bossCharId).name.toUpperCase()})`
                      : `BOSS RECRUITED: ${getCharacterById(storyOutcome.bossCharId).name.toUpperCase()} JOINED YOUR SQUAD!`
                    : `BOSS RECRUIT ROLL MISSED (${getCharacterById(storyOutcome.bossCharId).name.toUpperCase()}). REMATCH TO TRY AGAIN!`}
                </div>
              )}
            </div>
          )}

          {/* Itemized Stat-Driven Coin Reward Breakdown on Sandbox 1v1 Game Over */}
          {!isPaused && hud.mode === '1p' && hud.coinBreakdown && (
            <div className="mt-3 border-2 border-[#facc15] bg-[#141005] p-2.5 text-left">
              <div className="flex items-center justify-between font-pixel text-[10px] text-[#fde047]">
                <span>+{hud.coinBreakdown.total} COINS EARNED</span>
                <span className="text-white">BAL {coins}C</span>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 font-arcade text-[10px] text-slate-200">
                <span>PTS +{hud.coinBreakdown.pointsCoins}C</span>
                {hud.coinBreakdown.blocksCoins > 0 && (
                  <span>BLK +{hud.coinBreakdown.blocksCoins}C</span>
                )}
                {hud.coinBreakdown.stealsCoins > 0 && (
                  <span>STL +{hud.coinBreakdown.stealsCoins}C</span>
                )}
                {hud.coinBreakdown.dunksCoins > 0 && (
                  <span>DNK +{hud.coinBreakdown.dunksCoins}C</span>
                )}
                {hud.coinBreakdown.andOneCoins > 0 && (
                  <span>AND-1 +{hud.coinBreakdown.andOneCoins}C</span>
                )}
                {hud.coinBreakdown.accuracyCoins > 0 && (
                  <span>FG% +{hud.coinBreakdown.accuracyCoins}C</span>
                )}
                <span>MATCH +{hud.coinBreakdown.winCoins}C</span>
              </div>
            </div>
          )}

          {/* Quick Toggles when Paused */}
          {isPaused && (
            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between border-2 border-white/35 bg-[#05070c] px-3 py-2">
                <span className="font-pixel text-[9px] text-slate-200">SHOT METER</span>
                <div className="grid grid-cols-2 border border-white/50 bg-[#0a0d16]">
                  <button
                    type="button"
                    onClick={() => onToggleShotMeter(true)}
                    className={`px-3 py-1 font-pixel text-[8px] cursor-pointer ${
                      shotMeterEnabled ? 'bg-[#16a34a] text-white' : 'text-slate-400'
                    }`}
                  >
                    ON
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleShotMeter(false)}
                    className={`border-l border-white/30 px-3 py-1 font-pixel text-[8px] cursor-pointer ${
                      !shotMeterEnabled ? 'bg-[#475569] text-white' : 'text-slate-400'
                    }`}
                  >
                    OFF
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between border-2 border-white/35 bg-[#05070c] px-3 py-2">
                <span className="font-pixel text-[9px] text-slate-200">ABILITIES</span>
                <div className="grid grid-cols-2 border border-white/50 bg-[#0a0d16]">
                  <button
                    type="button"
                    onClick={() => onToggleSkills(true)}
                    className={`px-3 py-1 font-pixel text-[8px] cursor-pointer ${
                      skillsEnabled ? 'bg-[#7c3aed] text-white' : 'text-slate-400'
                    }`}
                  >
                    ON
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleSkills(false)}
                    className={`border-l border-white/30 px-3 py-1 font-pixel text-[8px] cursor-pointer ${
                      !skillsEnabled ? 'bg-[#475569] text-white' : 'text-slate-400'
                    }`}
                  >
                    OFF
                  </button>
                </div>
              </div>

              {!isStory && !isDungeon && (
                <div className="flex items-center justify-between border-2 border-white/35 bg-[#05070c] px-3 py-2">
                  <span className="font-pixel text-[9px] text-slate-200">ROUNDS</span>
                  <div className="grid grid-cols-4 border border-white/50 bg-[#0a0d16]">
                    {TARGET_SCORE_OPTIONS.map((pts, idx) => (
                      <button
                        key={pts}
                        type="button"
                        data-testid={`pause-rounds-${pts}`}
                        aria-pressed={targetScore === pts}
                        onClick={() => onSelectTargetScore(pts)}
                        className={`${idx > 0 ? 'border-l border-white/30 ' : ''}px-2.5 py-1 font-pixel text-[9px] cursor-pointer whitespace-nowrap ${
                          targetScore === pts ? 'bg-[#ea580c] text-white' : 'text-slate-400'
                        }`}
                      >
                        {pts}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between border-2 border-white/35 bg-[#05070c] px-3 py-2">
                <span className="font-pixel text-[9px] text-slate-200">CAMERA</span>
                <div className="grid grid-cols-2 border border-white/50 bg-[#0a0d16]">
                  <button
                    type="button"
                    data-testid="pause-camera-broadcast"
                    aria-pressed={cameraMode === 'broadcast'}
                    onClick={() => onSelectCameraMode('broadcast')}
                    className={`px-3 py-1 font-pixel text-[9px] cursor-pointer ${
                      cameraMode === 'broadcast' ? 'bg-[#0284c7] text-white' : 'text-slate-400'
                    }`}
                  >
                    FULL
                  </button>
                  <button
                    type="button"
                    data-testid="pause-camera-follow"
                    aria-pressed={cameraMode === 'follow'}
                    onClick={() => onSelectCameraMode('follow')}
                    className={`border-l border-white/30 px-3 py-1 font-pixel text-[9px] cursor-pointer ${
                      cameraMode === 'follow' ? 'bg-[#0d9488] text-white' : 'text-slate-400'
                    }`}
                  >
                    FOLLOW
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between border-2 border-white/35 bg-[#05070c] px-3 py-2">
                <span className="font-pixel text-[9px] text-slate-200">QUALITY</span>
                <div className="grid grid-cols-3 border border-white/50 bg-[#0a0d16]">
                  {(['low', 'medium', 'high'] as const).map((q, idx) => (
                    <button
                      key={q}
                      type="button"
                      data-testid={`pause-quality-${q}`}
                      aria-pressed={quality === q}
                      onClick={() => onSelectQuality(q)}
                      className={`${idx > 0 ? 'border-l border-white/30 ' : ''}px-2.5 py-1 font-pixel text-[9px] cursor-pointer whitespace-nowrap ${
                        quality === q ? 'bg-[#0284c7] text-white' : 'text-slate-400'
                      }`}
                    >
                      {q === 'medium' ? 'MED' : q.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="mt-4 flex flex-col gap-2.5">
            {isPaused ? (
              <button
                type="button"
                onClick={onResume}
                className="w-full border-2 border-white bg-[#434ca8] hover:bg-[#525dc4] px-5 py-2.5 font-pixel text-xs sm:text-sm text-white pixel-shadow cursor-pointer"
              >
                {isMyCourt ? 'RESUME PRACTICE' : 'RESUME MATCH'}
              </button>
            ) : isStory && onReturnStoryMap ? (
              <button
                type="button"
                data-testid="story-return-map-btn"
                onClick={onReturnStoryMap}
                className="w-full border-2 border-white bg-[#d97706] hover:bg-[#f59e0b] px-5 py-2.5 font-pixel text-xs sm:text-sm text-[#fef9c3] pixel-shadow cursor-pointer"
              >
                WORLD 1 MAP
              </button>
            ) : isDungeon && onReturnDungeon ? (
              <button
                type="button"
                data-testid="dungeon-return-hub-btn"
                onClick={onReturnDungeon}
                className="w-full border-2 border-white bg-[#7e22ce] hover:bg-[#9333ea] px-5 py-2.5 font-pixel text-xs sm:text-sm text-white pixel-shadow cursor-pointer"
              >
                DUNGEON HUB
              </button>
            ) : (
              <button
                type="button"
                data-start="true"
                onClick={onRestart}
                className="w-full border-2 border-white bg-[#434ca8] hover:bg-[#525dc4] px-5 py-2.5 font-pixel text-xs sm:text-sm text-white pixel-shadow cursor-pointer"
              >
                PLAY AGAIN
              </button>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              {isPaused && !isMyCourt ? (
                <button
                  type="button"
                  onClick={onRestart}
                  className="border-2 border-white/70 bg-[#132968] hover:bg-[#1d4ed8] px-3 py-2.5 font-pixel text-[10px] text-white cursor-pointer whitespace-nowrap"
                >
                  RESTART
                </button>
              ) : isStory && onReturnStoryMap ? (
                <button
                  type="button"
                  onClick={onRestart}
                  className="border-2 border-white/70 bg-[#132968] hover:bg-[#1d4ed8] px-3 py-2.5 font-pixel text-[10px] text-white cursor-pointer whitespace-nowrap"
                >
                  REMATCH
                </button>
              ) : isDungeon ? (
                <button
                  type="button"
                  onClick={onRestart}
                  className="border-2 border-white/70 bg-[#132968] hover:bg-[#1d4ed8] px-3 py-2.5 font-pixel text-[10px] text-white cursor-pointer whitespace-nowrap"
                >
                  RETRY FLOOR
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenShop}
                  className="border-2 border-[#facc15] bg-[#b45309] hover:bg-[#d97706] px-3 py-2.5 font-pixel text-[10px] text-[#fef08a] cursor-pointer whitespace-nowrap"
                >
                  SHOP · {coins}C
                </button>
              )}

              <button
                type="button"
                onClick={
                  isPaused && isStory && onReturnStoryMap
                    ? onReturnStoryMap
                    : isPaused && isDungeon && onReturnDungeon
                      ? onReturnDungeon
                      : onReturnTitle
                }
                className="border-2 border-white/50 bg-[#141a2b] hover:bg-[#1f2942] px-3 py-2.5 font-pixel text-[10px] text-slate-200 hover:text-white cursor-pointer whitespace-nowrap"
              >
                {isPaused && isStory
                  ? 'WORLD 1 MAP'
                  : isPaused && isDungeon
                    ? 'DUNGEON HUB'
                    : 'MAIN MENU'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
