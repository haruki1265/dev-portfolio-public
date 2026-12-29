import { GRADES, type Grade } from "@/lib/types";

/** 復習の結果。色だけでなく、印の形と文字でも区別する。 */
export default function GradeMark({ grade }: { grade: Grade | undefined }) {
  const label = GRADES.find((g) => g.id === grade)?.label ?? "新しい";
  return <span className={`mark ${grade ?? "new"}`}>{label}</span>;
}
