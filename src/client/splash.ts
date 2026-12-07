import { requestExpandedMode } from '@devvit/web/client';
document.getElementById('start-button')?.addEventListener('click', event => requestExpandedMode(event, 'game'));
