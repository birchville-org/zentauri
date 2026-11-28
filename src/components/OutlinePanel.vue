<script setup lang="ts">
import { computed } from "vue";
import { extractMarkdownOutline } from "../lib/outline";

const props = defineProps<{
  fileContent: string;
}>();

defineEmits<(e: "jump-to-line", line: number) => void>();

const headings = computed(() => extractMarkdownOutline(props.fileContent));
</script>

<template>
  <div class="h-full flex flex-col bg-app-bg-secondary text-app-text select-none">
    <div class="h-9 px-3 border-b border-app-border flex items-center justify-between flex-none">
      <span class="text-[11px] font-bold tracking-wider uppercase text-app-text-secondary">
        Outline
      </span>
      <span
        v-if="headings.length > 0"
        class="text-[10px] font-mono text-app-text-muted px-1.5 py-0.5 rounded bg-app-bg border border-app-border"
      >
        {{ headings.length }}
      </span>
    </div>

    <div class="flex-1 overflow-y-auto py-1.5 px-1.5">
      <div
        v-if="headings.length === 0"
        class="px-3 py-6 text-center text-xs text-app-text-muted"
      >
        Keine Überschriften im Dokument gefunden.
      </div>

      <button
        v-for="item in headings"
        :key="`${item.line}-${item.text}`"
        type="button"
        @click="$emit('jump-to-line', item.line)"
        class="w-full text-left px-2 py-1 rounded text-xs hover:bg-app-bg-hover transition-colors flex items-baseline gap-1.5 cursor-pointer group"
        :style="{ paddingLeft: `${(item.level - 1) * 10 + 8}px` }"
        :title="`Line ${item.line}: ${item.text}`"
      >
        <span class="text-[10px] font-mono text-app-text-muted group-hover:text-amber-600 dark:group-hover:text-amber-400 flex-none">
          H{{ item.level }}
        </span>
        <span class="truncate text-app-text">
          {{ item.text }}
        </span>
      </button>
    </div>
  </div>
</template>
