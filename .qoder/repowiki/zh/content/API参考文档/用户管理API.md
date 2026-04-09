# 用户管理API

<cite>
**本文档引用的文件**
- [cloudfunctions/user/createUser/index.js](file://cloudfunctions/user/createUser/index.js)
- [cloudfunctions/user/updateUser/index.js](file://cloudfunctions/user/updateUser/index.js)
- [cloudfunctions/user/getUserList/index.js](file://cloudfunctions/user/getUserList/index.js)
- [cloudfunctions/user/updatePassword/index.js](file://cloudfunctions/user/updatePassword/index.js)
- [cloudfunctions/user/auditRegisterUser/index.js](file://cloudfunctions/user/auditRegisterUser/index.js)
- [database/collections/user.js](file://database/collections/user.js)
- [database/collections/role_permission.js](file://database/collections/role_permission.js)
- [database/triggers/force_logout_trigger.js](file://database/triggers/force_logout_trigger.js)
- [pages/admin/user-management.js](file://pages/admin/user-management.js)
- [pages/admin/user-audit.js](file://pages/admin/user-audit.js)
- [pages/admin/user-create.js](file://pages/admin/user-create.js)
- [libs/cloudcall.js](file://libs/cloudcall.js)
- [database/init/database_init.js](file://database/init/database_init.js)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考量](#性能考量)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本文件为“用户管理API”模块的完整技术文档，覆盖用户创建、更新、停用、密码修改、用户列表查询、注册审核等核心能力。文档面向开发者与产品/运营人员，提供接口参数、权限要求、业务逻辑、错误处理、安全与隐私保护、使用示例与最佳实践，并明确不同角色在用户管理中的操作边界。

## 项目结构
用户管理相关能力由“前端页面 + 云函数 + 数据库Schema + 触发器”构成：
- 前端页面负责表单交互与调用云函数
- 云函数实现具体业务逻辑与数据持久化
- 数据库Schema定义字段、索引与默认权限
- 触发器在关键数据变更时触发强制退出

```mermaid
graph TB
subgraph "前端页面"
UMG["admin/user-management<br/>用户管理列表/编辑"]
UAD["admin/user-audit<br/>注册审核"]
UCR["admin/user-create<br/>新增账户"]
end
subgraph "云函数"
C_USER["user/createUser<br/>创建用户"]
U_USER["user/updateUser<br/>更新用户"]
L_USER["user/getUserList<br/>用户列表"]
P_USER["user/updatePassword<br/>修改密码"]
A_USER["user/auditRegisterUser<br/>注册审核"]
end
subgraph "数据库"
SCHEMA_USER["collections/user<br/>用户Schema"]
SCHEMA_ROLE["collections/role_permission<br/>角色权限Schema"]
TRIGGER["triggers/force_logout_trigger<br/>强制退出触发器"]
end
UMG --> L_USER
UMG --> U_USER
UAD --> A_USER
UCR --> C_USER
UMG --> P_USER
C_USER --> SCHEMA_USER
U_USER --> SCHEMA_USER
L_USER --> SCHEMA_USER
A_USER --> SCHEMA_USER
P_USER --> SCHEMA_USER
U_USER --> TRIGGER
SCHEMA_ROLE --> SCHEMA_USER
```

图表来源
- [pages/admin/user-management.js:1-337](file://pages/admin/user-management.js#L1-L337)
- [pages/admin/user-audit.js:1-216](file://pages/admin/user-audit.js#L1-L216)
- [pages/admin/user-create.js:1-160](file://pages/admin/user-create.js#L1-L160)
- [cloudfunctions/user/createUser/index.js:1-171](file://cloudfunctions/user/createUser/index.js#L1-L171)
- [cloudfunctions/user/updateUser/index.js:1-152](file://cloudfunctions/user/updateUser/index.js#L1-L152)
- [cloudfunctions/user/getUserList/index.js:1-92](file://cloudfunctions/user/getUserList/index.js#L1-L92)
- [cloudfunctions/user/updatePassword/index.js:1-123](file://cloudfunctions/user/updatePassword/index.js#L1-L123)
- [cloudfunctions/user/auditRegisterUser/index.js:1-95](file://cloudfunctions/user/auditRegisterUser/index.js#L1-L95)
- [database/collections/user.js:1-179](file://database/collections/user.js#L1-L179)
- [database/collections/role_permission.js:1-147](file://database/collections/role_permission.js#L1-L147)
- [database/triggers/force_logout_trigger.js:56-115](file://database/triggers/force_logout_trigger.js#L56-L115)

章节来源
- [pages/admin/user-management.js:1-337](file://pages/admin/user-management.js#L1-L337)
- [pages/admin/user-audit.js:1-216](file://pages/admin/user-audit.js#L1-L216)
- [pages/admin/user-create.js:1-160](file://pages/admin/user-create.js#L1-L160)
- [cloudfunctions/user/createUser/index.js:1-171](file://cloudfunctions/user/createUser/index.js#L1-L171)
- [cloudfunctions/user/updateUser/index.js:1-152](file://cloudfunctions/user/updateUser/index.js#L1-L152)
- [cloudfunctions/user/getUserList/index.js:1-92](file://cloudfunctions/user/getUserList/index.js#L1-L92)
- [cloudfunctions/user/updatePassword/index.js:1-123](file://cloudfunctions/user/updatePassword/index.js#L1-L123)
- [cloudfunctions/user/auditRegisterUser/index.js:1-95](file://cloudfunctions/user/auditRegisterUser/index.js#L1-L95)
- [database/collections/user.js:1-179](file://database/collections/user.js#L1-L179)
- [database/collections/role_permission.js:1-147](file://database/collections/role_permission.js#L1-L147)
- [database/triggers/force_logout_trigger.js:56-115](file://database/triggers/force_logout_trigger.js#L56-L115)

## 核心组件
- 用户创建（超管手动创建）
  - 接口：user/createUser
  - 角色限制：仅超级管理员
  - 关键行为：自动生成初始密码、校验手机号唯一、校验门店状态与关联规则、创建即审批通过
- 用户更新（编辑姓名、角色、门店、状态、零售价可见性）
  - 接口：user/updateUser
  - 关键行为：不可修改超管角色；角色或门店变更触发强制退出；支持清空门店关联
- 用户列表查询（分页、多维筛选、搜索）
  - 接口：user/getUserList
  - 关键行为：支持按角色/门店/状态/关键词搜索；默认不返回敏感字段
- 密码修改（用户自助/超管代改）
  - 接口：user/updatePassword
  - 关键行为：旧密码校验、新密码复杂度校验、bcrypt加密、支持超管场景传入userId
- 注册审核（超管审核新注册用户）
  - 接口：user/auditRegisterUser
  - 关键行为：仅待审核用户可操作；通过/驳回分别更新状态与记录操作日志

章节来源
- [cloudfunctions/user/createUser/index.js:1-171](file://cloudfunctions/user/createUser/index.js#L1-L171)
- [cloudfunctions/user/updateUser/index.js:1-152](file://cloudfunctions/user/updateUser/index.js#L1-L152)
- [cloudfunctions/user/getUserList/index.js:1-92](file://cloudfunctions/user/getUserList/index.js#L1-L92)
- [cloudfunctions/user/updatePassword/index.js:1-123](file://cloudfunctions/user/updatePassword/index.js#L1-L123)
- [cloudfunctions/user/auditRegisterUser/index.js:1-95](file://cloudfunctions/user/auditRegisterUser/index.js#L1-L95)

## 架构总览
用户管理API采用“前端页面 -> 云函数 -> 数据库”的分层架构。前端通过统一的云函数调用封装发起请求，云函数进行参数校验、业务规则判断与数据库操作，必要时触发强制退出机制以确保权限变更生效。

```mermaid
sequenceDiagram
participant Admin as "管理员页面"
participant CloudCall as "cloudcall封装"
participant Func as "云函数"
participant DB as "数据库"
participant Trigger as "强制退出触发器"
Admin->>CloudCall : 调用云函数(带参数)
CloudCall->>Func : wx.cloud.callFunction(name,data)
Func->>DB : 校验/查询/更新
DB-->>Func : 返回结果
alt 角色或门店变更
Func->>Trigger : triggerForceLogout()
Trigger->>DB : 更新用户login_token
end
Func-->>CloudCall : 返回业务结果
CloudCall-->>Admin : 展示结果/错误提示
```

图表来源
- [libs/cloudcall.js:1-147](file://libs/cloudcall.js#L1-L147)
- [cloudfunctions/user/updateUser/index.js:128-140](file://cloudfunctions/user/updateUser/index.js#L128-L140)
- [database/triggers/force_logout_trigger.js:56-115](file://database/triggers/force_logout_trigger.js#L56-L115)

## 详细组件分析

### 用户创建（createUser）
- 接口：user/createUser
- 角色要求：超级管理员（当前实现通过上下文获取token，后续应完善鉴权）
- 输入参数
  - name: 姓名，2-20字符
  - phone: 手机号，11位数字，唯一
  - role: 角色枚举（见“角色枚举”）
  - store_id: 门店ID（可选）
  - password: 初始密码（可选，未提供则自动生成6位随机密码）
- 业务逻辑
  - 校验参数合法性与唯一性
  - 校验角色与门店关联规则（店员/店长必须关联门店；审核岗必须关联总部）
  - 校验门店存在且启用
  - 密码加密后创建用户，默认状态为已审批
- 输出
  - 成功：返回用户ID与初始密码（仅首次返回明文）
  - 失败：返回错误码与错误信息
- 错误处理
  - 参数非法、手机号重复、门店不存在/停用、服务器异常等
- 安全与隐私
  - 密码使用bcrypt加密存储
  - 首次返回明文密码，建议客户端立即引导用户修改密码

```mermaid
flowchart TD
Start(["开始"]) --> Validate["校验参数与唯一性"]
Validate --> RoleCheck{"角色与门店关联规则"}
RoleCheck --> |不满足| Err["返回错误"]
RoleCheck --> |满足| StoreCheck["校验门店存在且启用"]
StoreCheck --> |不满足| Err
StoreCheck --> HashPwd["bcrypt加密密码"]
HashPwd --> Create["创建用户(APPROVED)"]
Create --> Done(["结束"])
Err --> Done
```

图表来源
- [cloudfunctions/user/createUser/index.js:61-171](file://cloudfunctions/user/createUser/index.js#L61-L171)

章节来源
- [cloudfunctions/user/createUser/index.js:1-171](file://cloudfunctions/user/createUser/index.js#L1-L171)
- [database/collections/user.js:22-148](file://database/collections/user.js#L22-L148)

### 用户更新（updateUser）
- 接口：user/updateUser
- 输入参数
  - id: 必填，被更新用户ID
  - name: 姓名，2-20字符
  - role: 角色枚举
  - store_id: 门店ID（可置空）
  - status: 状态枚举（APPROVED/DISABLED/DELETED）
  - can_see_retail_price: 布尔值，是否可见零售价
- 业务逻辑
  - 不允许修改超级管理员角色
  - 角色或门店变更时触发强制退出（影响所有用户，便于权限即时生效）
  - 支持清空门店关联（store_id置空）
- 输出
  - 成功：返回成功消息
  - 失败：返回错误码与错误信息
- 错误处理
  - 用户不存在、状态值非法、角色变更校验失败等

```mermaid
sequenceDiagram
participant Page as "用户管理页面"
participant Func as "updateUser"
participant DB as "数据库"
participant Trigger as "强制退出触发器"
Page->>Func : 提交更新参数
Func->>DB : 查询用户
DB-->>Func : 用户信息
Func->>Func : 校验角色/门店/状态
Func->>DB : 更新用户
alt 角色或门店变更
Func->>Trigger : 触发强制退出
end
Func-->>Page : 返回结果
```

图表来源
- [cloudfunctions/user/updateUser/index.js:35-152](file://cloudfunctions/user/updateUser/index.js#L35-L152)
- [database/triggers/force_logout_trigger.js:56-115](file://database/triggers/force_logout_trigger.js#L56-L115)

章节来源
- [cloudfunctions/user/updateUser/index.js:1-152](file://cloudfunctions/user/updateUser/index.js#L1-L152)
- [database/triggers/force_logout_trigger.js:56-115](file://database/triggers/force_logout_trigger.js#L56-L115)

### 用户列表查询（getUserList）
- 接口：user/getUserList
- 输入参数
  - page/pageSize: 分页
  - role: 角色过滤
  - store_id: 门店过滤
  - status: 状态过滤
  - keyword: 姓名或手机号模糊搜索
- 业务逻辑
  - 构建多条件查询，支持$or组合
  - 分页查询并统计总数
  - 默认排除敏感字段（password/login_token）
- 输出
  - list: 用户列表（含状态文本映射）
  - total/page/pageSize

```mermaid
flowchart TD
QStart["构建查询条件"] --> Count["统计总数"]
Count --> List["分页查询(倒序)"]
List --> Exclude["排除敏感字段"]
Exclude --> QDone["返回结果"]
```

图表来源
- [cloudfunctions/user/getUserList/index.js:23-92](file://cloudfunctions/user/getUserList/index.js#L23-L92)

章节来源
- [cloudfunctions/user/getUserList/index.js:1-92](file://cloudfunctions/user/getUserList/index.js#L1-L92)
- [pages/admin/user-management.js:92-126](file://pages/admin/user-management.js#L92-L126)

### 密码修改（updatePassword）
- 接口：user/updatePassword
- 场景
  - 用户自助修改：通过openid定位用户
  - 超管代改：传入userId
- 输入参数
  - oldPassword: 旧密码
  - newPassword: 新密码（6-20位字母数字）
  - confirmPassword: 确认新密码
  - userId: 超管场景可选
- 业务逻辑
  - 校验旧密码正确性
  - 校验新密码复杂度与一致性
  - bcrypt加密后更新
- 输出
  - 成功：返回成功消息
  - 失败：返回错误码与错误信息

```mermaid
flowchart TD
S(["开始"]) --> FindUser["定位用户(openid或userId)"]
FindUser --> Param["校验参数与复杂度"]
Param --> VerifyOld["验证旧密码"]
VerifyOld --> |不匹配| E1["返回错误"]
VerifyOld --> HashNew["bcrypt加密新密码"]
HashNew --> Save["更新数据库"]
Save --> OK(["结束"])
```

图表来源
- [cloudfunctions/user/updatePassword/index.js:40-123](file://cloudfunctions/user/updatePassword/index.js#L40-L123)

章节来源
- [cloudfunctions/user/updatePassword/index.js:1-123](file://cloudfunctions/user/updatePassword/index.js#L1-L123)

### 注册审核（auditRegisterUser）
- 接口：user/auditRegisterUser
- 输入参数
  - id: 待审核用户ID
  - action: 操作类型（APPROVE/REJECT）
  - rejectReason: 驳回原因（当action=REJECT时必填）
- 业务逻辑
  - 仅待审核用户可操作
  - 通过：状态变更为APPROVED
  - 驳回：状态变更为REJECTED并记录原因
  - 写入操作日志
- 输出
  - 成功：返回成功消息
  - 失败：返回错误码与错误信息

```mermaid
sequenceDiagram
participant AuditPage as "注册审核页面"
participant Func as "auditRegisterUser"
participant DB as "数据库"
AuditPage->>Func : 提交审核参数
Func->>DB : 查询用户(状态需为PENDING_AUDIT)
DB-->>Func : 用户信息
Func->>DB : 更新状态/记录驳回原因
Func->>DB : 写入操作日志
Func-->>AuditPage : 返回结果
```

图表来源
- [cloudfunctions/user/auditRegisterUser/index.js:23-95](file://cloudfunctions/user/auditRegisterUser/index.js#L23-L95)
- [pages/admin/user-audit.js:104-153](file://pages/admin/user-audit.js#L104-L153)

章节来源
- [cloudfunctions/user/auditRegisterUser/index.js:1-95](file://cloudfunctions/user/auditRegisterUser/index.js#L1-L95)
- [pages/admin/user-audit.js:1-216](file://pages/admin/user-audit.js#L1-L216)

## 依赖关系分析
- 角色与权限
  - 用户Schema定义角色枚举与默认权限
  - 角色权限Schema定义菜单权限、功能权限与数据权限范围
  - 登录态与权限配置通过认证云函数返回
- 数据模型
  - 用户集合包含手机号唯一索引、角色+状态/门店+状态索引，支持高效查询
  - 强制退出触发器基于状态与门店条件批量更新login_token
- 前端调用
  - 统一封装cloudcall提供错误处理与登录态注入
  - 管理端页面负责参数收集与UI反馈

```mermaid
erDiagram
USER {
string phone UK
string password
string name
enum role
enum status
string store_id
string login_token
date created_at
date updated_at
}
ROLE_PERMISSION {
string role PK
array menuCodes
array permissions
enum dataScope
date updatedAt
}
USER }o--|| ROLE_PERMISSION : "角色对应权限"
```

图表来源
- [database/collections/user.js:22-148](file://database/collections/user.js#L22-L148)
- [database/collections/role_permission.js:15-72](file://database/collections/role_permission.js#L15-L72)

章节来源
- [database/collections/user.js:1-179](file://database/collections/user.js#L1-L179)
- [database/collections/role_permission.js:1-147](file://database/collections/role_permission.js#L1-L147)
- [database/triggers/force_logout_trigger.js:56-115](file://database/triggers/force_logout_trigger.js#L56-L115)
- [libs/cloudcall.js:1-147](file://libs/cloudcall.js#L1-L147)

## 性能考量
- 查询优化
  - 用户集合具备手机号唯一索引、角色+状态、门店+状态索引，适合高频筛选
  - 列表查询默认排除敏感字段，减少传输体积
- 分页策略
  - 使用skip/limit分页，建议结合created_at倒序索引提升排序效率
- 强制退出
  - 角色或门店变更触发全量强制退出，建议在低峰时段执行或分批处理

## 故障排查指南
- 常见错误与处理
  - 参数非法：检查必填项与格式（手机号、姓名长度、角色枚举）
  - 用户不存在/状态异常：确认用户ID与当前状态
  - 门店问题：门店不存在、门店停用、审核岗必须关联总部
  - 密码错误：确认旧密码正确性与新密码复杂度
  - 权限不足：确认调用者角色是否具备相应操作权限
- 日志与追踪
  - 审核操作会写入操作日志，便于审计
  - 前端封装统一处理401与业务错误，便于定位问题
- 安全加固建议
  - 建议完善createUser的超管鉴权（当前实现为TODO）
  - 对敏感操作增加二次确认与风控校验

章节来源
- [cloudfunctions/user/createUser/index.js:61-171](file://cloudfunctions/user/createUser/index.js#L61-L171)
- [cloudfunctions/user/updateUser/index.js:35-152](file://cloudfunctions/user/updateUser/index.js#L35-L152)
- [cloudfunctions/user/getUserList/index.js:23-92](file://cloudfunctions/user/getUserList/index.js#L23-L92)
- [cloudfunctions/user/updatePassword/index.js:40-123](file://cloudfunctions/user/updatePassword/index.js#L40-L123)
- [cloudfunctions/user/auditRegisterUser/index.js:23-95](file://cloudfunctions/user/auditRegisterUser/index.js#L23-L95)
- [libs/cloudcall.js:42-84](file://libs/cloudcall.js#L42-L84)

## 结论
用户管理API围绕“创建、更新、停用、密码修改、列表查询、注册审核”六大能力构建，配合角色权限与强制退出机制，确保权限变更的即时生效与系统的安全性。建议在生产环境中进一步完善鉴权与风控策略，并持续优化查询与分页性能。

## 附录

### 角色枚举与权限概览
- 角色枚举
  - SUPER_ADMIN：超级管理员
  - SHOP_ASSISTANT：门店店员
  - SHOP_MANAGER：门店店长
  - AUDITOR：审核岗
  - PURCHASER：采购岗
  - BOSS：老板
- 数据权限范围
  - SELF：仅本人
  - STORE：本门店
  - ALL：所有

章节来源
- [database/collections/user.js:150-179](file://database/collections/user.js#L150-L179)
- [database/collections/role_permission.js:84-147](file://database/collections/role_permission.js#L84-L147)

### 最佳实践
- 创建用户
  - 建议超管在创建后立即通知用户修改初始密码
  - 对审核岗强制关联总部，避免权限错配
- 更新用户
  - 角色或门店变更后触发强制退出，确保权限即时生效
  - 不要随意清空门店关联，避免数据权限扩大
- 列表查询
  - 合理使用筛选条件与分页参数，避免一次性拉取过多数据
- 密码修改
  - 新密码需满足复杂度要求，避免与旧密码相同
  - 建议在修改后提示用户重新登录
- 注册审核
  - 驳回时务必填写原因，便于追溯
  - 审核通过后及时同步权限配置

### 安全与隐私
- 密码存储
  - 使用bcrypt进行哈希存储，避免明文泄露
- 敏感字段
  - 列表查询默认排除password与login_token
- 登录态
  - 强制退出机制通过更新login_token实现，确保权限变更生效
- 初始化
  - 数据库初始化脚本创建超管账户与默认权限配置，确保系统最小可用

章节来源
- [cloudfunctions/user/createUser/index.js:137-139](file://cloudfunctions/user/createUser/index.js#L137-L139)
- [cloudfunctions/user/getUserList/index.js:71-75](file://cloudfunctions/user/getUserList/index.js#L71-L75)
- [database/triggers/force_logout_trigger.js:71-95](file://database/triggers/force_logout_trigger.js#L71-L95)
- [database/init/database_init.js:268-292](file://database/init/database_init.js#L268-L292)