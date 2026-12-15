import {
  ArrowLeft,
  ArrowRight,
  AudioLines,
  BookOpen,
  Check,
  Eye,
  Gauge,
  Keyboard,
  MousePointer2,
  Play,
  RotateCcw,
  Settings2,
  Skull,
  Smartphone,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Difficulty } from '../systems/GameManager';
import { formatTime } from '../systems/GameManager';

export type Screen = 'menu' | 'instructions' | 'settings' | 'paused' | 'jumpscare' | 'gameover' | 'playing';

interface GameMenuProps {
  screen: Screen;
  difficulty: Difficulty;
  setDifficulty: (difficulty: Difficulty) => void;
  bestTime: number;
  survival: number;
  volume: number;
  setVolume: (volume: number) => void;
  sensitivity: number;
  setSensitivity: (sensitivity: number) => void;
  muted: boolean;
  setMuted: (muted: boolean) => void;
  onStart: () => void;
  onResume: () => void;
  onRestart: () => void;
  onMenu: () => void;
  onInstructions: () => void;
  onSettings: () => void;
  onBack: () => void;
}

const difficultyCards: Array<{ id: Difficulty; title: string; tag: string; copy: string; icon: typeof Gauge }> = [
  { id: 'normal', title: 'Normal', tag: 'NIGHT SHIFT', copy: 'A fair head start. Learn the floor plan before he does.', icon: Eye },
  { id: 'hard', title: 'Hard', tag: 'OVERTIME', copy: 'He turns corners faster. Your stamina matters.', icon: Gauge },
  { id: 'nightmare', title: 'Nightmare', tag: 'NO HR DEPARTMENT', copy: 'No mercy, no quiet rooms, no “quick question”.', icon: Skull },
];

export function GameMenu({
  screen,
  difficulty,
  setDifficulty,
  bestTime,
  survival,
  volume,
  setVolume,
  sensitivity,
  setSensitivity,
  muted,
  setMuted,
  onStart,
  onResume,
  onRestart,
  onMenu,
  onInstructions,
  onSettings,
  onBack,
}: GameMenuProps) {
  if (screen === 'playing') return null;

  if (screen === 'jumpscare') {
    return (
      <div className="jumpscare-screen" aria-live="assertive" aria-label="You have been caught">
        <div className="scare-flash" />
        <div className="scare-lines" />
        <img src="/assets/chaser_face.png" alt="The office chaser" className="scare-face" />
        <div className="scare-warning">TOO SLOW</div>
      </div>
    );
  }

  const panelClass = `menu-overlay screen-${screen}`;

  if (screen === 'menu') {
    return (
      <div className={panelClass}>
        <div className="menu-scrim" />
        <div className="menu-shell">
          <header className="brand-row">
            <div className="brand-mark"><span>NO</span><i /></div>
            <div className="brand-lockup"><strong>NO. 09</strong><span>AFTER HOURS DEPARTMENT</span></div>
            <span className="build-pill"><span /> LIVE BUILD · 01</span>
          </header>

          <main className="menu-content">
            <div className="hero-copy">
              <div className="eyebrow"><span className="eyebrow-line" /> A FIRST-PERSON OFFICE SURVIVAL GAME</div>
              <h1>NEXTBOT:<br /><em>THE OFFICE HUNT</em></h1>
              <p className="hero-subtitle">The lights are out. The boss is in.<br /><strong>Run. Survive. Don’t get caught.</strong></p>
              <div className="hero-detail"><span className="tiny-square" /> A very familiar face has ignored the visitor policy.</div>
            </div>

            <section className="difficulty-section" aria-labelledby="difficulty-title">
              <div className="section-heading">
                <span className="section-index">01</span>
                <h2 id="difficulty-title">Choose your shift</h2>
                <span className="heading-rule" />
              </div>
              <div className="difficulty-grid">
                {difficultyCards.map(({ id, title, tag, copy, icon: Icon }) => (
                  <button
                    key={id}
                    className={`difficulty-card ${difficulty === id ? 'selected' : ''} difficulty-${id}`}
                    onClick={() => setDifficulty(id)}
                    aria-pressed={difficulty === id}
                  >
                    <span className="difficulty-card-top"><Icon size={18} /><span>{tag}</span>{difficulty === id && <Check className="selected-check" size={15} />}</span>
                    <strong>{title}</strong>
                    <small>{copy}</small>
                  </button>
                ))}
              </div>
            </section>

            <div className="menu-cta-row">
              <button className="primary-button" onClick={onStart}><span>START THE CHASE</span><ArrowRight size={18} /></button>
              <div className="menu-secondary-links">
                <button onClick={onInstructions}><BookOpen size={15} /> HOW TO PLAY</button>
                <button onClick={onSettings}><Settings2 size={15} /> SETTINGS</button>
              </div>
              <div className="best-run"><Timer size={15} /><span>BEST RUN</span><strong>{bestTime ? formatTime(bestTime) : '--:--'}</strong></div>
            </div>
          </main>

          <footer className="menu-footer"><span>NO SAFETY TRAINING PROVIDED</span><span>FLOOR 09 · MALAPPURAM, KERALA</span><span>ESC TO PAUSE</span></footer>
        </div>
      </div>
    );
  }

  if (screen === 'instructions') {
    return (
      <div className={panelClass}>
        <div className="menu-scrim" />
        <section className="dialog-card instructions-card">
          <button className="back-link" onClick={onBack}><ArrowLeft size={16} /> BACK TO MENU</button>
          <span className="eyebrow"><span className="eyebrow-line" /> EMPLOYEE SURVIVAL GUIDE</span>
          <h2>Don’t let him<br /><em>schedule a meeting.</em></h2>
          <p className="dialog-lead">There’s no exit plan. Keep moving, use the corners, and don’t burn all your stamina in the first corridor.</p>
          <div className="control-guide-grid">
            <article className="control-guide-card"><Keyboard size={20} /><strong>MOVE</strong><span>WASD or arrow keys</span></article>
            <article className="control-guide-card"><MousePointer2 size={20} /><strong>LOOK</strong><span>Click to lock mouse · drag if unavailable</span></article>
            <article className="control-guide-card"><Gauge size={20} /><strong>SPRINT</strong><span>Hold Shift · stamina refills while walking</span></article>
            <article className="control-guide-card"><ArrowRight size={20} /><strong>JUMP</strong><span>Spacebar · helps over small clutter</span></article>
            <article className="control-guide-card mobile-guide"><Smartphone size={20} /><strong>ON PHONE</strong><span>Left stick to move · swipe right side to look</span></article>
            <article className="control-guide-card mobile-guide"><AudioLines size={20} /><strong>LISTEN</strong><span>Footsteps and breathing get closer. Adjust volume in settings.</span></article>
          </div>
          <div className="dialog-actions"><button className="primary-button" onClick={onStart}><span>GOT IT · GO</span><ArrowRight size={18} /></button><span className="dialog-note">Sound on is highly recommended.</span></div>
        </section>
      </div>
    );
  }

  if (screen === 'settings') {
    return (
      <div className={panelClass}>
        <div className="menu-scrim" />
        <section className="dialog-card settings-card">
          <button className="back-link" onClick={onBack}><ArrowLeft size={16} /> BACK</button>
          <span className="eyebrow"><span className="eyebrow-line" /> PREFERENCES</span>
          <h2>Make it<br /><em>your problem.</em></h2>
          <div className="setting-row">
            <div className="setting-icon"><AudioLines size={19} /></div>
            <div className="setting-copy"><strong>Soundscape</strong><span>Procedural ambience, footsteps & breathing</span></div>
            <button className="icon-button setting-mute" onClick={() => setMuted(!muted)} aria-label={muted ? 'Unmute sound' : 'Mute sound'}>{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
          </div>
          <label className="range-setting"><span>MASTER VOLUME <b>{Math.round(volume * 100)}%</b></span><input type="range" min="0" max="1" step="0.01" value={volume} onChange={(event) => setVolume(Number(event.target.value))} /></label>
          <label className="range-setting"><span>MOUSE SENSITIVITY <b>{sensitivity.toFixed(3)}</b></span><input type="range" min="0.001" max="0.005" step="0.0001" value={sensitivity} onChange={(event) => setSensitivity(Number(event.target.value))} /></label>
          <div className="settings-footnote"><span className="status-led" /> No downloaded audio required. All effects are generated in your browser.</div>
          <button className="primary-button settings-done" onClick={onBack}><span>DONE</span><Check size={18} /></button>
        </section>
      </div>
    );
  }

  if (screen === 'paused') {
    return (
      <div className={panelClass}>
        <div className="menu-scrim pause-scrim" />
        <section className="dialog-card pause-card">
          <span className="pause-kicker">THE CHASE IS STILL OUT THERE</span>
          <h2>PAUSED<span className="blink-cursor">_</span></h2>
          <p>He does not respect lunch breaks.</p>
          <div className="pause-stats"><span><Timer size={15} /> SURVIVED <b>{formatTime(survival)}</b></span><span className={`difficulty-chip diff-${difficulty}`}>{difficulty.toUpperCase()}</span></div>
          <button className="primary-button" onClick={onResume}><Play size={18} fill="currentColor" /><span>RESUME RUN</span></button>
          <button className="secondary-button" onClick={onRestart}><RotateCcw size={16} /> RESTART THIS SHIFT</button>
          <button className="text-button" onClick={onMenu}>MAIN MENU</button>
        </section>
      </div>
    );
  }

  if (screen === 'gameover') {
    return (
      <div className={panelClass}>
        <div className="menu-scrim gameover-scrim" />
        <section className="dialog-card gameover-card">
          <div className="caught-face-wrap"><img src="/assets/chaser_face.png" alt="Your chaser" /><span>MEETING REQUEST: DECLINED</span></div>
          <span className="eyebrow"><span className="eyebrow-line" /> VISITOR POLICY VIOLATION</span>
          <h2>GAME<br /><em>OVER.</em></h2>
          <p className="gameover-copy">You were caught in the middle of an important hallway.</p>
          <div className="scoreboard">
            <div><span>SURVIVAL TIME</span><strong>{formatTime(survival)}</strong></div>
            <div><span>PERSONAL BEST</span><strong>{formatTime(bestTime)}</strong></div>
          </div>
          <button className="primary-button" onClick={onRestart}><span>RUN IT BACK</span><RotateCcw size={17} /></button>
          <button className="text-button" onClick={onMenu}>MAIN MENU</button>
        </section>
      </div>
    );
  }

  return null;
}
