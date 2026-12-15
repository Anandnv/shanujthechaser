import { Pause, Radar, Volume2, VolumeX } from 'lucide-react';
import type { CSSProperties } from 'react';
import { formatTime, type Difficulty } from '../systems/GameManager';
import type { Telemetry } from './Player';

interface HUDProps {
  telemetry: Telemetry;
  difficulty: Difficulty;
  muted: boolean;
  isTouch: boolean;
  onPause: () => void;
  onToggleMute: () => void;
}

const difficultyName: Record<Difficulty, string> = {
  normal: 'NORMAL',
  hard: 'HARD',
  nightmare: 'NIGHTMARE',
};

export function HUD({ telemetry, difficulty, muted, isTouch, onPause, onToggleMute }: HUDProps) {
  const danger = telemetry.proximity > 0.72 ? 'critical' : telemetry.proximity > 0.42 ? 'warning' : 'calm';
  const proximityText = danger === 'critical' ? 'RIGHT BEHIND YOU' : danger === 'warning' ? 'CLOSING IN' : 'HUNTING';

  return (
    <div className={`hud-layer threat-${danger}`} style={{ '--threat': telemetry.proximity } as CSSProperties}>
      <header className="hud-topline">
        <div className="run-readout glass-panel">
          <span className="hud-label"><span className="live-dot" /> SURVIVED</span>
          <strong className="timer-value">{formatTime(telemetry.elapsed)}</strong>
          <span className={`difficulty-chip diff-${difficulty}`}>{difficultyName[difficulty]}</span>
        </div>
        <div className="hud-top-actions">
          <button className="icon-button hud-icon" onClick={onToggleMute} aria-label={muted ? 'Unmute sound' : 'Mute sound'} title={muted ? 'Unmute sound' : 'Mute sound'}>
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          <button className="icon-button hud-icon pause-icon" onClick={onPause} aria-label="Pause game" title="Pause game">
            <Pause size={18} />
          </button>
        </div>
      </header>

      <div className="hud-objective">
        <span className="objective-line" />
        <span>FIND A WAY THROUGH</span>
      </div>

      <div className="hud-center" aria-hidden="true">
        <span className="crosshair crosshair-left" />
        <span className="crosshair crosshair-right" />
        <span className="crosshair crosshair-top" />
        <span className="crosshair crosshair-bottom" />
        <span className="crosshair-center" />
      </div>

      <div className="threat-readout glass-panel">
        <div className={`radar-mark ${danger}`}><Radar size={20} strokeWidth={1.8} /></div>
        <div className="threat-copy">
          <span className="hud-label">PROXIMITY</span>
          <strong>{proximityText}</strong>
          <div className="threat-meter" aria-label={`Enemy proximity ${Math.round(telemetry.proximity * 100)} percent`}>
            <span style={{ width: `${Math.max(4, telemetry.proximity * 100)}%` }} />
          </div>
        </div>
        <span className="threat-distance">{Math.max(0, Math.round(telemetry.distance))}<small>m</small></span>
      </div>

      <footer className="hud-bottomline">
        <div className="stamina-panel glass-panel">
          <div className="stamina-meta">
            <span className="hud-label">STAMINA</span>
            <span>{Math.round(telemetry.stamina)}%</span>
          </div>
          <div className="stamina-track"><span style={{ width: `${telemetry.stamina}%` }} /></div>
        </div>
        <div className="gameplay-tip">{isTouch ? 'HOLD SPRINT · SAVE YOUR BREATH' : 'SHIFT TO SPRINT · SPACE TO JUMP'}</div>
        <span className="objective-tag">RUN. SURVIVE. DON’T GET CAUGHT.</span>
      </footer>
    </div>
  );
}
