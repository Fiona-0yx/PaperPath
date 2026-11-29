<script setup>
// Initialize the existing site theme before loading a lazy route.
import "./store";
</script>

<template>
  <router-view />
</template>

<style>
html.dark {
  color-scheme: dark;
  --lun-dark-page: #1c211c;
  --lun-dark-panel: #262e26;
  --lun-dark-raised: #2e382e;
  --lun-dark-line: #434f42;
  --lun-dark-text: #e2e8df;
  --lun-dark-muted: #adb9ae;
  --lun-dark-accent: #adcba9;
  --lun-dark-action-text: #1c291c;
  background: var(--lun-dark-page);
  color: var(--lun-dark-text);
}
</style>
