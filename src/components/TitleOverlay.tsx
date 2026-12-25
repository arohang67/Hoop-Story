import React, { useState } from 'react';
import {
  COURT_SIZE_ORDER,
  COURT_SIZES,
  DIFFICULTIES,
  DIFFICULTY_ORDER,
  TARGET_SCORE_OPTIONS,
} from '../game/rules';
import type {
  CameraMode,
  CareerStats,
  CourtSizeId,
  DifficultyId,
  GameMode,
  GraphicsQuality,
  TargetScoreOption,
} from '../game/types';

interface TitleOverlayProps {
  mode: GameMode;
  difficulty: DifficultyId;
  courtSize: CourtSizeId;
  targetScore: TargetScoreOption;
  cameraMode: CameraMode;
  chaosEnabled: boolean;
  shotMeterEnabled: boolean;
  skillsEnabled: boolean;
  quality: GraphicsQuality;
  coins: number;
  stats: CareerStats;
  onSelectMode: (mode: GameMode) => void;
  onSelectDifficulty: (difficulty: DifficultyId) => void;
  onSelectCourtSize: (size: CourtSizeId) => void;
  onSelectTargetScore: (target: TargetScoreOption) => void;
  onSelectCameraMode: (cameraMode: CameraMode) => void;
  onToggleChaos: (enabled: boolean) => void;
  onToggleShotMeter: (enabled: boolean) => void;
  onToggleSkills: (enabled: boolean) => void;
  onSelectQuality: (quality: GraphicsQuality) => void;
  onOpenShop: () => void;
  onOpenInventory: () => void;
  onOpenStory: () => void;
  onOpenDungeon: () => void;
  onStart: () => void;
  onStartTwoPlayer: () => void;
  onStartMyCourt: () => void;
}

const DIFF_ACTIVE_STYLES: Record<DifficultyId, string> = {
  easy: 'bg-[#16a34a] text-white border-white',
  normal: 'bg-[#2563eb] text-white border-white',
  hard: 'bg-[#ea580c] text-white border-white',
  extreme: 'bg-[#dc2626] text-white border-white',
};

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  mode,
  difficulty,
  courtSize,
  targetScore,
  cameraMode,
  chaosEnabled,
  shotMeterEnabled,
  skillsEnabled,
  quality,
  coins,
  stats,
  onSelectMode,
  onSelectDifficulty,
  onSelectCourtSize,
  onSelectTargetScore,
  onSelectCameraMode,
  onToggleChaos,
  onToggleShotMeter,
  onToggleSkills,
  onSelectQuality,
  onOpenShop,
  onOpenInventory,
  onOpenStory,
  onOpenDungeon,
  onStart,
  onStartTwoPlayer,
  onStartMyCourt,
}) => {
  const [subPanel, setSubPanel] = useState<'none' | 'options' | 'stats'>('none');
  const activeDiff = DIFFICULTIES[difficulty];
  const fgPct =
    stats.totalShotsAttempted > 0
      ? Math.round((stats.totalShotsMade / stats.totalShotsAttempted) * 100)
      : 0;

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none px-3 py-3 sm:px-6 sm:py-5">
      {/* Reference-inspired floating center-upper arcade menu over live animated 16-bit court */}
      <div className="mx-auto my-auto flex w-full max-w-[490px] flex-col items-center text-center">
        {/* Stacked Chunky Outlined Multi-Color Pixel Logo for Hoop Story */}
        <svg
          viewBox="0 0 460 116"
          className="w-full max-w-[360px] sm:max-w-[420px] h-auto drop-shadow-[0_6px_0_rgba(0,0,0,0.85)]"
          role="img"
          aria-label="Hoop Story"
        >
          <defs>
            <linearGradient id="logoGold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fef3c7" />
              <stop offset="55%" stopColor="#fcd34d" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
            <linearGradient id="logoFlame" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fb923c" />
              <stop offset="55%" stopColor="#ea580c" />
              <stop offset="100%" stopColor="#c2410c" />
            </linearGradient>
          </defs>

          {/* Warm cream-to-gold chunky word */}
          <text
            x="230"
            y="54"
            textAnchor="middle"
            fontFamily="'Pixelify Sans', 'Silkscreen', monospace"
            fontWeight="700"
            fontSize="56"
            fill="url(#logoGold)"
            stroke="#000000"
            strokeWidth="10"
            paintOrder="stroke fill"
          >
            HOOP
          </text>

          {/* Vibrant sunset orange-red chunky word */}
          <text
            x="230"
            y="104"
            textAnchor="middle"
            fontFamily="'Pixelify Sans', 'Silkscreen', monospace"
            fontWeight="700"
            fontSize="52"
            fill="url(#logoFlame)"
            stroke="#000000"
            strokeWidth="10"
            paintOrder="stroke fill"
          >
            STORY
          </text>
        </svg>

        {/* Compact top utility buttons (Options | Featured Shop | Inventory | Stats) */}
        <div className="pointer-events-auto mt-2 grid w-full max-w-[450px] grid-cols-4 gap-1.5">
          <button
            type="button"
            data-testid="menu-options-btn"
            onClick={() => setSubPanel((p) => (p === 'options' ? 'none' : 'options'))}
            className={`border-2 border-black px-1.5 py-2 font-pixel text-[10px] sm:text-[11px] text-white pixel-shadow cursor-pointer shadow-[inset_0_3px_0_rgba(255,255,255,0.3),inset_0_-3px_0_rgba(0,0,0,0.45),3px_3px_0_#000] transition-transform active:translate-y-[1px] whitespace-nowrap ${
              subPanel === 'options' ? 'bg-[#3b82f6]' : 'bg-[#636b7c] hover:bg-[#757f94]'
            }`}
          >
            OPTIONS
          </button>

          <button
            type="button"
            data-testid="open-shop-btn"
            onClick={() => {
              setSubPanel('none');
              onOpenShop();
            }}
            className="border-2 border-black bg-[#b45309] hover:bg-[#d97706] px-1.5 py-2 font-pixel text-[10px] sm:text-[11px] text-[#fef08a] pixel-shadow cursor-pointer shadow-[inset_0_3px_0_rgba(255,255,255,0.35),inset_0_-3px_0_rgba(0,0,0,0.45),3px_3px_0_#000] transition-transform active:translate-y-[1px] whitespace-nowrap"
          >
            SHOP <span data-testid="title-coins">{coins}C</span>
          </button>

          <button
            type="button"
            data-testid="open-inventory-btn"
            onClick={() => {
              setSubPanel('none');
              onOpenInventory();
            }}
            className="border-2 border-black bg-[#7c3f1d] hover:bg-[#995027] px-1.5 py-2 font-pixel text-[10px] sm:text-[11px] text-[#fef3c7] pixel-shadow cursor-pointer shadow-[inset_0_3px_0_rgba(255,255,255,0.35),inset_0_-3px_0_rgba(0,0,0,0.45),3px_3px_0_#000] transition-transform active:translate-y-[1px] whitespace-nowrap"
          >
            INVENTORY
          </button>

          <button
            type="button"
            data-testid="menu-stats-btn"
            onClick={() => setSubPanel((p) => (p === 'stats' ? 'none' : 'stats'))}
            className={`border-2 border-black px-1.5 py-2 font-pixel text-[10px] sm:text-[11px] text-white pixel-shadow cursor-pointer shadow-[inset_0_3px_0_rgba(255,255,255,0.3),inset_0_-3px_0_rgba(0,0,0,0.45),3px_3px_0_#000] transition-transform active:translate-y-[1px] whitespace-nowrap ${
              subPanel === 'stats' ? 'bg-[#15803d]' : 'bg-[#636b7c] hover:bg-[#757f94]'
            }`}
          >
            STATS
          </button>
        </div>

        {/* Stacked Wide Beveled Pixel Menu Bars */}
        <div className="pointer-events-auto mt-2.5 flex w-full max-w-[450px] flex-col gap-2">
          {/* Bar 0: Story Mode World 1 + Endless Dungeon */}
          <div className="grid grid-cols-12 gap-2">
            <button
              type="button"
              data-testid="story-mode-btn"
              onClick={() => {
                setSubPanel('none');
                onOpenStory();
              }}
              className="col-span-7 border-2 border-black bg-[#d97706] hover:bg-[#f59e0b] px-2 py-2.5 font-pixel text-xs sm:text-sm tracking-wider text-[#fef9c3] pixel-shadow cursor-pointer shadow-[inset_0_4px_0_rgba(255,255,255,0.35),inset_0_-4px_0_rgba(0,0,0,0.45),4px_4px_0_#000] transition-transform active:translate-y-[2px] whitespace-nowrap"
            >
              STORY MODE
            </button>

            <button
              type="button"
              data-testid="dungeon-mode-btn"
              onClick={() => {
                setSubPanel('none');
                onOpenDungeon();
              }}
              className="col-span-5 border-2 border-black bg-[#7e22ce] hover:bg-[#9333ea] px-2 py-2.5 font-pixel text-xs sm:text-sm tracking-wide text-[#f3e8ff] pixel-shadow cursor-pointer shadow-[inset_0_4px_0_rgba(255,255,255,0.32),inset_0_-4px_0_rgba(0,0,0,0.45),4px_4px_0_#000] transition-transform active:translate-y-[2px] whitespace-nowrap"
            >
              DUNGEON
            </button>
          </div>

          {/* Bar 1: Sandbox 1v1 Play, 2P VS Roster Select, and My Court Practice */}
          <div className="grid grid-cols-12 gap-2">
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="col-span-5 border-2 border-black bg-[#434ca8] hover:bg-[#525dc4] px-2 py-2.5 font-pixel text-[11px] sm:text-xs tracking-wider text-white pixel-shadow cursor-pointer shadow-[inset_0_4px_0_rgba(255,255,255,0.32),inset_0_-4px_0_rgba(0,0,0,0.45),4px_4px_0_#000] transition-transform active:translate-y-[2px] whitespace-nowrap"
            >
              PLAY {mode === '2p' ? '2P' : '1V1'}
            </button>

            <button
              type="button"
              data-testid="play-2p-btn"
              onClick={onStartTwoPlayer}
              className="col-span-3 border-2 border-black bg-[#b91c1c] hover:bg-[#dc2626] px-2 py-2.5 font-pixel text-[11px] sm:text-xs tracking-wide text-white pixel-shadow cursor-pointer shadow-[inset_0_4px_0_rgba(255,255,255,0.32),inset_0_-4px_0_rgba(0,0,0,0.45),4px_4px_0_#000] transition-transform active:translate-y-[2px] whitespace-nowrap"
            >
              2P VS
            </button>

            <button
              type="button"
              data-testid="my-court-btn"
              onClick={onStartMyCourt}
              className="col-span-4 border-2 border-black bg-[#15803d] hover:bg-[#16a34a] px-2 py-2.5 font-pixel text-[11px] sm:text-xs tracking-wide text-[#fef08a] pixel-shadow cursor-pointer shadow-[inset_0_4px_0_rgba(255,255,255,0.32),inset_0_-4px_0_rgba(0,0,0,0.45),4px_4px_0_#000] transition-transform active:translate-y-[2px] whitespace-nowrap"
            >
              MY COURT
            </button>
          </div>

          {/* Bar 2: Wide Brick/Crimson Beveled Bar — 4-Tier Difficulty Modes directly clickable */}
          <div className="border-2 border-black bg-[#7e3b42] px-2.5 py-2 shadow-[inset_0_3px_0_rgba(255,255,255,0.22),inset_0_-4px_0_rgba(0,0,0,0.45),4px_4px_0_#000]">
            <div className="mb-1.5 flex items-center justify-between px-0.5 font-arcade text-[10px] text-white pixel-shadow">
              <span>CPU DIFFICULTY</span>
              <span className="text-[#fde047]">{activeDiff.shortDesc.toUpperCase()}</span>
            </div>
            <div role="group" aria-label="CPU Difficulty" className="grid grid-cols-4 gap-1.5">
              {DIFFICULTY_ORDER.map((diffId) => {
                const cfg = DIFFICULTIES[diffId];
                const selected = difficulty === diffId;
                return (
                  <button
                    key={diffId}
                    type="button"
                    data-testid={`diff-${diffId}`}
                    aria-pressed={selected}
                    onClick={() => onSelectDifficulty(diffId)}
                    className={`border-2 py-1.5 font-pixel text-[8px] sm:text-[9px] cursor-pointer whitespace-nowrap ${
                      selected
                        ? DIFF_ACTIVE_STYLES[diffId]
                        : 'border-black/70 bg-[#2d1619]/90 text-slate-200 hover:bg-[#442126]'
                    }`}
                  >
                    {cfg.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bar 3: Wide Warm Stone Beveled Bar — Court Size (Short / Medium / Long) directly clickable */}
          <div className="border-2 border-black bg-[#7c7872] px-2.5 py-2 shadow-[inset_0_3px_0_rgba(255,255,255,0.28),inset_0_-4px_0_rgba(0,0,0,0.45),4px_4px_0_#000]">
            <div className="mb-1.5 flex items-center justify-between px-0.5 font-arcade text-[10px] text-white pixel-shadow">
              <span>COURT SIZE</span>
              <span className="text-[#fef3c7]">{COURT_SIZES[courtSize].shortDesc.toUpperCase()}</span>
            </div>
            <div role="group" aria-label="Court Size" className="grid grid-cols-3 gap-1.5">
              {COURT_SIZE_ORDER.map((sizeId) => {
                const cfg = COURT_SIZES[sizeId];
                const selected = courtSize === sizeId;
                return (
                  <button
                    key={sizeId}
                    type="button"
                    data-testid={`court-${sizeId}`}
                    aria-pressed={selected}
                    onClick={() => onSelectCourtSize(sizeId)}
                    className={`border-2 py-1.5 font-pixel text-[8px] sm:text-[9px] cursor-pointer whitespace-nowrap ${
                      selected
                        ? 'border-white bg-[#1e293b] text-[#fde047]'
                        : 'border-black/65 bg-[#3f3d39]/90 text-slate-100 hover:bg-[#52504a]'
                    }`}
                  >
                    {cfg.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Inline Retro Sub-Drawer for OPTIONS (Mode / Rules) or STATS */}
        {subPanel === 'options' && (
          <div
            data-testid="menu-options-panel"
            className="pointer-events-auto mt-2.5 w-full max-w-[430px] border-2 border-white bg-[#0a0d16]/96 p-3 text-left text-white pixel-box"
          >
            <div className="flex items-center justify-between border-b border-white/25 pb-2">
              <span className="font-pixel text-[10px] text-[#fde047]">MATCH OPTIONS</span>
              <button
                type="button"
                onClick={() => setSubPanel('none')}
                className="border border-white/60 bg-[#b91c1c] px-2 py-0.5 font-pixel text-[8px] text-white cursor-pointer"
              >
                DONE
              </button>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              <div>
                <div className="mb-1 font-arcade text-[10px] text-slate-300">PLAYER MODE</div>
                <div className="grid grid-cols-2 border border-white/50 bg-[#05070c]">
                  <button
                    type="button"
                    onClick={() => onSelectMode('1p')}
                    className={`py-1.5 font-pixel text-[8px] cursor-pointer ${
                      mode === '1p' ? 'bg-[#2563eb] text-white' : 'text-slate-300'
                    }`}
                  >
                    1P
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectMode('2p')}
                    className={`border-l border-white/30 py-1.5 font-pixel text-[8px] cursor-pointer ${
                      mode === '2p' ? 'bg-[#dc2626] text-white' : 'text-slate-300'
                    }`}
                  >
                    2P
                  </button>
                </div>
              </div>

              <div>
                <div className="mb-1 font-arcade text-[10px] text-slate-300">COURT RULES</div>
                <div className="grid grid-cols-2 border border-white/50 bg-[#05070c]">
                  <button
                    type="button"
                    onClick={() => onToggleChaos(true)}
                    className={`py-1.5 font-pixel text-[8px] cursor-pointer ${
                      chaosEnabled ? 'bg-[#d97706] text-white' : 'text-slate-300'
                    }`}
                  >
                    CHAOS
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleChaos(false)}
                    className={`border-l border-white/30 py-1.5 font-pixel text-[8px] cursor-pointer ${
                      !chaosEnabled ? 'bg-[#334155] text-white' : 'text-slate-300'
                    }`}
                  >
                    STD
                  </button>
                </div>
              </div>

              <div>
                <div className="mb-1 font-arcade text-[10px] text-slate-300">SHOT METER</div>
                <div className="grid grid-cols-2 border border-white/50 bg-[#05070c]">
                  <button
                    type="button"
                    data-testid="shot-meter-on"
                    aria-pressed={shotMeterEnabled}
                    onClick={() => onToggleShotMeter(true)}
                    className={`py-1.5 font-pixel text-[8px] cursor-pointer ${
                      shotMeterEnabled ? 'bg-[#16a34a] text-white' : 'text-slate-300'
                    }`}
                  >
                    ON
                  </button>
                  <button
                    type="button"
                    data-testid="shot-meter-off"
                    aria-pressed={!shotMeterEnabled}
                    onClick={() => onToggleShotMeter(false)}
                    className={`border-l border-white/30 py-1.5 font-pixel text-[8px] cursor-pointer ${
                      !shotMeterEnabled ? 'bg-[#475569] text-white' : 'text-slate-300'
                    }`}
                  >
                    OFF
                  </button>
                </div>
              </div>

              <div>
                <div className="mb-1 font-arcade text-[10px] text-slate-300">ABILITIES (4-10S CD)</div>
                <div className="grid grid-cols-2 border border-white/50 bg-[#05070c]">
                  <button
                    type="button"
                    data-testid="skills-toggle-on"
                    aria-pressed={skillsEnabled}
                    onClick={() => onToggleSkills(true)}
                    className={`py-1.5 font-pixel text-[8px] cursor-pointer ${
                      skillsEnabled ? 'bg-[#7c3aed] text-white' : 'text-slate-300'
                    }`}
                  >
                    ON
                  </button>
                  <button
                    type="button"
                    data-testid="skills-toggle-off"
                    aria-pressed={!skillsEnabled}
                    onClick={() => onToggleSkills(false)}
                    className={`border-l border-white/30 py-1.5 font-pixel text-[8px] cursor-pointer ${
                      !skillsEnabled ? 'bg-[#475569] text-white' : 'text-slate-300'
                    }`}
                  >
                    OFF
                  </button>
                </div>
              </div>

              <div className="col-span-2">
                <div className="mb-1 font-arcade text-[10px] text-slate-300">
                  ROUNDS (FIRST TO WIN)
                </div>
                <div className="grid grid-cols-4 border border-white/50 bg-[#05070c]">
                  {TARGET_SCORE_OPTIONS.map((pts, idx) => (
                    <button
                      key={pts}
                      type="button"
                      data-testid={`rounds-${pts}`}
                      aria-pressed={targetScore === pts}
                      onClick={() => onSelectTargetScore(pts)}
                      className={`${idx > 0 ? 'border-l border-white/30 ' : ''}py-1.5 font-pixel text-[8px] cursor-pointer whitespace-nowrap ${
                        targetScore === pts ? 'bg-[#ea580c] text-white' : 'text-slate-300'
                      }`}
                    >
                      {pts}
                    </button>
                  ))}
                </div>
              </div>

              <div className="col-span-2">
                <div className="mb-1 font-arcade text-[10px] text-slate-300">
                  CAMERA VIEW
                </div>
                <div className="grid grid-cols-2 border border-white/50 bg-[#05070c]">
                  <button
                    type="button"
                    data-testid="camera-broadcast"
                    aria-pressed={cameraMode === 'broadcast'}
                    onClick={() => onSelectCameraMode('broadcast')}
                    className={`py-1.5 font-pixel text-[9px] cursor-pointer whitespace-nowrap ${
                      cameraMode === 'broadcast' ? 'bg-[#0284c7] text-white' : 'text-slate-300'
                    }`}
                  >
                    FULL COURT
                  </button>
                  <button
                    type="button"
                    data-testid="camera-follow"
                    aria-pressed={cameraMode === 'follow'}
                    onClick={() => onSelectCameraMode('follow')}
                    className={`border-l border-white/30 py-1.5 font-pixel text-[9px] cursor-pointer whitespace-nowrap ${
                      cameraMode === 'follow' ? 'bg-[#0d9488] text-white' : 'text-slate-300'
                    }`}
                  >
                    FOLLOW PLAYER
                  </button>
                </div>
              </div>

              <div className="col-span-2">
                <div className="mb-1 font-arcade text-[10px] text-slate-300">
                  GRAPHICS QUALITY
                </div>
                <div className="grid grid-cols-3 border border-white/50 bg-[#05070c]">
                  {(['low', 'medium', 'high'] as const).map((q, idx) => (
                    <button
                      key={q}
                      type="button"
                      data-testid={`quality-${q}`}
                      aria-pressed={quality === q}
                      onClick={() => onSelectQuality(q)}
                      className={`${idx > 0 ? 'border-l border-white/30 ' : ''}py-1.5 font-pixel text-[9px] cursor-pointer whitespace-nowrap ${
                        quality === q ? 'bg-[#0284c7] text-white' : 'text-slate-300'
                      }`}
                    >
                      {q === 'medium' ? 'MEDIUM' : q.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {subPanel === 'stats' && (
          <div
            data-testid="menu-stats-panel"
            className="pointer-events-auto mt-2.5 w-full max-w-[430px] border-2 border-white bg-[#0a0d16]/96 p-3 text-white pixel-box"
          >
            <div className="flex items-center justify-between border-b border-white/25 pb-2">
              <span className="font-pixel text-[10px] text-[#fde047]">CAREER STATS</span>
              <button
                type="button"
                onClick={() => setSubPanel('none')}
                className="border border-white/60 bg-[#b91c1c] px-2 py-0.5 font-pixel text-[8px] text-white cursor-pointer"
              >
                DONE
              </button>
            </div>
            <div className="mt-2.5 grid grid-cols-4 gap-1.5 text-center">
              <div className="border border-white/25 bg-[#05070c] p-1.5">
                <div className="font-arcade text-[9px] text-slate-400">WINS</div>
                <div className="mt-0.5 font-score text-xs text-white">{stats.wins}</div>
              </div>
              <div className="border border-white/25 bg-[#05070c] p-1.5">
                <div className="font-arcade text-[9px] text-slate-400">PTS</div>
                <div className="mt-0.5 font-score text-xs text-[#fde047]">{stats.totalPoints}</div>
              </div>
              <div className="border border-white/25 bg-[#05070c] p-1.5">
                <div className="font-arcade text-[9px] text-slate-400">BLK</div>
                <div className="mt-0.5 font-score text-xs text-[#38bdf8]">{stats.totalBlocks}</div>
              </div>
              <div className="border border-white/25 bg-[#05070c] p-1.5">
                <div className="font-arcade text-[9px] text-slate-400">STL</div>
                <div className="mt-0.5 font-score text-xs text-[#4ade80]">{stats.totalSteals}</div>
              </div>
              <div className="border border-white/25 bg-[#05070c] p-1.5">
                <div className="font-arcade text-[9px] text-slate-400">DUNKS</div>
                <div className="mt-0.5 font-score text-xs text-[#fb923c]">{stats.totalDunks}</div>
              </div>
              <div className="border border-white/25 bg-[#05070c] p-1.5">
                <div className="font-arcade text-[9px] text-slate-400">AND-1</div>
                <div className="mt-0.5 font-score text-xs text-[#c084fc]">{stats.totalAndOnes}</div>
              </div>
              <div className="border border-white/25 bg-[#05070c] p-1.5 col-span-2">
                <div className="font-arcade text-[9px] text-slate-400">FG MADE / ATT</div>
                <div className="mt-0.5 font-score text-xs text-white">
                  {stats.totalShotsMade}/{stats.totalShotsAttempted} ({fgPct}%)
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom single-line white pixel-shadow control hint */}
      <div className="mx-auto text-center font-pixel text-[8px] sm:text-[10px] leading-relaxed text-white pixel-shadow">
        {mode === '1p' ? (
          <span>
            TAP W DRIBBLE · HOLD GREEN SHOOT · A/D LEAN ARC · S SKILL · P PAUSE
          </span>
        ) : (
          <span>
            P1: W + A/D + S SKILL · P2: UP + LEFT/RIGHT + DOWN SKILL · P PAUSE
          </span>
        )}
      </div>
    </div>
  );
};
