const UINT64_MASK = (1n << 64n) - 1n;
const SPLITMIX64_GAMMA = 0x9E3779B97F4A7C15n;
const MIX_MULTIPLIER_1 = 0xBF58476D1CE4E5B9n;
const MIX_MULTIPLIER_2 = 0x94D049BB133111EBn;

function mix64(input: bigint): bigint {
  let value = input & UINT64_MASK;
  value = ((value ^ (value >> 30n)) * MIX_MULTIPLIER_1) & UINT64_MASK;
  value = ((value ^ (value >> 27n)) * MIX_MULTIPLIER_2) & UINT64_MASK;
  value ^= value >> 31n;
  return value & UINT64_MASK;
}

/** Purely addresses a SplitMix64 word by the saved seed and raw-word cursor. */
function wordAt(seed: number, cursor: number): bigint {
  const seedWord = BigInt.asUintN(64, BigInt(seed));
  return mix64(seedWord + SPLITMIX64_GAMMA * BigInt(cursor + 1));
}

export function sampleMapWordBelow(total: bigint, seed: number, startCursor: number): { value: bigint; cursor: number } {
  const bitCount = total.toString(2).length;
  const wordCount = Math.max(1, Math.ceil(bitCount / 64));
  const sourceRange = 1n << BigInt(wordCount * 64);
  const rejectionThreshold = sourceRange % total;
  let cursor = startCursor;

  while (true) {
    let sample = 0n;
    for (let index = 0; index < wordCount; index += 1) {
      if (cursor >= Number.MAX_SAFE_INTEGER) throw Error('Gameplay B Hand random cursor overflow');
      sample = (sample << 64n) | wordAt(seed, cursor);
      cursor += 1;
    }
    if (sample >= rejectionThreshold) return { value: sample % total, cursor };
  }
}
