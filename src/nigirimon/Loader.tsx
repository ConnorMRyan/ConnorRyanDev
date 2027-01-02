import { useEffect, useRef, useState } from 'react';
import { problemWith, readGame, RomError, type Game } from './rom/emerald.ts';

/** Takes a visitor's own game file and reads it here, in their browser. The file is never kept or sent. */
export default function Loader({ loaded, onLoad }: { loaded?: number; onLoad: (game: Game | undefined) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();

  const open = async (file: File) => {
    setBusy(true);
    setProblem(undefined);
    try {
      // Check the first few bytes before reading the rest.
      const wrong = problemWith(file.size, new Uint8Array(await file.slice(0, 0xc0).arrayBuffer()));
      if (wrong) setProblem(wrong);
      else onLoad(readGame(new Uint8Array(await file.arrayBuffer())));
    } catch (error) {
      setProblem(error instanceof RomError ? error.message : 'That file couldn’t be read.');
    } finally {
      setBusy(false);
    }
  };
  const openRef = useRef(open);
  openRef.current = open;

  // Drops are caught anywhere on the page, since a near miss would make the browser leave it.
  useEffect(() => {
    const hasFile = (e: DragEvent) => e.dataTransfer?.types.includes('Files');
    const drag = (e: DragEvent) => {
      if (!hasFile(e)) return;
      e.preventDefault();
      setOver(true);
    };
    const leave = (e: DragEvent) => e.relatedTarget === null && setOver(false);
    const drop = (e: DragEvent) => {
      if (!hasFile(e)) return;
      e.preventDefault();
      setOver(false);
      const file = e.dataTransfer!.files[0];
      if (file) void openRef.current(file);
    };
    window.addEventListener('dragover', drag);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', drag);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  }, []);

  return (
    <div className={`loader${over ? ' over' : ''}`}>
      <div>
        {loaded ? (
          <p><b>You’re playing with {loaded} creatures from your own file.</b> They’ll be gone when you close or reload this page, so drop the file in again to continue a run.</p>
        ) : (
          <>
            <p><b>Have your own copy of Pokémon Emerald?</b> Drop in the US Game Boy Advance file (.gba) to play with its creatures, stats, moves and pictures instead of sushi.</p>
            <p>The file is read right here in your browser. It’s never uploaded or stored.</p>
          </>
        )}
        <p className="wrong" role="alert">{problem}</p>
      </div>
      <div>
        {loaded ? (
          <button onClick={() => onLoad(undefined)}>Back to sushi</button>
        ) : (
          <button disabled={busy} onClick={() => input.current!.click()}>{busy ? 'Reading…' : 'Choose a file'}</button>
        )}
        <input
          ref={input}
          type="file"
          accept=".gba"
          tabIndex={-1}
          aria-label="Game file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void open(file);
          }}
        />
      </div>
    </div>
  );
}
