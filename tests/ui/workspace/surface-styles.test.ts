// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { withSurfaceStyles } from '../../../src/ui/utilities/surface-styles';
describe('workspace style load ownership', () => {
  it('cannot open the older workbench request or a detached trigger', async () => {
    let finish!: () => void;
    const story = document.body.appendChild(document.createElement('button'));
    const world = document.body.appendChild(document.createElement('button'));
    const older = vi.fn(), latest = vi.fn(), show = vi.fn();
    const host = { loadSurfaceStyles: () => new Promise<void>(resolve => { finish = resolve; }), toast: { show } as never };
    withSurfaceStyles(host,'story',story,older);
    const oldFinish = finish;
    withSurfaceStyles(host,'world-editor',world,latest);
    oldFinish();
    await Promise.resolve();
    expect(older).not.toHaveBeenCalled();
    finish();
    await Promise.resolve();
    expect(latest).toHaveBeenCalledTimes(1);
    withSurfaceStyles(host,'story',story,older);
    story.remove();
    finish();
    await Promise.resolve();
    expect(older).not.toHaveBeenCalled();
    world.remove();
  });
  it('rejects a released owner even when CSS is already ready', () => {
    const button = document.body.appendChild(document.createElement('button'));
    const opened = vi.fn();
    const host = { toast: { show: vi.fn() } as never };
    withSurfaceStyles(host,'story',button,opened,()=>false);
    expect(opened).not.toHaveBeenCalled();
    withSurfaceStyles(host,'story',button,opened);
    expect(opened).toHaveBeenCalledTimes(1);
    button.remove();
  });
  it('clears busy after failure so current workspace can retry', async () => {
    const button = document.body.appendChild(document.createElement('button'));
    const opened = vi.fn(), show = vi.fn();
    const loadSurfaceStyles = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(undefined);
    const host = { loadSurfaceStyles, toast: { show } as never };
    withSurfaceStyles(host,'world-editor',button,opened);
    await Promise.resolve();
    expect(button.hasAttribute('aria-busy')).toBe(false);
    expect(show).toHaveBeenCalledTimes(1);
    withSurfaceStyles(host,'world-editor',button,opened);
    await Promise.resolve();
    expect(opened).toHaveBeenCalledTimes(1);
    button.remove();
  });
});
