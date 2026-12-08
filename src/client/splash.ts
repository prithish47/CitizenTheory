import '@fontsource/barlow-condensed/700.css';
import '@fontsource/dm-sans/400.css';
import { requestExpandedMode } from '@devvit/web/client';
document.getElementById('start-button')?.addEventListener('click', event => requestExpandedMode(event, 'game'));
