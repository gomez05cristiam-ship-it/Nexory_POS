import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  root: './src',  // ✅ ahora el root es src
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'src/index.html'),
        admin: resolve(__dirname, 'src/admin.html'),
        inventario: resolve(__dirname, 'src/inventario.html'),
        personal: resolve(__dirname, 'src/personal.html'),
        pos: resolve(__dirname, 'src/pos.html'),
        registro: resolve(__dirname, 'src/registro-personal.html'),
        superAdmin: resolve(__dirname, 'src/superAdmin.html'),
        ventas: resolve(__dirname, 'src/ventas.html'),
      }
    }
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, './src')  // ✅ Sigue funcionando
    }
  },
  server: {
    port: 3000,
    strictPort: true
  }
});
