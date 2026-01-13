<template>
  <div class="chat-page">
    <header class="header">
      <button class="back-btn" @click="router.push('/chats')">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M15 18l-6-6 6-6"/>
        </svg>
      </button>
      <span class="title">{{ groupName }}</span>
      <button class="menu-btn" @click="showMembers = true">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
          <circle cx="12" cy="5" r="2"/>
          <circle cx="12" cy="12" r="2"/>
          <circle cx="12" cy="19" r="2"/>
        </svg>
      </button>
    </header>
    
    <div class="messages" ref="messagesRef">
      <div
        v-for="msg in messages"
        :key="msg.id"
        class="message"
        :class="{ mine: msg.sender_id === userStore.user?.id }"
      >
        <div class="avatar">{{ msg.sender?.username?.charAt(0)?.toUpperCase() }}</div>
        <div class="bubble-wrap">
          <div class="sender-name" v-if="msg.sender_id !== userStore.user?.id">{{ msg.sender?.username }}</div>
          <div class="bubble">
            <img v-if="msg.type === 'image'" :src="msg.content" class="msg-img" @click="previewImage(msg.content)" />
            <span v-else>{{ msg.content }}</span>
          </div>
          <div class="msg-time">{{ formatMsgTime(msg.created_at) }}</div>
        </div>
      </div>
    </div>
    
    <div class="input-area">
      <button class="tool-btn" @click="triggerImageUpload">
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="#000" stroke-width="1.5">
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
          <circle cx="8.5" cy="8.5" r="1.5"/>
          <path d="M21 15l-5-5L5 21"/>
        </svg>
      </button>
      <input
        v-model="inputText"
        type="text"
        placeholder=""
        class="input"
        @keyup.enter="sendText"
      />
      <button class="send-btn" @click="sendText" :class="{ active: inputText.trim() }">发送</button>
    </div>
    
    <input
      type="file"
      ref="fileInput"
      accept="image/*"
      style="display: none"
      @change="handleImageSelect"
    />

    <div v-if="uploading" class="upload-mask">
      <div class="upload-loading">
        <svg class="spinner" viewBox="0 0 50 50">
          <circle cx="25" cy="25" r="20" fill="none" stroke="#07c160" stroke-width="4"></circle>
        </svg>
        <span>图片上传中...</span>
      </div>
    </div>

    <div v-if="previewUrl" class="preview-mask" @click="previewUrl = ''">
      <img :src="previewUrl" class="preview-img" />
    </div>

    <!-- 成员列表弹窗 -->
    <div v-if="showMembers" class="modal-mask" @click.self="showMembers = false">
      <div class="modal">
        <div class="modal-header">
          <span>群成员</span>
          <button class="modal-close" @click="showMembers = false">×</button>
        </div>
        <div class="modal-body">
          <div v-for="member in members" :key="member.id" class="member-item">
            <div class="member-avatar">{{ member.username?.charAt(0)?.toUpperCase() }}</div>
            <span class="member-name">{{ member.username }}</span>
            <button v-if="member.id !== userStore.user?.id" class="remove-btn" @click.stop="removeMember(member.id)">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#333" stroke-width="2">
                <line x1="5" y1="12" x2="19" y2="12"/>
              </svg>
            </button>
          </div>
          <button class="add-member-btn" @click="showAddMember = true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#07c160" stroke-width="2">
              <line x1="12" y1="5" x2="12" y2="19"/>
              <line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            <span>添加成员</span>
          </button>
        </div>
      </div>
    </div>

    <!-- 添加成员弹窗 -->
    <div v-if="showAddMember" class="modal-mask" @click.self="showAddMember = false">
      <div class="modal">
        <div class="modal-header">
          <span>添加成员</span>
          <button class="modal-close" @click="showAddMember = false">×</button>
        </div>
        <div class="modal-body">
          <div v-if="nonMembers.length === 0" class="empty-tip">没有可添加的用户</div>
          <div
            v-for="user in nonMembers"
            :key="user.id"
            class="member-item selectable"
            :class="{ selected: selectedNewMembers.includes(user.id) }"
            @click="toggleNewMember(user.id)"
          >
            <div class="member-avatar">{{ user.username?.charAt(0)?.toUpperCase() }}</div>
            <span class="member-name">{{ user.username }}</span>
            <div class="check-box">
              <svg v-if="selectedNewMembers.includes(user.id)" viewBox="0 0 24 24" width="18" height="18" fill="#07c160">
                <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
              </svg>
            </div>
          </div>
        </div>
        <div v-if="nonMembers.length > 0" class="modal-footer">
          <button class="cancel-btn" @click="showAddMember = false">取消</button>
          <button class="confirm-btn" @click="confirmAddMembers" :disabled="selectedNewMembers.length === 0">确定</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '../stores/user'
import { useChatStore } from '../stores/chat'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const chatStore = useChatStore()

const messages = ref([])
const inputText = ref('')
const messagesRef = ref(null)
const fileInput = ref(null)
const previewUrl = ref('')
const uploading = ref(false)
const groupName = ref(route.query.name || '群聊')
const showMembers = ref(false)
const members = ref([])
const allUsers = ref([])
const showAddMember = ref(false)
const selectedNewMembers = ref([])
let subscription = null

// 不在群里的用户
const nonMembers = computed(() => {
  const memberIds = members.value.map(m => m.id)
  return allUsers.value.filter(u => !memberIds.includes(u.id))
})

const groupId = route.params.id

onMounted(async () => {
  messages.value = await chatStore.fetchGroupMessages(groupId)
  scrollToBottom()
  
  subscription = chatStore.subscribeToGroupMessages(groupId, (msg) => {
    // 避免重复添加自己发送的消息
    if (msg.sender_id !== userStore.user?.id) {
      const exists = messages.value.find(m => m.id === msg.id)
      if (!exists) {
        messages.value.push(msg)
      }
    }
    scrollToBottom()
  })

    // 获取群成员
  members.value = await chatStore.fetchGroupMembers(groupId)
  // 获取所有用户
  allUsers.value = await chatStore.fetchUsers()
})

onUnmounted(() => {
  subscription?.unsubscribe()
})

function scrollToBottom() {
  nextTick(() => {
    if (messagesRef.value) {
      messagesRef.value.scrollTop = messagesRef.value.scrollHeight
    }
  })
}

async function sendText() {
  const text = inputText.value.trim()
  if (!text) return
  
  inputText.value = ''
  const msg = await chatStore.sendGroupMessage(groupId, text, 'text')
  if (msg) {
    const exists = messages.value.find(m => m.id === msg.id)
    if (!exists) {
      messages.value.push(msg)
    }
  }
  scrollToBottom()
}

function triggerImageUpload() {
  fileInput.value?.click()
}

async function handleImageSelect(e) {
  const file = e.target.files?.[0]
  if (!file) return
  
  uploading.value = true
  try {
    const url = await chatStore.uploadImage(file)
    const msg = await chatStore.sendGroupMessage(groupId, url, 'image')
    if (msg) {
      const exists = messages.value.find(m => m.id === msg.id)
      if (!exists) {
        messages.value.push(msg)
      }
    }
    scrollToBottom()
  } catch (err) {
    alert('图片上传失败')
  } finally {
    uploading.value = false
  }
  
  e.target.value = ''
}

function previewImage(url) {
  previewUrl.value = url
}

function formatMsgTime(dateStr) {
  if (!dateStr) return ''
  const date = new Date(dateStr)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  return `${month}-${day} ${hour}:${minute}`
}

// 踢出成员
async function removeMember(userId) {
  try {
    await chatStore.removeGroupMember(groupId, userId)
    members.value = members.value.filter(m => m.id !== userId)
  } catch (err) {
    console.error('踢出成员失败:', err)
    alert('踢出失败')
  }
}

// 切换选择新成员
function toggleNewMember(userId) {
  const idx = selectedNewMembers.value.indexOf(userId)
  if (idx > -1) {
    selectedNewMembers.value.splice(idx, 1)
  } else {
    selectedNewMembers.value.push(userId)
  }
}

// 确认添加成员
async function confirmAddMembers() {
  if (selectedNewMembers.value.length === 0) return
  
  await chatStore.addGroupMembers(groupId, selectedNewMembers.value)
  members.value = await chatStore.fetchGroupMembers(groupId)
  selectedNewMembers.value = []
  showAddMember.value = false
}
</script>

<style scoped>
.chat-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #ededed;
}

.header {
  height: 50px;
  background: #ededed;
  display: flex;
  align-items: center;
  flex-shrink: 0;
  position: relative;
}

.back-btn {
  background: none;
  border: none;
  padding: 12px;
  display: flex;
  align-items: center;
}

.menu-btn {
  position: absolute;
  right: 12px;
  background: none;
  border: none;
  padding: 8px;
  display: flex;
  align-items: center;
}

.title {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  font-size: 17px;
  font-weight: 500;
  color: #000;
}

.messages {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
}

.message {
  display: flex;
  margin-bottom: 16px;
  align-items: flex-start;
}

.message.mine {
  flex-direction: row-reverse;
}

.avatar {
  width: 40px;
  height: 40px;
  border-radius: 4px;
  background: #07c160;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-weight: 500;
  flex-shrink: 0;
}

.bubble-wrap {
  max-width: 65%;
  margin: 0 10px;
}

.sender-name {
  font-size: 12px;
  color: #999;
  margin-bottom: 4px;
}

.message.mine .sender-name {
  display: none;
}

.msg-time {
  font-size: 11px;
  color: #999;
  margin-top: 4px;
}

.message.mine .msg-time {
  text-align: right;
}

.bubble {
  padding: 10px 12px;
  border-radius: 4px;
  background: #fff;
  font-size: 15px;
  line-height: 1.4;
  word-break: break-all;
}

.message.mine .bubble {
  background: #95ec69;
}

.msg-img {
  max-width: 200px;
  max-height: 200px;
  border-radius: 4px;
  display: block;
}

.input-area {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  background: #f7f7f7;
  border-top: 1px solid #e0e0e0;
  flex-shrink: 0;
}

.tool-btn {
  background: none;
  border: none;
  padding: 4px;
  margin-right: 8px;
  display: flex;
}

.input {
  flex: 1;
  height: 36px;
  border: none;
  border-radius: 4px;
  padding: 0 12px;
  font-size: 15px;
  background: #fff;
}

.send-btn {
  margin-left: 8px;
  padding: 8px 12px;
  background: #e0e0e0;
  border: none;
  border-radius: 4px;
  font-size: 14px;
  color: #999;
}

.send-btn.active {
  background: #07c160;
  color: #fff;
}

.upload-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0,0,0,0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}

.upload-loading {
  background: #fff;
  padding: 24px 32px;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.upload-loading span {
  font-size: 14px;
  color: #666;
}

.spinner {
  width: 40px;
  height: 40px;
  animation: spin 1s linear infinite;
}

.spinner circle {
  stroke-dasharray: 90, 150;
  stroke-dashoffset: 0;
  stroke-linecap: round;
}

@keyframes spin {
  100% {
    transform: rotate(360deg);
  }
}

.preview-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0,0,0,0.9);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}

.preview-img {
  max-width: 90%;
  max-height: 90%;
}

.modal-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 200;
}

.modal {
  width: 80%;
  max-width: 320px;
  background: #fff;
  border-radius: 8px;
  overflow: hidden;
}

.modal-header {
  padding: 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid #eee;
  font-size: 17px;
  font-weight: 500;
}

.modal-close {
  background: none;
  border: none;
  font-size: 24px;
  color: #999;
  line-height: 1;
}

.modal-body {
  padding: 12px 16px;
  max-height: 300px;
  overflow-y: auto;
}

.member-item {
  display: flex;
  align-items: center;
  padding: 10px 0;
  border-bottom: 1px solid #f0f0f0;
}

.member-item:last-child {
  border-bottom: none;
}

.member-avatar {
  width: 36px;
  height: 36px;
  border-radius: 4px;
  background: #07c160;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  margin-right: 12px;
}

.member-name {
  font-size: 15px;
  flex: 1;
}

.remove-btn {
  background: none;
  border: none;
  padding: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.add-member-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px 0;
  width: 100%;
  background: none;
  border: none;
  font-size: 15px;
  color: #07c160;
}

.member-item.selectable {
  cursor: pointer;
}

.member-item.selectable:active {
  background: #f5f5f5;
}

.member-item.selected {
  background: #f0fff0;
}

.check-box {
  width: 20px;
  height: 20px;
  border: 1px solid #ddd;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.member-item.selected .check-box {
  border-color: #07c160;
  background: #07c160;
}

.member-item.selected .check-box svg {
  fill: #fff;
}

.empty-tip {
  text-align: center;
  color: #999;
  padding: 24px 0;
}

.modal-footer {
  display: flex;
  border-top: 1px solid #eee;
}

.modal-footer button {
  flex: 1;
  padding: 14px;
  border: none;
  font-size: 16px;
}

.cancel-btn {
  background: #fff;
  color: #333;
  border-right: 1px solid #eee !important;
}

.confirm-btn {
  background: #fff;
  color: #07c160;
}

.confirm-btn:disabled {
  color: #ccc;
}
</style>
