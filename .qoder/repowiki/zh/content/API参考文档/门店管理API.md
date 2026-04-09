# 门店管理API

<cite>
**本文档引用的文件**
- [cloudfunctions/store/createStore/index.js](file://cloudfunctions/store/createStore/index.js)
- [cloudfunctions/store/updateStore/index.js](file://cloudfunctions/store/updateStore/index.js)
- [cloudfunctions/store/getStoreList/index.js](file://cloudfunctions/store/getStoreList/index.js)
- [cloudfunctions/store/initHeadquarters/index.js](file://cloudfunctions/store/initHeadquarters/index.js)
- [database/collections/store.js](file://database/collections/store.js)
- [database/collections/user.js](file://database/collections/user.js)
- [database/collections/role_permission.js](file://database/collections/role_permission.js)
- [database/collections/data_version.js](file://database/collections/data_version.js)
- [database/init/database_init.js](file://database/init/database_init.js)
- [cloudfunctions/auth/getUserInfo/index.js](file://cloudfunctions/auth/getUserInfo/index.js)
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

门店管理API模块是基于微信云开发构建的企业级门店管理系统的核心组件。该模块提供了完整的门店生命周期管理功能，包括门店创建、更新、列表查询、总部初始化等核心业务接口。

系统采用分层架构设计，通过云函数提供RESTful风格的API接口，结合数据库Schema定义实现强类型的数据模型约束。模块支持多角色权限控制、数据范围限制、强制退出机制等企业级特性，确保数据一致性和安全性。

## 项目结构

门店管理API模块在项目中的组织结构如下：

```mermaid
graph TB
subgraph "云函数层"
CF_CREATE[createStore<br/>创建门店]
CF_UPDATE[updateStore<br/>更新门店]
CF_LIST[getStoreList<br/>获取门店列表]
CF_INIT[initHeadquarters<br/>初始化总部]
end
subgraph "数据库层"
DB_STORE[store<br/>门店集合]
DB_USER[user<br/>用户集合]
DB_ROLE[role_permission<br/>角色权限]
DB_VERSION[data_version<br/>数据版本]
end
subgraph "权限控制"
AUTH_GET[getUserInfo<br/>获取用户信息]
SCHEMA_STORE[store.js<br/>Schema定义]
SCHEMA_USER[user.js<br/>Schema定义]
end
CF_CREATE --> DB_STORE
CF_UPDATE --> DB_STORE
CF_LIST --> DB_STORE
CF_INIT --> DB_STORE
AUTH_GET --> DB_USER
AUTH_GET --> DB_ROLE
AUTH_GET --> DB_VERSION
SCHEMA_STORE --> DB_STORE
SCHEMA_USER --> DB_USER
```

**图表来源**
- [cloudfunctions/store/createStore/index.js:1-124](file://cloudfunctions/store/createStore/index.js#L1-L124)
- [cloudfunctions/store/updateStore/index.js:1-124](file://cloudfunctions/store/updateStore/index.js#L1-L124)
- [cloudfunctions/store/getStoreList/index.js:1-64](file://cloudfunctions/store/getStoreList/index.js#L1-L64)
- [cloudfunctions/store/initHeadquarters/index.js:1-54](file://cloudfunctions/store/initHeadquarters/index.js#L1-L54)

**章节来源**
- [cloudfunctions/store/createStore/index.js:1-124](file://cloudfunctions/store/createStore/index.js#L1-L124)
- [cloudfunctions/store/updateStore/index.js:1-124](file://cloudfunctions/store/updateStore/index.js#L1-L124)
- [cloudfunctions/store/getStoreList/index.js:1-64](file://cloudfunctions/store/getStoreList/index.js#L1-L64)
- [cloudfunctions/store/initHeadquarters/index.js:1-54](file://cloudfunctions/store/initHeadquarters/index.js#L1-L54)

## 核心组件

### 门店集合Schema定义

门店集合采用严格的Schema定义，确保数据完整性和一致性：

| 字段名 | 类型 | 必填 | 唯一 | 描述 |
|--------|------|------|------|------|
| store_no | string | 是 | 是 | 门店编号，格式：STORE_YYYYMMDD_XXX |
| name | string | 是 | 否 | 门店名称，2-100字符 |
| address | string | 是 | 否 | 门店地址，2-255字符 |
| manager_name | string | 否 | 否 | 负责人姓名，最大50字符 |
| phone | string | 否 | 否 | 联系电话，最大20字符 |
| status | enum | 否 | 否 | 门店状态：ENABLED/DISABLED |
| created_at | Date | 否 | 否 | 创建时间 |
| updated_at | Date | 否 | 否 | 更新时间 |

### 权限控制机制

系统实现了多层次的权限控制体系：

```mermaid
flowchart TD
USER[用户请求] --> AUTH[身份验证]
AUTH --> ROLE_CHECK{角色检查}
ROLE_CHECK --> |超级管理员| SUPER_ADMIN[完全访问权限]
ROLE_CHECK --> |门店店长| STORE_MANAGER[本门店数据权限]
ROLE_CHECK --> |其他角色| OTHER_ROLES[受限访问权限]
SUPER_ADMIN --> STORE_WRITE[写入权限]
STORE_MANAGER --> STORE_READ[读取权限]
STORE_MANAGER --> STORE_UPDATE[更新权限]
OTHER_ROLES --> LIMITED_ACCESS[有限访问]
STORE_WRITE --> DATA_SCOPE{数据范围检查}
STORE_READ --> DATA_SCOPE
STORE_UPDATE --> DATA_SCOPE
DATA_SCOPE --> |SELF| SELF_DATA[仅本人数据]
DATA_SCOPE --> |STORE| STORE_DATA[本门店数据]
DATA_SCOPE --> |ALL| ALL_DATA[所有数据]
```

**图表来源**
- [database/collections/role_permission.js:84-129](file://database/collections/role_permission.js#L84-L129)
- [database/collections/store.js:92-95](file://database/collections/store.js#L92-L95)

**章节来源**
- [database/collections/store.js:1-105](file://database/collections/store.js#L1-L105)
- [database/collections/role_permission.js:1-147](file://database/collections/role_permission.js#L1-L147)

## 架构概览

系统采用云函数+数据库的无服务器架构，通过微信云开发平台提供高可用的服务能力：

```mermaid
sequenceDiagram
participant Client as 客户端
participant CloudFunc as 云函数
participant Database as 云数据库
participant Auth as 权限系统
Client->>CloudFunc : 调用门店管理API
CloudFunc->>Auth : 验证用户身份和权限
Auth-->>CloudFunc : 返回权限信息
CloudFunc->>Database : 执行数据库操作
Database-->>CloudFunc : 返回操作结果
CloudFunc->>Database : 更新数据版本
Database-->>CloudFunc : 确认版本更新
CloudFunc-->>Client : 返回API响应
```

**图表来源**
- [cloudfunctions/store/createStore/index.js:33-123](file://cloudfunctions/store/createStore/index.js#L33-L123)
- [cloudfunctions/auth/getUserInfo/index.js:23-104](file://cloudfunctions/auth/getUserInfo/index.js#L23-L104)

## 详细组件分析

### 门店创建接口

#### 接口定义

**HTTP方法**: POST  
**路径**: `/store/create`  
**权限**: 超级管理员

**请求参数**:

| 参数名 | 类型 | 必填 | 长度限制 | 描述 |
|--------|------|------|----------|------|
| name | string | 是 | 2-100字符 | 门店名称 |
| address | string | 是 | 2-255字符 | 门店地址 |
| managerName | string | 否 | 最大50字符 | 负责人姓名 |
| phone | string | 否 | 最大20字符 | 联系电话 |

**业务规则**:
1. 自动生成唯一门店编号（STORE_YYYYMMDD_XXX格式）
2. 门店状态默认为ENABLED（启用）
3. 支持可选的负责人和联系方式
4. 创建成功后触发数据版本更新

**响应格式**:
```json
{
  "code": 0,
  "message": "门店创建成功",
  "data": {
    "storeId": "ObjectId",
    "storeNo": "STORE_YYYYMMDD_XXX"
  }
}
```

#### 并发控制机制

```mermaid
flowchart TD
START[开始创建] --> VALIDATE[参数验证]
VALIDATE --> GENERATE_NO[生成门店编号]
GENERATE_NO --> CHECK_DUPLICATE{检查重复}
CHECK_DUPLICATE --> |存在重复| REGEN_NO[重新生成编号]
CHECK_DUPLICATE --> |无重复| CREATE_STORE[创建门店记录]
REGEN_NO --> CHECK_DUPLICATE
CREATE_STORE --> UPDATE_VERSION[更新数据版本]
UPDATE_VERSION --> FORCE_LOGOUT[触发强制退出]
FORCE_LOGOUT --> LOG_OPERATION[记录操作日志]
LOG_OPERATION --> END[返回成功响应]
```

**图表来源**
- [cloudfunctions/store/createStore/index.js:33-123](file://cloudfunctions/store/createStore/index.js#L33-L123)

**章节来源**
- [cloudfunctions/store/createStore/index.js:1-124](file://cloudfunctions/store/createStore/index.js#L1-L124)

### 门店更新接口

#### 接口定义

**HTTP方法**: PUT  
**路径**: `/store/update`  
**权限**: 超级管理员

**请求参数**:

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| id | ObjectId | 是 | 门店ID |
| name | string | 否 | 门店名称（2-100字符） |
| address | string | 否 | 门店地址（2-255字符） |
| managerName | string | 否 | 负责人姓名 |
| phone | string | 否 | 联系电话 |
| status | enum | 否 | 门店状态：ENABLED/DISABLED |

**业务规则**:
1. 仅允许更新存在的门店记录
2. 支持部分字段更新
3. 状态字段仅接受指定枚举值
4. 更新操作会触发强制退出机制

**响应格式**:
```json
{
  "code": 0,
  "message": "门店更新成功"
}
```

#### 数据一致性保证

```mermaid
sequenceDiagram
participant API as API调用
participant DB as 数据库
participant VERSION as 数据版本
participant USERS as 用户系统
API->>DB : 查询门店是否存在
DB-->>API : 返回门店信息
API->>DB : 更新门店字段
DB-->>API : 确认更新成功
API->>VERSION : 版本号+1
VERSION-->>API : 确认版本更新
API->>USERS : 强制退出受影响用户
USERS-->>API : 确认强制退出
API-->>API : 记录操作日志
API-->>CLIENT : 返回更新结果
```

**图表来源**
- [cloudfunctions/store/updateStore/index.js:22-123](file://cloudfunctions/store/updateStore/index.js#L22-L123)

**章节来源**
- [cloudfunctions/store/updateStore/index.js:1-124](file://cloudfunctions/store/updateStore/index.js#L1-L124)

### 门店列表查询接口

#### 接口定义

**HTTP方法**: GET  
**路径**: `/store/list`  
**权限**: 需要登录用户

**查询参数**:

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| page | number | 否 | 页码，默认1 |
| pageSize | number | 否 | 每页条数，默认50 |
| status | enum | 否 | 门店状态过滤 |
| keyword | string | 否 | 关键词搜索（名称或编号） |

**响应格式**:
```json
{
  "code": 0,
  "data": {
    "list": [...],
    "total": 0,
    "page": 1,
    "pageSize": 50
  }
}
```

**业务规则**:
1. 支持按状态和关键词进行过滤
2. 使用分页机制处理大量数据
3. 按创建时间倒序排列
4. 提供总数统计

**章节来源**
- [cloudfunctions/store/getStoreList/index.js:1-64](file://cloudfunctions/store/getStoreList/index.js#L1-L64)

### 总部初始化接口

#### 接口定义

**HTTP方法**: POST  
**路径**: `/store/init-headquarters`  
**权限**: 超级管理员

**请求参数**: 无

**业务规则**:
1. 检查总部是否已存在
2. 如不存在则创建默认总部记录
3. 使用固定编号STORE_20260401_001
4. 设置默认地址和启用状态

**响应格式**:
```json
{
  "code": 0,
  "message": "总部创建成功",
  "data": {
    "_id": "ObjectId"
  }
}
```

**章节来源**
- [cloudfunctions/store/initHeadquarters/index.js:1-54](file://cloudfunctions/store/initHeadquarters/index.js#L1-L54)

## 依赖关系分析

系统各组件之间的依赖关系如下：

```mermaid
graph TB
subgraph "API层"
CREATE_API[createStore]
UPDATE_API[updateStore]
LIST_API[getStoreList]
INIT_API[initHeadquarters]
end
subgraph "权限层"
USER_INFO[getUserInfo]
ROLE_SCHEMA[role_permission]
USER_SCHEMA[user]
end
subgraph "数据层"
STORE_SCHEMA[store]
DATA_VERSION[data_version]
SYS_CONFIG[system_config]
end
CREATE_API --> STORE_SCHEMA
UPDATE_API --> STORE_SCHEMA
LIST_API --> STORE_SCHEMA
INIT_API --> STORE_SCHEMA
USER_INFO --> ROLE_SCHEMA
USER_INFO --> USER_SCHEMA
USER_INFO --> DATA_VERSION
CREATE_API --> DATA_VERSION
UPDATE_API --> DATA_VERSION
USER_INFO --> SYS_CONFIG
```

**图表来源**
- [database/collections/store.js:1-105](file://database/collections/store.js#L1-L105)
- [database/collections/role_permission.js:1-147](file://database/collections/role_permission.js#L1-L147)
- [database/collections/user.js:1-179](file://database/collections/user.js#L1-L179)
- [database/collections/data_version.js:1-99](file://database/collections/data_version.js#L1-L99)

**章节来源**
- [database/init/database_init.js:1-323](file://database/init/database_init.js#L1-L323)

## 性能考虑

### 数据库优化策略

1. **索引优化**
   - 门店编号唯一索引：支持快速唯一性检查
   - 状态+名称联合索引：优化查询性能
   - 创建时间倒序索引：支持高效排序

2. **查询优化**
   - 使用分页机制避免一次性加载大量数据
   - 条件查询使用适当的索引字段
   - 避免N+1查询问题

3. **缓存策略**
   - 数据版本机制用于客户端缓存控制
   - 强制退出机制确保数据一致性

### 并发控制机制

系统通过以下机制保证数据一致性：

1. **原子操作**：关键业务操作使用数据库事务
2. **版本控制**：数据版本号防止缓存过期
3. **强制退出**：数据变更时强制用户重新登录
4. **权限验证**：每次操作都进行权限检查

## 故障排除指南

### 常见错误及解决方案

| 错误代码 | 错误类型 | 可能原因 | 解决方案 |
|----------|----------|----------|----------|
| 400 | 参数错误 | 请求参数不符合要求 | 检查参数格式和长度限制 |
| 401 | 未授权 | 用户未登录或状态异常 | 验证用户登录状态和Token |
| 403 | 权限不足 | 当前用户无操作权限 | 确认用户角色和权限配置 |
| 404 | 资源不存在 | 门店或用户不存在 | 检查ID的有效性 |
| 500 | 服务器错误 | 系统内部异常 | 查看服务器日志和数据库连接 |

### 调试建议

1. **启用详细日志**：在开发环境中开启详细错误日志
2. **参数验证**：确保所有输入参数都经过严格验证
3. **权限测试**：测试不同角色用户的访问权限
4. **并发测试**：模拟高并发场景下的数据一致性

**章节来源**
- [cloudfunctions/store/createStore/index.js:119-122](file://cloudfunctions/store/createStore/index.js#L119-L122)
- [cloudfunctions/store/updateStore/index.js:119-122](file://cloudfunctions/store/updateStore/index.js#L119-L122)

## 结论

门店管理API模块提供了完整的企业级门店管理解决方案，具有以下特点：

1. **完整的功能覆盖**：涵盖门店全生命周期管理的所有核心功能
2. **严格的数据约束**：通过Schema定义确保数据完整性和一致性
3. **完善的权限控制**：支持多角色、多层级的数据访问控制
4. **可靠的并发保证**：通过版本控制和强制退出机制确保数据一致性
5. **良好的扩展性**：模块化设计便于功能扩展和维护

该模块为企业的门店管理提供了坚实的技术基础，能够满足不同规模企业的门店管理需求。