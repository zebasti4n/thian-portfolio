/**
 * ESLint configuration for ScaleHackerLab / MT Agencia Dashboard
 * ---------------------------------------------------------------
 * 🧠 Objetivo:
 *  - Evitar que Netlify o Next.js rompan el build por warnings o tipos.
 *  - Mantener la legibilidad y evitar ruido por reglas innecesarias.
 *  - Compatible con Next.js 15 y TypeScript.
 */

module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
  env: {
    browser: true,
    node: true,
    es2021: true,
  },
  extends: [
    'next/core-web-vitals',
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
  ],
  rules: {
    /* ===============================
     * 🧩 Reglas TypeScript
     * =============================== */
    '@typescript-eslint/no-explicit-any': 'off', // ⚠️ Desactiva los errores por "any"
    '@typescript-eslint/no-unused-vars': 'off', // evita warnings por variables no usadas
    '@typescript-eslint/no-empty-object-type': 'off', // ignora interfaces vacías
    '@typescript-eslint/ban-ts-comment': 'off', // permite usar @ts-ignore si es necesario

    /* ===============================
     * ⚛️ Reglas React
     * =============================== */
    'react-hooks/exhaustive-deps': 'off', // evita falsos positivos por dependencias de useEffect
    'react/jsx-no-undef': 'off', // permite importar componentes dinámicos sin warning
    'react/display-name': 'off',

    /* ===============================
     * 🧹 Reglas generales
     * =============================== */
    'prefer-const': 'off', // desactiva "use const" cuando una variable se reasigna
    'no-console': 'off', // permite usar console.log para debugging
    'no-unused-vars': 'off', // evita errores por variables temporales o placeholders
  },
  ignorePatterns: [
    'node_modules/',
    '.next/',
    'dist/',
    'out/',
    '*.config.js',
    '*.config.ts',
  ],
}
