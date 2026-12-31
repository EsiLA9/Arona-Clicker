import { AronaClickerRuntime } from '../../../src/arona-clicker/runtime/runtime';
import { UIController } from '../../../src/ui/controller/controller';

export async function run(){
        const marker = 'workbench-reload-acceptance';
        const savedTabs = sessionStorage.getItem(marker);
        const browseRuntime = new AronaClickerRuntime();
        const browseRoot = document.body.appendChild(document.createElement('main'));
        browseRuntime.applyEnabledPacks();
        const browserController = new UIController(browseRuntime, browseRoot);
        const clickWorkbench = (selector:string) => {
          const button = browseRoot.querySelector<HTMLElement>(selector);
          if (!button) throw new Error('Workbench control missing: ' + selector);
          button.click();
        };
        try {
          if (savedTabs) browserController.editor.restoreStartupSurface();
          else browserController.editor.openStoryEditor(true);
          if (!savedTabs) {
            const base = browseRuntime.getPackCatalog().entries.find(pack => pack.modName === 'base');
            if(!base) throw new Error('Missing base');
            clickWorkbench('[data-editor-work-type="pack-management"]');
            clickWorkbench('[data-pack-select="' + base.id + '"]');
            clickWorkbench('[data-editor-pack-record]');
            const record = browserController.editor.browseInstances.active;
            if (record?.target?.view !== 'record') throw new Error('Pack record failed to occupy the blank tab');
            if (!browserController.editor.storyEditor.openFromExplorer({kind:'story', id:'base:story:abydos_daily_committee'}, '')) {
              throw new Error('Could not open Story before reload');
            }
            const story = browserController.editor.browseInstances.activeId;
            if(!base) throw new Error('Missing base');
            clickWorkbench('[data-editor-work-type="pack-management"]');
            const home = browserController.editor.browseInstances.active;
            if(!home) throw new Error('Home missing');
            clickWorkbench('[data-pack-select="' + base.id + '"]');
            sessionStorage.setItem(marker, JSON.stringify([record.id, story, home.id]));
          } else {
            sessionStorage.removeItem(marker);
            const { instances, activeBrowseInstanceId } = browserController.editor.browseInstances.snapshot();
            const [record, story, home] = JSON.parse(savedTabs);
            if (instances.map(instance => instance.id).join() !== [record, story, home].join() || activeBrowseInstanceId !== home
              || browserController.editor.activePackManagementSelection()?.selectedPackId !== null) {
              throw new Error('Reload changed durable tab order, active blank or retained a preview');
            }
            if (!browserController.editor.activateEditorBrowseInstance(story)
              || browserController.editor.storyEditor.state.target?.id !== 'base:story:abydos_daily_committee'
              || !browseRoot.querySelector('[data-editor-start-context]')) throw new Error('Reload lost Story content');
            clickWorkbench('[data-editor-workspace-action="activate"][data-editor-instance="' + record + '"]');
            if (!browseRoot.querySelector('[data-pack-work-state]')) throw new Error('Restored record did not read the pack library');
          }
        } finally {
          browserController.destroy();
          browseRuntime.dispose();
          browseRoot.remove();
          if (savedTabs) localStorage.removeItem('arona-clicker.workbench-descriptions');
        }
        if (!savedTabs) await new Promise(() => location.reload());

}
