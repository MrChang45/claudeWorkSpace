# JWT Token管理

<cite>
**本文档引用的文件**
- [cloudfunctions/auth/login/index.js](file://cloudfunctions/auth/login/index.js)
- [cloudfunctions/auth/logout/index.js](file://cloudfunctions/auth/logout/index.js)
- [cloudfunctions/auth/getUserInfo/index.js](file://cloudfunctions/auth/getUserInfo/index.js)
- [libs/cloudcall.js](file://libs/cloudcall.js)
- [app.js](file://app.js)
- [pages/login/login/login.js](file://pages/login/login/login.js)
- [database/collections/user.js](file://database/collections/user.js)
- [database/collections/role_permission.js](file://database/collections/role_permission.js)
- [database/collections/data_version.js](file://database/collections/data_version.js)
- [database/triggers/force_logout_trigger.js](file://database/triggers/force_logout_trigger.js)
- [cloudfunctions/system/getSystemConfig/index.js](file://cloudfunctions/system/getSystemConfig/index.js)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构概览](#架构概览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考虑](#性能考虑)
8. [故障排除指南](#故障排除指南)
9. [结论](#结论)

## 简介

本项目实现了基于JWT（JSON Web Token）的完整认证授权体系，为门店采购管理系统提供了安全可靠的用户身份验证和权限控制机制。系统采用微信小程序云开发架构，结合云函数、数据库触发器和本地存储，构建了完整的Token生命周期管理体系。

该JWT Token管理方案具有以下特点：
- 基于JWT标准协议，支持自定义声明和过期时间管理
- 实现了强制退出机制，支持按用户或门店范围的批量Token失效
- 提供了完整的前端存储策略和自动刷新机制
- 包含完善的安全防护措施和错误处理流程
- 支持数据版本控制和强制更新机制

## 项目结构

项目采用分层架构设计，主要分为三层：

```mermaid
graph TB
subgraph "表现层"
UI[小程序界面]
Login[登录页面]
App[应用入口]
end
subgraph "服务层"
CloudCall[云函数调用封装]
AuthLogin[认证登录]
AuthLogout[认证退出]
AuthUserInfo[用户信息]
end
subgraph "数据层"
UserDB[用户数据库]
RoleDB[权限数据库]
VersionDB[版本数据库]
Trigger[触发器]
end
UI --> Login
Login --> CloudCall
App --> CloudCall
CloudCall --> AuthLogin
CloudCall --> AuthLogout
CloudCall --> AuthUserInfo
AuthLogin --> UserDB
AuthLogout --> UserDB
AuthUserInfo --> UserDB
UserDB --> Trigger
RoleDB --> AuthLogin
VersionDB --> Trigger
```

**图表来源**
- [app.js:1-526](file://app.js#L1-L526)
- [libs/cloudcall.js:1-147](file://libs/cloudcall.js#L1-L147)
- [cloudfunctions/auth/login/index.js:1-189](file://cloudfunctions/auth/login/index.js#L1-L189)

**章节来源**
- [app.js:1-526](file://app.js#L1-L526)
- [libs/cloudcall.js:1-147](file://libs/cloudcall.js#L1-L147)

## 核心组件

### JWT Token生成与验证

系统使用jsonwebtoken库实现JWT Token的生成和验证，支持自定义声明和过期时间设置。

```mermaid
sequenceDiagram
participant Client as 客户端
participant Login as 登录云函数
participant JWT as JWT库
participant DB as 用户数据库
Client->>Login : 发送用户名密码
Login->>Login : 验证用户凭据
Login->>JWT : 生成JWT Token
JWT-->>Login : 返回Token
Login->>DB : 更新用户Token
DB-->>Login : 更新成功
Login-->>Client : 返回Token和用户信息
```

**图表来源**
- [cloudfunctions/auth/login/index.js:116-135](file://cloudfunctions/auth/login/index.js#L116-L135)

### Token存储与管理

系统采用多层存储策略，确保Token的安全性和可用性：

| 存储层级 | 存储位置 | 生命周期 | 安全特性 |
|---------|----------|----------|----------|
| 应用级内存 | App.globalData | 运行时 | 临时存储，进程内访问 |
| 本地存储 | wx.setStorageSync | 30天 | 本地持久化 |
| 数据库存储 | user.login_token | 7天 | 服务器端控制 |

**章节来源**
- [cloudfunctions/auth/login/index.js:116-135](file://cloudfunctions/auth/login/index.js#L116-L135)
- [app.js:80-128](file://app.js#L80-L128)

## 架构概览

系统采用客户端-云函数-数据库的三层架构，实现了完整的JWT Token生命周期管理：

```mermaid
graph LR
subgraph "客户端层"
A[小程序界面] --> B[应用入口]
B --> C[云函数调用封装]
end
subgraph "服务层"
C --> D[认证登录]
C --> E[认证退出]
C --> F[用户信息获取]
D --> G[JWT Token生成]
E --> H[Token失效处理]
F --> I[权限验证]
end
subgraph "数据层"
G --> J[用户数据库]
H --> J
I --> K[权限数据库]
J --> L[数据库触发器]
L --> M[强制退出机制]
end
```

**图表来源**
- [cloudfunctions/auth/login/index.js:1-189](file://cloudfunctions/auth/login/index.js#L1-L189)
- [cloudfunctions/auth/logout/index.js:1-60](file://cloudfunctions/auth/logout/index.js#L1-L60)
- [database/triggers/force_logout_trigger.js:1-115](file://database/triggers/force_logout_trigger.js#L1-L115)

## 详细组件分析

### 登录认证流程

登录流程实现了完整的JWT Token生成、验证和存储机制：

```mermaid
flowchart TD
A[用户输入凭据] --> B[前端参数验证]
B --> C[调用登录云函数]
C --> D[查询用户信息]
D --> E{用户存在?}
E --> |否| F[返回错误信息]
E --> |是| G[验证密码]
G --> H{密码正确?}
H --> |否| F
H --> |是| I[生成JWT Token]
I --> J[更新用户Token]
J --> K[获取权限配置]
K --> L[返回Token和用户信息]
```

**图表来源**
- [cloudfunctions/auth/login/index.js:71-188](file://cloudfunctions/auth/login/index.js#L71-L188)

### Token结构设计

JWT Token包含以下声明信息：

| 声明键 | 类型 | 描述 | 示例值 |
|--------|------|------|--------|
| userId | String/ObjectId | 用户唯一标识 | "507f1f77bcf86cd799439011" |
| role | String | 用户角色 | "SHOP_MANAGER" |
| store_id | String/ObjectId | 所属门店ID | "507f191e810c19729de860ea" |
| exp | Number | 过期时间戳 | 1640995200000 |
| iat | Number | 签发时间戳 | 1640995200000 |

**章节来源**
- [cloudfunctions/auth/login/index.js:116-125](file://cloudfunctions/auth/login/index.js#L116-L125)

### 强制退出机制

系统实现了基于数据库触发器的强制退出机制：

```mermaid
sequenceDiagram
participant Admin as 管理员
participant DB as 数据库
participant Trigger as 强制退出触发器
participant Users as 用户集合
participant Clients as 客户端
Admin->>DB : 修改基础数据
DB->>Trigger : 触发数据变更
Trigger->>Users : 更新受影响用户Token
Users-->>Trigger : 更新完成
Trigger->>Clients : 通知强制退出
Clients->>Clients : 清除本地Token
Clients->>Login : 跳转登录页面
```

**图表来源**
- [database/triggers/force_logout_trigger.js:53-95](file://database/triggers/force_logout_trigger.js#L53-L95)

**章节来源**
- [database/triggers/force_logout_trigger.js:1-115](file://database/triggers/force_logout_trigger.js#L1-L115)

### 前端存储策略

系统采用多层存储策略确保Token的安全性：

```mermaid
graph TD
A[登录成功] --> B[存储到App.globalData]
B --> C[存储到本地缓存]
C --> D[设置过期时间]
D --> E[启动数据版本检测]
F[应用启动] --> G[检查登录状态]
G --> H{Token有效?}
H --> |是| I[恢复全局状态]
H --> |否| J[清除登录数据]
J --> K[跳转登录页面]
L[数据版本检测] --> M[轮询检查]
M --> N{版本变化?}
N --> |是| O[触发强制退出]
N --> |否| P[继续检测]
```

**图表来源**
- [app.js:80-180](file://app.js#L80-L180)

**章节来源**
- [app.js:345-393](file://app.js#L345-L393)

### 错误处理与重试机制

系统实现了完善的错误处理机制：

| 错误类型 | 处理方式 | 用户反馈 |
|----------|----------|----------|
| 认证失败 | 清除本地数据，跳转登录 | "用户名或密码错误" |
| Token过期 | 触发全局登出 | "登录已过期，请重新登录" |
| 网络异常 | 显示网络错误提示 | "网络请求失败" |
| 服务器错误 | 统一错误处理 | "服务器错误，请稍后重试" |

**章节来源**
- [libs/cloudcall.js:42-66](file://libs/cloudcall.js#L42-L66)

## 依赖关系分析

系统各组件之间的依赖关系如下：

```mermaid
graph TB
subgraph "认证相关"
Login[auth/login] --> JWT[jsonwebtoken]
Login --> BCrypt[bcryptjs]
Logout[auth/logout] --> CloudSDK[wx-server-sdk]
GetUserInfo[auth/getUserInfo] --> CloudSDK
end
subgraph "应用层"
App[app.js] --> CloudCall[libs/cloudcall.js]
CloudCall --> Login
CloudCall --> Logout
CloudCall --> GetUserInfo
end
subgraph "数据库层"
UserDB[database/collections/user.js] --> Trigger[force_logout_trigger.js]
RoleDB[database/collections/role_permission.js] --> Login
VersionDB[database/collections/data_version.js] --> Trigger
end
Login --> UserDB
Logout --> UserDB
GetUserInfo --> UserDB
Trigger --> UserDB
```

**图表来源**
- [cloudfunctions/auth/login/index.js:22-25](file://cloudfunctions/auth/login/index.js#L22-L25)
- [libs/cloudcall.js:13-84](file://libs/cloudcall.js#L13-L84)

**章节来源**
- [cloudfunctions/auth/login/index.js:1-189](file://cloudfunctions/auth/login/index.js#L1-L189)
- [libs/cloudcall.js:1-147](file://libs/cloudcall.js#L1-L147)

## 性能考虑

### Token过期策略

系统采用了多层次的过期控制机制：

1. **JWT过期时间**：7天（客户端）
2. **应用层过期时间**：30天（本地存储）
3. **数据库Token存储**：7天（服务器端）

### 缓存策略

- **用户信息缓存**：30分钟
- **权限信息缓存**：永久（通过数据版本控制）
- **商品数据缓存**：按需同步

### 并发控制

系统通过以下机制避免并发问题：
- 数据库原子性操作
- 触发器保证一致性
- 应用层状态同步

## 故障排除指南

### 常见问题及解决方案

| 问题现象 | 可能原因 | 解决方案 |
|----------|----------|----------|
| 登录后立即失效 | Token过期时间设置过短 | 调整JWT过期时间配置 |
| 强制退出频繁 | 数据版本频繁变更 | 优化数据变更频率 |
| 登录状态异常 | 本地存储损坏 | 清除本地缓存数据 |
| 权限验证失败 | 权限配置错误 | 检查角色权限映射 |

### 调试技巧

1. **Token验证**：使用jwt.io在线工具验证Token结构
2. **日志追踪**：查看云函数日志和数据库操作记录
3. **状态监控**：监控Token使用情况和过期统计
4. **性能分析**：分析Token生成和验证的性能指标

### 安全最佳实践

1. **密钥管理**：使用环境变量存储JWT密钥
2. **传输安全**：确保HTTPS传输
3. **存储安全**：敏感信息进行加密存储
4. **审计日志**：记录所有认证相关操作
5. **定期轮换**：定期更换JWT密钥

**章节来源**
- [cloudfunctions/auth/login/index.js:34-35](file://cloudfunctions/auth/login/index.js#L34-L35)
- [database/collections/user.js:108-118](file://database/collections/user.js#L108-L118)

## 结论

本JWT Token管理方案实现了完整的认证授权体系，具有以下优势：

1. **安全性高**：采用多层存储和验证机制，防止Token泄露
2. **可靠性强**：完善的错误处理和重试机制
3. **扩展性好**：模块化设计，易于功能扩展
4. **维护性强**：清晰的日志记录和监控机制

建议在生产环境中进一步完善：
- 实现Token刷新机制
- 增加Token黑名单功能
- 优化性能监控指标
- 加强安全审计功能