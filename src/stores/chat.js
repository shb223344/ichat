import { defineStore } from 'pinia'
import { ref } from 'vue'
import { supabase } from '../supabase'
import { useUserStore } from './user'

export const useChatStore = defineStore('chat', () => {
  const conversations = ref([])
  const messages = ref([])
  const users = ref([])
  const groups = ref([])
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
  function compressImage(file, maxWidth = 800, quality = 1) {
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
    // 调试：打印文件信息
    console.log('上传文件:', file.name, file.type, (file.size / 1024).toFixed(2) + 'KB')
    
    const ext = file.name.split('.').pop() || 'jpg'
    const fileName = `${Date.now()}.${ext}`
    const { data, error } = await supabase.storage
      .from('chat-images')
      .upload(fileName, file, {
        contentType: file.type
      })

    if (error) throw error

    const { data: urlData } = supabase.storage
      .from('chat-images')
      .getPublicUrl(fileName)

    console.log('上传成功:', urlData.publicUrl)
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
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages'
      }, async payload => {
        // 群聊消息：检查是否有 group_id 且不是自己发的
        if (payload.new.group_id && payload.new.sender_id !== userId) {
          // 检查是否是群成员
          const { data } = await supabase
            .from('group_members')
            .select('user_id')
            .eq('group_id', payload.new.group_id)
            .eq('user_id', userId)
            .single()
          
          if (data) {
            hasUnread.value = true
            unreadCount.value++
            onNewMessage?.(payload.new)
          }
        }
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

  // 群聊相关
  async function createGroup(name, memberIds) {
    const userStore = useUserStore()
    const userId = userStore.user?.id

    // 创建群
    const { data: group, error } = await supabase
      .from('groups')
      .insert({ name, creator_id: userId })
      .select()
      .single()

    if (error) throw error

    // 添加成员（包括创建者）
    const members = [userId, ...memberIds].map(uid => ({
      group_id: group.id,
      user_id: uid
    }))

    await supabase.from('group_members').insert(members)

    return group
  }

  async function fetchGroups() {
    const userStore = useUserStore()
    const userId = userStore.user?.id
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

    const { data, error } = await supabase
      .from('group_members')
      .select(`
        group_id,
        groups (
          id,
          name,
          created_at
        )
      `)
      .eq('user_id', userId)

    if (!error && data) {
      const groupList = data.map(d => d.groups).filter(Boolean)
      
      // 获取每个群的最后一条消息
      for (const group of groupList) {
        const { data: msgs } = await supabase
          .from('messages')
          .select('content, type, created_at')
          .eq('group_id', group.id)
          .gte('created_at', since)
          .order('created_at', { ascending: false })
          .limit(1)
        
        group.lastMessage = msgs?.[0] || null
      }
      
      groups.value = groupList
    }
    return groups.value
  }

  async function fetchGroupMessages(groupId) {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

    const { data, error } = await supabase
      .from('messages')
      .select(`
        *,
        sender:users!messages_sender_id_fkey(id, username)
      `)
      .eq('group_id', groupId)
      .gte('created_at', since)
      .order('created_at', { ascending: true })

    if (!error) {
      messages.value = data || []
    }
    return messages.value
  }

  async function sendGroupMessage(groupId, content, type = 'text') {
    const userStore = useUserStore()
    const { data, error } = await supabase
      .from('messages')
      .insert({
        sender_id: userStore.user?.id,
        group_id: groupId,
        content,
        type
      })
      .select(`
        *,
        sender:users!messages_sender_id_fkey(id, username)
      `)
      .single()

    if (error) return null
    return data
  }

  function subscribeToGroupMessages(groupId, callback) {
    return supabase
      .channel(`group-${groupId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `group_id=eq.${groupId}`
      }, async payload => {
        // 获取发送者信息
        const { data: sender } = await supabase
          .from('users')
          .select('id, username')
          .eq('id', payload.new.sender_id)
          .single()
        
        const msg = { ...payload.new, sender }
        const exists = messages.value.find(m => m.id === msg.id)
        if (!exists) {
          messages.value.push(msg)
          callback?.(msg)
        }
      })
      .subscribe()
  }

  async function fetchGroupMembers(groupId) {
    const { data, error } = await supabase
      .from('group_members')
      .select(`
        user_id,
        users (
          id,
          username
        )
      `)
      .eq('group_id', groupId)

    if (!error && data) {
      return data.map(d => d.users).filter(Boolean)
    }
    return []
  }

  // 移除群成员
  async function removeGroupMember(groupId, userId) {
    const { error } = await supabase
      .from('group_members')
      .delete()
      .eq('group_id', groupId)
      .eq('user_id', userId)
    
    if (error) throw error
  }

  // 添加群成员
  async function addGroupMembers(groupId, userIds) {
    const members = userIds.map(uid => ({
      group_id: groupId,
      user_id: uid
    }))
    
    const { error } = await supabase
      .from('group_members')
      .insert(members)
    
    if (error) throw error
  }

  // 获取所有用户（用于添加群成员）
  async function fetchAllUsers() {
    const { data, error } = await supabase
      .from('users')
      .select('id, username')
    
    if (!error) {
      return data || []
    }
    return []
  }

  return {
    conversations,
    messages,
    users,
    groups,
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
    clearUnread,
    createGroup,
    fetchGroups,
    fetchGroupMessages,
    sendGroupMessage,
    subscribeToGroupMessages,
    fetchGroupMembers,
    removeGroupMember,
    addGroupMembers,
    fetchAllUsers
  }
})
