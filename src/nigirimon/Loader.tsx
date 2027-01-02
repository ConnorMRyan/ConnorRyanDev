import { useEffect, useRef, useState } from 'react';
import { RomError, type Game } from './rom/common.ts';
import { readGame } from './rom/index.ts';

/** Takes a visitor's own game file and reads it here, in their browser. The file is never kept or sent. */
export default function Loader({ loaded, onLoad }: { loaded?: Game; onLoad: (game: Game | undefined) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();

  const open = async (file: File) => {
    setBusy(true);
    setProblem(undefined);
    try {
      onLoad(await readGame(file));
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

  // A drop can land anywhere, so bring the message to wherever the visitor is.
  const message = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (problem) message.current!.scrollIntoView({ block: 'center' });
  }, [problem]);

  return (
    <div className={`loader${over ? ' over' : ''}`}>
      {loaded ? (
        <p>
          Playing with {loaded.species.length} creatures from your own file. They’ll be gone when you reload, so load it again to continue a run.{' '}
          {loaded.untried && 'This page hasn’t been tested with a real copy of this game yet, so something may look wrong. '}
          <button onClick={() => onLoad(undefined)}>Back to sushi</button>
        </p>
      ) : (
        <p>
          Bonus: if you have your own copy of a US Pokémon game, from Red to White 2, you can play with its creatures. Zipped is fine, and the file never leaves your browser.{' '}
          <button disabled={busy} onClick={() => input.current!.click()}>{busy ? 'Reading…' : 'Choose a file'}</button>
        </p>
      )}
      <p ref={message} className="wrong" role="alert">{problem}</p>
      <input
        ref={input}
        type="file"
        accept=".gb,.gbc,.gba,.nds,.zip"
        tabIndex={-1}
        aria-label="Game file"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void open(file);
        }}
      />
    </div>
  );
}
