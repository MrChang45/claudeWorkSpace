/**
 * 自定义TabBar组件 - 支持emoji图标
 */
Component({
  properties: {
    selected: {
      type: Number,
      value: 0,
      observer: function(newVal, oldVal) {
        // 监听选中状态变化，更新视图
        if (newVal !== oldVal) {
          this.setData({ currentSelected: newVal })
        }
      }
    },
    color: {
      type: String,
      value: '#999999'
    },
    selectedColor: {
      type: String,
      value: '#1890ff'
    },
    backgroundColor: {
      type: String,
      value: '#ffffff'
    }
  },

  data: {
    currentSelected: 0,
    tabs: [
      { text: '首页', icon: '🏠' },
      { text: '商品', icon: '📦' },
      { text: '我的提报', icon: '📋' },
      { text: '我的', icon: '👤' }
    ],
    paths: [
      'pages/index/index',
      'pages/product/product-list',
      'pages/purchase/my-orders',
      'pages/my/profile'
    ]
  },

  lifetimes: {
    attached() {
      // 初始化时同步选中状态
      this.setData({ currentSelected: this.properties.selected })
    }
  },

  pageLifetimes: {
    show() {
      // 页面显示时重新获取当前选中状态
      const pages = getCurrentPages()
      if (pages.length > 0) {
        const route = pages[pages.length - 1].route
        const index = this.data.paths.indexOf(route)
        if (index >= 0 && index !== this.data.currentSelected) {
          this.setData({ currentSelected: index })
        }
      }
    }
  },

  methods: {
    onTabTap(e) {
      const index = e.currentTarget.dataset.index
      if (index === this.data.currentSelected) return

      // 更新选中状态
      this.setData({ currentSelected: index })

      // 跳转页面
      wx.switchTab({
        url: '/' + this.data.paths[index],
        fail: (err) => {
          console.error('switchTab error:', err)
        }
      })
    }
  }
})
