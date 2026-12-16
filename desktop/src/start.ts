// The app's entry: `--headless` runs only this computer's service; otherwise the whole app.
import { headlessArgs, runHeadless } from './headless.ts';

const args = headlessArgs(process.argv);
if (args) runHeadless(args);
else void import('./main.ts');
