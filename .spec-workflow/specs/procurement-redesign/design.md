# 采购环节改造技术设计

## 1. 技术架构

### 1.1 整体架构
```
┌─────────────────────────────────────────────────────────┐
│                     小程序前端                            │
├─────────────────────────────────────────────────────────┤
│  pages/index     - 主页（更新检查入口）                    │
│  pages/product   - 商品列表/详情（购物车悬浮栏）           │
│  pages/purchase  - 购物车/我的提报（草稿管理）             │
├─────────────────────────────────────────────────────────┤
│                    本地存储层                             │
│  cart              - 购物车数据                           │
│  draftOrders       - 草稿采购单                           │
│  products          - 商品缓存                            │
│  productVersion    - 商品数据版本号                       │
└─────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────┐
│                    云函数层                               │
│  product/checkUpdate    - 检查更新                       │
│  product/getAllProducts  - 获取全部商品                  │
│  product/getProductList  - 获取商品列表（已存在）          │
│  purchase/createOrder    - 创建采购订单                   │
└─────────────────────────────────────────────────────────┘
```

### 1.2 状态机设计
```
                    ┌──────────┐
                    │  DRAFT   │ ← 本地草稿
                    └─────┬────┘
                          │ 用户提交
                          ↓
                    ┌──────────────┐
                    │ PENDING_AUDIT│ ← 云端待审核
                    └──────┬───────┘
                           │ 审核通过
                           ↓
                    ┌──────────┐
                    │ APPROVED │
                    └─────┬────┘
                          │ 采购完成
                          ↓
                    ┌───────────┐
                    │ PURCHASED │
                    └─────┬─────┘
                          │ 到货
                          ↓
                    ┌──────────┐
                    │ DELIVERED│
                    └──────────┘

          PENDING_AUDIT ──→ REJECTED (驳回后可重新提报)
```

---

## 2. 数据结构设计

### 2.1 购物车项 (CartItem)
```typescript
interface CartItem {
  _id: string;           // 商品ID
  name: string;          // 商品名称
  brand: string;          // 品牌
  spec: string;           // 规格
  imageUrl: string;       // 图片URL
  purchasePrice: number;  // 采购价
  quantity: number;       // 数量
}
```

### 2.2 草稿采购单 (DraftOrder)
```typescript
interface DraftOrder {
  draftId: string;        // 本地UUID
  items: CartItem[];      // 采购明细
  totalAmount: number;    // 总金额
  totalQuantity: number;  // 总数量
  createdAt: number;     // 创建时间戳
  updatedAt: number;     // 更新时间戳
  remark?: string;        // 备注
}
```

### 2.3 云端采购单状态枚举
```typescript
enum OrderStatus {
  DRAFT = 'DRAFT',           // 草稿（仅本地）
  PENDING_AUDIT = 'PENDING_AUDIT', // 待审核
  APPROVED = 'APPROVED',     // 已通过
  REJECTED = 'REJECTED',     // 已驳回
  PURCHASED = 'PURCHASED',  // 已采购
  DELIVERED = 'DELIVERED'   // 已到货
}
```

### 2.4 商品缓存结构
```typescript
interface ProductCache {
  version: string;         // 版本号
  lastUpdated: number;     // 最后更新时间
  products: Product[];     // 商品列表
}
```

---

## 3. 组件设计

### 3.1 购物车悬浮栏组件 (CartFloatBar)
**位置**: `components/cart-float-bar/`

**功能**:
- 显示总数量、总金额、商品种数
- 点击展开购物车详情面板
- 提供"提交申请"按钮

**Props**:
```typescript
interface CartFloatBarProps {
  // 无需props，直接从本地存储读取
}
```

**UI结构**:
```
┌────────────────────────────────────────────────────────┐
│ 🛒 采购清单        12件商品    ¥12,345.00    [提交申请] │
└────────────────────────────────────────────────────────┘
```

### 3.2 购物车详情面板 (CartPanel)
**位置**: `components/cart-panel/`

**功能**:
- 展示购物车商品列表
- 支持修改数量
- 支持删除商品
- 支持清空购物车

**UI结构**:
```
┌────────────────────────────────────────────────────────┐
│ 采购清单                              [清空] [收起]     │
├────────────────────────────────────────────────────────┤
│ ┌────┐ 商品名称                                         │
│ │img │ 品牌 | 规格                                       │
│ └────┘ ¥120.00                        [-] 2 [+]  删除  │
├────────────────────────────────────────────────────────┤
│ ...更多商品...                                          │
├────────────────────────────────────────────────────────┤
│                          合计: ¥12,345.00 (12件)       │
└────────────────────────────────────────────────────────┘
```

### 3.3 同步进度对话框 (SyncDialog)
**位置**: `components/sync-dialog/`

**功能**:
- 显示同步进度
- 不可取消
- 显示当前状态文字
- 错误时显示重试按钮

**Props**:
```typescript
interface SyncDialogProps {
  visible: boolean;       // 是否显示
  progress: number;       // 进度百分比 0-100
  statusText: string;    // 状态文字
  error?: string;        // 错误信息
  onRetry?: () => void;   // 重试回调
}
```

---

## 4. 页面改造设计

### 4.1 主页 (pages/index/index)
**改动点**:
- `onLoad` 时检查商品更新
- 调用 `product/checkUpdate` 云函数
- 有更新时显示更新提示

### 4.2 商品列表页 (pages/product/product-list)
**改动点**:
- 底部增加 `CartFloatBar` 组件
- 每个商品卡片增加快速添加购物车按钮

### 4.3 商品详情页 (pages/product/product-detail)
**改动点**:
- 底部操作栏整合到 `CartFloatBar`
- 保留数量选择器

### 4.4 购物车页面 (pages/purchase/cart)
**改动点**:
- 改为草稿采购单管理页面
- 支持查看/编辑/删除本地草稿
- 支持将草稿提交审核

### 4.5 我的提报页面 (pages/purchase/my-orders)
**改动点**:
- 分为"草稿"和"已提交"两个Tab
- 草稿Tab：显示本地草稿列表
- 已提交Tab：显示云端订单列表

---

## 5. 云函数设计

### 5.1 product/checkUpdate
**请求参数**:
```javascript
{
  currentVersion: string  // 当前本地版本号
}
```

**响应**:
```javascript
{
  code: 0,
  data: {
    hasUpdate: boolean,
    latestVersion: string,
    productCount: number   // 商品总数
  }
}
```

### 5.2 product/getAllProducts
**响应**:
```javascript
{
  code: 0,
  data: {
    version: string,
    products: Product[]
  }
}
```

---

## 6. 本地存储策略

| Key | 数据类型 | 说明 |
|-----|---------|------|
| `cart` | `CartItem[]` | 购物车商品列表 |
| `draftOrders` | `DraftOrder[]` | 本地草稿采购单列表 |
| `products` | `Product[]` | 商品缓存列表 |
| `productVersion` | `string` | 商品数据版本号 |
| `lastSyncTime` | `number` | 最后同步时间 |

---

## 7. 关键技术实现

### 7.1 商品图片同步策略
```javascript
// 分批下载图片，每批10张
async function downloadProductImages(products) {
  const BATCH_SIZE = 10;
  const fileList = products.map(p => ({
    id: p._id,
    url: p.image_url
  }));

  for (let i = 0; i < fileList.length; i += BATCH_SIZE) {
    const batch = fileList.slice(i, i + BATCH_SIZE);
    await downloadBatch(batch);
    updateProgress((i + batch.length) / fileList.length * 100);
  }
}
```

### 7.2 购物车状态管理
```javascript
// 直接使用 wx.getStorageSync 读取，不使用复杂状态管理
function getCart() {
  return wx.getStorageSync('cart') || [];
}

function addToCart(product, quantity = 1) {
  let cart = getCart();
  const index = cart.findIndex(item => item._id === product._id);

  if (index >= 0) {
    cart[index].quantity += quantity;
  } else {
    cart.push({
      _id: product._id,
      name: product.name,
      purchasePrice: product.purchase_price,
      quantity
    });
  }

  if (cart[index]?.quantity <= 0) {
    cart.splice(index, 1);
  }

  wx.setStorageSync('cart', cart);
}
```

### 7.3 草稿订单管理
```javascript
function getDraftOrders() {
  return wx.getStorageSync('draftOrders') || [];
}

function saveDraftOrder(items) {
  const drafts = getDraftOrders();
  const totalAmount = items.reduce((sum, item) =>
    sum + item.purchasePrice * item.quantity, 0);
  const totalQuantity = items.reduce((sum, item) =>
    sum + item.quantity, 0);

  const draft = {
    draftId: 'draft_' + Date.now(),
    items: [...items],
    totalAmount,
    totalQuantity,
    createdAt: Date.now(),
    updatedAt: Date.now()
  };

  drafts.push(draft);
  wx.setStorageSync('draftOrders', drafts);
  return draft;
}

function submitDraft(draftId) {
  // 调用云函数创建订单
  // 删除本地草稿
}
```

---

## 8. 文件变更清单

### 新增文件
| 文件路径 | 说明 |
|---------|------|
| `components/cart-float-bar/index.wxml` | 购物车悬浮栏 |
| `components/cart-float-bar/index.wxss` | 样式 |
| `components/cart-float-bar/index.js` | 逻辑 |
| `components/cart-panel/index.wxml` | 购物车详情面板 |
| `components/cart-panel/index.wxss` | 样式 |
| `components/cart-panel/index.js` | 逻辑 |
| `components/sync-dialog/index.wxml` | 同步进度对话框 |
| `components/sync-dialog/index.wxss` | 样式 |
| `components/sync-dialog/index.js` | 逻辑 |

### 修改文件
| 文件路径 | 修改内容 |
|---------|---------|
| `pages/index/index.js` | 增加更新检查逻辑 |
| `pages/index/index.wxml` | 可能需要显示更新提示 |
| `pages/product/product-list.wxml` | 增加购物车悬浮栏 |
| `pages/product/product-list.js` | 购物车数据同步 |
| `pages/product/product-detail.wxml` | 增加购物车悬浮栏 |
| `pages/product/product-detail.js` | 购物车操作 |
| `pages/purchase/cart.js` | 重构为草稿管理 |
| `pages/purchase/cart.wxml` | 草稿列表UI |
| `pages/purchase/my-orders.js` | 区分草稿/云端订单 |
| `cloudfunctions/product/checkUpdate/index.js` | 新增云函数 |
| `cloudfunctions/product/getAllProducts/index.js` | 新增云函数 |

---

## 9. 依赖关系

```
pages/index
    ↓
cloud: product/checkUpdate
    ↓
components/sync-dialog (显示进度)
    ↓
cloud: product/getAllProducts
    ↓
更新本地缓存
```

```
pages/product/product-list
    ↓
components/cart-float-bar
    ↓
components/cart-panel
    ↓
本地存储: cart
```

```
pages/purchase/cart
    ↓
本地存储: draftOrders
    ↓
cloud: purchase/createOrder (提交时)
```
