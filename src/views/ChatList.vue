<template>
  <div class="chat-list">
    <div v-if="sortedList.length === 0" class="empty">
      暂无聊天记录
    </div>
    <div
      v-for="item in sortedList"
      :key="item.key"
      class="chat-item-wrap"
    >
      <div
        class="chat-item"
        :style="{ transform: `translateX(${getOffset(item.key)}px)` }"
        @touchstart="onTouchStart($event, item.key, item)"
        @touchmove="onTouchMove($event, item.key)"
        @touchend="onTouchEnd(item.key)"
        @mousedown="onMouseDown(item)"
        @mouseup="onMouseUp"
        @mouseleave="onMouseUp"
        @click="handleClick(item.key, () => item.isGroup ? goToGroupChat(item.id, item.name) : goToChat(item.id, item.name))"
      >
        <div class="avatar-wrap">
          <div class="avatar" :class="{ 'group-avatar': item.isGroup }">
            {{ item.isGroup ? '群' : item.name?.charAt(0)?.toUpperCase() }}
          </div>
          <span v-if="item.unread" class="unread-dot"></span>
        </div>
        <div class="info">
          <div class="info-top">
            <span class="name">{{ item.name }}</span>
            <span class="time">{{ formatTime(item.lastTime) }}</span>
          </div>
          <div class="last-msg">
            {{ item.lastMsg }}
          </div>
        </div>
      </div>
      <div class="delete-btn" @click="deleteItem(item)">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="#fff">
          <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/>
        </svg>
      </div>
    </div>

    <!-- 删除确认弹窗 -->
    <div v-if="deleteConfirmItem" class="modal-mask" @click.self="deleteConfirmItem = null">
      <div class="modal">
        <div class="modal-body">
          确定删除与「{{ deleteConfirmItem.name }}」的聊天记录吗？
        </div>
        <div class="modal-footer">
          <button class="cancel-btn" @click="deleteConfirmItem = null">取消</button>
          <button class="confirm-btn" @click="confirmDelete">删除</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useChatStore } from '../stores/chat'

const router = useRouter()
const chatStore = useChatStore()
const conversations = ref([])
const groups = ref([])
const unreadIds = ref(new Set())
const touchStartX = ref(0)
const offsets = ref({})
const DELETE_WIDTH = 60
const deleteConfirmItem = ref(null)
const longPressTimer = ref(null)
const isLongPress = ref(false)
const LONG_PRESS_DURATION = 500

// 已删除的会话ID（从 localStorage 读取）
const deletedIds = ref(new Set(JSON.parse(localStorage.getItem('ichat_deleted') || '[]')))

function saveDeletedIds() {
  localStorage.setItem('ichat_deleted', JSON.stringify([...deletedIds.value]))
}

// 合并并排序列表
const sortedList = computed(() => {
  const list = []
  
  // 群聊
  groups.value.forEach(g => {
    const key = 'g-' + g.id
    if (deletedIds.value.has(key)) return // 跳过已删除的
    list.push({
      key,
      id: g.id,
      name: g.name,
      isGroup: true,
      lastTime: g.lastMessage?.created_at,
      lastMsg: g.lastMessage ? (g.lastMessage.type === 'image' ? '[图片]' : g.lastMessage.content) : '群聊',
      unread: unreadIds.value.has(key)
    })
  })
  
  // 私聊
  conversations.value.forEach(c => {
    if (deletedIds.value.has(c.id)) return // 跳过已删除的
    list.push({
      key: c.id,
      id: c.id,
      name: c.user?.username,
      isGroup: false,
      lastTime: c.lastMessage?.created_at,
      lastMsg: c.lastMessage?.type === 'image' ? '[图片]' : c.lastMessage?.content,
      unread: unreadIds.value.has(c.id)
    })
  })
  
  // 按时间排序，最新的在前面
  return list.sort((a, b) => {
    if (!a.lastTime) return 1
    if (!b.lastTime) return -1
    return new Date(b.lastTime) - new Date(a.lastTime)
  })
})

async function loadConversations(markUnread = false) {
  const oldConvs = [...conversations.value]
  const oldGroups = [...groups.value]
  
  conversations.value = await chatStore.fetchConversations()
  groups.value = await chatStore.fetchGroups()
  
  if (markUnread) {
    // 检查哪些会话有新消息
    conversations.value.forEach(c => {
      const old = oldConvs.find(o => o.id === c.id)
      if (!old || (c.lastMessage?.created_at !== old.lastMessage?.created_at)) {
        unreadIds.value.add(c.id)
      }
    })
    groups.value.forEach(g => {
      const old = oldGroups.find(o => o.id === g.id)
      if (!old || (g.lastMessage?.created_at !== old.lastMessage?.created_at)) {
        unreadIds.value.add('g-' + g.id)
      }
    })
  }
}

onMounted(() => {
  loadConversations()
})

watch(() => chatStore.unreadCount, (val, oldVal) => {
  if (val > oldVal) {
    // 有新消息，重新加载并标记未读
    loadConversations(true)
  }
})

function goToChat(id, username) {
  unreadIds.value.delete(id)
  chatStore.clearUnread()
  router.push({ path: `/chat/${id}`, query: { name: username } })
}

function goToGroupChat(id, name) {
  unreadIds.value.delete('g-' + id)
  router.push({ path: `/group/${id}`, query: { name } })
}

function getOffset(id) {
  return offsets.value[id] || 0
}

function onTouchStart(e, id, item) {
  touchStartX.value = e.touches[0].clientX
  isLongPress.value = false
  // 关闭其他已打开的
  Object.keys(offsets.value).forEach(key => {
    if (key !== id) offsets.value[key] = 0
  })
  // 长按检测
  longPressTimer.value = setTimeout(() => {
    isLongPress.value = true
    showDeleteConfirm(item)
  }, LONG_PRESS_DURATION)
}

function onTouchMove(e, id) {
  // 移动时取消长按
  if (longPressTimer.value) {
    clearTimeout(longPressTimer.value)
    longPressTimer.value = null
  }
  const diff = e.touches[0].clientX - touchStartX.value
  if (diff < 0) {
    offsets.value[id] = Math.max(diff, -DELETE_WIDTH)
  } else if (offsets.value[id] < 0) {
    offsets.value[id] = Math.min(0, offsets.value[id] + diff)
  }
}

function onTouchEnd(id) {
  // 取消长按计时器
  if (longPressTimer.value) {
    clearTimeout(longPressTimer.value)
    longPressTimer.value = null
  }
  if (offsets.value[id] < -DELETE_WIDTH / 2) {
    offsets.value[id] = -DELETE_WIDTH
  } else {
    offsets.value[id] = 0
  }
}

// 鼠标长按（电脑端）
function onMouseDown(item) {
  isLongPress.value = false
  longPressTimer.value = setTimeout(() => {
    isLongPress.value = true
    showDeleteConfirm(item)
  }, LONG_PRESS_DURATION)
}

function onMouseUp() {
  if (longPressTimer.value) {
    clearTimeout(longPressTimer.value)
    longPressTimer.value = null
  }
}

function handleClick(id, callback) {
  // 长按后不触发点击
  if (isLongPress.value) {
    isLongPress.value = false
    return
  }
  if (offsets.value[id] < 0) {
    offsets.value[id] = 0
  } else {
    callback()
  }
}

function deleteConversation(id) {
  deletedIds.value.add(id)
  saveDeletedIds()
  unreadIds.value.delete(id)
  delete offsets.value[id]
}

function deleteGroup(id) {
  deletedIds.value.add('g-' + id)
  saveDeletedIds()
  unreadIds.value.delete('g-' + id)
  delete offsets.value['g-' + id]
}

function deleteItem(item) {
  if (item.isGroup) {
    deleteGroup(item.id)
  } else {
    deleteConversation(item.id)
  }
}

function showDeleteConfirm(item) {
  deleteConfirmItem.value = item
}

function confirmDelete() {
  if (deleteConfirmItem.value) {
    deleteItem(deleteConfirmItem.value)
    deleteConfirmItem.value = null
  }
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

.chat-item-wrap {
  position: relative;
  overflow: hidden;
}

.chat-item {
  display: flex;
  align-items: center;
  padding: 12px 12px;
  border-bottom: 1px solid #f0f0f0;
  background: #fff;
  transition: transform 0.15s ease-out;
  position: relative;
  z-index: 1;
}

.chat-item:active {
  background: #ececec;
}

.delete-btn {
  position: absolute;
  right: 0;
  top: 0;
  bottom: 0;
  width: 60px;
  background: #ff4d4f;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 0;
}

.avatar-wrap {
  position: relative;
  flex-shrink: 0;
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
}

.unread-dot {
  position: absolute;
  top: -4px;
  right: -4px;
  width: 10px;
  height: 10px;
  background: #fa5151;
  border-radius: 50%;
  border: 2px solid #fff;
}

.group-avatar {
  background: #576b95;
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
  width: 280px;
  background: #fff;
  border-radius: 8px;
  overflow: hidden;
}

.modal-body {
  padding: 24px 20px;
  text-align: center;
  font-size: 15px;
  color: #333;
}

.modal-footer {
  display: flex;
  border-top: 1px solid #eee;
}

.modal-footer button {
  flex: 1;
  padding: 14px;
  border: none;
  background: none;
  font-size: 16px;
}

.cancel-btn {
  color: #666;
  border-right: 1px solid #eee;
}

.confirm-btn {
  color: #ff4d4f;
}
</style>
