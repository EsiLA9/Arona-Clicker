import {defineConfig,mergeConfig} from 'vite';
import {historicalSource} from './theme-history';
import base from '../../vite.config';
/** A validation tab must not be reloaded halfway through by unrelated source edits. */
export default mergeConfig(base,defineConfig({
  server:{open:false,hmr:false,watch:null},
  plugins:process.env.ARONA_THEME_OWNERSHIP_BASELINE==='1'?[historicalSource('ff46c81a')]:process.env.ARONA_THEME_0746_BASELINE==='1'?[historicalSource('4a85a1a4')]:process.env.ARONA_THEME_ADOPTION==='1'?[historicalSource('41b776de',true)]:[],
}));
