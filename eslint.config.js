import vuetify from 'eslint-config-vuetify';

export default vuetify({ ts: true, vue: true }, {
  rules: {
    'prefer-template': 'error',
    curly: ['error', 'all'],
    'vue/script-indent': 'off',
    '@stylistic/indent': ['error', 2, { SwitchCase: 1 }],
    '@stylistic/semi': ['error', 'always'],
    '@stylistic/member-delimiter-style': ['error', { multiline: { delimiter: 'semi' } }],
    '@stylistic/brace-style': ['error', 'stroustrup'],
    '@stylistic/space-before-function-paren': ['error', { named: 'never', anonymous: 'never', asyncArrow: 'never' }],
    '@stylistic/quote-props': ['error', 'as-needed'],
  },
});
