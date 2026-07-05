<script setup lang="ts">
// App.vue — 应用布局壳
import { onMounted } from 'vue'
import { useDashboardStore } from '@/stores/dashboard'
import AppSidebar from '@/components/AppSidebar.vue'
import AppHeader from '@/components/AppHeader.vue'
import ToastContainer from '@/components/ToastContainer.vue'

const dashboard = useDashboardStore()

onMounted(() => {
  dashboard.refresh()
})
</script>

<template>
  <div class="app-shell">
    <div class="app-layout">
      <AppSidebar />
      <AppHeader />
      <main class="app-main">
        <router-view v-slot="{ Component }">
          <transition name="page" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </main>
    </div>
    <ToastContainer />
  </div>
</template>
