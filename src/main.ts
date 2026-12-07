import './styles/main.css';
import { App } from './ui/App';

const rootEl = document.getElementById('app');
if (!rootEl) {
  throw new Error('Could not find #app root container');
}

const app = new App(rootEl);
void app.init();
