<template>
  <div class="login-page">
    <div class="login-box">
      <div class="logo">
        <svg viewBox="0 0 24 24" width="64" height="64" fill="#07c160">
          <path d="M8.5 12.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm7 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z"/>
          <path d="M12 2C6.477 2 2 6.145 2 11.243c0 2.87 1.455 5.447 3.75 7.15V22l3.5-1.923c.896.25 1.848.38 2.75.38 5.523 0 10-4.145 10-9.243S17.523 2 12 2z"/>
        </svg>
      </div>
      <h1 class="title">iChat</h1>
      <form @submit.prevent="handleSubmit">
        <div class="input-group">
          <input
            v-model="username"
            type="text"
            placeholder="请输入用户名"
            class="input"
            required
          />
        </div>
        <div class="input-group">
          <input
            v-model="password"
            type="password"
            placeholder="请输入密码"
            class="input"
            required
          />
        </div>
        <button type="submit" class="btn" :disabled="loading">登录</button>
      </form>
      <p class="switch" @click="$router.push('/register')">
        没有账号？点击注册
      </p>
      <p v-if="error" class="error">{{ error }}</p>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '../stores/user'

const router = useRouter()
const userStore = useUserStore()

const username = ref('')
const password = ref('')
const loading = ref(false)
const error = ref('')

async function handleSubmit() {
  error.value = ''
  loading.value = true
  
  try {
    await userStore.login(username.value, password.value)
    router.push('/')
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-page {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fff;
}

.login-box {
  width: 100%;
  max-width: 320px;
  padding: 40px 24px;
}

.logo {
  text-align: center;
  margin-bottom: 16px;
}

.title {
  text-align: center;
  font-size: 24px;
  font-weight: 400;
  margin-bottom: 40px;
  color: #000;
}

.input-group {
  margin-bottom: 20px;
  border-bottom: 1px solid #e0e0e0;
}

.input {
  width: 100%;
  height: 44px;
  padding: 0;
  border: none;
  font-size: 16px;
  outline: none;
  background: transparent;
}

.input::placeholder {
  color: #c0c0c0;
}

.btn {
  width: 100%;
  height: 44px;
  background: #07c160;
  color: #fff;
  border: none;
  border-radius: 4px;
  font-size: 16px;
  margin-top: 30px;
}

.btn:disabled {
  opacity: 0.6;
}

.switch {
  text-align: center;
  margin-top: 24px;
  color: #576b95;
  cursor: pointer;
  font-size: 14px;
}

.switch:hover {
  text-decoration: underline;
}

.error {
  text-align: center;
  color: #fa5151;
  margin-top: 16px;
  font-size: 14px;
}
</style>
