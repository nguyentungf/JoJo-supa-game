import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function copyGameMediaPlugin(): Plugin {
  return {
    name: 'copy-game-media',
    closeBundle() {
      const root = process.cwd();
      const dist = path.join(root, 'dist');
      if (!fs.existsSync(dist)) return;

      const copyDirFiltered = (src: string, dest: string, skipDirs: Set<string>) => {
        if (!fs.existsSync(src)) return;
        fs.mkdirSync(dest, { recursive: true });
        for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
          if (entry.isDirectory() && skipDirs.has(entry.name)) continue;
          const sPath = path.join(src, entry.name);
          const dPath = path.join(dest, entry.name);
          if (entry.isDirectory()) {
            copyDirFiltered(sPath, dPath, skipDirs);
          } else {
            fs.copyFileSync(sPath, dPath);
          }
        }
      };

      copyDirFiltered(path.join(root, 'assets'), path.join(dist, 'assets'), new Set());
      copyDirFiltered(
        path.join(root, 'sounds'),
        path.join(dist, 'sounds'),
        new Set(['_raw_sources'])
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), copyGameMediaPlugin()],
  server: {
    port: 5173,
  },
});
