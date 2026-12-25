import React from 'react';
import { getCharacterById } from '../game/characters';
import type {
  AndOneReplayState,
  ContestFeedback,
  FreeThrowState,
  HudSnapshot,
  ScreenPoint,
  ShotMeterState,
  ShotTimingGrade,
} from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onTriggerSkill: (team?: 'blue' | 'red') => void;
  onToggleFinishingFx: () => void;
  onTouchTeamDown: (team: 'blue' | 'red') => void;
  onTouchTeamUp: (team: 'blue' | 'red') => void;
}

function formatScoreLed(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(3, '0');
}

function getContestColor(percent: number): { bar: string; text: string } {
  if (percent < 15) return { bar: '#22c55e', text: '#86efac' };
  if (percent < 40) return { bar: '#84cc16', text: '#bef264' };
  if (percent < 70) return { bar: '#eab308', text: '#fde047' };
  if (percent < 90) return { bar: '#f97316', text: '#fdba74' };
  return { bar: '#ef4444', text: '#fca5a5' };
}

function getGradeStyle(grade: ShotTimingGrade): { text: string; color: string } {
  if (grade === 'PERFECT') return { text: 'GREEN!', color: '#4ade80' };
  if (grade === 'SLIGHTLY EARLY') return { text: 'SLIGHTLY EARLY', color: '#fde047' };
  if (grade === 'SLIGHTLY LATE') return { text: 'SLIGHTLY LATE', color: '#fde047' };
  return { text: grade, color: '#f87171' };
}

/**
 * Smooth VERTICAL 16-bit Shot Contest Bar anchored right next to the DEFENDING player!
 */
const DefenderContestBadge: React.FC<{
  feedback: ContestFeedback;
  pos: ScreenPoint | null;
}> = ({ feedback, pos }) => {
  const palette = getContestColor(feedback.percent);
  const leftPct = pos ? pos.x : 50;
  const topPct = pos ? pos.y : 34;
  const fillPct = Math.max(4, Math.min(100, feedback.percent));

  return (
    <div
      data-testid="contest-bar"
      className="pointer-events-none fixed z-25 -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5"
      style={{
        left: `${leftPct}%`,
        top: `${topPct}%`,
      }}
    >
      {/* Smooth Vertical Contest Fill Gauge */}
      <div className="relative h-[86px] w-[18px] border-2 border-white bg-[#05070c]/95 p-[2px] pixel-box overflow-hidden">
        <div
          className="absolute bottom-[2px] left-[2px] right-[2px] transition-[height,background-color] duration-100 ease-out"
          style={{
            height: `calc(${fillPct}% - 4px)`,
            minHeight: '3px',
            backgroundColor: palette.bar,
          }}
        />
        <div
          className="absolute left-0 right-0 h-[2px] bg-white transition-[bottom] duration-100 ease-out"
          style={{
            bottom: `calc(${Math.min(96, fillPct)}% - 1px)`,
          }}
        />
      </div>

      {/* Compact Vertical Readout */}
      <div className="border-2 border-white bg-[#05070c]/92 px-1.5 py-1 pixel-box text-left">
        <div className="font-pixel text-[6px] sm:text-[7px] text-slate-300 leading-none">
          {feedback.perspective === 'defense' ? 'DEF' : 'CONTEST'}
        </div>
        <div
          className="mt-1 font-score text-[11px] sm:text-xs leading-none"
          style={{ color: palette.text }}
        >
          {feedback.percent}%
        </div>
        <div
          className="mt-0.5 max-w-[82px] font-pixel text-[6px] sm:text-[7px] leading-tight"
          style={{ color: palette.text }}
        >
          {feedback.label}
        </div>
      </div>
    </div>
  );
};

/**
 * Rising GREEN Vertical Shot Meter anchored beside the shooting player!
 * Rising emerald bar indicates charge-up; releasing inside the glowing top GREEN zone guarantees a GREEN!
 */
const PlayerShotMeter: React.FC<{
  meter: ShotMeterState;
  pos: ScreenPoint | null;
  enabled: boolean;
}> = ({ meter, pos, enabled }) => {
  const leftPct = pos ? pos.x : 38;
  const topPct = pos ? pos.y : 52;

  const inGreen =
    !meter.isDecaying && meter.progress >= meter.sweetStart && meter.progress <= meter.sweetEnd;
  const isOver = meter.isDecaying || meter.progress > meter.sweetEnd;
  const fillGradient = meter.isDecaying
    ? 'linear-gradient(to top, #991b1b, #ea580c, #fbbf24)'
    : isOver
      ? 'linear-gradient(to top, #b91c1c, #ef4444, #fca5a5)'
      : inGreen
        ? 'linear-gradient(to top, #16a34a, #4ade80, #bbf7d0)'
        : 'linear-gradient(to top, #15803d, #22c55e, #86efac)';
  const labelColor = meter.isDecaying
    ? '#fb923c'
    : !meter.readyToShoot
      ? '#a7f3d0'
      : inGreen
        ? '#4ade80'
        : isOver
          ? '#f87171'
          : '#86efac';
  const clampedFill = Math.max(0, Math.min(100, meter.progress * 100));

  return (
    <>
      {enabled && meter.active && (
        <div
          data-testid="shot-meter"
          className="pointer-events-none fixed z-25 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
          style={{
            left: `${leftPct}%`,
            top: `${topPct}%`,
          }}
        >
          <div
            className={`relative h-[112px] w-[26px] border-2 bg-[#060913]/95 p-[2px] pixel-box ${
              meter.isDecaying
                ? 'border-[#ef4444] shadow-[0_0_16px_rgba(239,68,68,0.85)]'
                : inGreen
                  ? 'border-[#4ade80] shadow-[0_0_18px_rgba(74,222,128,0.95)]'
                  : 'border-white'
            }`}
          >
            {/* Subtle horizontal gauge tick marks */}
            <div className="pointer-events-none absolute inset-x-[2px] top-[25%] h-px bg-white/15" />
            <div className="pointer-events-none absolute inset-x-[2px] top-[50%] h-px bg-white/15" />
            <div className="pointer-events-none absolute inset-x-[2px] top-[75%] h-px bg-white/15" />

            {/* Top GREEN Perfect Release Target Zone */}
            <div
              data-testid="shot-meter-green-zone"
              className="absolute left-[2px] right-[2px] border-y-2 border-[#d1fae5]"
              style={{
                bottom: `${meter.sweetStart * 100}%`,
                height: `${Math.max(5, (meter.sweetEnd - meter.sweetStart) * 100)}%`,
                backgroundColor: inGreen ? 'rgba(74, 222, 128, 0.45)' : 'rgba(16, 185, 129, 0.24)',
              }}
            />

            {/* Min-Hold Dribble Toss Threshold Line near bottom */}
            <div
              className="absolute left-0 right-0 h-[2px] bg-white/80 z-10"
              style={{ bottom: `${meter.dribbleThreshold * 100}%` }}
            />

            {/* Rising / Decaying Charge Fill Bar */}
            <div
              data-testid="shot-meter-rising-fill"
              className="absolute bottom-[2px] left-[2px] right-[2px]"
              style={{
                height: `calc(${clampedFill}% - 3px)`,
                minHeight: clampedFill > 0.5 ? '3px' : '0px',
                backgroundImage: fillGradient,
                boxShadow: meter.isDecaying
                  ? '0 0 10px rgba(239,68,68,0.85)'
                  : inGreen
                    ? '0 0 10px rgba(74,222,128,0.9)'
                    : '0 0 6px rgba(34,197,94,0.65)',
              }}
            />

            {/* Crisp White Leading-Edge Bar */}
            <div
              className="absolute -left-[3px] -right-[3px] h-[4px] bg-white border border-black z-20"
              style={{ bottom: `calc(${Math.min(98, clampedFill)}% - 2px)` }}
            />
          </div>
          <span
            className="mt-1 font-pixel text-[8px] pixel-shadow whitespace-nowrap"
            style={{ color: labelColor }}
          >
            {meter.isDecaying
              ? 'DROPPING!'
              : !meter.readyToShoot
                ? 'DRIBBLE'
                : inGreen
                  ? 'GREEN!'
                  : isOver
                    ? 'LATE!'
                    : 'CHARGE'}
          </span>
        </div>
      )}

      {/* Brief Post-Release Timing Grade Callout */}
      {meter.lastGrade && meter.lastGradeTimer > 0 && (
        <div
          data-testid="shot-timing-grade"
          className="pointer-events-none fixed z-25 -translate-x-1/2 -translate-y-1/2 font-pixel text-[9px] sm:text-[10px] pixel-shadow whitespace-nowrap"
          style={{
            left: `${leftPct}%`,
            top: `${Math.max(18, topPct - 11)}%`,
            color: getGradeStyle(meter.lastGrade).color,
          }}
        >
          {getGradeStyle(meter.lastGrade).text}
        </div>
      )}
    </>
  );
};

/**
 * Interactive AND-1 Free Throw Timing Bar + Defender Space-Spam Distraction Gauge
 */
const FreeThrowOverlay: React.FC<{ ft: FreeThrowState; isHuman: boolean; is2p: boolean }> = ({
  ft,
  isHuman,
  is2p,
}) => {
  const distractPct = Math.round(Math.max(0, Math.min(1, ft.distractionMeter)) * 100);
  const shakePx =
    ft.distractShake > 0.01 ? Math.sin(ft.distractCount * 2.9) * ft.distractShake * 9 : 0;
  const timeLeft = Math.max(0, ft.timeLeft ?? 5);
  const lowTime = timeLeft <= 2.0;

  return (
    <div
      data-testid="free-throw-bar"
      className="pointer-events-none fixed left-1/2 top-[22%] z-30 w-[300px] sm:w-[390px] border-2 border-white bg-[#05070c]/95 px-3.5 py-2.5 text-center pixel-box transition-transform duration-75"
      style={{
        transform: `translate(calc(-50% + ${shakePx.toFixed(1)}px), 0)`,
      }}
    >
      <div className="flex items-center justify-between font-pixel text-[10px] sm:text-xs">
        <span className="text-[#38bdf8]">AND-1 FREE THROW</span>
        <span
          data-testid="ft-countdown-timer"
          className={`px-1.5 py-0.5 border font-score text-xs ${
            lowTime
              ? 'border-red-400 bg-red-950/80 text-red-300'
              : 'border-amber-400/70 bg-amber-950/60 text-[#fde047]'
          }`}
        >
          {timeLeft.toFixed(1)}S
        </span>
      </div>

      {/* Oscillating Free Throw Gauge */}
      <div className="relative mt-2 h-5 w-full border-2 border-white bg-[#141926]">
        <div
          className="absolute top-0 bottom-0 bg-[#22c55e]/85 border-x-2 border-[#bbf7d0]"
          style={{
            left: `${ft.sweetStart * 100}%`,
            width: `${(ft.sweetEnd - ft.sweetStart) * 100}%`,
          }}
        />
        <div
          className="absolute -top-1 -bottom-1 w-2 -translate-x-1/2 border border-black bg-white shadow-[0_0_8px_#ffffff]"
          style={{ left: `${ft.meterPos * 100}%` }}
        />
      </div>

      {/* Defender Distraction Meter */}
      <div className="mt-2 flex items-center gap-2">
        <span className="font-pixel text-[7px] text-[#fb923c] whitespace-nowrap">DISTRACT</span>
        <div className="relative h-2.5 flex-1 border border-white/60 bg-[#121722] overflow-hidden">
          <div
            data-testid="ft-distract-fill"
            className="h-full transition-[width] duration-75"
            style={{
              width: `${distractPct}%`,
              backgroundColor: distractPct > 65 ? '#ef4444' : '#f97316',
            }}
          />
        </div>
        <span className="font-score text-[10px] text-[#fde047] w-8 text-right">{distractPct}%</span>
      </div>

      <div className="mt-1.5 font-arcade text-[11px] text-white">
        {ft.resultText ? (
          <span className={ft.made ? 'text-[#4ade80]' : 'text-[#fde047]'}>{ft.resultText}</span>
        ) : !isHuman ? (
          <span className="text-[#fde047]">SPAM SPACE TO DISTRACT CPU</span>
        ) : is2p ? (
          <span>SHOOTER: W/UP IN GREEN · DEFENDER: SPAM SPACE TO DISTRACT</span>
        ) : (
          <span>PRESS W / SPACE IN GREEN FOR SWISH</span>
        )}
      </div>
    </div>
  );
};

/**
 * Rewind Instant Replay Frame for AND-1 Plays (clean REPLAY label only)
 */
const AndOneReplayOverlay: React.FC<{ replay: AndOneReplayState }> = ({ replay }) => {
  const sec = Math.floor(replay.elapsed);
  const hundredths = Math.floor((replay.elapsed - sec) * 100);
  const timecode = `00:0${Math.min(9, sec)}.${String(hundredths).padStart(2, '0')}`;

  return (
    <div
      data-testid="and-one-replay-frame"
      className="pointer-events-none fixed inset-0 z-25 p-4 sm:p-6 flex flex-col justify-between"
    >
      {/* Broadcast Viewfinder Corner Brackets */}
      <div className="fixed left-4 top-4 h-8 w-8 border-l-4 border-t-4 border-white/90" />
      <div className="fixed right-4 top-4 h-8 w-8 border-r-4 border-t-4 border-white/90" />
      <div className="fixed left-4 bottom-4 h-8 w-8 border-l-4 border-b-4 border-white/90" />
      <div className="fixed right-4 bottom-4 h-8 w-8 border-r-4 border-b-4 border-white/90" />

      {/* Top Clean REPLAY Tag & Timecode */}
      <div className="mt-14 sm:mt-16 flex items-center justify-between px-3">
        <div
          data-testid="and-one-replay-label"
          className="border-2 border-white bg-[#090d16]/92 px-3.5 py-1.5 pixel-box"
        >
          <span className="font-pixel text-xs sm:text-sm tracking-widest text-[#fde047]">
            REPLAY
          </span>
        </div>
        <div
          data-testid="and-one-replay-timecode"
          className="border-2 border-white bg-[#090d16]/92 px-3 py-1.5 font-score text-xs sm:text-sm text-white pixel-box"
        >
          {timecode}
        </div>
      </div>

      {/* Bottom Clean REPLAY Crawl */}
      <div className="mb-10 mx-auto border-2 border-white/80 bg-[#070b14]/92 px-4 py-1.5 text-center pixel-box">
        <span className="font-pixel text-xs tracking-widest text-white">REPLAY</span>
      </div>
    </div>
  );
};

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  muted,
  onToggleMute,
  onPause,
  onRestart,
  onTriggerSkill,
  onToggleFinishingFx,
  onTouchTeamDown,
  onTouchTeamUp,
}) => {
  const isMyCourt = hud.mode === 'my_court';
  const ftIsHuman =
    hud.freeThrow !== null && (hud.freeThrow.shooterTeam === 'blue' || hud.mode === '2p');
  const activeChar = getCharacterById(hud.activeCharacterId);
  const p2Char = getCharacterById(hud.p2CharacterId);
  const abilityReady = hud.abilityReady;
  const abilityCdPct =
    hud.abilityMaxCooldown > 0
      ? Math.max(0, Math.min(100, (1 - hud.abilityCooldown / hud.abilityMaxCooldown) * 100))
      : 100;
  const p2AbilityCdPct =
    hud.p2AbilityMaxCooldown > 0
      ? Math.max(0, Math.min(100, (1 - hud.p2AbilityCooldown / hud.p2AbilityMaxCooldown) * 100))
      : 100;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-2.5 sm:p-3.5">
      {/* 4-Second Broadcast REC AND-1 Contact Replay Frame */}
      {hud.andOneReplay?.active && <AndOneReplayOverlay replay={hud.andOneReplay} />}

      {/* Ability Slow-Mo Subtle Edge Vignette */}
      {hud.slomoActive && !hud.andOneReplay?.active && (
        <div
          data-testid="slomo-badge"
          className="pointer-events-none fixed inset-0 z-10 border-[4px] border-[#a855f7]/70"
        >
          <div className="mx-auto mt-[82px] w-fit border-2 border-[#c084fc] bg-[#1e1038]/92 px-3 py-1 font-pixel text-[9px] text-[#e9d5ff] pixel-box">
            SLOW MOTION
          </div>
        </div>
      )}

      {/* Signature Ability Mini Cutscene Letterbox & Callout */}
      {hud.abilityCamera?.active && !hud.andOneReplay?.active && (
        <div
          data-testid="ability-cutscene-overlay"
          className="pointer-events-none fixed inset-0 z-15 flex flex-col justify-between"
        >
          <div
            className="h-9 sm:h-11 w-full bg-black/92 border-b-2 flex items-center justify-center px-4"
            style={{ borderColor: hud.abilityCamera.accentHex }}
          >
            <span className="font-pixel text-xs sm:text-sm tracking-widest text-white">
              {hud.abilityCamera.characterName.toUpperCase()} ·{' '}
              <span style={{ color: hud.abilityCamera.accentHex }}>
                {hud.abilityCamera.abilityName.toUpperCase()}
              </span>
            </span>
          </div>
          <div
            className="h-8 sm:h-10 w-full bg-black/92 border-t-2"
            style={{ borderColor: hud.abilityCamera.accentHex }}
          />
        </div>
      )}

      {/* Cinematic Posterizer Cutscene Letterbox Bars */}
      {hud.posterizerActive && (
        <>
          <div
            data-testid="posterizer-cutscene"
            className="pointer-events-none fixed inset-x-0 top-0 z-15 h-7 sm:h-9 bg-black/92 border-b-2 border-[#facc15]/80"
          />
          <div className="pointer-events-none fixed inset-x-0 bottom-0 z-15 h-7 sm:h-9 bg-black/92 border-t-2 border-[#facc15]/80" />
        </>
      )}

      {/* Top Row: Optional My Court Finishing FX Toggle (left) + Centered 16-bit LED Scoreboard + Utility Buttons (right) */}
      <div className="relative z-20 flex w-full items-start justify-between gap-2 sm:justify-center">
        {/* My Court Live Finishing FX ON/OFF Toggle */}
        {isMyCourt && (
          <div className="pointer-events-auto sm:absolute sm:left-0 sm:top-0 flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              tabIndex={-1}
              data-testid="my-court-finishing-toggle"
              aria-pressed={hud.finishingEffectsEnabled}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleFinishingFx();
              }}
              className={`border-2 border-white px-2.5 py-2 font-pixel text-[8px] sm:text-[9px] whitespace-nowrap cursor-pointer pixel-box transition-colors ${
                hud.finishingEffectsEnabled
                  ? 'bg-[#d97706] hover:bg-[#f59e0b] text-[#fef9c3]'
                  : 'bg-[#1e293b] hover:bg-[#334155] text-slate-300'
              }`}
            >
              FINISH FX: {hud.finishingEffectsEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        )}

        <div
          aria-label="Match Scoreboard"
          className="flex items-stretch border-2 border-white bg-[#05070c] text-white pixel-box shrink-0"
        >
          {isMyCourt ? (
            <>
              <div className="flex flex-col items-center justify-center px-3 py-1.5 sm:px-4 sm:py-2">
                <span className="font-pixel text-[8px] sm:text-[10px] tracking-wider text-[#4ade80]">
                  MY COURT
                </span>
                <span className="mt-1 font-arcade text-[10px] sm:text-xs leading-none text-slate-200 whitespace-nowrap">
                  OPEN PRACTICE
                </span>
              </div>

              <div className="flex flex-col items-center justify-center border-l-2 border-white/75 px-3 py-1.5 sm:px-4 sm:py-2">
                <span className="font-pixel text-[8px] sm:text-[10px] tracking-wider text-[#fde047]">
                  BUCKETS
                </span>
                <span
                  data-testid="score-blue"
                  className="mt-1 font-score text-sm sm:text-xl leading-none tracking-widest text-white"
                >
                  {formatScoreLed(hud.blueScore)}
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col items-center justify-center px-2.5 py-1.5 sm:px-4 sm:py-2">
                <span className="font-pixel text-[8px] sm:text-[10px] tracking-wider text-[#f8fafc]">
                  HOME
                </span>
                <span
                  data-testid="score-blue"
                  className="mt-1 font-score text-sm sm:text-xl leading-none tracking-widest text-[#f8fafc]"
                >
                  {formatScoreLed(hud.blueScore)}
                </span>
              </div>

              <div className="flex flex-col items-center justify-center border-x-2 border-white/75 px-2.5 py-1.5 sm:px-4 sm:py-2 text-center">
                <span className="font-pixel text-[9px] sm:text-[11px] text-[#facc15] whitespace-nowrap">
                  {hud.mode === 'dungeon' && hud.dungeonFloor
                    ? `FLR ${hud.dungeonFloor}`
                    : `RND ${hud.roundNumber}`}
                </span>
                <span className="mt-1 font-score text-[10px] sm:text-xs leading-none text-[#ef4444] whitespace-nowrap">
                  {hud.mode === '2p'
                    ? '2P VS'
                    : hud.mode === 'story'
                      ? 'STORY'
                      : hud.mode === 'dungeon'
                        ? 'DUNGEON'
                        : hud.difficulty.toUpperCase()}
                </span>
              </div>

              <div className="flex flex-col items-center justify-center px-2.5 py-1.5 sm:px-4 sm:py-2">
                <span className="font-pixel text-[9px] sm:text-[11px] tracking-wider text-[#f8fafc]">
                  {hud.mode === '2p' ? 'AWAY' : 'CPU'}
                </span>
                <span
                  data-testid="score-red"
                  className="mt-1 font-score text-sm sm:text-xl leading-none tracking-widest text-[#f8fafc]"
                >
                  {formatScoreLed(hud.redScore)}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Top-Right Compact 16-Bit Square Utility Buttons */}
        <div className="pointer-events-auto sm:absolute sm:right-0 sm:top-0 flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title="Mute (M)"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center border-2 border-white bg-[#05070c] text-white hover:bg-[#132968] transition-colors cursor-pointer pixel-box"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              {muted ? (
                <path d="M22 9l-6 6M16 9l6 6" />
              ) : (
                <path d="M15.5 8.5a5 5 0 010 7M19 5a10 10 0 010 14" />
              )}
            </svg>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Restart match"
            title="Restart (R)"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center border-2 border-white bg-[#05070c] text-white hover:bg-[#132968] transition-colors cursor-pointer pixel-box"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square">
              <path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
            </svg>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause game"
            title="Pause (P / Esc)"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center border-2 border-white bg-[#05070c] text-white hover:bg-[#132968] transition-colors cursor-pointer pixel-box"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5" fill="currentColor">
              <rect x="6" y="5" width="4" height="14" />
              <rect x="14" y="5" width="4" height="14" />
            </svg>
          </button>
        </div>
      </div>

      {/* Quiet unboxed arena, stage/floor & modifier kicker */}
      <div className="relative z-20 mt-2.5 text-center font-pixel text-[10px] sm:text-xs tracking-wide text-[#fde047] pixel-shadow">
        {hud.storyStageTitle
          ? `${hud.storyStageTitle.toUpperCase()} · ${hud.arenaName.toUpperCase()} · FIRST TO ${hud.targetScore}`
          : hud.mode === 'dungeon' && hud.dungeonFloor
            ? `DUNGEON FLOOR ${hud.dungeonFloor} · ${hud.modifierName.toUpperCase()}`
            : `${hud.arenaName.toUpperCase()} · ${hud.courtSize.toUpperCase()} COURT · ${hud.modifierName.toUpperCase()}`}
      </div>

      {/* Player-Anchored Smooth Vertical Shot Contest Bar right next to the DEFENDING player! */}
      {hud.contestFeedback && !hud.freeThrow?.active && !isMyCourt && (
        <DefenderContestBadge feedback={hud.contestFeedback} pos={hud.contestScreenPos} />
      )}

      {/* Player-Anchored Smooth Rising GREEN Vertical Shot Meter right next to the SHOOTING player! */}
      {!hud.freeThrow?.active && (
        <PlayerShotMeter
          meter={hud.shotMeter}
          pos={hud.shotMeterScreenPos}
          enabled={hud.shotMeterEnabled}
        />
      )}

      {/* Interactive AND-1 Free Throw Timing Bar + Distraction Gauge */}
      {hud.freeThrow?.active && (
        <FreeThrowOverlay ft={hud.freeThrow} isHuman={ftIsHuman} is2p={hud.mode === '2p'} />
      )}

      {/* Out-of-Bounds 3-2-1 Inbound Ball Drop Countdown Overlay */}
      {hud.inboundCountdownTimer > 0 && !hud.freeThrow?.active && (
        <div
          data-testid="oob-countdown"
          className="pointer-events-none fixed left-1/2 top-[38%] z-30 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
        >
          <div className="border-2 border-[#fde047] bg-[#070b18]/95 px-4 py-2 text-center pixel-box">
            <div className="font-pixel text-[9px] sm:text-[10px] tracking-widest text-[#38bdf8]">
              OUT OF BOUNDS · BALL DROP IN
            </div>
            <div className="mt-1 font-score text-4xl sm:text-5xl leading-none text-[#fde047] pixel-shadow">
              {Math.max(1, Math.min(3, Math.ceil((hud.inboundCountdownTimer / 2.4) * 3)))}
            </div>
            <div className="mt-1 font-arcade text-[10px] text-white/90">
              {hud.inboundTeam === 'blue' ? 'HOME INBOUND SIDE' : 'CPU INBOUND SIDE'}
            </div>
          </div>
        </div>
      )}

      {/* Comic Callout Graphic (AND-1 / DUNK / POSTERIZER — none for steals/blocks!) */}
      {hud.comicCallout && (
        <div
          data-testid="comic-callout"
          className="pointer-events-none fixed left-1/2 top-[33%] z-30 -translate-x-1/2 -translate-y-1/2 -rotate-6"
        >
          <svg
            viewBox="0 0 360 136"
            className="w-[240px] sm:w-[325px] h-auto drop-shadow-[6px_6px_0_rgba(0,0,0,0.95)]"
            role="status"
            aria-label={hud.comicCallout.text}
          >
            <polygon
              points="180,4 214,28 270,8 272,44 348,36 302,72 354,106 284,102 268,132 214,106 180,132 146,106 92,132 76,102 6,106 58,72 12,36 88,44 90,8 146,28"
              fill={
                hud.comicCallout.variant === 'posterizer'
                  ? '#dc2626'
                  : hud.comicCallout.variant === 'and1'
                    ? '#2563eb'
                    : hud.comicCallout.variant === 'jelly'
                      ? '#0891b2'
                      : '#eab308'
              }
              stroke="#000000"
              strokeWidth="6"
              strokeLinejoin="miter"
            />
            <polygon
              points="180,18 208,38 254,22 256,50 314,48 282,72 320,96 266,92 252,114 208,96 180,114 152,96 108,114 94,92 40,96 78,72 46,48 104,50 106,22 152,38"
              fill={
                hud.comicCallout.variant === 'posterizer'
                  ? '#facc15'
                  : hud.comicCallout.variant === 'and1'
                    ? '#38bdf8'
                    : hud.comicCallout.variant === 'jelly'
                      ? '#67e8f9'
                      : '#fef08a'
              }
              stroke="#000000"
              strokeWidth="3"
            />
            <text
              x="180"
              y="78"
              textAnchor="middle"
              fontFamily="'Pixelify Sans', 'Silkscreen', monospace"
              fontWeight="700"
              fontSize={hud.comicCallout.variant === 'posterizer' ? '28' : '32'}
              fill="#ffffff"
              stroke="#000000"
              strokeWidth="9"
              paintOrder="stroke fill"
            >
              {hud.comicCallout.text}
            </text>
            {hud.comicCallout.subtext && (
              <text
                x="180"
                y="104"
                textAnchor="middle"
                fontFamily="'Pixelify Sans', 'Silkscreen', monospace"
                fontWeight="700"
                fontSize="13"
                fill="#000000"
              >
                {hud.comicCallout.subtext}
              </text>
            )}
          </svg>
        </div>
      )}

      {/* Transient 16-bit Event Callout Banner */}
      {hud.banner && !hud.freeThrow?.active && (
        <div className="relative z-20 mx-auto mt-1.5 flex flex-col items-center text-center">
          <div
            className={`border-2 border-white px-4 py-1.5 pixel-box ${
              hud.banner.team === 'blue'
                ? 'bg-[#132968] text-white'
                : hud.banner.team === 'red'
                  ? 'bg-[#991b1b] text-white'
                  : 'bg-[#05070c] text-[#fde047]'
            }`}
          >
            <div className="font-pixel text-xs sm:text-base tracking-wider leading-tight pixel-shadow">
              {hud.banner.title}
            </div>
            <div className="mt-0.5 font-arcade text-[11px] text-white/95">{hud.banner.subtitle}</div>
          </div>
        </div>
      )}

      {/* Paint Post-Up Action Hint */}
      {hud.postUpActive && hud.phase === 'playing' && !hud.freeThrow?.active && !hud.andOneReplay?.active && (
        <div
          data-testid="post-up-indicator"
          className="pointer-events-none mx-auto mb-1 border-2 border-[#fde047] bg-[#070b16]/90 px-3 py-1 font-pixel text-[10px] sm:text-xs text-[#fde047] pixel-box"
        >
          POST UP · LEAN BACK FADEAWAY · HOLD HOOK SHOT
        </div>
      )}

      {/* Bottom Area: Equipped Character Signature Ability, Mobile Touch Pads & Desktop Control Line */}
      <div className="relative z-20 mt-auto flex w-full flex-col gap-2">
        {hud.skillsEnabled && hud.phase === 'playing' && !hud.freeThrow?.active && !hud.andOneReplay?.active && (
          <div className="pointer-events-auto flex items-center justify-between gap-2">
            <button
              type="button"
              tabIndex={-1}
              data-testid="skill-hud-btn"
              disabled={!abilityReady}
              onClick={(e) => {
                e.currentTarget.blur();
                onTriggerSkill('blue');
              }}
              className={`relative overflow-hidden border-2 px-3 py-1.5 text-left pixel-box transition-all ${
                hud.abilityActiveTimer > 0
                  ? 'border-[#fde047] bg-[#581c87] text-white shadow-[0_0_12px_rgba(250,204,21,0.75)]'
                  : abilityReady
                    ? 'border-[#4ade80] bg-[#0f1d45] hover:bg-[#1a2f6b] text-white cursor-pointer'
                    : 'border-white/40 bg-[#090d1a]/90 text-slate-300 cursor-not-allowed'
              }`}
            >
              <div
                className="absolute bottom-0 left-0 h-1 transition-[width] duration-75"
                style={{
                  width: `${abilityCdPct}%`,
                  backgroundColor: abilityReady ? '#4ade80' : '#38bdf8',
                }}
              />
              <div className="flex items-center gap-2.5">
                <span
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center border border-white/80 font-mono text-[9px] font-black"
                  style={{
                    backgroundColor: activeChar.jerseyHex,
                    color: activeChar.numHex,
                  }}
                >
                  {activeChar.jerseyNumber}
                </span>
                <div className="leading-none">
                  <div className="font-pixel text-[8px] sm:text-[9px] whitespace-nowrap">
                    {activeChar.abilityName}
                  </div>
                  <div className="mt-1 font-arcade text-[10px] whitespace-nowrap">
                    {hud.abilityActiveTimer > 0 ? (
                      <span className="text-[#fde047]">ACTIVE</span>
                    ) : abilityReady ? (
                      <span className="text-[#4ade80]">READY · PRESS S</span>
                    ) : hud.abilityCooldown > 0.05 ? (
                      <span className="text-[#7dd3fc]">
                        COOLDOWN {hud.abilityCooldown.toFixed(1)}S
                      </span>
                    ) : (
                      <span className="text-amber-300">{hud.abilityReason ?? 'LOCKED'}</span>
                    )}
                  </div>
                </div>
              </div>
            </button>

            {hud.mode === '2p' && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="p2-skill-hud-btn"
                disabled={!hud.p2AbilityReady}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTriggerSkill('red');
                }}
                className={`relative overflow-hidden border-2 px-3 py-1.5 text-left pixel-box transition-all ${
                  hud.p2AbilityReady
                    ? 'border-[#fb7185] bg-[#4c0519] hover:bg-[#881337] text-white cursor-pointer'
                    : 'border-white/40 bg-[#090d1a]/90 text-slate-300 cursor-not-allowed'
                }`}
              >
                <div
                  className="absolute bottom-0 left-0 h-1 transition-[width] duration-75"
                  style={{
                    width: `${p2AbilityCdPct}%`,
                    backgroundColor: hud.p2AbilityReady ? '#fb7185' : '#38bdf8',
                  }}
                />
                <div className="flex items-center gap-2.5">
                  <span
                    className="inline-flex h-5 w-5 shrink-0 items-center justify-center border border-white/80 font-mono text-[9px] font-black"
                    style={{
                      backgroundColor: p2Char.jerseyHex,
                      color: p2Char.numHex,
                    }}
                  >
                    {p2Char.jerseyNumber}
                  </span>
                  <div className="leading-none">
                    <div className="font-pixel text-[8px] sm:text-[9px] whitespace-nowrap">
                      P2: {p2Char.abilityName}
                    </div>
                    <div className="mt-1 font-arcade text-[10px] whitespace-nowrap">
                      {hud.p2AbilityReady ? (
                        <span className="text-[#fda4af]">READY · PRESS DOWN</span>
                      ) : hud.p2AbilityCooldown > 0.05 ? (
                        <span className="text-[#7dd3fc]">
                          COOLDOWN {hud.p2AbilityCooldown.toFixed(1)}S
                        </span>
                      ) : (
                        <span className="text-amber-300">WAIT</span>
                      )}
                    </div>
                  </div>
                </div>
              </button>
            )}
          </div>
        )}

        <div className="pointer-events-auto flex w-full items-center justify-between gap-2.5 md:hidden">
          <button
            type="button"
            aria-label="Home Jump and Shoot"
            onPointerDown={(e) => {
              e.preventDefault();
              onTouchTeamDown('blue');
            }}
            onPointerUp={(e) => {
              e.preventDefault();
              onTouchTeamUp('blue');
            }}
            onPointerCancel={() => onTouchTeamUp('blue')}
            onPointerLeave={() => onTouchTeamUp('blue')}
            className="flex-1 min-h-[50px] border-2 border-white bg-[#132968] active:bg-[#1d4ed8] font-pixel text-[10px] tracking-wide text-white pixel-box"
          >
            {hud.freeThrow?.active
              ? 'TAP IN GREEN FOR SWISH'
              : hud.mode !== '2p'
                ? 'TAP DRIBBLE · HOLD GREEN TO SHOOT'
                : 'P1 ACTION'}
          </button>

          {hud.mode === '2p' && (
            <button
              type="button"
              aria-label="Away Jump and Shoot"
              onPointerDown={(e) => {
                e.preventDefault();
                onTouchTeamDown('red');
              }}
              onPointerUp={(e) => {
                e.preventDefault();
                onTouchTeamUp('red');
              }}
              onPointerCancel={() => onTouchTeamUp('red')}
              onPointerLeave={() => onTouchTeamUp('red')}
              className="flex-1 min-h-[50px] border-2 border-white bg-[#b91c1c] active:bg-[#dc2626] font-pixel text-[10px] tracking-wide text-white pixel-box"
            >
              P2 ACTION
            </button>
          )}
        </div>

        <div className="hidden md:flex w-full items-center justify-between font-pixel text-[10px] text-white pixel-shadow">
          <span>
            {isMyCourt
              ? 'MY COURT · TAP W DRIBBLE · HOLD GREEN SHOOT · A/D LEAN ARC · S SKILL'
              : hud.mode !== '2p'
                ? 'TAP W DRIBBLE · HOLD GREEN SHOOT · A/D LEAN ARC · S SKILL · SPACE DISTRACT FT'
                : 'P1: W + A/D + S SKILL · P2: UP + LEFT/RIGHT + DOWN SKILL'}
          </span>
          <span>{isMyCourt ? 'OPEN COURT · NO OPPONENT' : `FIRST TO ${hud.targetScore}`}</span>
        </div>
      </div>
    </div>
  );
};
