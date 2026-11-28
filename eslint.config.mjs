import securityRules from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'storage.rules'],
  },
  securityRules.configs['flat/recommended'],
];
