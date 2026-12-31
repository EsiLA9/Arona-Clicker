import { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import { AronaClickerRuntime } from '../../../src/arona-clicker/runtime/runtime';
import { UIController } from '../../../src/ui/controller/controller';

export async function run(){
        const presetStore = IndexedDbPackSnapshotStore.openGameLibrary('device-preset-browser');
        const presetRuntime = new AronaClickerRuntime();
        const presetRoot = document.body.appendChild(document.createElement('main'));
        let presetController:UIController|undefined;
        try {
          await presetRuntime.restorePackManager(presetStore);
          await presetRuntime.workingCopies.restore(presetStore);
          presetRuntime.applyEnabledPacks();
          const base = presetRuntime.getPackCatalog().entries.find(entry => entry.modName === 'base');
          if(!base)throw new Error('Missing base');
          const fork = await presetRuntime.createAuthorEditingPack(base.id,'device-preset-test');
          if (!fork.ok || !fork.packRecordId) throw new Error(fork.message);
          const rid = fork.packRecordId;
          const result = await presetRuntime.applyWorkspaceConfiguration({
            enabledIds:[rid],order:presetRuntime.getPackConfiguration().order,
          },true);
          if (!result.ok) throw new Error(result.message);
          presetController = new UIController(presetRuntime,presetRoot);
          if (!presetController.editor.openWorldResource({kind:'spot',id:'base:spot:credit_printer'},true,'pack:'+rid)) throw new Error('could not open preset World source');
          const wait = async (selector:string,condition:(element:HTMLElement|null)=>unknown=(element)=>Boolean(element)) => {
            for (let i=0;i<100;i++) {
              presetController?.flushUIUpdates();
              const node = document.querySelector<HTMLElement>(selector);
              if (node && condition(node)) return node;
              await new Promise(resolve=>setTimeout(resolve,15));
            }
            throw new Error('missing preset control: '+selector+' / '+presetRoot.textContent.slice(-600)+' / '+(document.querySelector('[data-working-init-error]')?.textContent ?? ''));
          };
          const change = async (selector:string,value:string) => {
            const field = await wait(selector,node=>node && (node.tagName!=='SELECT'
              || [...(node as HTMLSelectElement).options].some(option=>option.value===value)&&!(node as HTMLButtonElement).disabled));
            (field as HTMLInputElement).value = value;
            if ((field as HTMLInputElement).value!==value) throw new Error('could not select '+value+' in '+selector);
            field.dispatchEvent(new Event(field.tagName==='SELECT'?'change':'input',{bubbles:true}));
          };
          const fill = async () => {
            (await wait('[data-working-init-action="create"]')).click();
            await change('[data-device-preset-mode]','device');
            await change('[data-working-init-id]','browser_press');
            await change('[data-working-init-name]','验收制票机');
            await change('[data-working-init-description]','普通流程生成');
            await change('[data-device-yield]','base:resource:credit');
          };
          const before = (await presetStore.readAuthorPack(rid))!.head;
          await fill();
          (await wait('[data-modal-action="preview-device-preset"]')).click();
          await wait('[data-device-preview-result]',node=>node?.textContent?.includes('world/spots/base%3Aspot%3Abrowser_press.json'));
          await change('[data-device-yield-amount]','2');
          if (!(await wait('[data-modal-action="commit-working-init"]') as HTMLButtonElement).disabled) throw new Error('changed input retained stale preview');
          presetController.modal.close();
          if ((await presetStore.readAuthorPack(rid))!.head!==before) throw new Error('cancelled preset wrote disk');
          await fill();
          (await wait('[data-modal-action="preview-device-preset"]')).click();
          (await wait('[data-modal-action="commit-working-init"]',node=>node && !(node as HTMLButtonElement).disabled)).click();
          for (let i=0;i<100 && (await presetStore.readAuthorPack(rid))!.head===before;i++) await new Promise(resolve=>setTimeout(resolve,15));
          const file = await presetStore.readAuthorFile(rid,'world/spots/base%3Aspot%3Abrowser_press.json',before+1);
          const spot = file && JSON.parse(await file.bytes.text()).spots[0];
          if (!spot || spot.description!=='普通流程生成' || spot.functionalities[0]?.amountPerLevel!==1
            || spot.purchaseOptions[0]?.costs?.length!==0) throw new Error('confirmed ordinary spot bytes not committed');
        } finally {
          presetController?.destroy();
          presetRoot.remove();
          presetRuntime.dispose();
          await presetStore.close();
        }

}
