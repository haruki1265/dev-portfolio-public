// 線だけの小さな絵。意味は必ず横の文字（または aria-label）で伝える。
const PATHS = {
  today: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM12 7v5l3 2",
  cards: "M6 5h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM8 10h8M8 14h5",
  history: "M5 20v-9M12 20V5M19 20v-6",
  close: "M6 6l12 12M18 6L6 18",
  chevron: "M9 6l6 6l-6 6",
} as const;

export default function Icon({ name, size = 18 }: { name: keyof typeof PATHS; size?: number }) {
  return (
    <svg className={`icon ${name}`} aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}
