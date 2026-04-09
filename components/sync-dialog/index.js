/**
 * @fileOverview 同步进度对话框组件
 * @description 显示商品同步进度，不可取消
 */

Component({
  properties: {
    visible: {
      type: Boolean,
      value: false
    },
    progress: {
      type: Number,
      value: 0
    },
    statusText: {
      type: String,
      value: '准备中...'
    },
    error: {
      type: String,
      value: ''
    },
    showRetry: {
      type: Boolean,
      value: true
    }
  },

  methods: {
    /**
     * 重试按钮点击
     */
    onRetry() {
      this.triggerEvent('retry');
    }
  }
});
