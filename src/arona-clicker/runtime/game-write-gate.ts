/**
 * Capability for ONE game's writes. The app owner moves it across the fence; a
 * detached candidate can rebuild itself but cannot start published work.
 * Epochs are opaque objects so permits never become valid again after reopening.
 */
export class GameWriteGate {
  #phase: 'standalone' | 'preparing' | 'active' | 'fenced' | 'revoked';
  #epoch = {};

  constructor(start: 'standalone' | 'preparing') { this.#phase = start; }

  assertWritable(publishedOnly = false): void {
    if (this.#phase === 'revoked') throw new Error('GameWriteOwnerRevoked: 游戏实例已经退出。');
    if (this.#phase === 'fenced') throw new Error('GameWriteFenced: 游戏正在切换，不能写入。');
    if (publishedOnly && this.#phase === 'preparing') throw new Error('GameWriteOwnerNotPublished');
  }

  assertPreparing(): void {
    if (this.#phase !== 'preparing') throw new Error('WorldPreparationRequiresUnpublishedOwner');
  }

  capture(publishedOnly = true): () => void {
    this.assertWritable(publishedOnly);
    const epoch = this.#epoch;
    return () => {
      this.assertWritable(publishedOnly);
      if (this.#epoch !== epoch) throw new Error('GameWritePermitExpired');
    };
  }

  activate(fenced: boolean): void {
    if (this.#phase !== 'preparing') throw new Error('GameWriteOwnerAlreadyActivated');
    this.#epoch = {};
    this.#phase = fenced ? 'fenced' : 'active';
  }

  fence(): void {
    if (this.#phase === 'fenced') return;
    if (this.#phase !== 'active') throw new Error('GameWriteOwnerCannotFence');
    this.#epoch = {};
    this.#phase = 'fenced';
  }

  reopen(): void {
    if (this.#phase !== 'fenced') throw new Error('GameWriteOwnerCannotReopen');
    this.#phase = 'active';
  }

  revoke(): void {
    this.#epoch = {};
    this.#phase = 'revoked';
  }
}
