import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import type { VisualizerDomainId } from './domains/registry';
import './index.css';

const root = document.getElementById('root')!;
const domain = root.dataset.domain as VisualizerDomainId | undefined;

createRoot(root).render(<App domain={domain} />);
