export interface AchievementProgressView {
  readonly current: number;
  readonly target: number;
  readonly comparator: '>=' | '>';
}

export interface AchievementViewItem {
  readonly id: string;
  readonly initId: string;
  readonly areaId: string;
  readonly title: string;
  readonly clue: string;
  readonly rewardDescription: string;
  readonly completed: boolean;
  readonly progress?: AchievementProgressView;
}
