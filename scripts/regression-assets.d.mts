export interface TestAsset {
  suitePath: string;
  fileDigest: string | null;
  tracked: boolean;
  physical: boolean;
  ignoredByRule: { source: string; line: number; pattern: string } | null;
  discovered: boolean;
}

export interface TestAssetInventory {
  version: 1;
  commit: string;
  tree: string;
  counts: Record<'tests' | 'tools', {
    tracked: number;
    physical: number;
    ignoredUntracked: number;
    trackedButMatchedByIgnoreRule: number;
    discovered: number;
  }>;
  suites: TestAsset[];
}

interface VitestExecutionReport {
  success?: boolean;
  testResults: { name: string; status: string; assertionResults?: { status: string }[] }[];
}

export function buildInventory(root: string, vitest?: string): TestAssetInventory;
export function enrollmentIssues(inventory: TestAssetInventory): string[];
export function assessRun<T extends { suitePath: string }>(
  root: string,
  suites: T[],
  report: VitestExecutionReport,
): {
  issues: string[];
  suites: (T & { executed: { result: string; ran: number; passed: number; failed: number; nonExecuted: number; interrupted: number } | null })[];
};
