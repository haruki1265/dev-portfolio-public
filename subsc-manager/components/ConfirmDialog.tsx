"use client";

import { useEffect, useRef } from "react";

type Props = {
  title: string;
  text: string;
  /** 実行するボタンの文字 */
  action: string;
  onConfirm: () => void;
  onClose: () => void;
};

/** 元に戻せない操作の前の確認。window.confirm は出せないブラウザがあるので、画面の中に出す。 */
export default function ConfirmDialog({ title, text, action, onConfirm, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    ref.current?.showModal();
    // Enter を続けて押しても、実行されないようにする
    cancel.current?.focus();
  }, []);

  return (
    <dialog ref={ref} className="dialog confirm" role="alertdialog" onClose={onClose} aria-labelledby="confirm-title" aria-describedby="confirm-text">
      <h2 id="confirm-title">{title}</h2>
      <p id="confirm-text">{text}</p>
      <div className="dialog-foot">
        <span className="spacer" />
        <button ref={cancel} type="button" className="btn" onClick={() => ref.current?.close()}>やめる</button>
        <button type="button" className="btn danger" onClick={onConfirm}>{action}</button>
      </div>
    </dialog>
  );
}
