"use client";

import { useEffect, useState, type ReactNode } from "react";

/**
 * 画面の下の大きなボタン。出てすぐの間は押せない。
 * 連打のはずみで、相手の手札が開いたり、結果が見えないまま進んだりするのを防ぐ。
 */
export function MainButton({ onClick, disabled = false, wait = 600, children }: {
  onClick: () => void;
  disabled?: boolean;
  wait?: number;
  children: ReactNode;
}) {
  const [awake, setAwake] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setAwake(true), wait);
    return () => clearTimeout(timer);
  }, [wait]);
  return (
    <button type="button" className="btn primary" disabled={disabled || !awake} onClick={onClick}>
      {children}
    </button>
  );
}
