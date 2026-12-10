import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { executeGeminiRequest } from './api/ai.js';

/**
 * Build-time HTML injector for Google AdSense.
 */
function adsenseStaticHeadPlugin(adsenseClientId) {
  const cleanId = String(adsenseClientId || '').trim();
  const isValid = /^ca-pub-\d{10,20}$/.test(cleanId);

  return {
    name: 'epdf-adsense-static-head',
    transformIndexHtml(html) {
      if (!isValid || html.includes('adsbygoogle.js')) return html;
      const tags = [
        `    <meta name="google-adsense-account" content="${cleanId}" />`,
        `    <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${cleanId}" crossorigin="anonymous"></script>`,
      ].join('\n');
      return html.replace('</head>', `${tags}\n  </head>`);
    },
  };
}

/**
 * Local Vite dev middleware that serves Vercel's serverless /api/ai route directly during `npm run dev`
 * without requiring the separate Express backend server to be running.
 */
function localServerlessAiDevPlugin(geminiApiKey) {
  return {
    name: 'epdf-local-serverless-ai',
    configureServer(server) {
      server.middlewares.use('/api/ai', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: 'Method Not Allowed' }));
          return;
        }

        let rawBody = '';
        req.on('data', (chunk) => {
          rawBody += chunk;
        });
        req.on('end', async () => {
          res.setHeader('Content-Type', 'application/json');
          try {
            const parsed = rawBody ? JSON.parse(rawBody) : {};
            const out = await executeGeminiRequest({
              apiKey: geminiApiKey || process.env.GEMINI_API_KEY || '',
              ...parsed,
            });
            res.statusCode = 200;
            res.end(JSON.stringify({ success: true, text: out.text, engine: out.engine }));
          } catch (err) {
            res.statusCode = err.statusCode || 500;
            res.end(
              JSON.stringify({
                success: false,
                unconfigured: Boolean(err.unconfigured),
                error: err.message || 'Local AI handler error.',
              })
            );
          }
        });
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [
      react(),
      tailwindcss(),
      adsenseStaticHeadPlugin(env.VITE_ADSENSE_CLIENT_ID),
      localServerlessAiDevPlugin(env.GEMINI_API_KEY),
    ],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://localhost:5000',
          changeOrigin: true,
        },
      },
    },
    build: {
      target: 'esnext',
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks: {
            'pdf-lib': ['pdf-lib'],
            'pdfjs': ['pdfjs-dist'],
            'vendor': ['react', 'react-dom', 'react-router-dom'],
          },
        },
      },
    },
  };
});
