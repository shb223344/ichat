<template>
  <div class="user-list">
    <!-- 个人名片 -->
    <div class="profile-card">
      <div class="profile-avatar">{{ userStore.user?.username?.charAt(0)?.toUpperCase() }}</div>
      <div class="profile-info">
        <div class="profile-name">{{ userStore.user?.username }}</div>
      </div>
      <button class="logout-btn" @click="handleLogout">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>
        </svg>
        <span>退出</span>
      </button>
    </div>

    <div class="section-title">全部联系人</div>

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
import { useUserStore } from '../stores/user'

const router = useRouter()
const chatStore = useChatStore()
const userStore = useUserStore()
const users = ref([])

onMounted(async () => {
  users.value = await chatStore.fetchUsers()
})

function goToChat(id, username) {
  router.push({ path: `/chat/${id}`, query: { name: username } })
}

function handleLogout() {
  chatStore.unsubscribeGlobal()
  userStore.logout()
  router.push('/login')
}
</script>

<style scoped>
.user-list {
  background: #ededed;
}

.profile-card {
  display: flex;
  align-items: center;
  padding: 16px 12px;
  background: #fff;
  margin-bottom: 10px;
}

.profile-avatar {
  width: 56px;
  height: 56px;
  border-radius: 4px;
  background: #07c160;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  font-weight: 500;
}

.profile-info {
  flex: 1;
  margin-left: 12px;
}

.profile-name {
  font-size: 18px;
  font-weight: 500;
  color: #000;
}

.logout-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  background: #f5f5f5;
  border: none;
  border-radius: 4px;
  font-size: 13px;
  color: #666;
}

.section-title {
  padding: 8px 12px;
  font-size: 13px;
  color: #888;
  background: #ededed;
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
  background: #fff;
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
