"use client";

import { useState } from "react";

/** 押しまちがいで点数が消えないように、2回押したときだけやめる */
export function QuitButton({ onQuit }: { onQuit: () => void }) {
  const [asked, setAsked] = useState(false);
  return (
    <button type="button" className="btn quiet" onClick={asked ? onQuit : () => setAsked(true)}>
      {asked ? "もう一度押すと、やめて最初に戻る" : "途中でやめる"}
    </button>
  );
}
