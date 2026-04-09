# 门店更新API

<cite>
**本文档引用的文件**
- [cloudfunctions/store/updateStore/index.js](file://cloudfunctions/store/updateStore/index.js)
- [database/collections/store.js](file://database/collections/store.js)
- [database/collections/user.js](file://database/collections/user.js)
- [database/triggers/force_logout_trigger.js](file://database/triggers/force_logout_trigger.js)
- [database/collections/data_version.js](file://database/collections/data_version.js)
- [pages/admin/store-management.js](file://pages/admin/store-management.js)
- [libs/cloudcall.js](file://libs/cloudcall.js)
- [cloudfunctions/store/getStoreList/index.js](file://cloudfunctions/store/getStoreList/index.js)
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
10. [附录](#附录)

## 简介

门店更新API是基于微信云开发构建的企业级门店管理系统中的核心功能模块。该API允许超级管理员对门店信息进行动态更新，包括门店名称、地址、负责人信息以及状态变更等操作。系统采用强制退出机制确保数据一致性，当门店信息发生变更时，会自动清除相关用户的登录状态，要求用户重新登录以获取最新的门店信息。

该API设计遵循RESTful风格，提供标准化的请求响应格式，并实现了完善的权限控制和数据验证机制。通过与用户管理系统的深度集成，确保了企业内部数据的安全性和一致性。

## 项目结构

系统采用分层架构设计，主要由以下层次组成：

```mermaid
graph TB
subgraph "前端层"
Admin[管理后台页面]
CloudCall[云函数调用封装]
end
subgraph "服务层"
StoreUpdate[门店更新云函数]
GetStoreList[门店列表云函数]
end
subgraph "数据层"
StoreCollection[门店集合]
UserCollection[用户集合]
DataVersion[数据版本集合]
OperationLog[操作日志集合]
end
subgraph "触发器层"
ForceLogoutTrigger[强制退出触发器]
end
Admin --> CloudCall
CloudCall --> StoreUpdate
CloudCall --> GetStoreList
StoreUpdate --> StoreCollection
StoreUpdate --> UserCollection
StoreUpdate --> DataVersion
StoreUpdate --> OperationLog
StoreCollection --> ForceLogoutTrigger
UserCollection --> ForceLogoutTrigger
```

**图表来源**
- [cloudfunctions/store/updateStore/index.js:1-124](file://cloudfunctions/store/updateStore/index.js#L1-L124)
- [database/collections/store.js:1-105](file://database/collections/store.js#L1-L105)
- [database/collections/user.js:1-179](file://database/collections/user.js#L1-L179)

**章节来源**
- [cloudfunctions/store/updateStore/index.js:1-124](file://cloudfunctions/store/updateStore/index.js#L1-L124)
- [database/collections/store.js:1-105](file://database/collections/store.js#L1-L105)

## 核心组件

### 门店更新云函数

门店更新云函数是整个API的核心实现，负责处理所有门店信息的更新请求。该函数实现了完整的业务逻辑，包括参数验证、数据更新、权限控制和强制退出机制。

### 数据模型定义

系统使用严格的Schema定义来确保数据的一致性和完整性：

- **门店集合**：存储门店基本信息，包括编号、名称、地址、状态等字段
- **用户集合**：管理用户信息，包含登录状态、角色权限等
- **数据版本集合**：跟踪各模块数据版本，支持强制退出机制
- **操作日志集合**：记录所有重要的操作行为

### 强制退出机制

系统实现了智能的强制退出机制，当门店信息发生变化时，会自动清除相关用户的登录状态：

- **范围控制**：仅影响特定门店的用户或所有已批准用户
- **状态同步**：通过更新login_token字段使用户强制下线
- **日志记录**：详细记录强制退出的原因和影响范围

**章节来源**
- [database/collections/store.js:1-105](file://database/collections/store.js#L1-L105)
- [database/collections/user.js:1-179](file://database/collections/user.js#L1-L179)
- [database/triggers/force_logout_trigger.js:1-288](file://database/triggers/force_logout_trigger.js#L1-L288)

## 架构概览

系统采用微服务架构，通过云函数实现功能模块化：

```mermaid
sequenceDiagram
participant Admin as 管理员界面
participant CloudCall as 云函数调用封装
participant UpdateStore as 门店更新云函数
participant Database as 数据库
participant Trigger as 强制退出触发器
participant Users as 用户集合
Admin->>CloudCall : 调用updateStore云函数
CloudCall->>UpdateStore : 传递更新参数
UpdateStore->>Database : 验证门店存在性
UpdateStore->>Database : 构建更新数据
UpdateStore->>Database : 执行门店信息更新
UpdateStore->>Database : 更新数据版本号
UpdateStore->>Trigger : 触发强制退出
Trigger->>Users : 清除受影响用户登录状态
UpdateStore->>Database : 记录操作日志
UpdateStore-->>CloudCall : 返回更新结果
CloudCall-->>Admin : 显示操作结果
```

**图表来源**
- [cloudfunctions/store/updateStore/index.js:22-123](file://cloudfunctions/store/updateStore/index.js#L22-L123)
- [database/triggers/force_logout_trigger.js:166-197](file://database/triggers/force_logout_trigger.js#L166-L197)

## 详细组件分析

### 门店更新云函数实现

#### 核心功能流程

```mermaid
flowchart TD
Start([开始更新]) --> ValidateID[验证门店ID]
ValidateID --> CheckExist{门店是否存在?}
CheckExist --> |否| ReturnNotFound[返回404错误]
CheckExist --> |是| BuildUpdateData[构建更新数据]
BuildUpdateData --> ValidateFields[验证字段长度]
ValidateFields --> UpdateStore[更新门店信息]
UpdateStore --> UpdateVersion[更新数据版本]
UpdateVersion --> TriggerForceLogout[触发强制退出]
TriggerForceLogout --> LogOperation[记录操作日志]
LogOperation --> Success[返回成功结果]
ReturnNotFound --> End([结束])
Success --> End
```

**图表来源**
- [cloudfunctions/store/updateStore/index.js:25-117](file://cloudfunctions/store/updateStore/index.js#L25-L117)

#### 支持的更新字段

| 字段名 | 类型 | 长度限制 | 必填 | 描述 |
|--------|------|----------|------|------|
| id | String | - | 是 | 门店唯一标识符 |
| name | String | 2-100字符 | 否 | 门店名称 |
| address | String | 2-255字符 | 否 | 门店详细地址 |
| managerName | String | 最大50字符 | 否 | 负责人姓名（可选更新） |
| phone | String | 最大20字符 | 否 | 联系电话（可选更新） |
| status | Enum | - | 否 | 门店状态（ENABLED/DISABLED） |

#### 权限控制机制

系统采用基于角色的访问控制（RBAC）：

- **写入权限**：仅超级管理员可执行门店更新操作
- **读取权限**：认证用户可查看门店信息
- **数据隔离**：不同角色只能访问授权范围内的数据

**章节来源**
- [cloudfunctions/store/updateStore/index.js:22-123](file://cloudfunctions/store/updateStore/index.js#L22-L123)
- [database/collections/store.js:92-95](file://database/collections/store.js#L92-L95)

### 强制退出机制详解

#### 触发条件

当门店信息发生变更时，系统会自动触发强制退出机制：

1. **数据版本更新**：门店数据版本号递增
2. **用户状态清理**：清除受影响用户的login_token
3. **范围控制**：仅影响特定门店的已批准用户

#### 影响范围

```mermaid
graph LR
subgraph "影响范围"
AllUsers[所有已批准用户]
SpecificStore[特定门店用户]
end
subgraph "触发条件"
StoreUpdate[门店信息更新]
DataVersionChange[数据版本变化]
end
StoreUpdate --> DataVersionChange
DataVersionChange --> AllUsers
DataVersionChange --> SpecificStore
```

**图表来源**
- [database/triggers/force_logout_trigger.js:53-95](file://database/triggers/force_logout_trigger.js#L53-L95)

**章节来源**
- [database/triggers/force_logout_trigger.js:1-288](file://database/triggers/force_logout_trigger.js#L1-L288)

### 前端集成实现

#### 管理后台页面

管理后台提供了直观的门店管理界面，支持批量操作和实时状态更新：

- **列表展示**：显示所有门店的基本信息和状态
- **状态切换**：一键启用或禁用门店
- **实时刷新**：操作完成后自动刷新数据列表

#### 云函数调用封装

统一的云函数调用封装提供了以下功能：

- **错误处理**：自动处理业务错误和网络异常
- **加载提示**：提供用户友好的加载状态反馈
- **登录态检查**：集成登录状态管理和自动登出机制

**章节来源**
- [pages/admin/store-management.js:1-130](file://pages/admin/store-management.js#L1-L130)
- [libs/cloudcall.js:1-147](file://libs/cloudcall.js#L1-L147)

## 依赖关系分析

### 数据库依赖关系

```mermaid
erDiagram
STORE {
string _id PK
string store_no UK
string name
string address
string manager_name
string phone
enum status
date created_at
date updated_at
}
USER {
string _id PK
string phone UK
string name
enum role
object_id store_id FK
enum status
string login_token
date created_at
date updated_at
}
DATA_VERSION {
string _id PK
string version_type UK
number version
date updated_at
boolean force_logout_enabled
enum force_logout_scope
}
OPERATION_LOG {
string _id PK
enum module
enum action
string target_type
string target_id
string target_desc
string after_value
date created_at
}
STORE ||--o{ USER : "has_many"
DATA_VERSION ||--|| STORE : "tracks"
```

**图表来源**
- [database/collections/store.js:19-84](file://database/collections/store.js#L19-L84)
- [database/collections/user.js:22-133](file://database/collections/user.js#L22-L133)
- [database/collections/data_version.js:14-68](file://database/collections/data_version.js#L14-L68)

### 云函数依赖关系

```mermaid
graph TB
subgraph "门店管理云函数"
UpdateStore[updateStore]
GetStoreList[getStoreList]
end
subgraph "数据库操作"
StoreCollection[store集合]
UserCollection[user集合]
DataVersion[数据版本]
OperationLog[操作日志]
end
subgraph "触发器"
ForceLogoutTrigger[强制退出触发器]
end
UpdateStore --> StoreCollection
UpdateStore --> UserCollection
UpdateStore --> DataVersion
UpdateStore --> OperationLog
StoreCollection --> ForceLogoutTrigger
UserCollection --> ForceLogoutTrigger
GetStoreList --> StoreCollection
```

**图表来源**
- [cloudfunctions/store/updateStore/index.js:17-86](file://cloudfunctions/store/updateStore/index.js#L17-L86)
- [cloudfunctions/store/getStoreList/index.js:13-47](file://cloudfunctions/store/getStoreList/index.js#L13-L47)

**章节来源**
- [cloudfunctions/store/updateStore/index.js:1-124](file://cloudfunctions/store/updateStore/index.js#L1-L124)
- [cloudfunctions/store/getStoreList/index.js:1-64](file://cloudfunctions/store/getStoreList/index.js#L1-L64)

## 性能考虑

### 查询优化

系统通过合理的索引设计和查询策略来优化性能：

- **复合索引**：在(status, name)上建立联合索引，支持快速筛选和排序
- **唯一索引**：在store_no上建立唯一索引，确保数据完整性
- **分页查询**：支持大数据量的分页处理，避免一次性加载过多数据

### 缓存策略

- **数据版本控制**：通过data_version集合跟踪数据变化，支持客户端缓存失效
- **操作日志**：记录重要操作，便于审计和性能分析

### 并发控制

- **事务处理**：关键操作采用事务保证数据一致性
- **锁机制**：在高并发场景下避免数据竞争

## 故障排除指南

### 常见错误及解决方案

| 错误类型 | 错误代码 | 可能原因 | 解决方案 |
|----------|----------|----------|----------|
| 参数验证错误 | 400 | 必填字段缺失或格式不正确 | 检查请求参数格式和长度限制 |
| 门店不存在 | 404 | 门店ID无效或已被删除 | 确认门店ID正确性 |
| 权限不足 | 403 | 用户角色无权执行操作 | 确保用户具有超级管理员权限 |
| 服务器错误 | 500 | 数据库连接或处理异常 | 检查云函数日志和数据库状态 |

### 调试建议

1. **启用详细日志**：在开发环境中开启详细的错误日志
2. **参数验证**：在调用API前进行参数预验证
3. **状态监控**：定期检查数据库连接和云函数运行状态
4. **性能监控**：关注查询性能和响应时间指标

### 强制退出问题排查

- **检查数据版本**：确认data_version集合中的版本号是否正确递增
- **验证用户状态**：确认受影响用户的login_token是否被正确清空
- **查看触发器日志**：检查强制退出触发器的执行情况

**章节来源**
- [cloudfunctions/store/updateStore/index.js:119-122](file://cloudfunctions/store/updateStore/index.js#L119-L122)
- [database/triggers/force_logout_trigger.js:53-95](file://database/triggers/force_logout_trigger.js#L53-L95)

## 结论

门店更新API作为企业级门店管理系统的核心功能，实现了以下关键特性：

1. **完整的业务覆盖**：支持门店信息的全字段更新和状态管理
2. **严格的数据控制**：通过Schema定义和权限控制确保数据安全
3. **智能的强制退出机制**：确保数据变更后的状态一致性
4. **良好的用户体验**：提供直观的操作界面和及时的反馈机制

该API的设计充分考虑了企业级应用的需求，包括安全性、可扩展性、可维护性等方面，为企业数字化转型提供了可靠的技术支撑。

## 附录

### API使用示例

#### 成功更新示例

请求参数：
```json
{
  "id": "store_001",
  "name": "新门店名称",
  "address": "北京市朝阳区新地址",
  "managerName": "张三",
  "phone": "13800001111",
  "status": "ENABLED"
}
```

响应结果：
```json
{
  "code": 0,
  "message": "门店更新成功"
}
```

#### 失败处理示例

错误响应：
```json
{
  "code": 400,
  "message": "门店名称长度为2-100个字符"
}
```

### 开发最佳实践

1. **参数验证**：在前端和后端都进行参数验证
2. **错误处理**：统一错误处理机制，提供清晰的错误信息
3. **日志记录**：详细记录操作日志，便于问题追踪
4. **性能优化**：合理使用索引和分页，避免性能瓶颈
5. **安全考虑**：定期审查权限设置，确保最小权限原则