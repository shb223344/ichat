<template>
  <div class="chat-list">
    <div v-if="conversations.length === 0" class="empty">
      暂无聊天记录
    </div>
    <div
      v-for="conv in conversations"
      :key="conv.id"
      class="chat-item"
      @click="goToChat(conv.id, conv.user?.username)"
    >
      <div class="avatar">{{ conv.user?.username?.charAt(0)?.toUpperCase() }}</div>
      <div class="info">
        <div class="info-top">
          <span class="name">{{ conv.user?.username }}</span>
          <span class="time">{{ formatTime(conv.lastMessage?.created_at) }}</span>
        </div>
        <div class="last-msg">
          {{ conv.lastMessage?.type === 'image' ? '[图片]' : conv.lastMessage?.content }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useChatStore } from '../stores/chat'

const router = useRouter()
const chatStore = useChatStore()
const conversations = ref([])

async function loadConversations() {
  conversations.value = await chatStore.fetchConversations()
}

onMounted(() => {
  loadConversations()
})

watch(() => chatStore.unreadCount, (val) => {
  if (val > 0) {
    loadConversations()
  }
})

function goToChat(id, username) {
  chatStore.clearUnread()
  router.push({ path: `/chat/${id}`, query: { name: username } })
}

function formatTime(dateStr) {
  if (!dateStr) return ''
  const date = new Date(dateStr)
  const now = new Date()
  const diff = now - date
  
  if (diff < 86400000 && date.getDate() === now.getDate()) {
    return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
  }
  if (diff < 172800000) {
    return '昨天'
  }
  return date.toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' })
}
</script>

<style scoped>
.chat-list {
  background: #fff;
}

.empty {
  text-align: center;
  color: #999;
  padding: 80px 20px;
  font-size: 14px;
}

.chat-item {
  display: flex;
  align-items: center;
  padding: 12px 12px;
  border-bottom: 1px solid #f0f0f0;
}

.chat-item:active {
  background: #ececec;
}

.avatar {
  width: 48px;
  height: 48px;
  border-radius: 4px;
  background: #07c160;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  font-weight: 500;
  flex-shrink: 0;
}

.info {
  flex: 1;
  margin-left: 12px;
  overflow: hidden;
}

.info-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.name {
  font-size: 16px;
  color: #000;
}

.time {
  font-size: 12px;
  color: #b0b0b0;
}

.last-msg {
  font-size: 14px;
  color: #b0b0b0;
  margin-top: 6px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
