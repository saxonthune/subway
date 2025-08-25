import { defineConfig } from 'vite'

export default defineConfig({
  // Base path for deployment
  base: '/subway/',
  
  // Build output directory
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    
    // Minify for production
    minify: 'terser',
    
    // Generate source maps for debugging
    sourcemap: false,
    
    // Rollup options for advanced configuration
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['d3']
        }
      }
    }
  },
  
  // Development server configuration
  server: {
    port: 3000,
    open: false
  },
  
  // Handle legacy dependencies
  define: {
    global: 'globalThis'
  }
})
