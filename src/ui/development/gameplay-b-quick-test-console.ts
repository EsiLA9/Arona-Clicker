import type { DevelopmentCommands } from '../../arona-clicker/contracts/runtime/development-commands';
import '../css/gameplay-b-quick-test-console.css';

const SCHALE_OFFICE_INIT_ID = 'base:init:schale_office';
const GET_VALUE_USAGE = '用法：getValue modid:typeid:itemid [valueNum]。首期类别：resource、chara、spot。';

const TEST_CHARACTERS = {
  'base:variant:hoshino': { aliases: ['hoshino', '星野', '小鸟游星野'], displayName: '小鸟游星野' },
  'base:variant:serika': { aliases: ['serika', '芹香', '黑见芹香'], displayName: '黑见芹香' },
  'base:variant:shiroko': { aliases: ['shiroko', '白子', '砂狼白子'], displayName: '砂狼白子' },
} as const;

type TestCharacterId = keyof typeof TEST_CHARACTERS;

export type GameplayBQuickTestCommandResult =
  | { readonly ok: true; readonly variantIds: readonly TestCharacterId[] }
  | { readonly ok: false; readonly message: string };

export type GameplayBQuickTestConsoleCommand =
  | { readonly ok: true; readonly kind: 'grantCharacters'; readonly variantIds: readonly TestCharacterId[] }
  | {
    readonly ok: true;
    readonly kind: 'getValue';
    readonly modId: string;
    readonly typeId: string;
    readonly itemId: string;
    readonly valueNum: number;
    readonly valueNumProvided: boolean;
  }
  | { readonly ok: false; readonly message: string };

const CHARACTER_BY_ALIAS = new Map<string, TestCharacterId>(
  Object.entries(TEST_CHARACTERS).flatMap(([variantId, entry]) =>
    entry.aliases.map(alias => [alias.toLocaleLowerCase(), variantId as TestCharacterId] as const)),
);

/** Interpret the retained legacy role-grant command; user text is never evaluated as code. */
export function interpretGameplayBQuickTestCommand(input: string): GameplayBQuickTestCommandResult {
  const match = /^(?:获得角色|grant\s+characters?)\s*[:：]?\s*(.*)$/i.exec(input.trim());
  if (!match) return { ok: false, message: '目前支持：获得角色 星野 芹香 白子，或 getValue modid:typeid:itemid [valueNum]' };

  const names = (match[1] ?? '').split(/[\s,，、;；]+/).filter(Boolean);
  if (names.length === 0) return { ok: false, message: '请在命令后填写学生名，例如：获得角色 星野 芹香 白子' };

  const variantIds: TestCharacterId[] = [];
  for (const name of names) {
    const variantId = CHARACTER_BY_ALIAS.get(name.toLocaleLowerCase());
    if (!variantId) return { ok: false, message: `无法识别学生「${name}」；支持星野、芹香、白子及对应英文名。` };
    if (!variantIds.includes(variantId)) variantIds.push(variantId);
  }
  return { ok: true, variantIds };
}

/** Parse only the explicit console grammars; Datapack names are strict three-part IDs. */
export function interpretGameplayBQuickTestConsoleCommand(input: string): GameplayBQuickTestConsoleCommand {
  const trimmed = input.trim();
  if (/^getValue(?:\s|$)/i.test(trimmed)) {
    const match = /^getValue\s+(\S+)(?:\s+(\S+))?$/i.exec(trimmed);
    if (!match) return { ok: false, message: GET_VALUE_USAGE };

    const segments = match[1].split(':');
    if (segments.length !== 3 || segments.some(segment => segment.length === 0)) {
      return { ok: false, message: 'Name 必须是恰好三段且每段非空的 modid:typeid:itemid。' };
    }
    const [modId, typeId, itemId] = segments;
    if (!/^[a-z0-9-]+$/.test(modId)) {
      return { ok: false, message: 'modid 格式无效；必须使用 Datapack 的小写 ID。' };
    }

    let valueNum = 1;
    const valueNumProvided = match[2] !== undefined;
    if (valueNumProvided) {
      if (!/^-?\d+(?:\.\d+)?$/.test(match[2])) {
        return { ok: false, message: 'valueNum 必须是非负整数。' };
      }
      valueNum = Number(match[2]);
      if (!Number.isFinite(valueNum) || !Number.isInteger(valueNum)) {
        return { ok: false, message: 'valueNum 必须是整数。' };
      }
      if (valueNum < 0) return { ok: false, message: 'valueNum 不能小于 0。' };
    }

    return { ok: true, kind: 'getValue', modId, typeId, itemId, valueNum, valueNumProvided };
  }

  const grant = interpretGameplayBQuickTestCommand(trimmed);
  return grant.ok
    ? { ok: true, kind: 'grantCharacters', variantIds: grant.variantIds }
    : grant;
}

/** Attach a small, opt-in dialog for local browser acceptance; no persistent state is written. */
export function mountGameplayBQuickTestConsole(
  getCommands: () => DevelopmentCommands,
  onApplied?: () => void,
): () => void {
  if (document.querySelector('[data-gameplay-b-test-console]')) return ()=>{};

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'gameplay-b-test-console-toggle';
  toggle.textContent = '本地试玩台';
  toggle.setAttribute('aria-haspopup', 'dialog');

  const dialog = document.createElement('dialog');
  dialog.className = 'gameplay-b-test-console';
  dialog.dataset.gameplayBTestConsole = 'true';
  dialog.setAttribute('aria-labelledby', 'gameplay-b-test-console-title');
  dialog.innerHTML = `
    <header class="gameplay-b-test-console__head">
      <div>
        <span class="gameplay-b-test-console__eyebrow">DEVELOPMENT · MEMORY ONLY</span>
        <h2 id="gameplay-b-test-console-title">本地试玩控制台</h2>
      </div>
      <button type="button" class="gameplay-b-test-console__close" data-test-console-close aria-label="关闭控制台">×</button>
    </header>
    <p class="gameplay-b-test-console__note">仅当前浏览器内存有效；不会写入存档。用于准备持有资源、学生和设施。玩法从正式设施入口进入。</p>
    <label class="gameplay-b-test-console__label" for="gameplay-b-test-console-command">输入一条内容命令</label>
    <textarea id="gameplay-b-test-console-command" rows="3" spellcheck="false" placeholder="获得角色 星野 芹香 白子"></textarea>
    <div class="gameplay-b-test-console__actions">
      <button type="button" data-test-console-run>解释并应用</button>
    </div>
    <p class="gameplay-b-test-console__result" data-test-console-result role="status" aria-live="polite">支持 getValue modid:typeid:itemid [valueNum] 和角色快捷命令。输入只按白名单解析，不执行代码。</p>`;

  const textarea = dialog.querySelector<HTMLTextAreaElement>('#gameplay-b-test-console-command')!;
  const result = dialog.querySelector<HTMLElement>('[data-test-console-result]')!;
  const close = dialog.querySelector<HTMLButtonElement>('[data-test-console-close]')!;
  const run = dialog.querySelector<HTMLButtonElement>('[data-test-console-run]')!;

  toggle.addEventListener('click', () => {
    if (dialog.open) return;
    dialog.showModal();
    textarea.focus();
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => toggle.focus());
  const runCommand = () => {
    const command = interpretGameplayBQuickTestConsoleCommand(textarea.value);
    if (!command.ok) {
      result.textContent = command.message;
      return;
    }
    const commands = getCommands();
    if (commands.currentAreaContext().activeInit !== SCHALE_OFFICE_INIT_ID) {
      result.textContent = '请先通过正常流程进入夏莱办公室，再应用试玩内容。';
      return;
    }

    if (command.kind === 'grantCharacters') {
      const acquired: string[] = [];
      const alreadyOwned: string[] = [];
      for (const variantId of command.variantIds) {
        const displayName = TEST_CHARACTERS[variantId].displayName;
        if (commands.hasCharacter(variantId)) {
          alreadyOwned.push(displayName);
          continue;
        }
        commands.grantCharacter(variantId);
        acquired.push(displayName);
      }
      onApplied?.();

      const details = [
        acquired.length ? `本次获得：${acquired.join('、')}` : '',
        alreadyOwned.length ? `已持有：${alreadyOwned.join('、')}` : '',
      ].filter(Boolean);
      result.textContent = `${details.join('；')}。${onApplied ? '界面已刷新。' : ''}仅当前页面内存有效，刷新即清空。`;
      return;
    }

    const target = commands.findGrantTarget(command.modId, command.typeId, command.itemId);
    if ('error' in target) {
      result.textContent = target.error;
      return;
    }
    if (command.valueNum === 0) {
      result.textContent = `数量为 0，本次不做状态变更。`;
      return;
    }
    if (target.kind !== 'resource' && command.valueNumProvided) {
      result.textContent = `${target.kind === 'character' ? '角色' : 'Spot'} 不支持数量参数；省略 valueNum 时各投送一次。`;
      return;
    }

    if (target.kind === 'resource') {
      commands.grantResource(target.id, command.valueNum);
      onApplied?.();
      result.textContent = `本次投送：${target.label} +${command.valueNum}。${onApplied ? '界面已刷新。' : ''}仅当前页面内存有效，刷新即清空。`;
      return;
    }
    if (target.kind === 'spot') {
      const previous = commands.spotLevel(target.id);
      const next = commands.raiseSpotLevel(target.id);
      if (next !== previous + 1) {
        result.textContent = `Spot「${target.label}」不属于当前夏莱办公室可写范围，未应用。`;
        return;
      }
      onApplied?.();
      result.textContent = `本次提升：${target.label} Lv.${previous} → Lv.${next}。${onApplied ? '界面已刷新。' : ''}仅当前页面内存有效，刷新即清空。`;
      return;
    }

    const acquired = commands.grantCharacter(target.id);
    onApplied?.();
    result.textContent = acquired.duplicate
      ? `重复获得：${target.label}；碎片 +${acquired.shards}。${onApplied ? '界面已刷新。' : ''}仅当前页面内存有效，刷新即清空。`
      : `本次获得：${target.label}。${onApplied ? '界面已刷新。' : ''}仅当前页面内存有效，刷新即清空。`;
  };
  run.addEventListener('click', () => {
    try { runCommand(); }
    catch (error) { result.textContent = error instanceof Error ? error.message : String(error); }
  });
  document.body.append(toggle, dialog);
  return ()=>{if(dialog.open)dialog.close();toggle.remove();dialog.remove();};
}
