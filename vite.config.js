import { defineConfig } from 'vite';

// Use relative asset URLs so the game also works when hosted in a GitHub Pages
// project subdirectory (for example: /mujin-3d-game/).
export default defineConfig({
  base: './'
});
