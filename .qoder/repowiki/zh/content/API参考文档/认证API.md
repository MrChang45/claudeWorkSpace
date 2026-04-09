# 认证API

<cite>
**本文档引用的文件**
- [cloudfunctions/auth/login/index.js](file://cloudfunctions/auth/login/index.js)
- [cloudfunctions/auth/register/index.js](file://cloudfunctions/auth/register/index.js)
- [cloudfunctions/auth/logout/index.js](file://cloudfunctions/auth/logout/index.js)
- [cloudfunctions/auth/getUserInfo/index.js](file://cloudfunctions/auth/getUserInfo/index.js)
- [libs/cloudcall.js](file://libs/cloudcall.js)
- [database/collections/user.js](file://database/collections/user.js)
- [database/collections/role_permission.js](file://database/collections/role_permission.js)
- [database/triggers/force_logout_trigger.js](file://database/triggers/force_logout_trigger.js)
- [app.js](file://app.js)
- [pages/login/login/login.js](file://pages/login/login/login.js)
- [pages/login/register/register.js](file://pages/login/register/register.js)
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

本认证API模块是基于微信云开发的小程序认证系统，提供了完整的用户身份认证、授权管理和会话管理功能。系统采用JWT（JSON Web Token）作为认证令牌，结合数据库触发器实现强制退出机制，确保系统的安全性和实时性。

该模块支持多种用户角色（超级管理员、门店店员、门店店长、审核岗、采购岗、老板），每个角色具有不同的权限配置和数据访问范围。系统通过角色权限配置表实现了细粒度的权限控制，包括菜单权限、功能权限和数据权限。

## 项目结构

认证API模块主要由以下几部分组成：

```mermaid
graph TB
subgraph "前端层"
Login[登录页面]
Register[注册页面]
CloudCall[云函数调用封装]
end
subgraph "云函数层"
AuthLogin[认证-登录]
AuthRegister[认证-注册]
AuthLogout[认证-退出登录]
AuthGetUserInfo[认证-获取用户信息]
end
subgraph "数据库层"
UserCollection[用户集合]
RolePermission[角色权限集合]
DataVersion[数据版本集合]
ForceLogoutTrigger[强制退出触发器]
end
subgraph "应用层"
AppGlobal[全局应用逻辑]
PermissionCheck[权限检查]
end
Login --> CloudCall
Register --> CloudCall
CloudCall --> AuthLogin
CloudCall --> AuthRegister
CloudCall --> AuthLogout
CloudCall --> AuthGetUserInfo
AuthLogin --> UserCollection
AuthRegister --> UserCollection
AuthLogout --> UserCollection
AuthGetUserInfo --> UserCollection
UserCollection --> RolePermission
UserCollection --> DataVersion
RolePermission --> PermissionCheck
ForceLogoutTrigger --> UserCollection
```

**图表来源**
- [cloudfunctions/auth/login/index.js:1-189](file://cloudfunctions/auth/login/index.js#L1-L189)
- [cloudfunctions/auth/register/index.js:1-143](file://cloudfunctions/auth/register/index.js#L1-L143)
- [cloudfunctions/auth/logout/index.js:1-60](file://cloudfunctions/auth/logout/index.js#L1-L60)
- [cloudfunctions/auth/getUserInfo/index.js:1-105](file://cloudfunctions/auth/getUserInfo/index.js#L1-L105)

**章节来源**
- [cloudfunctions/auth/login/index.js:1-189](file://cloudfunctions/auth/login/index.js#L1-L189)
- [cloudfunctions/auth/register/index.js:1-143](file://cloudfunctions/auth/register/index.js#L1-L143)
- [cloudfunctions/auth/logout/index.js:1-60](file://cloudfunctions/auth/logout/index.js#L1-L60)
- [cloudfunctions/auth/getUserInfo/index.js:1-105](file://cloudfunctions/auth/getUserInfo/index.js#L1-L105)

## 核心组件

### 认证服务组件

系统包含四个核心认证云函数，每个都负责特定的认证功能：

1. **登录服务** (`auth/login`) - 处理用户登录验证
2. **注册服务** (`auth/register`) - 处理新用户注册申请
3. **退出登录服务** (`auth/logout`) - 处理用户登出
4. **用户信息服务** (`auth/getUserInfo`) - 获取当前用户信息

### 数据模型组件

系统使用三个核心数据集合来管理认证信息：

1. **用户集合** (`user`) - 存储用户基本信息和认证状态
2. **角色权限集合** (`role_permission`) - 存储角色权限配置
3. **数据版本集合** (`data_version`) - 管理基础数据版本控制

### 应用管理组件

1. **云函数调用封装** (`libs/cloudcall.js`) - 统一处理云函数调用和错误处理
2. **全局应用逻辑** (`app.js`) - 管理全局状态和权限检查

**章节来源**
- [database/collections/user.js:1-179](file://database/collections/user.js#L1-L179)
- [database/collections/role_permission.js:1-147](file://database/collections/role_permission.js#L1-L147)
- [libs/cloudcall.js:1-147](file://libs/cloudcall.js#L1-L147)
- [app.js:1-526](file://app.js#L1-L526)

## 架构概览

认证系统采用分层架构设计，确保了良好的可维护性和扩展性：

```mermaid
sequenceDiagram
participant Client as 客户端
participant CloudCall as 云函数调用封装
participant AuthFunc as 认证云函数
participant Database as 数据库
participant JWT as JWT令牌
Client->>CloudCall : 调用认证API
CloudCall->>AuthFunc : 发送请求参数
AuthFunc->>Database : 查询用户信息
Database-->>AuthFunc : 返回用户数据
AuthFunc->>JWT : 生成访问令牌
JWT-->>AuthFunc : 返回令牌
AuthFunc->>Database : 更新用户登录状态
Database-->>AuthFunc : 确认更新
AuthFunc-->>CloudCall : 返回认证结果
CloudCall-->>Client : 返回响应数据
Note over Client,Database : 认证流程完成
```

**图表来源**
- [cloudfunctions/auth/login/index.js:71-188](file://cloudfunctions/auth/login/index.js#L71-L188)
- [libs/cloudcall.js:13-84](file://libs/cloudcall.js#L13-L84)

系统的核心特性包括：

- **JWT令牌管理**：使用7天有效期的JWT令牌进行身份验证
- **权限控制**：基于角色的权限控制系统，支持菜单权限、功能权限和数据权限
- **强制退出机制**：通过数据库触发器实现数据变更时的强制退出
- **数据版本控制**：实时监控基础数据变更，确保客户端数据一致性

**章节来源**
- [cloudfunctions/auth/login/index.js:34-35](file://cloudfunctions/auth/login/index.js#L34-L35)
- [database/triggers/force_logout_trigger.js:1-288](file://database/triggers/force_logout_trigger.js#L1-L288)

## 详细组件分析

### 登录API

#### 接口定义

**HTTP方法**: POST  
**URL路径**: `/auth/login`  
**请求参数**:

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| phone | string | 是 | 用户手机号 |
| password | string | 是 | 用户密码 |

**响应格式**:

```json
{
  "code": 0,
  "message": "登录成功",
  "data": {
    "token": "string",
    "userInfo": {
      "id": "string",
      "phone": "string",
      "name": "string",
      "role": "string",
      "roleName": "string",
      "storeId": "string|null",
      "storeName": "string|null"
    },
    "permission": {
      "menuCodes": ["string"],
      "permissions": ["string"],
      "dataScope": "string"
    },
    "dataVersion": {
      "products": 0,
      "categories": 0,
      "stores": 0,
      "config": 0,
      "permission": 0
    }
  }
}
```

**错误码说明**:

| 错误码 | 描述 | 说明 |
|--------|------|------|
| 400 | 参数错误 | 手机号或密码为空，手机号格式不正确 |
| 401 | 认证失败 | 用户不存在、密码错误、账号已停用 |
| 500 | 服务器错误 | 系统内部错误 |

#### 认证流程

```mermaid
flowchart TD
Start([开始登录]) --> ValidateParam["验证请求参数"]
ValidateParam --> ParamValid{"参数有效?"}
ParamValid --> |否| Return400["返回400错误"]
ParamValid --> |是| QueryUser["查询用户信息"]
QueryUser --> UserExist{"用户存在?"}
UserExist --> |否| Return401A["返回401: 用户不存在"]
UserExist --> |是| VerifyPassword["验证密码"]
VerifyPassword --> PasswordValid{"密码正确?"}
PasswordValid --> |否| Return401B["返回401: 密码错误"]
PasswordValid --> |是| CheckStore["检查门店状态"]
CheckStore --> StoreValid{"门店有效?"}
StoreValid --> |否| Return401C["返回401: 门店已停用"]
StoreValid --> |是| GenerateToken["生成JWT令牌"]
GenerateToken --> UpdateUser["更新用户登录状态"]
UpdateUser --> GetPermission["获取权限配置"]
GetPermission --> GetDataVersion["获取数据版本"]
GetDataVersion --> ReturnSuccess["返回成功响应"]
Return400 --> End([结束])
Return401A --> End
Return401B --> End
Return401C --> End
ReturnSuccess --> End
```

**图表来源**
- [cloudfunctions/auth/login/index.js:71-188](file://cloudfunctions/auth/login/index.js#L71-L188)

**章节来源**
- [cloudfunctions/auth/login/index.js:12-20](file://cloudfunctions/auth/login/index.js#L12-L20)
- [cloudfunctions/auth/login/index.js:71-188](file://cloudfunctions/auth/login/index.js#L71-L188)

### 注册API

#### 接口定义

**HTTP方法**: POST  
**URL路径**: `/auth/register`  
**请求参数**:

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| name | string | 是 | 用户姓名 |
| phone | string | 是 | 用户手机号 |
| password | string | 是 | 用户密码 |
| confirmPassword | string | 是 | 确认密码 |
| store_id | string | 是 | 所属门店ID |

**响应格式**:

```json
{
  "code": 0,
  "message": "注册申请已提交，请等待超管审核",
  "data": {
    "userId": "string"
  }
}
```

**错误码说明**:

| 错误码 | 描述 | 说明 |
|--------|------|------|
| 400 | 参数错误 | 姓名格式、手机号格式、密码格式、确认密码不一致、门店选择错误 |
| 500 | 服务器错误 | 系统内部错误 |

#### 注册流程

```mermaid
sequenceDiagram
participant Client as 客户端
participant Register as 注册服务
participant Database as 数据库
participant Store as 门店服务
Client->>Register : 提交注册请求
Register->>Register : 验证请求参数
Register->>Database : 检查手机号唯一性
Database-->>Register : 返回检查结果
Register->>Store : 验证门店状态
Store-->>Register : 返回门店信息
Register->>Register : 加密密码
Register->>Database : 创建用户记录
Database-->>Register : 确认创建
Register-->>Client : 返回注册成功
```

**图表来源**
- [cloudfunctions/auth/register/index.js:79-142](file://cloudfunctions/auth/register/index.js#L79-L142)

**章节来源**
- [cloudfunctions/auth/register/index.js:11-21](file://cloudfunctions/auth/register/index.js#L11-L21)
- [cloudfunctions/auth/register/index.js:79-142](file://cloudfunctions/auth/register/index.js#L79-L142)

### 退出登录API

#### 接口定义

**HTTP方法**: POST  
**URL路径**: `/auth/logout`  
**请求参数**: 无

**响应格式**:

```json
{
  "code": 0,
  "message": "退出成功"
}
```

**错误码说明**:

| 错误码 | 描述 | 说明 |
|--------|------|------|
| 500 | 服务器错误 | 系统内部错误 |

#### 退出流程

```mermaid
flowchart TD
Start([开始退出]) --> GetContext["获取微信上下文"]
GetContext --> CheckUserId{"是否有userId?"}
CheckUserId --> |是| UpdateByUserId["按用户ID更新"]
CheckUserId --> |否| CheckOpenId{"是否有openid?"}
CheckOpenId --> |是| UpdateByOpenId["按OpenID更新"]
CheckOpenId --> |否| ReturnError["返回错误"]
UpdateByUserId --> ClearToken["清空登录令牌"]
UpdateByOpenId --> ClearToken
ClearToken --> ReturnSuccess["返回成功"]
ReturnError --> End([结束])
ReturnSuccess --> End
```

**图表来源**
- [cloudfunctions/auth/logout/index.js:22-59](file://cloudfunctions/auth/logout/index.js#L22-L59)

**章节来源**
- [cloudfunctions/auth/logout/index.js:1-60](file://cloudfunctions/auth/logout/index.js#L1-L60)

### 获取用户信息API

#### 接口定义

**HTTP方法**: GET  
**URL路径**: `/auth/getUserInfo`  
**请求参数**: 无

**响应格式**:

```json
{
  "code": 0,
  "data": {
    "id": "string",
    "phone": "string",
    "name": "string",
    "role": "string",
    "roleName": "string",
    "storeId": "string|null",
    "storeName": "string|null",
    "permission": {
      "menuCodes": ["string"],
      "permissions": ["string"],
      "dataScope": "string"
    },
    "dataVersion": {
      "products": 0,
      "categories": 0,
      "stores": 0,
      "config": 0,
      "permission": 0
    }
  }
}
```

**错误码说明**:

| 错误码 | 描述 | 说明 |
|--------|------|------|
| 401 | 认证失败 | 用户不存在或账号已停用 |
| 500 | 服务器错误 | 系统内部错误 |

**章节来源**
- [cloudfunctions/auth/getUserInfo/index.js:1-105](file://cloudfunctions/auth/getUserInfo/index.js#L1-L105)

### JWT Token管理

#### 令牌生成机制

系统使用JWT（JSON Web Token）进行身份认证，令牌包含以下信息：

- **用户ID** (`userId`): 唯一标识用户
- **角色** (`role`): 用户角色类型
- **门店ID** (`store_id`): 所属门店ID（可选）

#### 令牌验证流程

```mermaid
sequenceDiagram
participant Client as 客户端
participant AuthFunc as 认证函数
participant JWT as JWT验证
participant Database as 数据库
Client->>AuthFunc : 发送登录请求
AuthFunc->>JWT : 验证JWT令牌
JWT->>Database : 查询用户信息
Database-->>JWT : 返回用户数据
JWT-->>AuthFunc : 验证通过
AuthFunc-->>Client : 返回用户信息
Note over Client,Database : 令牌验证完成
```

**图表来源**
- [cloudfunctions/auth/login/index.js:117-125](file://cloudfunctions/auth/login/index.js#L117-L125)

#### 令牌有效期管理

- **默认有效期**: 7天
- **自动过期**: 30天（客户端本地存储）
- **强制退出**: 基于数据库触发器的实时退出机制

**章节来源**
- [cloudfunctions/auth/login/index.js:34-35](file://cloudfunctions/auth/login/index.js#L34-L35)
- [app.js:86-96](file://app.js#L86-L96)

### 权限验证流程

#### 角色权限体系

系统支持6种角色，每种角色具有不同的权限配置：

| 角色 | 角色编码 | 描述 | 数据权限范围 |
|------|----------|------|-------------|
| 超级管理员 | SUPER_ADMIN | 系统管理员 | ALL |
| 门店店员 | SHOP_ASSISTANT | 门店普通员工 | SELF |
| 门店店长 | SHOP_MANAGER | 门店负责人 | STORE |
| 审核岗 | AUDITOR | 审核人员 | ALL |
| 采购岗 | PURCHASER | 采购人员 | ALL |
| 老板 | BOSS | 企业老板 | ALL |

#### 权限检查机制

```mermaid
flowchart TD
Start([权限检查]) --> CheckSuperAdmin{"是否超级管理员?"}
CheckSuperAdmin --> |是| AllowAll["允许所有操作"]
CheckSuperAdmin --> |否| GetPermissions["获取用户权限"]
GetPermissions --> CheckMenu{"检查菜单权限"}
CheckMenu --> MenuAllowed{"菜单可用?"}
MenuAllowed --> |是| CheckFunction{"检查功能权限"}
MenuAllowed --> |否| DenyAccess["拒绝访问"]
CheckFunction --> FunctionAllowed{"功能可用?"}
FunctionAllowed --> |是| CheckDataScope{"检查数据权限"}
FunctionAllowed --> |否| DenyAccess
CheckDataScope --> DataAllowed{"数据访问允许?"}
DataAllowed --> |是| AllowAccess["允许访问"]
DataAllowed --> |否| DenyAccess
AllowAll --> End([结束])
AllowAccess --> End
DenyAccess --> End
```

**图表来源**
- [app.js:496-524](file://app.js#L496-L524)
- [database/collections/role_permission.js:92-129](file://database/collections/role_permission.js#L92-L129)

**章节来源**
- [database/collections/role_permission.js:1-147](file://database/collections/role_permission.js#L1-L147)
- [app.js:496-524](file://app.js#L496-L524)

### 强制退出机制

#### 触发器工作原理

系统通过数据库触发器实现自动化的强制退出机制：

```mermaid
flowchart TD
DataChange[数据变更] --> Trigger[触发器执行]
Trigger --> UpdateVersion["更新数据版本"]
UpdateVersion --> CheckScope{"检查影响范围"}
CheckScope --> |ALL_USERS| UpdateAllUsers["更新所有用户"]
CheckScope --> |STORE_SPECIFIC| UpdateStoreUsers["更新指定门店用户"]
UpdateAllUsers --> LogExit["记录退出日志"]
UpdateStoreUsers --> LogExit
LogExit --> NotifyClient["通知客户端"]
NotifyClient --> End([结束])
```

**图表来源**
- [database/triggers/force_logout_trigger.js:53-95](file://database/triggers/force_logout_trigger.js#L53-L95)

#### 触发条件

强制退出会在以下基础数据变更时触发：

- 商品数据变更
- 门店数据变更  
- 商品类别变更
- 角色权限配置变更
- 系统配置变更

**章节来源**
- [database/triggers/force_logout_trigger.js:1-288](file://database/triggers/force_logout_trigger.js#L1-L288)

## 依赖关系分析

### 组件依赖关系

```mermaid
graph TB
subgraph "认证云函数"
LoginFunc[auth/login]
RegisterFunc[auth/register]
LogoutFunc[auth/logout]
GetUserInfoFunc[auth/getUserInfo]
end
subgraph "数据库集合"
UserCollection[user]
RolePermissionCollection[role_permission]
DataVersionCollection[data_version]
ForceLogoutLog[force_logout_log]
end
subgraph "应用层"
CloudCall[cloudcall.js]
AppGlobal[app.js]
LoginPage[login page]
RegisterPage[register page]
end
LoginPage --> CloudCall
RegisterPage --> CloudCall
CloudCall --> LoginFunc
CloudCall --> RegisterFunc
CloudCall --> LogoutFunc
CloudCall --> GetUserInfoFunc
LoginFunc --> UserCollection
LoginFunc --> RolePermissionCollection
LoginFunc --> DataVersionCollection
RegisterFunc --> UserCollection
RegisterFunc --> DataVersionCollection
LogoutFunc --> UserCollection
GetUserInfoFunc --> UserCollection
GetUserInfoFunc --> RolePermissionCollection
UserCollection --> RolePermissionCollection
UserCollection --> DataVersionCollection
RolePermissionCollection --> DataVersionCollection
LoginFunc -.-> ForceLogoutLog
RegisterFunc -.-> ForceLogoutLog
LogoutFunc -.-> ForceLogoutLog
GetUserInfoFunc -.-> ForceLogoutLog
```

**图表来源**
- [cloudfunctions/auth/login/index.js:31-35](file://cloudfunctions/auth/login/index.js#L31-L35)
- [cloudfunctions/auth/register/index.js:31-32](file://cloudfunctions/auth/register/index.js#L31-L32)
- [cloudfunctions/auth/logout/index.js:17-18](file://cloudfunctions/auth/logout/index.js#L17-L18)
- [cloudfunctions/auth/getUserInfo/index.js:18-19](file://cloudfunctions/auth/getUserInfo/index.js#L18-L19)

### 数据模型关系

```mermaid
erDiagram
USER {
string phone PK
string password
string name
enum role
ObjectId store_id
enum status
string login_token
date login_token_expire
date created_at
date updated_at
}
ROLE_PERMISSION {
string role PK
string role_name
array menu_codes
array permissions
enum data_scope
date updated_at
}
DATA_VERSION {
string version_type PK
number version
date updated_at
}
FORCE_LOGOUT_LOG {
ObjectId _id PK
enum scope
array store_ids
string reason
number affected_count
date created_at
}
USER }|--|| ROLE_PERMISSION : "has"
USER }|--|| DATA_VERSION : "uses"
USER ||--o{ FORCE_LOGOUT_LOG : "triggers"
```

**图表来源**
- [database/collections/user.js:22-148](file://database/collections/user.js#L22-L148)
- [database/collections/role_permission.js:15-72](file://database/collections/role_permission.js#L15-L72)
- [database/triggers/force_logout_trigger.js:82-90](file://database/triggers/force_logout_trigger.js#L82-L90)

**章节来源**
- [database/collections/user.js:1-179](file://database/collections/user.js#L1-L179)
- [database/collections/role_permission.js:1-147](file://database/collections/role_permission.js#L1-L147)

## 性能考虑

### 认证性能优化

1. **数据库索引优化**
   - 用户手机号建立唯一索引，提高查询效率
   - 角色和状态组合索引，支持快速筛选
   - 门店ID和状态组合索引，支持门店级查询

2. **缓存策略**
   - 客户端本地存储用户信息和权限配置
   - 基础数据版本控制，减少不必要的数据同步
   - 图片资源本地缓存，提升用户体验

3. **并发处理**
   - 使用异步操作处理数据库查询
   - JWT令牌验证采用轻量级算法
   - 错误处理采用非阻塞方式

### 安全考虑

1. **密码安全**
   - 使用bcrypt进行密码哈希存储
   - 支持密码强度验证
   - 定期更新密码策略

2. **令牌安全**
   - JWT令牌设置合理有效期
   - 支持强制退出机制
   - 令牌刷新策略

3. **权限控制**
   - 基于角色的权限验证
   - 数据访问范围限制
   - 操作日志记录

## 故障排除指南

### 常见认证错误

#### 登录失败问题

**问题**: 用户无法登录，提示"用户不存在或账号已停用"

**可能原因**:
1. 用户手机号错误或不存在
2. 用户状态不是"APPROVED"
3. 门店状态异常

**解决方案**:
1. 检查用户手机号是否正确
2. 确认用户状态为"APPROVED"
3. 验证所属门店状态为"ENABLED"

#### 密码错误问题

**问题**: 用户登录时提示"密码错误"

**可能原因**:
1. 密码输入错误
2. 密码被修改过
3. 数据库连接问题

**解决方案**:
1. 确认密码输入正确
2. 检查用户是否存在
3. 验证数据库连接状态

#### 令牌过期问题

**问题**: 用户登录后很快被要求重新登录

**可能原因**:
1. 令牌有效期过短
2. 客户端本地存储过期
3. 强制退出机制触发

**解决方案**:
1. 检查令牌有效期设置
2. 清理客户端本地存储
3. 验证强制退出触发器

#### 权限不足问题

**问题**: 用户登录后无法访问某些功能

**可能原因**:
1. 角色权限配置错误
2. 数据权限范围限制
3. 菜单权限未配置

**解决方案**:
1. 检查用户角色权限配置
2. 验证数据权限范围设置
3. 确认菜单权限配置

### 调试工具和方法

#### 日志查看

1. **云函数日志**
   ```bash
   # 查看登录云函数日志
   wx cloud logs auth-login
   
   # 查看注册云函数日志
   wx cloud logs auth-register
   
   # 查看退出登录云函数日志
   wx cloud logs auth-logout
   
   # 查看获取用户信息云函数日志
   wx cloud logs auth-getUserInfo
   ```

2. **数据库日志**
   - 查看用户操作日志
   - 监控权限变更记录
   - 追踪强制退出事件

#### 前端调试

1. **浏览器开发者工具**
   - Network面板查看API请求
   - Console面板查看错误信息
   - Application面板查看本地存储

2. **小程序调试工具**
   - 调试器查看云函数调用
   - 真机调试查看实际效果

**章节来源**
- [libs/cloudcall.js:42-56](file://libs/cloudcall.js#L42-L56)
- [app.js:133-180](file://app.js#L133-L180)

## 结论

认证API模块提供了一个完整、安全、可扩展的身份认证解决方案。系统的主要优势包括：

1. **完整的认证流程**：支持用户注册、登录、退出和信息获取
2. **灵活的权限控制**：基于角色的细粒度权限管理
3. **实时的数据同步**：通过触发器实现数据变更时的强制退出
4. **良好的用户体验**：简洁的API设计和错误处理
5. **安全可靠**：采用JWT令牌和多重验证机制

该模块为小程序应用提供了坚实的基础认证能力，可以根据具体需求进行扩展和定制。建议在生产环境中进一步完善安全配置，如使用环境变量管理JWT密钥、实现更严格的密码策略等。