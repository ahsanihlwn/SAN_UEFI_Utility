<template>
  <div class="san-mermaid-wrap">
    <div v-if="svgHtml" class="san-mermaid-svg" v-html="svgHtml"></div>
    <pre v-else-if="errText" class="san-mermaid-fallback"><code>{{ decodedCode }}</code></pre>
    <div v-else class="san-mermaid-loading">Rendering diagram...</div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useData } from 'vitepress'

const props = defineProps({
  code: { type: String, required: true },
  id: { type: String, required: true }
})

const { isDark } = useData()
const svgHtml = ref('')
const errText = ref('')
const decodedCode = computed(() => {
  try {
    return decodeURIComponent(props.code)
  } catch {
    return props.code
  }
})

let renderSeq = 0

async function drawDiagram() {
  if (typeof window === 'undefined') return
  const seq = ++renderSeq
  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready
    }
    const mod = await import('mermaid')
    const mermaid = mod.default || mod
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'loose',
      theme: isDark.value ? 'dark' : 'default',
      htmlLabels: true,
      fontSize: 14,
      themeCSS:
        '.nodeLabel p, .edgeLabel p, .cluster-label p { margin: 0 !important; padding: 0 !important; line-height: 1.45 !important; } ' +
        '.nodeLabel, .edgeLabel, .cluster-label { line-height: 1.45 !important; }',
      flowchart: {
        curve: 'basis',
        padding: 16,
        wrappingWidth: 320,
        htmlLabels: true,
        useMaxWidth: true
      }
    })
    const uniqueId = `${props.id}-${isDark.value ? 'd' : 'l'}-${seq}`
    const { svg } = await mermaid.render(uniqueId, decodedCode.value)
    if (seq === renderSeq) {
      svgHtml.value = svg
      errText.value = ''
    }
  } catch (e) {
    if (seq === renderSeq) {
      errText.value = String(e || 'Diagram render failed')
    }
  }
}

onMounted(() => {
  drawDiagram()
})

watch(isDark, () => {
  drawDiagram()
})
</script>
