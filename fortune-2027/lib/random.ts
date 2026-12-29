/** 0 〜 n-1 を同じ確率で1つ選ぶ（あまりによるかたよりが出る値は引き直す） */
export function randomInt(n: number, next: () => number = () => crypto.getRandomValues(new Uint32Array(1))[0]): number {
  const limit = Math.floor(2 ** 32 / n) * n;
  let v = next();
  while (v >= limit) v = next();
  return v % n;
}
