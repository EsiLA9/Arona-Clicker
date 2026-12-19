import assert from 'node:assert/strict';

/** Native pointer/input proof on the already-open Author Maintenance page. */
export async function verifyAuthorMoveShortlist({ evaluate, clickVisible, typeLookup }, root, term) {
  const search = root + ' [data-diagnostic-move-query]';
  const path = root + ' [data-diagnostic-move-path]';
  const row = root + ' [data-diagnostic-move-row="0"]';
  await typeLookup(search, 'not-a-native-author-move-match');
  assert.equal(await evaluate(`Boolean(document.querySelector(${JSON.stringify(row)}))`), false);
  await typeLookup(search, term);
  const remembered = await evaluate(`(() => {
    const hit = document.querySelector(${JSON.stringify(row)});
    if (!hit) return false;
    window.__0659MoveProofRow = hit;
    return hit.getAttribute('aria-pressed') === 'false';
  })()`);
  assert.equal(remembered, true, 'search did not find a fresh movable declaration');
  try {
    await typeLookup(search, ' '+term.toUpperCase()+' ');
    assert.equal(await evaluate(`document.querySelector(${JSON.stringify(row)}) === window.__0659MoveProofRow`), true,
      'equivalent normalized search rebuilt its result row');
    await clickVisible(row);
    assert.equal(await evaluate(`(() => {
      const hit = document.querySelector(${JSON.stringify(row)});
      return hit === window.__0659MoveProofRow && hit.getAttribute('aria-pressed') === 'true'
        && document.activeElement === document.querySelector(${JSON.stringify(path)});
    })()`), true, 'clicking a move result rebuilt the row or did not hand focus to the destination');
  } finally {
    await evaluate('delete window.__0659MoveProofRow');
  }
}
