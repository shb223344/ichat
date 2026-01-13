<template>
  <div class="home">
    <header class="header">
      <h1 class="title">{{ pageTitle }}</h1>
    </header>
    
    <main class="main">
      <router-view />
    </main>
    
    <nav class="nav">
      <router-link to="/chats" class="nav-item" :class="{ active: route.path === '/chats' }">
        <span class="nav-icon-wrap">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
          </svg>
          <span v-if="chatStore.hasUnread" class="red-dot"></span>
        </span>
        <span class="nav-text">iChat</span>
      </router-link>
      <router-link to="/users" class="nav-item" :class="{ active: route.path === '/users' }">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
          <circle cx="9" cy="7" r="4"/>
          <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>
        </svg>
        <span class="nav-text">通讯录</span>
      </router-link>
    </nav>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '../stores/user'
import { useChatStore } from '../stores/chat'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const chatStore = useChatStore()

const pageTitle = computed(() => {
  return route.path === '/chats' ? 'iChat' : '通讯录'
})

onMounted(() => {
  chatStore.subscribeGlobal()
})

onUnmounted(() => {
  chatStore.unsubscribeGlobal()
})

watch(() => route.path, () => {})
</script>

<style scoped>
.home {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #ededed;
}

.header {
  height: 50px;
  padding: 0 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #ededed;
  flex-shrink: 0;
}

.title {
  font-size: 17px;
  font-weight: 500;
  color: #000;
}

.main {
  flex: 1;
  overflow-y: auto;
  background: #fff;
}

.nav {
  height: 50px;
  display: flex;
  background: #f7f7f7;
  border-top: 1px solid #e0e0e0;
  flex-shrink: 0;
}

.nav-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #999;
  padding-top: 4px;
}

.nav-item.active {
  color: #07c160;
}

.nav-item.active svg {
  stroke: #07c160;
}

.nav-icon-wrap {
  position: relative;
  display: inline-flex;
}

.red-dot {
  position: absolute;
  top: -4px;
  right: -8px;
  width: 8px;
  height: 8px;
  background: #fa5151;
  border-radius: 50%;
}

.nav-text {
  font-size: 10px;
  margin-top: 2px;
}
</style>
