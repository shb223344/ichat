<template>
  <div class="chat-page">
    <header class="header">
      <button class="back-btn" @click="router.back()">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M15 18l-6-6 6-6"/>
        </svg>
      </button>
      <span class="title">{{ route.query.name }}</span>
      <button class="refresh-btn" @click="refreshMessages">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M23 4v6h-6M1 20v-6h6"/>
          <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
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
        <div class="avatar">{{ msg.sender_id === userStore.user?.id ? userStore.user?.username?.charAt(0)?.toUpperCase() : route.query.name?.charAt(0)?.toUpperCase() }}</div>
        <div class="bubble">
          <img v-if="msg.type === 'image'" :src="msg.content" class="msg-img" @click="previewImage(msg.content)" />
          <span v-else>{{ msg.content }}</span>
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
      ref="fileInput"
      type="file"
      accept="image/*"
      style="display: none"
      @change="handleImageSelect"
    />
    
    <div v-if="previewUrl" class="preview-modal" @click="previewUrl = ''">
      <img :src="previewUrl" class="preview-img" />
    </div>

    <div v-if="uploading" class="upload-mask">
      <div class="upload-loading">
        <svg class="spinner" viewBox="0 0 50 50">
          <circle cx="25" cy="25" r="20" fill="none" stroke="#07c160" stroke-width="4"></circle>
        </svg>
        <span>图片上传中...</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, nextTick } from 'vue'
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
let subscription = null

const receiverId = route.params.id

onMounted(async () => {
  messages.value = await chatStore.fetchMessages(receiverId)
  scrollToBottom()
  
  subscription = chatStore.subscribeToMessages(receiverId, () => {
    scrollToBottom()
  })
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
  await chatStore.sendMessage(receiverId, text, 'text')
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
    await chatStore.sendMessage(receiverId, url, 'image')
    scrollToBottom()
  } catch (err) {
    alert('图片上传失败')
  } finally {
    uploading.value = false
  }
  
  e.target.value = ''
}

async function refreshMessages() {
  messages.value = await chatStore.fetchMessages(receiverId)
  scrollToBottom()
}

function previewImage(url) {
  previewUrl.value = url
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
  padding: 0 8px;
  display: flex;
  align-items: center;
  background: #ededed;
  flex-shrink: 0;
  position: relative;
}

.back-btn {
  background: none;
  border: none;
  padding: 8px;
  display: flex;
  align-items: center;
}

.refresh-btn {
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
  align-items: flex-start;
  margin-bottom: 16px;
}

.message.mine {
  flex-direction: row-reverse;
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
  font-size: 16px;
  font-weight: 500;
  flex-shrink: 0;
}

.message.mine .avatar {
  background: #07c160;
}

.bubble {
  max-width: 60%;
  padding: 10px 12px;
  background: #fff;
  border-radius: 4px;
  font-size: 16px;
  line-height: 1.5;
  word-break: break-word;
  margin: 0 10px;
  position: relative;
}

.message.mine .bubble {
  background: #95ec69;
}

.bubble::before {
  content: '';
  position: absolute;
  top: 12px;
  width: 0;
  height: 0;
  border: 6px solid transparent;
}

.message:not(.mine) .bubble::before {
  left: -10px;
  border-right-color: #fff;
}

.message.mine .bubble::before {
  right: -10px;
  border-left-color: #95ec69;
}

.msg-img {
  max-width: 200px;
  max-height: 200px;
  border-radius: 4px;
  cursor: pointer;
  display: block;
}

.input-area {
  padding: 8px 12px;
  display: flex;
  align-items: center;
  background: #f7f7f7;
  border-top: 1px solid #e0e0e0;
  flex-shrink: 0;
}

.tool-btn {
  background: none;
  border: none;
  padding: 4px;
  display: flex;
  align-items: center;
}

.input {
  flex: 1;
  height: 36px;
  padding: 0 12px;
  border: none;
  border-radius: 4px;
  margin: 0 8px;
  font-size: 16px;
  outline: none;
  background: #fff;
}

.send-btn {
  padding: 6px 12px;
  background: #f7f7f7;
  color: #888;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  font-size: 14px;
}

.send-btn.active {
  background: #07c160;
  color: #fff;
  border-color: #07c160;
}

.preview-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.9);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}

.preview-img {
  max-width: 90%;
  max-height: 90%;
}

.upload-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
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
</style>
