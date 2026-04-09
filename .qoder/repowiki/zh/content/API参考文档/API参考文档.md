# API参考文档

<cite>
**本文档引用的文件**
- [app.js](file://app.js)
- [app.json](file://app.json)
- [cloudfunctions/auth/login/index.js](file://cloudfunctions/auth/login/index.js)
- [cloudfunctions/auth/register/index.js](file://cloudfunctions/auth/register/index.js)
- [cloudfunctions/auth/logout/index.js](file://cloudfunctions/auth/logout/index.js)
- [cloudfunctions/auth/getUserInfo/index.js](file://cloudfunctions/auth/getUserInfo/index.js)
- [cloudfunctions/user/createUser/index.js](file://cloudfunctions/user/createUser/index.js)
- [cloudfunctions/user/getUserList/index.js](file://cloudfunctions/user/getUserList/index.js)
- [cloudfunctions/user/updateUser/index.js](file://cloudfunctions/user/updateUser/index.js)
- [cloudfunctions/user/auditRegisterUser/index.js](file://cloudfunctions/user/auditRegisterUser/index.js)
- [cloudfunctions/user/updatePassword/index.js](file://cloudfunctions/user/updatePassword/index.js)
- [cloudfunctions/product/createProduct/index.js](file://cloudfunctions/product/createProduct/index.js)
- [cloudfunctions/product/getProductList/index.js](file://cloudfunctions/product/getProductList/index.js)
- [cloudfunctions/product/getProductDetail/index.js](file://cloudfunctions/product/getProductDetail/index.js)
- [cloudfunctions/product/updateProduct/index.js](file://cloudfunctions/product/updateProduct/index.js)
- [cloudfunctions/product/batchImport/index.js](file://cloudfunctions/product/batchImport/index.js)
- [cloudfunctions/product/importProducts/index.js](file://cloudfunctions/product/importProducts/index.js)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考虑](#性能考虑)
8. [故障排除指南](#故障排除指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本API参考文档面向开发者，系统化梳理门店采购管理小程序的后端云函数接口，涵盖认证、用户管理、商品管理、采购管理、报表、权限配置等模块。文档提供每个RESTful接口的HTTP方法、URL模式、请求参数、响应结构、错误码说明，并给出调用示例与最佳实践，帮助开发者高效集成。

## 项目结构
- 前端入口与路由：app.js负责全局状态、登录态检查、数据版本同步；app.json定义页面与tabBar。
- 云函数目录：cloudfunctions 下按功能域划分，如 auth、user、product、purchase、report、system、store 等。
- 数据库集合：database/collections 下定义了用户、商品、采购单、门店、系统配置等集合模型。
- 工具与脚本：libs/cloudcall.js 提供云函数调用封装；scripts 目录包含部署与数据导入脚本。

```mermaid
graph TB
subgraph "前端"
APP["App 全局<br/>登录态/版本同步"]
ROUTES["页面路由<br/>app.json"]
end
subgraph "云函数"
AUTH["认证模块<br/>login/register/logout/getUserInfo"]
USER["用户模块<br/>createUser/getUserList/updateUser/auditRegisterUser/updatePassword"]
PRODUCT["商品模块<br/>createProduct/getProductList/getProductDetail/updateProduct/batchImport/importProducts"]
SYNC["同步模块<br/>checkDataVersion/syncBaseData"]
end
subgraph "数据库"
COL["集合<br/>user/product/purchase_order/store/..."]
end
APP --> AUTH
APP --> USER
APP --> PRODUCT
APP --> SYNC
AUTH --> COL
USER --> COL
PRODUCT --> COL
```

**图表来源**
- [app.js:1-526](file://app.js#L1-L526)
- [app.json:1-100](file://app.json#L1-L100)

**章节来源**
- [app.js:1-526](file://app.js#L1-L526)
- [app.json:1-100](file://app.json#L1-L100)

## 核心组件
- 认证服务：提供登录、注册、退出、获取当前用户信息能力，返回JWT token与权限配置。
- 用户管理：支持超管创建用户、用户列表查询、用户信息更新、注册审核、密码修改。
- 商品管理：支持商品创建、列表查询、详情查询、信息更新、批量导入与Excel导入。
- 采购与报表：采购流程相关接口位于 purchase/purchasing/audit/report 等云函数目录。
- 系统与权限：系统配置、权限配置、数据版本同步等。

**章节来源**
- [cloudfunctions/auth/login/index.js:1-189](file://cloudfunctions/auth/login/index.js#L1-L189)
- [cloudfunctions/auth/register/index.js:1-143](file://cloudfunctions/auth/register/index.js#L1-L143)
- [cloudfunctions/auth/logout/index.js:1-60](file://cloudfunctions/auth/logout/index.js#L1-L60)
- [cloudfunctions/auth/getUserInfo/index.js:1-105](file://cloudfunctions/auth/getUserInfo/index.js#L1-L105)
- [cloudfunctions/user/createUser/index.js:1-171](file://cloudfunctions/user/createUser/index.js#L1-L171)
- [cloudfunctions/user/getUserList/index.js:1-92](file://cloudfunctions/user/getUserList/index.js#L1-L92)
- [cloudfunctions/user/updateUser/index.js:1-152](file://cloudfunctions/user/updateUser/index.js#L1-L152)
- [cloudfunctions/user/auditRegisterUser/index.js:1-95](file://cloudfunctions/user/auditRegisterUser/index.js#L1-L95)
- [cloudfunctions/user/updatePassword/index.js:1-123](file://cloudfunctions/user/updatePassword/index.js#L1-L123)
- [cloudfunctions/product/createProduct/index.js:1-152](file://cloudfunctions/product/createProduct/index.js#L1-L152)
- [cloudfunctions/product/getProductList/index.js:1-97](file://cloudfunctions/product/getProductList/index.js#L1-L97)
- [cloudfunctions/product/getProductDetail/index.js:1-50](file://cloudfunctions/product/getProductDetail/index.js#L1-L50)
- [cloudfunctions/product/updateProduct/index.js:1-152](file://cloudfunctions/product/updateProduct/index.js#L1-L152)
- [cloudfunctions/product/batchImport/index.js:1-76](file://cloudfunctions/product/batchImport/index.js#L1-L76)
- [cloudfunctions/product/importProducts/index.js:1-376](file://cloudfunctions/product/importProducts/index.js#L1-L376)

## 架构总览
- 前端通过云函数调用封装发起请求，云函数连接云开发数据库执行业务逻辑。
- 登录成功后返回token与权限配置，后续接口通过token进行鉴权。
- 数据版本机制用于客户端增量同步与强制退出策略。

```mermaid
sequenceDiagram
participant Client as "客户端"
participant CloudCall as "云函数调用封装"
participant AuthFunc as "认证云函数(login)"
participant DB as "云数据库"
Client->>CloudCall : 调用云函数("auth/login")
CloudCall->>AuthFunc : 传入参数(phone,password)
AuthFunc->>DB : 查询用户/校验密码
DB-->>AuthFunc : 用户信息
AuthFunc->>AuthFunc : 生成JWT Token
AuthFunc->>DB : 更新用户登录态
AuthFunc-->>CloudCall : 返回{code,message,data : {token,userInfo,permission,dataVersion}}
CloudCall-->>Client : 返回结果
```

**图表来源**
- [cloudfunctions/auth/login/index.js:71-188](file://cloudfunctions/auth/login/index.js#L71-L188)
- [app.js:133-180](file://app.js#L133-L180)

**章节来源**
- [cloudfunctions/auth/login/index.js:1-189](file://cloudfunctions/auth/login/index.js#L1-L189)
- [app.js:1-526](file://app.js#L1-L526)

## 详细组件分析

### 认证API

#### 登录
- 方法与URL：POST /cloud-call/auth/login
- 请求参数
  - phone: string - 手机号
  - password: string - 密码
- 成功响应
  - code: number - 0表示成功
  - message: string - 描述
  - data.token: string - JWT Token
  - data.userInfo: object - 用户信息
  - data.permission: object - 权限配置
  - data.dataVersion: object - 数据版本号
- 错误码
  - 400: 参数缺失/格式不正确/密码不一致/手机号已注册/门店停用
  - 401: 用户不存在/账号停用/密码错误/门店停用
  - 500: 服务器错误
- 示例
  - 请求示例：{ "phone": "13800001111", "password": "Ab123456" }
  - 响应示例：{ "code": 0, "message": "登录成功", "data": { "token": "...", "userInfo": {...}, "permission": {...}, "dataVersion": {...} } }

**章节来源**
- [cloudfunctions/auth/login/index.js:12-188](file://cloudfunctions/auth/login/index.js#L12-L188)

#### 注册
- 方法与URL：POST /cloud-call/auth/register
- 请求参数
  - name: string - 姓名
  - phone: string - 手机号
  - password: string - 密码
  - confirmPassword: string - 确认密码
  - store_id: string - 所属门店ID
- 成功响应
  - code: number - 0表示成功
  - message: string - 描述
  - data.userId: string - 新用户ID
- 错误码
  - 400: 姓名长度/手机号/密码复杂度/确认密码不一致/门店不存在/门店停用/手机号已注册
  - 500: 服务器错误
- 示例
  - 请求示例：{ "name": "张三", "phone": "13800001112", "password": "Ab123456", "confirmPassword": "Ab123456", "store_id": "storeId" }
  - 响应示例：{ "code": 0, "message": "注册申请已提交，请等待超管审核", "data": { "userId": "..." } }

**章节来源**
- [cloudfunctions/auth/register/index.js:11-142](file://cloudfunctions/auth/register/index.js#L11-L142)

#### 退出登录
- 方法与URL：POST /cloud-call/auth/logout
- 请求参数
  - userId: string - 可选，用户ID
- 成功响应
  - code: number - 0表示成功
  - message: string - 描述
- 错误码
  - 500: 服务器错误
- 示例
  - 请求示例：{ "userId": "userId" }
  - 响应示例：{ "code": 0, "message": "退出成功" }

**章节来源**
- [cloudfunctions/auth/logout/index.js:22-59](file://cloudfunctions/auth/logout/index.js#L22-L59)

#### 获取当前用户信息
- 方法与URL：GET /cloud-call/auth/getUserInfo
- 请求参数
  - userId: string - 可选，用户ID
- 成功响应
  - code: number - 0表示成功
  - data.id: string - 用户ID
  - data.phone: string - 手机号
  - data.name: string - 姓名
  - data.role: string - 角色
  - data.storeId: string|null - 门店ID
  - data.permission: object - 权限配置
  - data.dataVersion: object - 数据版本号
- 错误码
  - 401: 用户不存在/账号停用
  - 500: 服务器错误
- 示例
  - 请求示例：{ "userId": "userId" }
  - 响应示例：{ "code": 0, "data": { "id": "...", "phone": "...", "name": "...", "role": "...", "storeId": null, "permission": {...}, "dataVersion": {...} } }

**章节来源**
- [cloudfunctions/auth/getUserInfo/index.js:23-104](file://cloudfunctions/auth/getUserInfo/index.js#L23-L104)

### 用户管理API

#### 超管创建用户
- 方法与URL：POST /cloud-call/user/createUser
- 请求参数
  - name: string - 姓名
  - phone: string - 手机号
  - role: string - 角色
  - store_id: string - 可选，门店ID
  - password: string - 可选，自定义密码
- 成功响应
  - code: number - 0表示成功
  - message: string - 描述
  - data.userId: string - 新用户ID
  - data.password: string - 首次返回的明文密码
- 错误码
  - 400: 姓名长度/手机号/角色不合法/必须关联门店/审核岗只能关联总部/门店不存在/门店停用/手机号已注册
  - 500: 服务器错误
- 示例
  - 请求示例：{ "name": "李四", "phone": "13800001113", "role": "SHOP_ASSISTANT", "store_id": "storeId" }
  - 响应示例：{ "code": 0, "message": "用户创建成功", "data": { "userId": "...", "password": "Ab1234" } }

**章节来源**
- [cloudfunctions/user/createUser/index.js:61-170](file://cloudfunctions/user/createUser/index.js#L61-L170)

#### 获取用户列表
- 方法与URL：GET /cloud-call/user/getUserList
- 请求参数
  - page: number - 页码，默认1
  - pageSize: number - 每页条数，默认20
  - role: string - 可选，按角色筛选
  - store_id: string - 可选，按门店筛选
  - status: string - 可选，按状态筛选
  - keyword: string - 可选，按姓名/手机号模糊搜索
- 成功响应
  - code: number - 0表示成功
  - data.list: array - 用户列表
  - data.total: number - 总数
  - data.page: number - 当前页
  - data.pageSize: number - 每页大小
- 错误码
  - 500: 服务器错误
- 示例
  - 请求示例：{ "page": 1, "pageSize": 20, "role": "SHOP_ASSISTANT", "keyword": "张" }
  - 响应示例：{ "code": 0, "data": { "list": [...], "total": 10, "page": 1, "pageSize": 20 } }

**章节来源**
- [cloudfunctions/user/getUserList/index.js:23-91](file://cloudfunctions/user/getUserList/index.js#L23-L91)

#### 更新用户信息
- 方法与URL：PUT /cloud-call/user/updateUser
- 请求参数
  - id: string - 用户ID
  - name: string - 可选，姓名
  - role: string - 可选，角色
  - store_id: string - 可选，门店ID（传null表示清除关联）
  - status: string - 可选，状态(APPROVED/DISABLED/DELETED)
  - can_see_retail_price: boolean - 可选，零售价可见性
- 成功响应
  - code: number - 0表示成功
  - message: string - 描述
- 错误码
  - 400: 用户ID为空/姓名长度/角色不合法/不能修改超管角色/门店不存在/状态值不合法
  - 404: 用户不存在
  - 500: 服务器错误
- 示例
  - 请求示例：{ "id": "userId", "role": "SHOP_MANAGER", "store_id": "storeId", "status": "APPROVED" }
  - 响应示例：{ "code": 0, "message": "用户更新成功" }

**章节来源**
- [cloudfunctions/user/updateUser/index.js:35-151](file://cloudfunctions/user/updateUser/index.js#L35-L151)

#### 审核注册用户
- 方法与URL：POST /cloud-call/user/auditRegisterUser
- 请求参数
  - id: string - 用户ID
  - action: string - 操作类型(APPROVE/REJECT)
  - rejectReason: string - 可选，驳回原因
- 成功响应
  - code: number - 0表示成功
  - message: string - 描述
- 错误码
  - 400: 用户ID为空/操作类型不合法/请填写驳回原因/用户不在待审核状态
  - 404: 用户不存在
  - 500: 服务器错误
- 示例
  - 请求示例：{ "id": "userId", "action": "APPROVE" }
  - 响应示例：{ "code": 0, "message": "审核通过" }

**章节来源**
- [cloudfunctions/user/auditRegisterUser/index.js:23-94](file://cloudfunctions/user/auditRegisterUser/index.js#L23-L94)

#### 修改密码
- 方法与URL：POST /cloud-call/user/updatePassword
- 请求参数
  - oldPassword: string - 旧密码
  - newPassword: string - 新密码
  - confirmPassword: string - 确认新密码
  - userId: string - 可选，用户ID（超管修改他人密码时使用）
- 成功响应
  - code: number - 0表示成功
  - message: string - 描述
- 错误码
  - 400: 旧密码为空/新密码格式/两次新密码不一致/新旧密码相同/旧密码错误/状态不合法
  - 401: 未登录或登录已失效
  - 404: 用户不存在
  - 500: 服务器错误
- 示例
  - 请求示例：{ "oldPassword": "OldPass1", "newPassword": "NewPass1", "confirmPassword": "NewPass1" }
  - 响应示例：{ "code": 0, "message": "密码修改成功" }

**章节来源**
- [cloudfunctions/user/updatePassword/index.js:40-122](file://cloudfunctions/user/updatePassword/index.js#L40-L122)

### 商品管理API

#### 创建商品
- 方法与URL：POST /cloud-call/product/createProduct
- 请求参数
  - name: string - 商品名称
  - categoryId: string - 类别ID
  - brand: string - 品牌（化妆品必填）
  - spec: string - 规格
  - imageUrl: string - 图片URL
  - retailPrice: number - 零售价
  - purchasePrice: number - 采购价
- 成功响应
  - code: number - 0表示成功
  - message: string - 描述
  - data.productId: string - 商品ID
  - data.productNo: string - 商品编号
- 错误码
  - 400: 名称/类别/规格/价格/化妆品品牌必填/类别不存在/类别停用
  - 500: 服务器错误
- 示例
  - 请求示例：{ "name": "洗面奶", "categoryId": "catId", "brand": "品牌A", "spec": "100ml", "imageUrl": "cloud://...", "retailPrice": 99, "purchasePrice": 60 }
  - 响应示例：{ "code": 0, "message": "商品创建成功", "data": { "productId": "...", "productNo": "PROD_..." } }

**章节来源**
- [cloudfunctions/product/createProduct/index.js:34-151](file://cloudfunctions/product/createProduct/index.js#L34-L151)

#### 获取商品列表
- 方法与URL：GET /cloud-call/product/getProductList
- 请求参数
  - page: number - 页码，默认1
  - pageSize: number - 每页条数，默认20
  - categoryId: string - 可选，按类别筛选
  - brand: string - 可选，按品牌模糊筛选
  - keyword: string - 可选，按名称/编号模糊筛选
  - status: string - 可选，按状态筛选
  - showDisabled: boolean - 可选，是否显示禁用商品，默认false
- 成功响应
  - code: number - 0表示成功
  - data.list: array - 商品列表（价格单位为元）
  - data.total: number - 总数
  - data.page: number - 当前页
  - data.pageSize: number - 每页大小
- 错误码
  - 500: 服务器错误
- 示例
  - 请求示例：{ "page": 1, "pageSize": 20, "categoryId": "catId", "keyword": "洗面" }
  - 响应示例：{ "code": 0, "data": { "list": [...], "total": 5, "page": 1, "pageSize": 20 } }

**章节来源**
- [cloudfunctions/product/getProductList/index.js:23-96](file://cloudfunctions/product/getProductList/index.js#L23-L96)

#### 获取商品详情
- 方法与URL：GET /cloud-call/product/getProductDetail
- 请求参数
  - id: string - 商品ID
- 成功响应
  - code: number - 0表示成功
  - data: object - 商品详情（价格单位为元）
- 错误码
  - 400: 商品ID为空
  - 404: 商品不存在
  - 500: 服务器错误
- 示例
  - 请求示例：{ "id": "productId" }
  - 响应示例：{ "code": 0, "data": { "name": "...", "retail_price": 99, "purchase_price": 60, ... } }

**章节来源**
- [cloudfunctions/product/getProductDetail/index.js:18-49](file://cloudfunctions/product/getProductDetail/index.js#L18-L49)

#### 更新商品
- 方法与URL：PUT /cloud-call/product/updateProduct
- 请求参数
  - id: string - 商品ID
  - name: string - 可选，名称
  - categoryId: string - 可选，类别ID
  - brand: string - 可选，品牌
  - spec: string - 可选，规格
  - imageUrl: string - 可选，图片URL
  - retailPrice: number - 可选，零售价
  - purchasePrice: number - 可选，采购价
  - status: string - 可选，状态(ENABLED/DISABLED)
- 成功响应
  - code: number - 0表示成功
  - message: string - 描述
- 错误码
  - 400: 商品ID为空/类别不存在/化妆品品牌必填/价格不能为负数
  - 404: 商品不存在
  - 500: 服务器错误
- 示例
  - 请求示例：{ "id": "productId", "retailPrice": 120, "status": "ENABLED" }
  - 响应示例：{ "code": 0, "message": "商品更新成功" }

**章节来源**
- [cloudfunctions/product/updateProduct/index.js:23-151](file://cloudfunctions/product/updateProduct/index.js#L23-L151)

#### 批量导入商品（不触发强制退出）
- 方法与URL：POST /cloud-call/product/batchImport
- 请求参数
  - products: array - 商品数组（每项包含productNo/name/categoryId等字段）
- 成功响应
  - code: number - 0表示成功
  - message: string - 描述
  - data.total: number - 总数
  - data.success: number - 成功数
  - data.failed: number - 失败数
- 错误码
  - 400: 商品数据为空
  - 500: 服务器错误
- 示例
  - 请求示例：{ "products": [...] }
  - 响应示例：{ "code": 0, "message": "批量导入完成", "data": { "total": 100, "success": 95, "failed": 5 } }

**章节来源**
- [cloudfunctions/product/batchImport/index.js:19-75](file://cloudfunctions/product/batchImport/index.js#L19-L75)

#### Excel批量导入商品
- 方法与URL：POST /cloud-call/product/importProducts
- 请求参数
  - action: string - 操作类型（preview预览/ import导入）
  - filePath: string - 云存储文件路径
  - images: array - 可选，已上传图片数组（按选择顺序匹配）
- 成功响应
  - 预览：返回预览数据与错误列表
  - 导入：返回导入统计与错误列表
- 错误码
  - 400: 未知操作/Excel为空/数据不足/缺少必填字段/采购价无效
  - 401: 用户不存在
  - 403: 仅超级管理员可导入
  - 500: 服务器错误
- 示例
  - 预览请求：{ "action": "preview", "filePath": "cloud://..." }
  - 预览响应：{ "code": 0, "data": [...], "total": 100, "errors": [...] }
  - 导入请求：{ "action": "import", "filePath": "cloud://...", "images": [...] }
  - 导入响应：{ "code": 0, "message": "导入完成", "data": { "success": 95, "failed": 5, "skipped": 0, "images": 90 } }

**章节来源**
- [cloudfunctions/product/importProducts/index.js:25-375](file://cloudfunctions/product/importProducts/index.js#L25-L375)

### 采购管理API
- 创建采购订单：POST /cloud-call/purchase/createPurchaseOrder
- 获取我的采购订单：GET /cloud-call/purchase/getMyPurchaseOrders
- 获取采购订单详情：GET /cloud-call/purchase/getPurchaseOrderDetail
- 重新提交采购订单：POST /cloud-call/purchase/resubmitPurchaseOrder
- 执行采购：POST /cloud-call/purchasing/executePurchase
- 获取全部采购订单：GET /cloud-call/purchasing/getAllPurchaseOrders
- 标记已送达：POST /cloud-call/purchasing/markDelivered

注：以上接口定义与实现位于 cloudfunctions/purchase、purchasing、audit、report 等目录，具体参数与响应请参考相应云函数文件。

**章节来源**
- [cloudfunctions/purchase/createPurchaseOrder/index.js](file://cloudfunctions/purchase/createPurchaseOrder/index.js)
- [cloudfunctions/purchase/getMyPurchaseOrders/index.js](file://cloudfunctions/purchase/getMyPurchaseOrders/index.js)
- [cloudfunctions/purchase/getPurchaseOrderDetail/index.js](file://cloudfunctions/purchase/getPurchaseOrderDetail/index.js)
- [cloudfunctions/purchase/resubmitPurchaseOrder/index.js](file://cloudfunctions/purchase/resubmitPurchaseOrder/index.js)
- [cloudfunctions/purchasing/executePurchase/index.js](file://cloudfunctions/purchasing/executePurchase/index.js)
- [cloudfunctions/purchasing/getAllPurchaseOrders/index.js](file://cloudfunctions/purchasing/getAllPurchaseOrders/index.js)
- [cloudfunctions/purchasing/markDelivered/index.js](file://cloudfunctions/purchasing/markDelivered/index.js)

### 报表API
- 经营仪表盘：GET /cloud-call/report/getBossDashboard
- 月度报表：GET /cloud-call/report/getMonthlyReport
- 多维度报表：GET /cloud-call/report/getMultiDimensionReport
- 门店采购统计：GET /cloud-call/report/getStorePurchaseStats
- 审核员采购统计：GET /cloud-call/report/getAuditorPurchaseStats

注：以上接口定义与实现位于 cloudfunctions/report 目录，具体参数与响应请参考相应云函数文件。

**章节来源**
- [cloudfunctions/report/getBossDashboard/index.js](file://cloudfunctions/report/getBossDashboard/index.js)
- [cloudfunctions/report/getMonthlyReport/index.js](file://cloudfunctions/report/getMonthlyReport/index.js)
- [cloudfunctions/report/getMultiDimensionReport/index.js](file://cloudfunctions/report/getMultiDimensionReport/index.js)
- [cloudfunctions/report/getStorePurchaseStats/index.js](file://cloudfunctions/report/getStorePurchaseStats/index.js)
- [cloudfunctions/report/getAuditorPurchaseStats/index.js](file://cloudfunctions/report/getAuditorPurchaseStats/index.js)

### 权限API
- 获取系统配置：GET /cloud-call/system/getSystemConfig
- 更新系统配置：POST /cloud-call/system/updateSystemConfig
- 获取权限配置：GET /cloud-call/system/getPermissionConfig
- 更新权限配置：POST /cloud-call/system/updatePermissionConfig
- 获取门店列表：GET /cloud-call/store/getStoreList
- 创建门店：POST /cloud-call/store/createStore
- 更新门店：POST /cloud-call/store/updateStore
- 初始化总部：POST /cloud-call/store/initHeadquarters

注：以上接口定义与实现位于 cloudfunctions/system、store 目录，具体参数与响应请参考相应云函数文件。

**章节来源**
- [cloudfunctions/system/getSystemConfig/index.js](file://cloudfunctions/system/getSystemConfig/index.js)
- [cloudfunctions/system/updateSystemConfig/index.js](file://cloudfunctions/system/updateSystemConfig/index.js)
- [cloudfunctions/system/getPermissionConfig/index.js](file://cloudfunctions/system/getPermissionConfig/index.js)
- [cloudfunctions/system/updatePermissionConfig/index.js](file://cloudfunctions/system/updatePermissionConfig/index.js)
- [cloudfunctions/store/getStoreList/index.js](file://cloudfunctions/store/getStoreList/index.js)
- [cloudfunctions/store/createStore/index.js](file://cloudfunctions/store/createStore/index.js)
- [cloudfunctions/store/updateStore/index.js](file://cloudfunctions/store/updateStore/index.js)
- [cloudfunctions/store/initHeadquarters/index.js](file://cloudfunctions/store/initHeadquarters/index.js)

## 依赖关系分析

```mermaid
graph TB
subgraph "认证"
L["login"]
R["register"]
O["logout"]
U["getUserInfo"]
end
subgraph "用户"
CU["createUser"]
GL["getUserList"]
GU["updateUser"]
AU["auditRegisterUser"]
UP["updatePassword"]
end
subgraph "商品"
CP["createProduct"]
PL["getProductList"]
PD["getProductDetail"]
PU["updateProduct"]
BI["batchImport"]
IP["importProducts"]
end
L --> DB["云数据库"]
R --> DB
O --> DB
U --> DB
CU --> DB
GL --> DB
GU --> DB
AU --> DB
UP --> DB
CP --> DB
PL --> DB
PD --> DB
PU --> DB
BI --> DB
IP --> DB
```

**图表来源**
- [cloudfunctions/auth/login/index.js:31-188](file://cloudfunctions/auth/login/index.js#L31-L188)
- [cloudfunctions/user/createUser/index.js:21-170](file://cloudfunctions/user/createUser/index.js#L21-L170)
- [cloudfunctions/product/createProduct/index.js:19-151](file://cloudfunctions/product/createProduct/index.js#L19-L151)

**章节来源**
- [cloudfunctions/auth/login/index.js:1-189](file://cloudfunctions/auth/login/index.js#L1-L189)
- [cloudfunctions/user/createUser/index.js:1-171](file://cloudfunctions/user/createUser/index.js#L1-L171)
- [cloudfunctions/product/createProduct/index.js:1-152](file://cloudfunctions/product/createProduct/index.js#L1-L152)

## 性能考虑
- 分页查询：用户列表与商品列表均支持分页，建议合理设置pageSize并使用关键词搜索减少数据传输。
- 价格单位转换：商品接口内部对价格进行分/元转换，避免前端重复计算。
- 批量导入：批量导入采用分批写入（每批50条），提升稳定性与吞吐量。
- 数据版本同步：前端定时检测数据版本，发现更新后触发全量同步，注意控制同步频率与缓存策略。
- 强制退出机制：商品创建/更新会触发强制退出，确保各端数据一致性。

[本节为通用指导，无需特定文件来源]

## 故障排除指南
- 登录失败
  - 检查手机号格式与密码是否正确
  - 确认用户状态为APPROVED且门店状态为ENABLED
- 注册失败
  - 确认手机号唯一性与门店状态
  - 密码需为6-20位字母数字组合
- 权限不足
  - 超管创建用户/导入商品等操作需具备相应角色
- 数据版本冲突
  - 收到强制退出提示后，重新登录以获取最新数据
- 批量导入异常
  - 检查Excel字段映射与必填项，关注错误列表中的行列号

**章节来源**
- [cloudfunctions/auth/login/index.js:74-103](file://cloudfunctions/auth/login/index.js#L74-L103)
- [cloudfunctions/auth/register/index.js:89-109](file://cloudfunctions/auth/register/index.js#L89-L109)
- [cloudfunctions/user/createUser/index.js:90-103](file://cloudfunctions/user/createUser/index.js#L90-L103)
- [cloudfunctions/product/importProducts/index.js:148-174](file://cloudfunctions/product/importProducts/index.js#L148-L174)

## 结论
本API参考文档覆盖了认证、用户管理、商品管理、采购管理、报表与权限配置等核心模块，提供了统一的请求/响应规范与错误码说明。建议在集成过程中遵循鉴权流程、合理使用分页与缓存、关注数据版本同步与强制退出策略，以确保系统的安全性与一致性。

[本节为总结性内容，无需特定文件来源]

## 附录

### 调用频率限制
- 前端定时任务（30秒）检测数据版本，建议在业务高峰期降低检测频率或合并请求。
- 批量导入采用分批写入，避免单次请求过大导致超时。

**章节来源**
- [app.js:133-180](file://app.js#L133-L180)
- [cloudfunctions/product/batchImport/index.js:30-59](file://cloudfunctions/product/batchImport/index.js#L30-L59)

### 安全考虑
- 密码使用bcrypt加密存储，修改密码时需验证旧密码。
- 登录成功生成JWT Token，建议在客户端安全存储并定期刷新。
- 超管操作（创建用户、导入商品）需严格的角色校验。
- 商品变更触发强制退出，防止脏数据传播。

**章节来源**
- [cloudfunctions/auth/login/index.js:116-125](file://cloudfunctions/auth/login/index.js#L116-L125)
- [cloudfunctions/user/updatePassword/index.js:94-111](file://cloudfunctions/user/updatePassword/index.js#L94-L111)
- [cloudfunctions/product/createProduct/index.js:128-136](file://cloudfunctions/product/createProduct/index.js#L128-L136)

### 版本管理
- 数据版本：通过data_version集合维护各类数据版本号，前端据此判断是否需要同步。
- 商品版本：商品创建/更新时version字段递增，便于客户端增量更新。

**章节来源**
- [cloudfunctions/auth/login/index.js:145-152](file://cloudfunctions/auth/login/index.js#L145-L152)
- [cloudfunctions/product/updateProduct/index.js:112-113](file://cloudfunctions/product/updateProduct/index.js#L112-L113)