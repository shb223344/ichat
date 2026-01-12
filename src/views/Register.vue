<template>
  <div class="register-page">
    <div class="register-box">
      <h1 class="title">注册账号</h1>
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
        <button type="submit" class="btn" :disabled="loading">注册</button>
      </form>
      <p v-if="error" class="error">{{ error }}</p>
      <p v-if="success" class="success">注册成功，请返回登录</p>
      <p class="switch" @click="$router.push('/login')">
        已有账号？返回登录
      </p>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useUserStore } from '../stores/user'

const userStore = useUserStore()

const username = ref('')
const password = ref('')
const loading = ref(false)
const error = ref('')
const success = ref(false)

async function handleSubmit() {
  error.value = ''
  success.value = false
  loading.value = true
  
  try {
    await userStore.register(username.value, password.value)
    success.value = true
    username.value = ''
    password.value = ''
    userStore.logout()
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.register-page {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fff;
}

.register-box {
  width: 100%;
  max-width: 320px;
  padding: 40px 24px;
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

.error {
  text-align: center;
  color: #fa5151;
  margin-top: 16px;
  font-size: 14px;
}

.success {
  text-align: center;
  color: #07c160;
  margin-top: 16px;
  font-size: 14px;
}

.switch {
  text-align: center;
  margin-top: 16px;
  color: #576b95;
  cursor: pointer;
  font-size: 14px;
}

.switch:hover {
  text-decoration: underline;
}
</style>
