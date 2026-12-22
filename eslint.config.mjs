import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "JSXAttribute[name.name='dangerouslySetInnerHTML'] CallExpression[callee.object.name='JSON'][callee.property.name='stringify']",
          message:
            'JSON.stringify inside dangerouslySetInnerHTML allows </script> breakout (XSS). Use serializeJsonLd() from @/lib/seo.',
        },
      ],
    },
  },
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'preview/**',
    'next-env.d.ts',
    'public/pdf.worker.min.mjs',
  ]),
]);

export default eslintConfig;
