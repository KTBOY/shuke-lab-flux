<template>
  <svg
    aria-hidden="true"
    class="sketch"
    :class="{ 'sketch--desk': !kind }"
    :viewBox="kind === 'people' ? '80 490 630 450' : kind ? '790 510 670 430' : '90 40 1360 350'"
  >
    <image
      :href="sheet"
      width="1536"
      height="1024"
      style="clip-path: path('M0 0H1536V500H1290V634H1536V1024H0Z')"
    />
    <g v-if="kind === 'people'">
      <path
        stroke="var(--c-on-dark)"
        stroke-width="17"
        d="M264 685l16 -4M308 674l15 -4M492 704l16 3M541 714l16 3"
      />
      <path
        fill="none"
        stroke="var(--c-dark)"
        stroke-width="4"
        d="M265 683q8 6 15 -4M308 672q9 6 14 -3M493 704q6 9 14 3M542 714q5 9 14 3"
      />
    </g>
    <image
      v-else-if="kind"
      :href="sheet"
      width="1536"
      height="1024"
      style="clip-path: path('M1290 510H1460V634H1290Z')"
    />
    <path
      v-else
      stroke="var(--c-dark)"
      stroke-width="5"
      fill="none"
      d="M826 232c-37 -49 44 -44 11 -98M868 218c-29 -48 49 -56 10 -112"
    />
  </svg>
</template>
<script setup lang="ts">
import sheet from '@/assets/img/workbench-sketch.webp'
defineOptions({ name: 'Workbench-Sketch' })
interface Props {
  kind?: 'people' | 'plane'
}
defineProps<Props>()
</script>
<style scoped>
.sketch {
  --steam-delay: 800ms;
  width: min(52%, 185px);

  pointer-events: none;
  margin-block: -30px;

  mix-blend-mode: multiply;
}
[data-theme='dark'] .sketch {
  filter: invert(1) hue-rotate(180deg);
  mix-blend-mode: screen;
}
.sketch--desk {
  width: min(34%, 340px);
  margin-block: -10px;
}
@container wb (max-width:800px) {
  .sketch {
    --steam-delay: 0ms;
  }
  .sketch--desk {
    display: none;
  }
}
.sketch g {
  opacity: 0;
}
:is(.is-sketch-playing .sketch, :hover > .sketch, :active > .sketch) > path {
  animation: steam 800ms ease;
}
:is(.is-sketch-playing .sketch, :hover > .sketch, :active > .sketch) > g {
  animation: blink 380ms ease;
}
:is(.is-sketch-playing .sketch, :hover > .sketch, :active > .sketch) > image + image {
  animation: fly 700ms ease;
}
.is-sketch-playing .sketch > g {
  animation-delay: var(--steam-delay);
}
.is-sketch-playing .sketch > image + image {
  animation-delay: calc(var(--steam-delay) + 380ms);
}
@keyframes blink {
  35%,
  65% {
    opacity: 1;
  }
}
@keyframes steam {
  60% {
    transform: translate(12px, -52px);
    opacity: 0.12;
  }
}
@keyframes fly {
  from {
    transform: translate(-154px, 185px);
    opacity: 0;
  }
}
</style>
