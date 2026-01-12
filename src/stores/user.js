import { defineStore } from 'pinia'
import { ref } from 'vue'
import { supabase } from '../supabase'

export const useUserStore = defineStore('user', () => {
  const user = ref(JSON.parse(localStorage.getItem('user')))

  async function register(username, password) {
    const { data: existing } = await supabase
      .from('users')
      .select('id')
      .eq('username', username)
      .single()

    if (existing) {
      throw new Error('用户名已存在')
    }

    const { data, error } = await supabase
      .from('users')
      .insert({ username, password })
      .select()
      .single()

    if (error) throw error
    
    user.value = data
    localStorage.setItem('user', JSON.stringify(data))
    return data
  }

  async function login(username, password) {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('username', username)
      .eq('password', password)
      .single()

    if (error || !data) {
      throw new Error('用户名或密码错误')
    }

    user.value = data
    localStorage.setItem('user', JSON.stringify(data))
    return data
  }

  function logout() {
    user.value = null
    localStorage.removeItem('user')
  }

  return { user, register, login, logout }
})
