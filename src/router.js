import { createRouter, createWebHistory } from 'vue-router'
import { useUserStore } from './stores/user'

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('./views/Login.vue')
  },
  {
    path: '/register',
    name: 'Register',
    component: () => import('./views/Register.vue')
  },
  {
    path: '/',
    name: 'Home',
    component: () => import('./views/Home.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        redirect: '/chats'
      },
      {
        path: 'chats',
        name: 'Chats',
        component: () => import('./views/ChatList.vue')
      },
      {
        path: 'users',
        name: 'Users',
        component: () => import('./views/UserList.vue')
      }
    ]
  },
  {
    path: '/chat/:id',
    name: 'Chat',
    component: () => import('./views/Chat.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/group/:id',
    name: 'GroupChat',
    component: () => import('./views/GroupChat.vue'),
    meta: { requiresAuth: true }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to, from, next) => {
  const userStore = useUserStore()
  
  if (to.meta.requiresAuth && !userStore.user) {
    next('/login')
  } else if (to.path === '/login' && userStore.user) {
    next('/')
  } else {
    next()
  }
})

export default router
