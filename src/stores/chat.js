import { defineStore } from 'pinia'
import { ref } from 'vue'
import { supabase } from '../supabase'
import { useUserStore } from './user'

export const useChatStore = defineStore('chat', () => {
  const conversations = ref([])
  const messages = ref([])
  const users = ref([])
  const hasUnread = ref(false)
  const unreadCount = ref(0)
  const loading = ref(false)
  let globalSubscription = null

  // 缓存工具
  function getCache(key) {
    try {
      const data = localStorage.getItem(`ichat_${key}`)
      return data ? JSON.parse(data) : null
    } catch { return null }
  }

  function setCache(key, data) {
    try {
      localStorage.setItem(`ichat_${key}`, JSON.stringify(data))
    } catch {}
  }

  async function fetchUsers() {
    const userStore = useUserStore()
    // 先读缓存
    const cached = getCache('users')
    if (cached) users.value = cached

    const { data, error } = await supabase
      .from('users')
      .select('id, username')
      .neq('id', userStore.user?.id)

    if (!error) {
      users.value = data || []
      setCache('users', users.value)
    }
    return users.value
  }

  async function fetchConversations() {
    const userStore = useUserStore()
    const userId = userStore.user?.id
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

    // 先读缓存
    const cached = getCache(`conv_${userId}`)
    if (cached) conversations.value = cached

    const { data, error } = await supabase
      .from('messages')
      .select(`
        id,
        content,
        type,
        created_at,
        sender_id,
        receiver_id,
        sender:users!messages_sender_id_fkey(id, username),
        receiver:users!messages_receiver_id_fkey(id, username)
      `)
      .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
      .gte('created_at', since)
      .order('created_at', { ascending: false })

    if (!error && data) {
      const convMap = new Map()
      data.forEach(msg => {
        const otherId = msg.sender_id === userId ? msg.receiver_id : msg.sender_id
        const other = msg.sender_id === userId ? msg.receiver : msg.sender
        if (!convMap.has(otherId)) {
          convMap.set(otherId, {
            id: otherId,
            user: other,
            lastMessage: msg,
            unread: 0
          })
        }
      })
      conversations.value = Array.from(convMap.values())
      setCache(`conv_${userId}`, conversations.value)
    }
    return conversations.value
  }

  async function fetchMessages(otherId) {
    const userStore = useUserStore()
    const userId = userStore.user?.id
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

    // 先读缓存
    const cached = getCache(`msg_${userId}_${otherId}`)
    if (cached) messages.value = cached

    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .or(`and(sender_id.eq.${userId},receiver_id.eq.${otherId}),and(sender_id.eq.${otherId},receiver_id.eq.${userId})`)
      .gte('created_at', since)
      .order('created_at', { ascending: true })

    if (!error) {
      messages.value = data || []
      setCache(`msg_${userId}_${otherId}`, messages.value)
    }
    return messages.value
  }

  async function sendMessage(receiverId, content, type = 'text') {
    const userStore = useUserStore()
    const { data, error } = await supabase
      .from('messages')
      .insert({
        sender_id: userStore.user?.id,
        receiver_id: receiverId,
        content,
        type
      })
      .select()
      .single()

    if (!error && data) {
      messages.value.push(data)
    }
    return data
  }

  // 压缩图片
  function compressImage(file, maxWidth = 800, quality = 0.01) {
    return new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = (e) => {
        const img = new Image()
        img.onload = () => {
          const canvas = document.createElement('canvas')
          let width = img.width
          let height = img.height

          if (width > maxWidth) {
            height = (height * maxWidth) / width
            width = maxWidth
          }

          canvas.width = width
          canvas.height = height
          const ctx = canvas.getContext('2d')
          ctx.drawImage(img, 0, 0, width, height)

          canvas.toBlob(
            (blob) => resolve(blob),
            'image/jpeg',
            quality
          )
        }
        img.src = e.target.result
      }
      reader.readAsDataURL(file)
    })
  }

  async function uploadImage(file) {
    const compressed = await compressImage(file)
    const fileName = `${Date.now()}.jpg`
    const { data, error } = await supabase.storage
      .from('chat-images')
      .upload(fileName, compressed, {
        contentType: 'image/jpeg'
      })

    if (error) throw error

    const { data: urlData } = supabase.storage
      .from('chat-images')
      .getPublicUrl(fileName)

    return urlData.publicUrl
  }

  function subscribeToMessages(otherId, callback) {
    const userStore = useUserStore()
    const userId = userStore.user?.id

    return supabase
      .channel(`chat-${otherId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `receiver_id=eq.${userId}`
      }, payload => {
        if (payload.new.sender_id === otherId) {
          messages.value.push(payload.new)
          callback?.(payload.new)
        }
      })
      .subscribe()
  }

  function subscribeGlobal(onNewMessage) {
    const userStore = useUserStore()
    const userId = userStore.user?.id
    if (!userId) return

    globalSubscription = supabase
      .channel('global-messages')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `receiver_id=eq.${userId}`
      }, payload => {
        hasUnread.value = true
        unreadCount.value++
        onNewMessage?.(payload.new)
      })
      .subscribe()
  }

  function unsubscribeGlobal() {
    globalSubscription?.unsubscribe()
    globalSubscription = null
  }

  function clearUnread() {
    hasUnread.value = false
    unreadCount.value = 0
  }

  return {
    conversations,
    messages,
    users,
    hasUnread,
    unreadCount,
    loading,
    fetchUsers,
    fetchConversations,
    fetchMessages,
    sendMessage,
    uploadImage,
    subscribeToMessages,
    subscribeGlobal,
    unsubscribeGlobal,
    clearUnread
  }
})
