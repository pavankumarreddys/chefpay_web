import React from 'react';
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux';
import App from './App.tsx'
import './index.css'
import store from './store/store.ts';
import { ThemeProvider } from './hooks/use-theme.tsx';
import { initOfflineDB } from './offline';

// Initialize the offline IndexedDB database before rendering
initOfflineDB().then(() => {
    createRoot(document.getElementById("root")!).render(
        <React.StrictMode>
            <Provider store={store}>
                <ThemeProvider>
                    <App />
                </ThemeProvider>
            </Provider>
        </React.StrictMode>
    );
}).catch((err) => {
    console.error('Failed to initialize offline DB, rendering app anyway:', err);
    createRoot(document.getElementById("root")!).render(
        <React.StrictMode>
            <Provider store={store}>
                <ThemeProvider>
                    <App />
                </ThemeProvider>
            </Provider>
        </React.StrictMode>
    );
});