import DefaultTheme from 'vitepress/theme'
import SanMermaid from './SanMermaid.vue'
import './custom.css'

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component('SanMermaid', SanMermaid)
  }
}
