// ============================================================
// main.ts — 游戏入口
// ============================================================

import { createAppRuntime } from './app/runtime-bootstrap';

// This diagnostic entry never reads or writes the product database.
const game = createAppRuntime({ devLog: { verbose: import.meta.env.DEV } });
game.applyEnabledPacks();
Object.assign(window, { __game: game });
console.info('[Boot] 临时调试会话；正式启动请访问 /game。');
