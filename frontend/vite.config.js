import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Build-time HTML injector for Google AdSense.
 * When VITE_ADSENSE_CLIENT_ID (ca-pub-...) is set in Vercel Environment Variables,
 * this injects Google's verification <meta> tag and async adsbygoogle.js script
 * directly into static dist/index.html so AdSense's non-JS HTML verifier finds it immediately.
 */
function adsenseStaticHeadPlugin(adsenseClientId) {
  const cleanId = String(adsenseClientId || '').trim();
  const isValid = /^ca-pub-\d{10,20}$/.test(cleanId);

  return {
    name: 'epdf-adsense-static-head',
    transformIndexHtml(html) {
      if (!isValid) return html;
      const tags = [
        `    <meta name="google-adsense-account" content="${cleanId}" />`,
        `    <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${cleanId}" crossorigin="anonymous"></script>`,
      ].join('\n');
      return html.replace('</head>', `${tags}\n  </head>`);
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
