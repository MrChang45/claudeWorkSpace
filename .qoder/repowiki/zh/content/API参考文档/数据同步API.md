# 数据同步API

<cite>
**本文档引用的文件**
- [checkDataVersion/index.js](file://cloudfunctions/sync/checkDataVersion/index.js)
- [syncBaseData/index.js](file://cloudfunctions/sync/syncBaseData/index.js)
- [data_version.js](file://database/collections/data_version.js)
- [database_init.js](file://database/init/database_init.js)
- [product.js](file://database/collections/product.js)
- [product_category.js](file://database/collections/product_category.js)
- [store.js](file://database/collections/store.js)
- [cloudcall.js](file://libs/cloudcall.js)
- [app.js](file://app.js)
- [index.js](file://backup/backup-20260331114636-ui/pages/index/index.js)
- [login.js](file://pages/login/login/login.js)
- [sync-dialog/index.js](file://components/sync-dialog/index.js)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考虑](#性能考虑)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本文件为数据同步API模块的全面技术文档，覆盖数据版本检查与基础数据同步两大核心能力。文档详细说明：
- 数据版本控制机制：基于版本号的增量变更检测与强制退出控制
- 增量同步策略：按模块选择性同步，字段裁剪与数据转换
- 冲突解决方案：Token失效与强制退出的统一处理流程
- 客户端与云端一致性：本地缓存、版本标记与图片资源管理
- 离线与网络异常恢复：重试机制、错误提示与状态回滚
- 大数据量场景优化：批量下载、并发控制与分页策略
- 日志与监控：错误日志、业务埋点与告警建议

## 项目结构
数据同步API由三层组成：
- 云函数层：提供版本检查与基础数据同步服务
- 应用层：负责登录态、版本轮询、缓存与图片下载
- 客户端页面：触发同步、展示进度与处理结果

```mermaid
graph TB
subgraph "客户端"
UI_Index["首页页面<br/>pages/index/index.js"]
UI_Login["登录页面<br/>pages/login/login/login.js"]
SyncDialog["同步进度组件<br/>components/sync-dialog/index.js"]
end
subgraph "应用层"
App["应用入口<br/>app.js"]
CloudCall["云函数封装<br/>libs/cloudcall.js"]
end
subgraph "云函数层"
CheckVersion["版本检查<br/>cloudfunctions/sync/checkDataVersion/index.js"]
SyncBase["基础数据同步<br/>cloudfunctions/sync/syncBaseData/index.js"]
end
subgraph "数据库层"
DataVersion["数据版本集合<br/>database/collections/data_version.js"]
Product["商品集合<br/>database/collections/product.js"]
Category["商品类别集合<br/>database/collections/product_category.js"]
Store["门店集合<br/>database/collections/store.js"]
InitDB["数据库初始化<br/>database/init/database_init.js"]
end
UI_Index --> App
UI_Login --> App
App --> CloudCall
CloudCall --> CheckVersion
CloudCall --> SyncBase
CheckVersion --> DataVersion
SyncBase --> Product
SyncBase --> Category
SyncBase --> Store
InitDB --> DataVersion
InitDB --> Product
InitDB --> Category
InitDB --> Store
```

**图表来源**
- [checkDataVersion/index.js:1-103](file://cloudfunctions/sync/checkDataVersion/index.js#L1-L103)
- [syncBaseData/index.js:1-150](file://cloudfunctions/sync/syncBaseData/index.js#L1-L150)
- [data_version.js:1-99](file://database/collections/data_version.js#L1-L99)
- [product.js:1-143](file://database/collections/product.js#L1-L143)
- [product_category.js:1-145](file://database/collections/product_category.js#L1-L145)
- [store.js:1-105](file://database/collections/store.js#L1-L105)
- [cloudcall.js:1-147](file://libs/cloudcall.js#L1-L147)
- [app.js:1-526](file://app.js#L1-L526)
- [index.js:1-135](file://backup/backup-20260331114636-ui/pages/index/index.js#L1-L135)
- [login.js:1-134](file://pages/login/login/login.js#L1-L134)
- [sync-dialog/index.js:1-39](file://components/sync-dialog/index.js#L1-L39)

**章节来源**
- [checkDataVersion/index.js:1-103](file://cloudfunctions/sync/checkDataVersion/index.js#L1-L103)
- [syncBaseData/index.js:1-150](file://cloudfunctions/sync/syncBaseData/index.js#L1-L150)
- [data_version.js:1-99](file://database/collections/data_version.js#L1-L99)
- [product.js:1-143](file://database/collections/product.js#L1-L143)
- [product_category.js:1-145](file://database/collections/product_category.js#L1-L145)
- [store.js:1-105](file://database/collections/store.js#L1-L105)
- [cloudcall.js:1-147](file://libs/cloudcall.js#L1-L147)
- [app.js:1-526](file://app.js#L1-L526)
- [index.js:1-135](file://backup/backup-20260331114636-ui/pages/index/index.js#L1-L135)
- [login.js:1-134](file://pages/login/login/login.js#L1-L134)
- [sync-dialog/index.js:1-39](file://components/sync-dialog/index.js#L1-L39)

## 核心组件
- 数据版本检查云函数：轮询检测各模块版本变化，返回更新模块列表，并在Token失效时触发强制退出
- 基础数据同步云函数：按模块同步商品、类别、门店、系统配置与权限数据，返回版本信息
- 数据版本集合：维护各模块版本号、强制退出开关与影响范围
- 应用层同步流程：登录后触发同步，缓存数据与版本，下载图片资源，提供手动触发与轮询检测
- 云函数封装：统一错误处理、登录态注入与加载提示
- 页面与组件：触发同步、展示进度与错误提示

**章节来源**
- [checkDataVersion/index.js:23-102](file://cloudfunctions/sync/checkDataVersion/index.js#L23-L102)
- [syncBaseData/index.js:22-149](file://cloudfunctions/sync/syncBaseData/index.js#L22-L149)
- [data_version.js:14-99](file://database/collections/data_version.js#L14-L99)
- [app.js:133-235](file://app.js#L133-L235)
- [cloudcall.js:13-84](file://libs/cloudcall.js#L13-L84)

## 架构总览
数据同步采用“版本驱动 + 模块化同步”的架构模式：
- 版本驱动：通过data_version集合记录各模块版本，客户端携带本地版本进行比对
- 模块化同步：支持按模块选择性同步，减少传输与处理开销
- 强制退出：当Token失效或强制退出开启时，引导用户重新登录
- 一致性保障：本地缓存 + 版本号 + 图片资源管理，确保离线可用与网络恢复后一致

```mermaid
sequenceDiagram
participant Client as "客户端"
participant App as "应用层(app.js)"
participant Cloud as "云函数封装(libs/cloudcall.js)"
participant Check as "版本检查(sync/checkDataVersion)"
participant Sync as "基础同步(sync/syncBaseData)"
participant DB as "数据库"
Client->>App : "登录成功/进入首页"
App->>Cloud : "调用版本检查"
Cloud->>Check : "传入本地版本"
Check->>DB : "查询data_version"
DB-->>Check : "返回服务器版本"
Check-->>Cloud : "返回has_update/force_logout/updated_modules"
Cloud-->>App : "结果回调"
alt "有更新"
App->>Cloud : "调用基础同步"
Cloud->>Sync : "请求模块数据"
Sync->>DB : "查询商品/类别/门店/配置/权限"
DB-->>Sync : "返回数据与版本"
Sync-->>Cloud : "返回同步结果"
Cloud-->>App : "缓存数据/版本/下载图片"
end
alt "强制退出"
App->>Client : "提示并退出登录"
end
```

**图表来源**
- [app.js:133-180](file://app.js#L133-L180)
- [cloudcall.js:13-84](file://libs/cloudcall.js#L13-L84)
- [checkDataVersion/index.js:23-102](file://cloudfunctions/sync/checkDataVersion/index.js#L23-L102)
- [syncBaseData/index.js:22-149](file://cloudfunctions/sync/syncBaseData/index.js#L22-L149)

## 详细组件分析

### 数据版本检查接口
- 接口职责：根据客户端提供的currentVersions，对比服务器data_version集合，返回has_update、updated_modules与force_logout
- 关键逻辑：
  - 用户识别：优先通过userId，其次通过openid查找用户
  - 版本比对：遍历data_version，比较版本号差异
  - Token失效：若用户login_token为空，返回force_logout=true
  - 错误处理：捕获异常并返回统一错误码

```mermaid
flowchart TD
Start(["开始"]) --> GetUser["获取用户信息"]
GetUser --> HasUser{"找到用户?"}
HasUser --> |否| ReturnUnauth["返回401未授权"]
HasUser --> |是| GetServerVersions["查询data_version集合"]
GetServerVersions --> Compare["逐项比对版本号"]
Compare --> HasUpdate{"有更新?"}
HasUpdate --> |是| BuildResult["组装更新模块列表"]
HasUpdate --> |否| CheckToken["检查用户Token"]
CheckToken --> TokenInvalid{"Token为空?"}
TokenInvalid --> |是| ForceLogout["force_logout=true"]
TokenInvalid --> |否| ReturnOK["返回正常结果"]
ForceLogout --> ReturnForce["返回强制退出"]
ReturnUnauth --> End(["结束"])
ReturnOK --> End
ReturnForce --> End
```

**图表来源**
- [checkDataVersion/index.js:23-102](file://cloudfunctions/sync/checkDataVersion/index.js#L23-L102)

**章节来源**
- [checkDataVersion/index.js:23-102](file://cloudfunctions/sync/checkDataVersion/index.js#L23-L102)

### 基础数据同步接口
- 接口职责：按模块同步商品、类别、门店、系统配置与权限数据，返回版本信息
- 关键逻辑：
  - 模块选择：默认同步所有模块，可按modules参数选择
  - 字段裁剪：仅返回前端需要的字段，减少带宽
  - 数据转换：价格从分转换为元；配置值按类型解析
  - 版本聚合：汇总data_version集合返回给客户端

```mermaid
sequenceDiagram
participant App as "应用层"
participant Cloud as "云函数封装"
participant Sync as "syncBaseData"
participant DB as "数据库"
App->>Cloud : "请求同步(可选modules)"
Cloud->>Sync : "传入modules"
Sync->>DB : "查询商品(裁剪字段)"
DB-->>Sync : "返回商品数据"
Sync->>DB : "查询类别(裁剪字段)"
DB-->>Sync : "返回类别数据"
Sync->>DB : "查询门店(裁剪字段)"
DB-->>Sync : "返回门店数据"
Sync->>DB : "查询系统配置(解析类型)"
DB-->>Sync : "返回配置对象"
Sync->>DB : "查询权限(裁剪字段)"
DB-->>Sync : "返回权限数据"
Sync->>DB : "查询data_version"
DB-->>Sync : "返回版本信息"
Sync-->>Cloud : "返回聚合结果"
Cloud-->>App : "缓存数据/版本"
```

**图表来源**
- [syncBaseData/index.js:22-149](file://cloudfunctions/sync/syncBaseData/index.js#L22-L149)

**章节来源**
- [syncBaseData/index.js:22-149](file://cloudfunctions/sync/syncBaseData/index.js#L22-L149)

### 数据版本集合与初始化
- 数据版本集合：维护version_type、version、updatedAt、updatedBy、forceLogoutEnabled、forceLogoutScope、forceLogoutUserIds等字段
- 初始化脚本：创建系统配置、数据版本、角色权限、商品类别、门店与超级管理员账户

```mermaid
erDiagram
DATA_VERSION {
string version_type PK
number version
date updated_at
object updated_by
boolean force_logout_enabled
enum force_logout_scope
}
PRODUCT_CATEGORY {
string category_no PK
string name
enum category_type
number sort_order
enum status
}
PRODUCT {
string product_no PK
string name
string category_id
string category_name
string category_no
number retail_price
number purchase_price
number version
enum status
}
STORE {
string store_no PK
string name
string address
enum status
}
DATA_VERSION ||--o{ PRODUCT : "版本控制"
DATA_VERSION ||--o{ PRODUCT_CATEGORY : "版本控制"
DATA_VERSION ||--o{ STORE : "版本控制"
```

**图表来源**
- [data_version.js:14-99](file://database/collections/data_version.js#L14-L99)
- [product_category.js:18-145](file://database/collections/product_category.js#L18-L145)
- [product.js:15-143](file://database/collections/product.js#L15-L143)
- [store.js:19-105](file://database/collections/store.js#L19-L105)

**章节来源**
- [data_version.js:14-99](file://database/collections/data_version.js#L14-L99)
- [database_init.js:96-122](file://database/init/database_init.js#L96-L122)

### 应用层同步流程与客户端集成
- 登录成功后：写入全局数据与本地存储，触发基础数据同步
- 同步流程：缓存商品/类别/门店/配置/版本，下载商品图片至本地
- 轮询检测：每30秒检测版本变化，有更新则提示并强制退出
- 手动触发：提供触发器供页面调用，统一加载提示与错误处理

```mermaid
stateDiagram-v2
[*] --> 未登录
未登录 --> 已登录 : "登录成功"
已登录 --> 同步中 : "触发同步"
同步中 --> 已缓存 : "缓存数据/版本"
已缓存 --> 图片下载 : "下载商品图片"
图片下载 --> 就绪 : "完成"
就绪 --> 轮询检测 : "定时轮询版本"
轮询检测 --> 强制退出 : "force_logout=true"
强制退出 --> 未登录 : "退出登录"
```

**图表来源**
- [app.js:345-393](file://app.js#L345-L393)
- [app.js:185-235](file://app.js#L185-L235)
- [app.js:133-180](file://app.js#L133-L180)

**章节来源**
- [app.js:345-393](file://app.js#L345-L393)
- [app.js:185-235](file://app.js#L185-L235)
- [app.js:133-180](file://app.js#L133-L180)

### 云函数封装与错误处理
- 统一封装：自动注入userId、环境配置、加载提示与错误处理
- 登录态处理：业务错误码401时弹窗并触发全局登出
- 网络失败：统一toast提示并reject

**章节来源**
- [cloudcall.js:13-84](file://libs/cloudcall.js#L13-L84)

### 页面与组件集成
- 首页与登录页：通过云函数封装调用同步接口
- 同步进度组件：展示同步进度、状态文本与重试按钮

**章节来源**
- [index.js:50-101](file://backup/backup-20260331114636-ui/pages/index/index.js#L50-L101)
- [login.js:104-118](file://pages/login/login/login.js#L104-L118)
- [sync-dialog/index.js:6-39](file://components/sync-dialog/index.js#L6-L39)

## 依赖关系分析
- 云函数依赖：wx-server-sdk、数据库操作、环境变量
- 应用层依赖：云函数封装、本地存储、文件系统
- 数据库依赖：data_version、product、product_category、store、system_config、role_permission
- 页面依赖：应用层方法、组件

```mermaid
graph LR
Check["checkDataVersion"] --> DBV["data_version"]
Sync["syncBaseData"] --> Prod["product"]
Sync --> Cat["product_category"]
Sync --> Stor["store"]
Sync --> SysCfg["system_config"]
Sync --> RolePerm["role_permission"]
App["app.js"] --> Cloud["cloudcall.js"]
App --> Check
App --> Sync
Login["login.js"] --> Cloud
Index["index.js"] --> Cloud
```

**图表来源**
- [checkDataVersion/index.js:18-58](file://cloudfunctions/sync/checkDataVersion/index.js#L18-L58)
- [syncBaseData/index.js:17-131](file://cloudfunctions/sync/syncBaseData/index.js#L17-L131)
- [app.js:6-6](file://app.js#L6-L6)
- [cloudcall.js:13-34](file://libs/cloudcall.js#L13-L34)
- [login.js:6-10](file://pages/login/login/login.js#L6-L10)
- [index.js:6-6](file://backup/backup-20260331114636-ui/pages/index/index.js#L6-L6)

**章节来源**
- [checkDataVersion/index.js:18-58](file://cloudfunctions/sync/checkDataVersion/index.js#L18-L58)
- [syncBaseData/index.js:17-131](file://cloudfunctions/sync/syncBaseData/index.js#L17-L131)
- [app.js:6-6](file://app.js#L6-L6)
- [cloudcall.js:13-34](file://libs/cloudcall.js#L13-L34)

## 性能考虑
- 增量同步：仅同步有更新的模块，减少网络与计算开销
- 字段裁剪：按需返回字段，降低带宽占用
- 价格处理：云端统一转换为元，避免前端重复计算
- 图片缓存：下载至本地文件系统，提升加载速度与离线可用性
- 并发控制：批量下载时注意并发限制，避免频繁IO阻塞
- 分页策略：在数据量增大时引入分页或分批处理
- 缓存策略：结合版本号与本地存储，避免重复下载与渲染

[本节为通用性能建议，无需特定文件引用]

## 故障排查指南
- 版本检查返回401：检查用户是否存在、Token是否为空，必要时重新登录
- 同步失败：查看云函数错误日志，确认数据库连接与权限
- 强制退出：收到force_logout提示后，引导用户重新登录
- 图片下载失败：检查云存储URL与网络状态，降级使用默认图
- 轮询异常：确认定时器运行状态与网络连通性

**章节来源**
- [checkDataVersion/index.js:53-86](file://cloudfunctions/sync/checkDataVersion/index.js#L53-L86)
- [cloudcall.js:42-66](file://libs/cloudcall.js#L42-L66)
- [app.js:164-174](file://app.js#L164-L174)

## 结论
数据同步API通过版本驱动与模块化同步实现了高效、可靠的客户端与云端数据一致性。配合强制退出机制、统一错误处理与图片资源管理，满足多角色、多场景下的同步需求。建议在大数据量场景下进一步引入分页、并发控制与监控告警，持续优化用户体验与系统稳定性。

[本节为总结性内容，无需特定文件引用]

## 附录

### API定义与调用规范
- 版本检查接口
  - 方法：GET/POST（通过云函数调用）
  - 请求参数：currentVersions（对象，key为模块名，value为本地版本号）
  - 返回字段：code、message、data.has_update、data.updated_modules、data.versions、data.force_logout
- 基础数据同步接口
  - 方法：GET/POST（通过云函数调用）
  - 请求参数：modules（数组，可选，模块名列表）
  - 返回字段：code、message、data.products、data.categories、data.stores、data.config、data.permission、data.versions

**章节来源**
- [checkDataVersion/index.js:23-102](file://cloudfunctions/sync/checkDataVersion/index.js#L23-L102)
- [syncBaseData/index.js:22-149](file://cloudfunctions/sync/syncBaseData/index.js#L22-L149)

### 数据模型与版本控制
- data_version：维护各模块版本号与强制退出策略
- product：商品信息，含价格（分）、版本号与状态
- product_category：商品类别，含类型与排序
- store：门店信息，含状态

**章节来源**
- [data_version.js:14-99](file://database/collections/data_version.js#L14-L99)
- [product.js:15-143](file://database/collections/product.js#L15-L143)
- [product_category.js:18-145](file://database/collections/product_category.js#L18-L145)
- [store.js:19-105](file://database/collections/store.js#L19-L105)

### 示例与最佳实践
- 登录后立即触发同步，确保数据新鲜度
- 定时轮询版本，发现更新后提示用户并强制退出
- 手动触发同步：提供按钮供用户主动刷新
- 图片资源：下载至本地文件系统，提升加载速度与离线可用性

**章节来源**
- [app.js:345-393](file://app.js#L345-L393)
- [app.js:133-180](file://app.js#L133-L180)
- [app.js:185-235](file://app.js#L185-L235)