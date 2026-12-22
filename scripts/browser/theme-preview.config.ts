import {defineConfig,mergeConfig} from 'vite';
import base from '../../vite.config';
/** A validation tab must not be reloaded halfway through by unrelated source edits. */
export default mergeConfig(base,defineConfig({server:{open:false,hmr:false,watch:null}}));
