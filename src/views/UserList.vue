<template>
  <div class="user-list">
    <div v-if="users.length === 0" class="empty">
      暂无其他用户
    </div>
    <div
      v-for="user in users"
      :key="user.id"
      class="user-item"
      @click="goToChat(user.id, user.username)"
    >
      <div class="avatar">{{ user.username?.charAt(0)?.toUpperCase() }}</div>
      <div class="name">{{ user.username }}</div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useChatStore } from '../stores/chat'

const router = useRouter()
const chatStore = useChatStore()
const users = ref([])

onMounted(async () => {
  users.value = await chatStore.fetchUsers()
})

function goToChat(id, username) {
  router.push({ path: `/chat/${id}`, query: { name: username } })
}
</script>

<style scoped>
.user-list {
  background: #fff;
}

.empty {
  text-align: center;
  color: #999;
  padding: 80px 20px;
  font-size: 14px;
}

.user-item {
  display: flex;
  align-items: center;
  padding: 12px 12px;
  border-bottom: 1px solid #f0f0f0;
}

.user-item:active {
  background: #ececec;
}

.avatar {
  width: 40px;
  height: 40px;
  border-radius: 4px;
  background: #576b95;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  font-weight: 500;
}

.name {
  margin-left: 12px;
  font-size: 16px;
  color: #000;
}
</style>
