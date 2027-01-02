import { useEffect, useRef } from 'react';
import type { SoundName } from './engine';
import { Speaker } from './sound';

const SAMPLES: [SoundName, string][] = [['shotgun', 'Shotgun'], ['growl', 'Growl'], ['spit', 'Fireball'], ['clear', 'Wave cleared']];

/** Buttons that play a few of the game's sounds. */
export default function SoundTest() {
  const speaker = useRef<Speaker | null>(null);
  useEffect(() => () => {
    speaker.current?.close();
    speaker.current = null;
  }, []);

  function play(name: SoundName) {
    speaker.current ??= new Speaker();
    speaker.current.wake();
    speaker.current.play([{ name, pan: 0, gain: 1 }]);
  }

  return (
    <div className="samples">
      {SAMPLES.map(([name, label]) => <button key={name} onClick={() => play(name)}>▶ {label}</button>)}
    </div>
  );
}
