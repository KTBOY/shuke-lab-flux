<!--
 * @Author: zlc
 * @Description: FLUX 颜色工作室路由页 —— 承载可复用的 FluxStudio 界面，首页与参数配置的主题区共用
-->
<template>
  <FluxStudio />
</template>

<script setup lang="ts">
import FluxStudio from '@/components/flux/FluxStudio.vue'

defineOptions({ name: 'Flux-Studio-View' })
</script>
