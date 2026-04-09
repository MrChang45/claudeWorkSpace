# 采购管理API

<cite>
**本文档引用的文件**
- [cloudfunctions/purchase/createPurchaseOrder/index.js](file://cloudfunctions/purchase/createPurchaseOrder/index.js)
- [cloudfunctions/purchase/getMyPurchaseOrders/index.js](file://cloudfunctions/purchase/getMyPurchaseOrders/index.js)
- [cloudfunctions/purchase/getPurchaseOrderDetail/index.js](file://cloudfunctions/purchase/getPurchaseOrderDetail/index.js)
- [cloudfunctions/purchase/resubmitPurchaseOrder/index.js](file://cloudfunctions/purchase/resubmitPurchaseOrder/index.js)
- [cloudfunctions/purchasing/executePurchase/index.js](file://cloudfunctions/purchasing/executePurchase/index.js)
- [cloudfunctions/purchasing/markDelivered/index.js](file://cloudfunctions/purchasing/markDelivered/index.js)
- [cloudfunctions/purchasing/getAllPurchaseOrders/index.js](file://cloudfunctions/purchasing/getAllPurchaseOrders/index.js)
- [cloudfunctions/audit/auditOrder/index.js](file://cloudfunctions/audit/auditOrder/index.js)
- [cloudfunctions/audit/getAuditHistory/index.js](file://cloudfunctions/audit/getAuditHistory/index.js)
- [database/collections/purchase_order.js](file://database/collections/purchase_order.js)
- [database/collections/purchase_order_item.js](file://database/collections/purchase_order_item.js)
- [database/collections/audit_log.js](file://database/collections/audit_log.js)
- [backup/ui-20260331114651/pages/purchase/my-orders.js](file://backup/ui-20260331114651/pages/purchase/my-orders.js)
- [backup/ui-20260331114651/pages/purchase/order-detail.js](file://backup/ui-20260331114651/pages/purchase/order-detail.js)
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
本文件为采购管理API模块的详细技术文档，涵盖采购需求提报、我的采购订单、订单详情、重新提报、全部采购订单、采购执行、到货确认等核心功能。文档基于实际代码实现，提供完整的业务流程说明、状态流转规则、权限控制要求、数据模型定义以及审计日志机制。

## 项目结构
采购管理API采用云函数与数据库集合分离的架构设计，前端通过云函数调用实现业务逻辑处理，数据库集合定义了完整的数据模型和索引策略。

```mermaid
graph TB
subgraph "前端层"
UI_MyOrders["我的采购订单页面<br/>pages/purchase/my-orders.js"]
UI_OrderDetail["订单详情页面<br/>pages/purchase/order-detail.js"]
end
subgraph "云函数层"
CF_Create["创建采购订单<br/>purchase/createPurchaseOrder"]
CF_MyOrders["我的采购订单<br/>purchase/getMyPurchaseOrders"]
CF_OrderDetail["订单详情<br/>purchase/getPurchaseOrderDetail"]
CF_Resubmit["重新提报<br/>purchase/resubmitPurchaseOrder"]
CF_Audit["审核订单<br/>audit/auditOrder"]
CF_Execute["执行采购<br/>purchasing/executePurchase"]
CF_Delivered["到货确认<br/>purchasing/markDelivered"]
CF_AllOrders["全部订单<br/>purchasing/getAllPurchaseOrders"]
CF_AuditHistory["审核历史<br/>audit/getAuditHistory"]
end
subgraph "数据层"
DB_PurchaseOrder["采购订单集合<br/>purchase_order.js"]
DB_PurchaseItem["采购订单明细<br/>purchase_order_item.js"]
DB_AuditLog["审核日志<br/>audit_log.js"]
end
UI_MyOrders --> CF_MyOrders
UI_MyOrders --> CF_Create
UI_OrderDetail --> CF_OrderDetail
UI_OrderDetail --> CF_Resubmit
UI_OrderDetail --> CF_AuditHistory
CF_Create --> DB_PurchaseOrder
CF_Create --> DB_PurchaseItem
CF_MyOrders --> DB_PurchaseOrder
CF_OrderDetail --> DB_PurchaseOrder
CF_OrderDetail --> DB_PurchaseItem
CF_OrderDetail --> DB_AuditLog
CF_Resubmit --> DB_PurchaseOrder
CF_Resubmit --> DB_PurchaseItem
CF_Audit --> DB_PurchaseOrder
CF_Audit --> DB_AuditLog
CF_Execute --> DB_PurchaseOrder
CF_Execute --> DB_PurchaseItem
CF_Delivered --> DB_PurchaseOrder
CF_AllOrders --> DB_PurchaseOrder
```

**图表来源**
- [cloudfunctions/purchase/createPurchaseOrder/index.js:1-205](file://cloudfunctions/purchase/createPurchaseOrder/index.js#L1-L205)
- [cloudfunctions/purchase/getMyPurchaseOrders/index.js:1-106](file://cloudfunctions/purchase/getMyPurchaseOrders/index.js#L1-L106)
- [cloudfunctions/purchase/getPurchaseOrderDetail/index.js:1-117](file://cloudfunctions/purchase/getPurchaseOrderDetail/index.js#L1-L117)
- [cloudfunctions/purchase/resubmitPurchaseOrder/index.js:1-171](file://cloudfunctions/purchase/resubmitPurchaseOrder/index.js#L1-L171)
- [cloudfunctions/audit/auditOrder/index.js:1-130](file://cloudfunctions/audit/auditOrder/index.js#L1-L130)
- [cloudfunctions/purchasing/executePurchase/index.js:1-155](file://cloudfunctions/purchasing/executePurchase/index.js#L1-L155)
- [cloudfunctions/purchasing/markDelivered/index.js:1-120](file://cloudfunctions/purchasing/markDelivered/index.js#L1-L120)
- [cloudfunctions/purchasing/getAllPurchaseOrders/index.js:1-97](file://cloudfunctions/purchasing/getAllPurchaseOrders/index.js#L1-L97)

**章节来源**
- [cloudfunctions/purchase/createPurchaseOrder/index.js:1-205](file://cloudfunctions/purchase/createPurchaseOrder/index.js#L1-L205)
- [cloudfunctions/purchase/getMyPurchaseOrders/index.js:1-106](file://cloudfunctions/purchase/getMyPurchaseOrders/index.js#L1-L106)
- [cloudfunctions/purchase/getPurchaseOrderDetail/index.js:1-117](file://cloudfunctions/purchase/getPurchaseOrderDetail/index.js#L1-L117)
- [cloudfunctions/purchase/resubmitPurchaseOrder/index.js:1-171](file://cloudfunctions/purchase/resubmitPurchaseOrder/index.js#L1-L171)
- [cloudfunctions/audit/auditOrder/index.js:1-130](file://cloudfunctions/audit/auditOrder/index.js#L1-L130)
- [cloudfunctions/purchasing/executePurchase/index.js:1-155](file://cloudfunctions/purchasing/executePurchase/index.js#L1-L155)
- [cloudfunctions/purchasing/markDelivered/index.js:1-120](file://cloudfunctions/purchasing/markDelivered/index.js#L1-L120)
- [cloudfunctions/purchasing/getAllPurchaseOrders/index.js:1-97](file://cloudfunctions/purchasing/getAllPurchaseOrders/index.js#L1-L97)

## 核心组件
采购管理API由以下核心组件构成：

### 数据模型组件
- **采购订单集合**：存储采购需求单的主表信息，包含订单状态、金额、申请人等核心字段
- **采购订单明细集合**：存储订单中的具体商品项，支持实际采购执行
- **审核日志集合**：记录所有审核操作的历史信息，提供完整的审计追踪

### 业务功能组件
- **采购需求提报**：门店员工创建采购需求单，支持商品验证和金额计算
- **订单状态管理**：完整的状态流转机制，包括待审核、已通过、已驳回、采购中、已到货
- **权限控制**：基于角色的访问控制，确保数据安全和操作合规
- **审计追踪**：完整的操作日志记录，支持追溯和合规要求

**章节来源**
- [database/collections/purchase_order.js:1-167](file://database/collections/purchase_order.js#L1-L167)
- [database/collections/purchase_order_item.js:1-147](file://database/collections/purchase_order_item.js#L1-L147)
- [database/collections/audit_log.js:1-90](file://database/collections/audit_log.js#L1-L90)

## 架构概览
采购管理API采用分层架构设计，通过云函数实现业务逻辑，数据库集合提供数据持久化，前端页面通过云函数调用实现用户交互。

```mermaid
sequenceDiagram
participant User as "用户"
participant Frontend as "前端页面"
participant CloudFunc as "云函数"
participant Database as "数据库集合"
User->>Frontend : 发起采购操作
Frontend->>CloudFunc : 调用云函数接口
CloudFunc->>Database : 读取/写入数据
Database-->>CloudFunc : 返回数据结果
CloudFunc-->>Frontend : 返回处理结果
Frontend-->>User : 显示操作反馈
Note over CloudFunc,Database : 云函数负责业务逻辑验证和数据处理
Note over Frontend : 前端负责用户界面展示和交互
```

**图表来源**
- [cloudfunctions/purchase/createPurchaseOrder/index.js:34-204](file://cloudfunctions/purchase/createPurchaseOrder/index.js#L34-L204)
- [cloudfunctions/purchase/getMyPurchaseOrders/index.js:18-105](file://cloudfunctions/purchase/getMyPurchaseOrders/index.js#L18-L105)

## 详细组件分析

### 采购需求提报接口
采购需求提报是采购流程的第一步，允许门店员工提交采购申请。

#### 接口规范
- **功能**：创建采购需求单，计算提报金额，生成订单编号
- **输入参数**：商品清单、备注信息
- **输出结果**：订单ID和订单号

#### 业务流程
```mermaid
flowchart TD
Start([开始提报]) --> ValidateParams["验证参数<br/>检查商品清单"]
ValidateParams --> GetConfig["获取系统配置<br/>单次提报上限"]
GetConfig --> GetUser["获取用户信息<br/>验证门店关联"]
GetUser --> VerifyProducts["验证商品<br/>检查库存状态"]
VerifyProducts --> CalcAmount["计算金额<br/>零售价×数量"]
CalcAmount --> GenOrderNo["生成订单编号<br/>PO_YYYYMMDDHHmmss_XXX"]
GenOrderNo --> CreateOrder["创建采购订单<br/>状态=PENDING_AUDIT"]
CreateOrder --> CreateItems["创建订单明细"]
CreateItems --> Success([提报成功])
ValidateParams --> |参数错误| Error1["返回错误信息"]
GetUser --> |用户无效| Error2["返回认证错误"]
VerifyProducts --> |商品无效| Error3["返回商品错误"]
```

**图表来源**
- [cloudfunctions/purchase/createPurchaseOrder/index.js:34-204](file://cloudfunctions/purchase/createPurchaseOrder/index.js#L34-L204)

#### 权限控制
- 仅限门店员工和店长操作
- 必须关联有效门店
- 支持通过userId或openid识别用户身份

#### 数据验证
- 商品数量必须大于0
- 商品状态必须为ENABLED
- 单次提报商品种类不超过系统配置上限

**章节来源**
- [cloudfunctions/purchase/createPurchaseOrder/index.js:1-205](file://cloudfunctions/purchase/createPurchaseOrder/index.js#L1-L205)

### 我的采购订单接口
提供用户个人的采购订单查询功能，支持分页和状态筛选。

#### 接口规范
- **功能**：查询当前用户的采购订单列表
- **输入参数**：分页参数、状态筛选、时间范围
- **输出结果**：订单列表、总数统计

#### 查询逻辑
```mermaid
flowchart TD
QueryStart([查询开始]) --> BuildFilter["构建查询条件<br/>用户ID+状态+时间"]
BuildFilter --> CountTotal["统计总数"]
CountTotal --> Paginate["分页查询<br/>skip+limit"]
Paginate --> FormatAmount["格式化金额<br/>分转元"]
FormatAmount --> ReturnResult["返回结果"]
BuildFilter --> |无条件| QueryAll["查询所有订单"]
QueryAll --> CountTotal
```

**图表来源**
- [cloudfunctions/purchase/getMyPurchaseOrders/index.js:18-105](file://cloudfunctions/purchase/getMyPurchaseOrders/index.js#L18-L105)

**章节来源**
- [cloudfunctions/purchase/getMyPurchaseOrders/index.js:1-106](file://cloudfunctions/purchase/getMyPurchaseOrders/index.js#L1-L106)

### 订单详情接口
获取指定订单的详细信息，包括商品明细和审核历史。

#### 接口规范
- **功能**：获取订单详情、商品明细、审核历史
- **输入参数**：订单ID
- **输出结果**：订单信息、明细列表、审核记录

#### 权限验证
```mermaid
flowchart TD
CheckRole[检查用户角色] --> IsAssistant{是否店员?}
IsAssistant --> |是| CheckApplicant{是否申请人?}
CheckApplicant --> |否| Deny1[拒绝访问]
CheckApplicant --> |是| Allow1[允许访问]
IsAssistant --> |否| IsManager{是否店长?}
IsManager --> |是| CheckStore{是否同门店?}
CheckStore --> |否| Deny2[拒绝访问]
CheckStore --> |是| Allow2[允许访问]
IsManager --> |否| IsOther{其他角色?}
IsOther --> |是| Allow3[允许访问]
IsOther --> |否| Deny3[拒绝访问]
```

**图表来源**
- [cloudfunctions/purchase/getPurchaseOrderDetail/index.js:70-77](file://cloudfunctions/purchase/getPurchaseOrderDetail/index.js#L70-L77)

**章节来源**
- [cloudfunctions/purchase/getPurchaseOrderDetail/index.js:1-117](file://cloudfunctions/purchase/getPurchaseOrderDetail/index.js#L1-L117)

### 重新提报接口
允许申请人对被驳回的订单进行重新提报。

#### 接口规范
- **功能**：重新提交被驳回的订单
- **输入参数**：订单ID、新的商品清单、备注
- **输出结果**：重新提报结果

#### 重新提报流程
```mermaid
sequenceDiagram
participant User as "申请人"
participant API as "重新提报接口"
participant DB as "数据库"
User->>API : 提交重新提报请求
API->>DB : 查询原订单状态
DB-->>API : 返回订单状态=REJECTED
API->>API : 验证申请人身份
API->>DB : 删除旧明细
API->>DB : 创建新明细
API->>DB : 更新订单状态为PENDING_AUDIT
API-->>User : 返回重新提报成功
```

**图表来源**
- [cloudfunctions/purchase/resubmitPurchaseOrder/index.js:76-84](file://cloudfunctions/purchase/resubmitPurchaseOrder/index.js#L76-L84)

**章节来源**
- [cloudfunctions/purchase/resubmitPurchaseOrder/index.js:1-171](file://cloudfunctions/purchase/resubmitPurchaseOrder/index.js#L1-L171)

### 全部采购订单接口
采购岗位查看所有采购订单的功能，支持多维度筛选。

#### 接口规范
- **功能**：采购岗位查看所有采购订单
- **输入参数**：分页参数、状态筛选、门店筛选、关键字搜索
- **输出结果**：订单列表、统计信息

#### 筛选条件
- 状态过滤：支持按订单状态筛选
- 门店过滤：支持按门店ID筛选
- 时间过滤：支持按创建时间范围筛选
- 关键字搜索：支持按订单号或门店名称模糊搜索

**章节来源**
- [cloudfunctions/purchasing/getAllPurchaseOrders/index.js:1-97](file://cloudfunctions/purchasing/getAllPurchaseOrders/index.js#L1-L97)

### 审核订单接口
审核岗位对采购订单进行审核操作。

#### 接口规范
- **功能**：审核采购订单（通过/驳回）
- **输入参数**：订单ID、操作类型、审核备注、驳回原因
- **输出结果**：审核结果

#### 审核流程
```mermaid
flowchart TD
AuditStart([开始审核]) --> ValidateAction["验证操作类型<br/>APPROVE/REJECT"]
ValidateAction --> CheckRole["检查审核权限<br/>AUDITOR/SUPER_ADMIN/BOSS"]
CheckRole --> CheckOrder["检查订单状态<br/>必须为PENDING_AUDIT"]
CheckOrder --> ExecuteAudit["执行审核操作"]
ExecuteAudit --> UpdateOrder["更新订单状态"]
UpdateOrder --> LogAudit["记录审核日志"]
LogAudit --> AuditSuccess([审核完成])
ValidateAction --> |操作非法| AuditError1["返回错误"]
CheckRole --> |权限不足| AuditError2["返回权限错误"]
CheckOrder --> |状态不符| AuditError3["返回状态错误"]
```

**图表来源**
- [cloudfunctions/audit/auditOrder/index.js:26-124](file://cloudfunctions/audit/auditOrder/index.js#L26-L124)

**章节来源**
- [cloudfunctions/audit/auditOrder/index.js:1-130](file://cloudfunctions/audit/auditOrder/index.js#L1-L130)

### 采购执行接口
采购岗位执行采购操作，更新实际采购信息。

#### 接口规范
- **功能**：执行采购，更新实际采购数量和价格
- **输入参数**：订单ID、明细执行信息
- **输出结果**：执行结果和实际金额

#### 执行逻辑
```mermaid
flowchart TD
ExecStart([开始执行]) --> ValidateItems["验证执行明细<br/>数量和价格"]
ValidateItems --> CheckStatus["检查订单状态<br/>必须为APPROVED"]
CheckStatus --> UpdateItems["更新明细信息<br/>实际数量/价格/小计"]
UpdateItems --> CalcTotal["计算总金额"]
CalcTotal --> UpdateOrder["更新订单状态为PURCHASING"]
UpdateOrder --> ExecSuccess([执行完成])
ValidateItems --> |参数错误| ExecError1["返回错误"]
CheckStatus --> |状态不符| ExecError2["返回错误"]
```

**图表来源**
- [cloudfunctions/purchasing/executePurchase/index.js:82-148](file://cloudfunctions/purchasing/executePurchase/index.js#L82-L148)

**章节来源**
- [cloudfunctions/purchasing/executePurchase/index.js:1-155](file://cloudfunctions/purchasing/executePurchase/index.js#L1-L155)

### 到货确认接口
采购岗位标记订单到货状态。

#### 接口规范
- **功能**：标记订单到货状态（待到货/已到货）
- **输入参数**：订单ID、签收确认标志
- **输出结果**：确认结果

#### 状态转换
```mermaid
stateDiagram-v2
[*] --> PURCHASING : 采购中
PURCHASING --> PENDING_DELIVERY : 标记待到货
PENDING_DELIVERY --> DELIVERED : 签收确认
DELIVERED --> [*] : 终态
note right of PURCHASING
订单已完成采购
等待发货
end note
note right of PENDING_DELIVERY
已发货
等待签收
end note
note right of DELIVERED
货物已送达
流程结束
end note
```

**图表来源**
- [cloudfunctions/purchasing/markDelivered/index.js:73-113](file://cloudfunctions/purchasing/markDelivered/index.js#L73-L113)

**章节来源**
- [cloudfunctions/purchasing/markDelivered/index.js:1-120](file://cloudfunctions/purchasing/markDelivered/index.js#L1-L120)

### 审核历史接口
获取订单的完整审核历史记录。

#### 接口规范
- **功能**：查询订单审核历史
- **输入参数**：订单ID
- **输出结果**：审核记录列表

**章节来源**
- [cloudfunctions/audit/getAuditHistory/index.js:1-41](file://cloudfunctions/audit/getAuditHistory/index.js#L1-L41)

## 依赖关系分析

### 数据模型依赖
采购管理API的数据模型具有清晰的依赖关系：

```mermaid
erDiagram
PURCHASE_ORDER {
string order_no PK
ObjectId store_id FK
ObjectId applicant_id FK
enum status
number report_amount
number actual_amount
date created_at
date updated_at
}
PURCHASE_ORDER_ITEM {
ObjectId order_id FK
ObjectId product_id FK
number quantity
number purchase_price
number actual_quantity
number actual_price
number subtotal_report
number subtotal_actual
date created_at
date updated_at
}
AUDIT_LOG {
ObjectId order_id FK
ObjectId auditor_id FK
enum action
string remark
string reject_reason
date created_at
}
USER {
ObjectId _id PK
string role
ObjectId store_id FK
}
STORE {
ObjectId _id PK
string name
}
PRODUCT {
ObjectId _id PK
string name
number retail_price
number purchase_price
enum status
}
PURCHASE_ORDER ||--o{ PURCHASE_ORDER_ITEM : "包含"
PURCHASE_ORDER ||--o{ AUDIT_LOG : "产生"
USER ||--o{ PURCHASE_ORDER : "创建"
STORE ||--o{ PURCHASE_ORDER : "拥有"
PRODUCT ||--o{ PURCHASE_ORDER_ITEM : "被采购"
```

**图表来源**
- [database/collections/purchase_order.js:21-146](file://database/collections/purchase_order.js#L21-L146)
- [database/collections/purchase_order_item.js:17-144](file://database/collections/purchase_order_item.js#L17-L144)
- [database/collections/audit_log.js:9-89](file://database/collections/audit_log.js#L9-L89)

### 云函数依赖关系
```mermaid
graph LR
subgraph "采购相关"
CreatePO["createPurchaseOrder"]
MyOrders["getMyPurchaseOrders"]
OrderDetail["getPurchaseOrderDetail"]
Resubmit["resubmitPurchaseOrder"]
end
subgraph "审核相关"
AuditOrder["auditOrder"]
AuditHistory["getAuditHistory"]
end
subgraph "采购执行"
ExecutePurchase["executePurchase"]
MarkDelivered["markDelivered"]
GetAllOrders["getAllPurchaseOrders"]
end
CreatePO --> PurchaseOrder["purchase_order"]
CreatePO --> PurchaseItem["purchase_order_item"]
MyOrders --> PurchaseOrder
OrderDetail --> PurchaseOrder
OrderDetail --> PurchaseItem
OrderDetail --> AuditLog["audit_log"]
Resubmit --> PurchaseOrder
Resubmit --> PurchaseItem
AuditOrder --> PurchaseOrder
AuditOrder --> AuditLog
ExecutePurchase --> PurchaseOrder
ExecutePurchase --> PurchaseItem
MarkDelivered --> PurchaseOrder
GetAllOrders --> PurchaseOrder
AuditHistory --> AuditLog
```

**图表来源**
- [cloudfunctions/purchase/createPurchaseOrder/index.js:163-189](file://cloudfunctions/purchase/createPurchaseOrder/index.js#L163-L189)
- [cloudfunctions/audit/auditOrder/index.js:94-118](file://cloudfunctions/audit/auditOrder/index.js#L94-L118)

**章节来源**
- [database/collections/purchase_order.js:1-167](file://database/collections/purchase_order.js#L1-L167)
- [database/collections/purchase_order_item.js:1-147](file://database/collections/purchase_order_item.js#L1-L147)
- [database/collections/audit_log.js:1-90](file://database/collections/audit_log.js#L1-L90)

## 性能考虑
采购管理API在设计时充分考虑了性能优化：

### 数据库索引策略
- **采购订单索引**：订单号唯一索引、状态+时间复合索引、申请人+状态索引
- **订单明细索引**：订单ID索引、商品ID索引
- **审核日志索引**：订单ID+时间索引、审核人+时间索引

### 查询优化
- 使用分页查询避免大数据量查询
- 合理使用索引提高查询性能
- 数金额字段统一存储为分，前端转换为元显示

### 缓存策略
- 订单状态统计结果可缓存
- 用户权限信息可短期缓存
- 商品信息可缓存以减少重复查询

## 故障排除指南

### 常见错误类型
1. **认证错误**：用户不存在或账号停用
2. **权限错误**：无权访问特定订单或执行操作
3. **参数错误**：缺少必要参数或参数格式不正确
4. **状态错误**：订单状态不符合操作要求
5. **业务错误**：商品状态异常或数量验证失败

### 错误处理流程
```mermaid
flowchart TD
ErrorStart([发生错误]) --> CheckErrorCode["检查错误码"]
CheckErrorCode --> AuthError{认证错误?}
AuthError --> |是| HandleAuth["处理认证错误<br/>返回401"]
AuthError --> |否| PermError{权限错误?}
PermError --> |是| HandlePerm["处理权限错误<br/>返回403"]
PermError --> |否| ParamError{参数错误?}
ParamError --> |是| HandleParam["处理参数错误<br/>返回400"]
ParamError --> |否| BusinessError{业务错误?}
BusinessError --> |是| HandleBusiness["处理业务错误<br/>返回400"]
BusinessError --> |否| ServerError["服务器错误<br/>返回500"]
HandleAuth --> ErrorEnd([错误处理完成])
HandlePerm --> ErrorEnd
HandleParam --> ErrorEnd
HandleBusiness --> ErrorEnd
ServerError --> ErrorEnd
```

**图表来源**
- [cloudfunctions/purchase/createPurchaseOrder/index.js:86-88](file://cloudfunctions/purchase/createPurchaseOrder/index.js#L86-L88)
- [cloudfunctions/audit/auditOrder/index.js:66-73](file://cloudfunctions/audit/auditOrder/index.js#L66-L73)

### 调试建议
- 检查用户身份验证状态
- 验证订单状态是否符合预期
- 确认操作权限是否满足要求
- 查看数据库连接和查询性能
- 检查云函数日志输出

**章节来源**
- [cloudfunctions/purchase/createPurchaseOrder/index.js:200-203](file://cloudfunctions/purchase/createPurchaseOrder/index.js#L200-L203)
- [cloudfunctions/audit/auditOrder/index.js:125-128](file://cloudfunctions/audit/auditOrder/index.js#L125-L128)

## 结论
采购管理API模块提供了完整的采购业务解决方案，涵盖了从需求提报到到货确认的全流程管理。系统采用分层架构设计，具有清晰的权限控制、完善的审计日志和良好的扩展性。通过合理的数据模型设计和性能优化策略，能够满足多门店、多角色的复杂业务场景需求。

## 附录

### API接口一览表
| 接口名称 | 云函数路径 | 主要功能 | 调用方角色 |
|---------|-----------|----------|-----------|
| 创建采购订单 | purchase/createPurchaseOrder | 采购需求提报 | 门店员工/店长 |
| 我的采购订单 | purchase/getMyPurchaseOrders | 查询个人订单 | 所有用户 |
| 订单详情 | purchase/getPurchaseOrderDetail | 查看订单详情 | 申请人/门店管理员 |
| 重新提报 | purchase/resubmitPurchaseOrder | 重新提交被驳回订单 | 申请人 |
| 审核订单 | audit/auditOrder | 审核采购订单 | 审核岗/老板 |
| 执行采购 | purchasing/executePurchase | 采购执行 | 采购岗 |
| 到货确认 | purchasing/markDelivered | 标记到货状态 | 采购岗 |
| 全部订单 | purchasing/getAllPurchaseOrders | 查看所有订单 | 采购岗 |
| 审核历史 | audit/getAuditHistory | 获取审核记录 | 审核相关角色 |

### 状态流转图
```mermaid
graph TD
PENDING_AUDIT["待审核<br/>PENDING_AUDIT"] --> APPROVED["已通过<br/>APPROVED"]
PENDING_AUDIT --> REJECTED["已驳回<br/>REJECTED"]
APPROVED --> PURCHASING["采购中<br/>PURCHASING"]
PURCHASING --> PENDING_DELIVERY["待到货<br/>PENDING_DELIVERY"]
PENDING_DELIVERY --> DELIVERED["已到货<br/>DELIVERED"]
REJECTED --> PENDING_AUDIT
style PENDING_AUDIT fill:#ffeb3b
style APPROVED fill:#4caf50
style REJECTED fill:#f44336
style PURCHASING fill:#2196f3
style PENDING_DELIVERY fill:#ff9800
style DELIVERED fill:#9c27b0
```

### 权限矩阵
| 操作 | 申请人 | 门店管理员 | 审核岗 | 采购岗 | 超级管理员 | 老板 |
|------|--------|------------|--------|--------|------------|------|
| 创建订单 | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ |
| 查看个人订单 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 查看订单详情 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 重新提报 | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ |
| 审核订单 | ✗ | ✗ | ✓ | ✗ | ✓ | ✓ |
| 执行采购 | ✗ | ✗ | ✗ | ✓ | ✓ | ✗ |
| 标记到货 | ✗ | ✗ | ✗ | ✓ | ✓ | ✗ |
| 查看所有订单 | ✗ | ✗ | ✗ | ✓ | ✓ | ✓ |