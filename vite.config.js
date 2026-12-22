import { defineConfig } from 'vite';
// two pages: the front page at / and the game at /play/
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 1500, rollupOptions: { input: { home: 'index.html', play: 'play/index.html' } } } });
