# 门店创建API

<cite>
**本文档引用的文件**
- [cloudfunctions/store/createStore/index.js](file://cloudfunctions/store/createStore/index.js)
- [database/collections/store.js](file://database/collections/store.js)
- [database/collections/data_version.js](file://database/collections/data_version.js)
- [database/triggers/force_logout_trigger.js](file://database/triggers/force_logout_trigger.js)
- [database/collections/user.js](file://database/collections/user.js)
- [libs/cloudcall.js](file://libs/cloudcall.js)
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

本文档为门店创建API提供完整的接口文档，详细说明createStore云函数的接口规范。该API允许超级管理员创建新的门店，具备自动化的门店编号生成机制、严格的参数验证规则、数据版本更新和强制退出触发机制，以及完整的操作审计功能。

## 项目结构

门店创建API涉及以下关键文件和组件：

```mermaid
graph TB
subgraph "云函数层"
CF[createStore 云函数]
FLT[强制退出触发器]
end
subgraph "数据库层"
STORE[store 集合]
DATA_VERSION[data_version 集合]
USER[user 集合]
OPERATION_LOG[operation_log 集合]
end
subgraph "客户端层"
CLOUDCALL[cloudcall.js]
UI[前端页面]
end
CF --> STORE
CF --> DATA_VERSION
CF --> USER
CF --> OPERATION_LOG
FLT --> DATA_VERSION
FLT --> USER
CLOUDCALL --> CF
UI --> CLOUDCALL
```

**图表来源**
- [cloudfunctions/store/createStore/index.js:1-124](file://cloudfunctions/store/createStore/index.js#L1-L124)
- [database/triggers/force_logout_trigger.js:1-288](file://database/triggers/force_logout_trigger.js#L1-L288)

**章节来源**
- [cloudfunctions/store/createStore/index.js:1-124](file://cloudfunctions/store/createStore/index.js#L1-L124)
- [database/collections/store.js:1-105](file://database/collections/store.js#L1-L105)

## 核心组件

### 云函数入口

createStore云函数是门店创建的主要入口点，采用异步处理模式，支持完整的错误处理和事务性操作。

### 数据模型组件

- **store集合**: 存储门店基本信息，包含唯一标识符和业务字段
- **data_version集合**: 维护各模块数据版本，支持强制退出机制
- **user集合**: 存储用户信息，支持基于门店的强制退出
- **operation_log集合**: 记录所有操作审计信息

### 触发器组件

- **强制退出触发器**: 自动检测数据变更并触发强制退出机制
- **操作日志记录器**: 记录所有重要操作的审计信息

**章节来源**
- [database/collections/store.js:19-105](file://database/collections/store.js#L19-L105)
- [database/collections/data_version.js:14-99](file://database/collections/data_version.js#L14-L99)
- [database/collections/user.js:22-179](file://database/collections/user.js#L22-L179)

## 架构概览

```mermaid
sequenceDiagram
participant Client as 客户端
participant CloudCall as 云函数调用封装
participant StoreCF as createStore云函数
participant DB as 数据库
participant Trigger as 强制退出触发器
participant User as 用户集合
Client->>CloudCall : 调用云函数
CloudCall->>StoreCF : 传递参数
StoreCF->>StoreCF : 参数验证
StoreCF->>StoreCF : 生成门店编号
StoreCF->>DB : 检查编号唯一性
StoreCF->>DB : 创建门店记录
StoreCF->>DB : 更新数据版本
StoreCF->>Trigger : 触发强制退出
Trigger->>User : 清空受影响用户token
StoreCF->>DB : 记录操作日志
StoreCF-->>CloudCall : 返回结果
CloudCall-->>Client : 响应结果
```

**图表来源**
- [cloudfunctions/store/createStore/index.js:33-123](file://cloudfunctions/store/createStore/index.js#L33-L123)
- [database/triggers/force_logout_trigger.js:53-95](file://database/triggers/force_logout_trigger.js#L53-L95)

## 详细组件分析

### 门店创建云函数

#### 接口规范

**请求参数**

| 参数名 | 类型 | 必填 | 长度限制 | 描述 |
|--------|------|------|----------|------|
| name | string | 是 | 2-100字符 | 门店名称 |
| address | string | 是 | 2-255字符 | 门店地址 |
| managerName | string | 否 | 最大50字符 | 负责人姓名 |
| phone | string | 否 | 最大20字符 | 联系电话 |

**响应格式**

成功响应：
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

错误响应：
```json
{
  "code": 400,  // 参数错误
  "code": 500,  // 服务器错误
  "message": "错误描述"
}
```

#### 参数验证规则

系统实现多层次的参数验证机制：

1. **基础长度验证**
   - 门店名称：2-100字符
   - 门店地址：2-255字符
   - 负责人姓名：最大50字符
   - 联系电话：最大20字符

2. **业务约束验证**
   - 所有必填字段必须存在且非空
   - 支持可选字段的空值处理

#### 门店编号生成算法

```mermaid
flowchart TD
Start([开始生成]) --> GetDate["获取当前日期"]
GetDate --> FormatDate["格式化为YYYYMMDD"]
FormatDate --> GenRandom["生成3位随机数"]
GenRandom --> PadZero["补零到3位"]
PadZero --> Combine["组合格式 STORE_YYYYMMDD_XXX"]
Combine --> CheckUnique{"检查唯一性"}
CheckUnique --> |重复| GenRandom
CheckUnique --> |唯一| Return["返回门店编号"]
```

**算法特点**：
- 格式：STORE_YYYYMMDD_XXX
- 年月日部分确保日期唯一性
- 随机数部分提供额外的唯一性保障
- 循环检查确保数据库唯一性约束

**图表来源**
- [cloudfunctions/store/createStore/index.js:23-28](file://cloudfunctions/store/createStore/index.js#L23-L28)
- [cloudfunctions/store/createStore/index.js:46-59](file://cloudfunctions/store/createStore/index.js#L46-L59)

#### 数据版本更新机制

系统使用数据版本控制机制来实现强制退出功能：

1. **版本类型**：stores
2. **更新策略**：每次门店变更时版本号递增
3. **触发时机**：门店创建完成后立即更新
4. **影响范围**：全局数据同步

#### 强制退出触发机制

```mermaid
flowchart TD
StoreChange[门店数据变更] --> UpdateVersion["更新数据版本"]
UpdateVersion --> CheckScope{"检查影响范围"}
CheckScope --> |全局| AllUsers["影响所有已批准用户"]
CheckScope --> |特定门店| SpecificUsers["影响指定门店用户"]
AllUsers --> ClearToken["清空登录token"]
SpecificUsers --> ClearToken
ClearToken --> LogAction["记录强制退出日志"]
LogAction --> End([完成])
```

**触发条件**：
- 门店数据发生任何变更
- 影响范围根据变更类型确定
- 自动清理受影响用户的登录状态

**图表来源**
- [cloudfunctions/store/createStore/index.js:75-96](file://cloudfunctions/store/createStore/index.js#L75-L96)
- [database/triggers/force_logout_trigger.js:53-95](file://database/triggers/force_logout_trigger.js#L53-L95)

#### 操作审计功能

系统提供完整的操作审计能力：

**审计记录内容**：
- 模块标识：STORE
- 操作类型：CREATE
- 目标对象：store
- 目标描述：门店名称(门店编号)
- 操作时间：精确到毫秒

**审计范围**：
- 所有门店创建操作
- 自动记录，无需额外配置
- 支持后续查询和分析

**章节来源**
- [cloudfunctions/store/createStore/index.js:98-108](file://cloudfunctions/store/createStore/index.js#L98-L108)
- [database/triggers/force_logout_trigger.js:100-115](file://database/triggers/force_logout_trigger.js#L100-L115)

### 数据模型定义

#### 门店集合结构

| 字段名 | 类型 | 必填 | 唯一 | 描述 |
|--------|------|------|------|------|
| store_no | string | 是 | 是 | 门店编号，格式：STORE_YYYYMMDD_XXX |
| name | string | 是 | 否 | 门店名称 |
| address | string | 是 | 否 | 门店地址 |
| manager_name | string | 否 | 否 | 负责人姓名 |
| phone | string | 否 | 否 | 联系电话 |
| status | enum | 否 | 否 | 门店状态：ENABLED/DISABLED |
| created_at | Date | 否 | 否 | 创建时间 |
| updated_at | Date | 否 | 否 | 更新时间 |

#### 数据版本集合

| 字段名 | 类型 | 必填 | 唯一 | 描述 |
|--------|------|------|------|------|
| version_type | string | 是 | 是 | 版本类型：stores |
| version | number | 否 | 否 | 当前版本号，默认1 |
| updated_at | Date | 否 | 否 | 最后更新时间 |
| updated_by | ObjectId | 否 | 否 | 最后更新人ID |
| force_logout_enabled | boolean | 否 | 否 | 是否启用强制退出，默认true |
| force_logout_scope | enum | 否 | 否 | 强制退出范围：ALL/SPECIFIC_USERS |
| force_logout_user_ids | array | 否 | 否 | 需要强制退出的用户ID列表 |

#### 用户集合相关字段

| 字段名 | 类型 | 描述 |
|--------|------|------|
| login_token | string | 当前登录Token，用于强制退出 |
| store_id | ObjectId | 所属门店ID |

**章节来源**
- [database/collections/store.js:19-105](file://database/collections/store.js#L19-L105)
- [database/collections/data_version.js:14-99](file://database/collections/data_version.js#L14-L99)
- [database/collections/user.js:22-179](file://database/collections/user.js#L22-L179)

### 错误处理机制

#### 错误码定义

| 错误码 | 场景 | 描述 |
|--------|------|------|
| 400 | 参数验证失败 | 门店名称或地址长度不符合要求 |
| 500 | 服务器内部错误 | 数据库操作异常或其他系统错误 |

#### 错误处理流程

```mermaid
flowchart TD
Request[接收请求] --> Validate[参数验证]
Validate --> Valid{验证通过?}
Valid --> |否| ParamError[返回400错误]
Valid --> |是| GenerateNo[生成门店编号]
GenerateNo --> CheckUnique[检查唯一性]
CheckUnique --> Unique{编号唯一?}
Unique --> |否| GenerateNo
Unique --> |是| CreateStore[创建门店]
CreateStore --> UpdateVersion[更新数据版本]
UpdateVersion --> TriggerLogout[触发强制退出]
TriggerLogout --> LogAudit[记录操作日志]
LogAudit --> Success[返回成功响应]
CreateStore --> |异常| ServerError[返回500错误]
```

**图表来源**
- [cloudfunctions/store/createStore/index.js:36-123](file://cloudfunctions/store/createStore/index.js#L36-L123)

**章节来源**
- [cloudfunctions/store/createStore/index.js:38-44](file://cloudfunctions/store/createStore/index.js#L38-L44)
- [cloudfunctions/store/createStore/index.js:119-122](file://cloudfunctions/store/createStore/index.js#L119-L122)

## 依赖关系分析

```mermaid
graph LR
subgraph "核心依赖"
CREATE_STORE[createStore云函数]
STORE_SCHEMA[store集合定义]
DATA_VERSION[数据版本集合]
USER_SCHEMA[user集合定义]
end
subgraph "辅助组件"
FORCE_TRIGGER[强制退出触发器]
CLOUD_CALL[云函数调用封装]
end
CREATE_STORE --> STORE_SCHEMA
CREATE_STORE --> DATA_VERSION
CREATE_STORE --> USER_SCHEMA
CREATE_STORE --> FORCE_TRIGGER
CLOUD_CALL --> CREATE_STORE
FORCE_TRIGGER --> DATA_VERSION
FORCE_TRIGGER --> USER_SCHEMA
```

**图表来源**
- [cloudfunctions/store/createStore/index.js:18-16](file://cloudfunctions/store/createStore/index.js#L18-L16)
- [database/triggers/force_logout_trigger.js:26-27](file://database/triggers/force_logout_trigger.js#L26-L27)

### 组件耦合度分析

- **低耦合设计**：各组件职责明确，相互独立
- **强内聚特性**：每个组件专注于特定业务功能
- **无循环依赖**：依赖关系单向，避免循环引用

### 外部依赖

- **微信云开发SDK**：提供数据库操作和云函数环境
- **云存储服务**：支持文件上传下载功能
- **客户端框架**：提供用户界面和交互体验

**章节来源**
- [cloudfunctions/store/createStore/index.js:11-16](file://cloudfunctions/store/createStore/index.js#L11-L16)
- [libs/cloudcall.js:29-34](file://libs/cloudcall.js#L29-L34)

## 性能考虑

### 查询优化

1. **索引利用**
   - store_no字段具有唯一索引，确保编号唯一性
   - 支持快速的门店编号查询和去重检查

2. **批量操作**
   - 强制退出时使用批量更新操作
   - 减少数据库往返次数

### 内存管理

1. **异步处理**
   - 采用Promise链式调用，避免阻塞主线程
   - 异步数据库操作提升响应速度

2. **资源释放**
   - 及时清理临时变量和中间结果
   - 避免内存泄漏

### 可扩展性

1. **水平扩展**
   - 无状态设计，支持多实例部署
   - 数据库层面的并发控制

2. **垂直扩展**
   - 可根据业务增长调整数据库配置
   - 支持更大的数据量和更高的并发

## 故障排除指南

### 常见问题及解决方案

#### 门店编号冲突

**现象**：创建门店时出现编号重复错误
**原因**：极少数情况下随机生成的编号可能重复
**解决方案**：系统自动重新生成编号并再次检查

#### 数据库连接异常

**现象**：云函数执行过程中数据库操作失败
**原因**：网络波动或数据库服务异常
**解决方案**：检查云函数日志，确认数据库连接状态

#### 强制退出未生效

**现象**：门店变更后用户仍保持登录状态
**原因**：强制退出触发器执行异常
**解决方案**：检查触发器日志，确认受影响用户查询条件

### 调试工具

1. **云函数日志**
   - 查看详细的执行过程和错误信息
   - 分析性能瓶颈和异常情况

2. **数据库监控**
   - 监控查询性能和索引使用情况
   - 分析数据增长趋势

3. **客户端调试**
   - 使用开发者工具查看网络请求
   - 检查响应数据和错误信息

**章节来源**
- [cloudfunctions/store/createStore/index.js:120-121](file://cloudfunctions/store/createStore/index.js#L120-L121)
- [database/triggers/force_logout_trigger.js:43](file://database/triggers/force_logout_trigger.js#L43)

## 结论

门店创建API提供了完整、可靠的门店管理功能。通过自动化的编号生成、严格的参数验证、智能的数据版本控制和完善的审计功能，确保了系统的稳定性和可追溯性。该API设计遵循了微服务架构的最佳实践，具有良好的可扩展性和维护性，能够满足企业级门店管理的需求。