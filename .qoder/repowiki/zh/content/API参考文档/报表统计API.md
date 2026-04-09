# 报表统计API

<cite>
**本文档引用的文件**
- [getBossDashboard/index.js](file://cloudfunctions/report/getBossDashboard/index.js)
- [getMonthlyReport/index.js](file://cloudfunctions/report/getMonthlyReport/index.js)
- [getMultiDimensionReport/index.js](file://cloudfunctions/report/getMultiDimensionReport/index.js)
- [getStorePurchaseStats/index.js](file://cloudfunctions/report/getStorePurchaseStats/index.js)
- [getAuditorPurchaseStats/index.js](file://cloudfunctions/report/getAuditorPurchaseStats/index.js)
- [purchase_order.js](file://database/collections/purchase_order.js)
- [store.js](file://database/collections/store.js)
- [user.js](file://database/collections/user.js)
- [purchase_order_item.js](file://database/collections/purchase_order_item.js)
- [boss-dashboard.js](file://backup/ui-20260331114651/pages/report/boss-dashboard.js)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构概览](#架构概览)
5. [详细组件分析](#详细组件分析)
6. [依赖分析](#依赖分析)
7. [性能考虑](#性能考虑)
8. [故障排除指南](#故障排除指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本文件为门店采购管理系统中的报表统计API模块提供完整的技术文档。涵盖老板仪表盘、月度报表、多维度分析、门店采购统计、审核员采购统计等报表接口的详细说明。内容包括数据聚合逻辑、统计维度与时间范围、计算规则、权限控制、数据准确性与实时性保障，以及查询示例和数据格式说明。

## 项目结构
报表统计API位于云函数目录下的report子目录，每个报表类型对应一个独立的云函数，分别处理不同的业务场景与权限要求。

```mermaid
graph TB
subgraph "云函数层"
GD["getBossDashboard<br/>老板仪表盘"]
MR["getMonthlyReport<br/>月度报表"]
MD["getMultiDimensionReport<br/>多维度分析"]
SS["getStorePurchaseStats<br/>门店采购统计"]
AS["getAuditorPurchaseStats<br/>审核员采购统计"]
end
subgraph "数据库层"
PO["purchase_order<br/>采购订单"]
POI["purchase_order_item<br/>采购订单明细"]
ST["store<br/>门店"]
US["user<br/>用户"]
end
GD --> PO
MR --> PO
MD --> PO
MD --> POI
SS --> PO
SS --> POI
AS --> PO
GD --> ST
MR --> ST
SS --> ST
AS --> ST
GD --> US
MR --> US
MD --> US
SS --> US
AS --> US
```

**图表来源**
- [getBossDashboard/index.js:1-217](file://cloudfunctions/report/getBossDashboard/index.js#L1-L217)
- [getMonthlyReport/index.js:1-232](file://cloudfunctions/report/getMonthlyReport/index.js#L1-L232)
- [getMultiDimensionReport/index.js:1-250](file://cloudfunctions/report/getMultiDimensionReport/index.js#L1-L250)
- [getStorePurchaseStats/index.js:1-238](file://cloudfunctions/report/getStorePurchaseStats/index.js#L1-L238)
- [getAuditorPurchaseStats/index.js:1-190](file://cloudfunctions/report/getAuditorPurchaseStats/index.js#L1-L190)
- [purchase_order.js:1-167](file://database/collections/purchase_order.js#L1-L167)
- [purchase_order_item.js:1-147](file://database/collections/purchase_order_item.js#L1-L147)
- [store.js:1-105](file://database/collections/store.js#L1-L105)
- [user.js:1-179](file://database/collections/user.js#L1-L179)

**章节来源**
- [getBossDashboard/index.js:1-217](file://cloudfunctions/report/getBossDashboard/index.js#L1-L217)
- [getMonthlyReport/index.js:1-232](file://cloudfunctions/report/getMonthlyReport/index.js#L1-L232)
- [getMultiDimensionReport/index.js:1-250](file://cloudfunctions/report/getMultiDimensionReport/index.js#L1-L250)
- [getStorePurchaseStats/index.js:1-238](file://cloudfunctions/report/getStorePurchaseStats/index.js#L1-L238)
- [getAuditorPurchaseStats/index.js:1-190](file://cloudfunctions/report/getAuditorPurchaseStats/index.js#L1-L190)

## 核心组件
本模块的核心由五个云函数组成，分别处理不同角色与维度的报表需求：

- 老板仪表盘：提供全局采购数据概览，包括今日新增订单、待审核、待采购，以及年度趋势分析
- 月度报表：支持按月/季度/年维度的收支对比分析，包含趋势、构成与门店明细
- 多维度分析：支持按门店、品牌、品类、差异率四个维度的聚合分析
- 门店采购统计：按门店维度统计订单状态、金额与类别分布，支持时间范围筛选
- 审核员采购统计：按审核员视角统计全系统或指定门店的采购执行情况

**章节来源**
- [getBossDashboard/index.js:38-216](file://cloudfunctions/report/getBossDashboard/index.js#L38-L216)
- [getMonthlyReport/index.js:27-231](file://cloudfunctions/report/getMonthlyReport/index.js#L27-L231)
- [getMultiDimensionReport/index.js:18-249](file://cloudfunctions/report/getMultiDimensionReport/index.js#L18-L249)
- [getStorePurchaseStats/index.js:22-237](file://cloudfunctions/report/getStorePurchaseStats/index.js#L22-L237)
- [getAuditorPurchaseStats/index.js:23-189](file://cloudfunctions/report/getAuditorPurchaseStats/index.js#L23-L189)

## 架构概览
报表统计API采用“云函数 + 数据库查询”的架构模式，所有报表逻辑在云端执行，确保数据一致性与权限控制。前端通过云调用获取报表数据，避免直接暴露数据库结构。

```mermaid
sequenceDiagram
participant FE as "前端页面"
participant CF as "云函数"
participant DB as "数据库"
participant AUTH as "鉴权服务"
FE->>AUTH : "获取用户上下文"
AUTH-->>FE : "返回OPENID/USER_ID"
FE->>CF : "调用报表云函数(带参数)"
CF->>DB : "按权限与条件查询"
DB-->>CF : "返回聚合结果"
CF-->>FE : "返回标准化报表数据"
```

**图表来源**
- [getBossDashboard/index.js:40-75](file://cloudfunctions/report/getBossDashboard/index.js#L40-L75)
- [getMonthlyReport/index.js:32-63](file://cloudfunctions/report/getMonthlyReport/index.js#L32-L63)
- [getMultiDimensionReport/index.js:22-54](file://cloudfunctions/report/getMultiDimensionReport/index.js#L22-L54)
- [getStorePurchaseStats/index.js:26-59](file://cloudfunctions/report/getStorePurchaseStats/index.js#L26-L59)
- [getAuditorPurchaseStats/index.js:27-61](file://cloudfunctions/report/getAuditorPurchaseStats/index.js#L27-L61)

## 详细组件分析

### 老板仪表盘 API
- 接口名称：report/getBossDashboard
- 功能概述：返回全局采购数据大盘，包含今日数据、本月数据与年度趋势
- 请求参数：
  - userId: 可选，超管场景下指定用户ID
- 时间范围：
  - 今日：当日00:00:00至23:59:59
  - 本月：当月1日00:00:00至月末23:59:59
  - 年度趋势：最近12个月，逐月统计
- 统计维度：
  - 今日：新增订单数、待审核数、待采购数
  - 本月：提报金额、实际执行金额、待执行金额、订单数量
  - 年度趋势：月度提报金额、实际执行金额、待执行金额
- 数据聚合逻辑：
  - 使用日期范围查询与字段投影，对report_amount与actual_amount进行累加
  - 年度趋势按月循环构建，确保12个月连续
- 权限控制：仅老板与超级管理员可访问
- 数据格式示例：
  - today.new_orders: number
  - today.pending_audit: number
  - today.pending_purchase: number
  - month.report_amount: number
  - month.actual_amount: number
  - month.pending_amount: number
  - month.order_count: number
  - year_trend[].month: string
  - year_trend[].report_amount: number
  - year_trend[].actual_amount: number
  - year_trend[].pending_amount: number

```mermaid
flowchart TD
Start(["请求进入"]) --> GetUser["获取用户上下文"]
GetUser --> CheckRole{"是否老板/超管?"}
CheckRole --> |否| Deny["返回403权限不足"]
CheckRole --> |是| Today["统计今日数据"]
Today --> Month["统计本月数据"]
Month --> YearTrend["生成年度趋势(12个月)"]
YearTrend --> Return["返回报表数据"]
```

**图表来源**
- [getBossDashboard/index.js:38-216](file://cloudfunctions/report/getBossDashboard/index.js#L38-L216)

**章节来源**
- [getBossDashboard/index.js:38-216](file://cloudfunctions/report/getBossDashboard/index.js#L38-L216)

### 月度报表 API
- 接口名称：report/getMonthlyReport
- 功能概述：按月/季度/年维度生成收支对比报表，包含概览、趋势、构成与门店明细
- 请求参数：
  - year: 年份，默认当前年
  - month: 月份，默认当前月
  - viewType: 显示类型，MONTH/QUARTER/YEAR，默认MONTH
- 时间范围：
  - 根据viewType确定起止月份，逐月统计
- 统计维度：
  - 概览：累计提报金额、实际执行金额、待执行金额、差额、差额率
  - 趋势：各月提报、实际、待执行金额
  - 构成：各月实际与待执行金额占比
  - 门店明细：各门店提报、实际、待执行金额及差额率
- 数据聚合逻辑：
  - 先按月统计各类金额，再按门店遍历统计
  - 差额率=差额/提报金额*100，提报金额为0时差额率为0
- 权限控制：仅老板与超级管理员可访问
- 数据格式示例：
  - overview.report_amount: number
  - overview.actual_amount: number
  - overview.pending_amount: number
  - overview.difference: number
  - overview.difference_rate: number
  - trend[].period: string
  - trend[].report_amount: number
  - trend[].actual_amount: number
  - trend[].pending_amount: number
  - composition[].actual_amount: number
  - composition[].pending_amount: number
  - details[].store_name: string
  - details[].report_amount: number
  - details[].actual_amount: number
  - details[].pending_amount: number
  - details[].difference: number
  - details[].difference_rate: string

```mermaid
flowchart TD
Start(["请求进入"]) --> ParseParams["解析year/month/viewType"]
ParseParams --> GetStores["获取启用门店列表"]
GetStores --> LoopMonths["遍历起止月份"]
LoopMonths --> CalcMonth["统计当月提报/实际/待执行"]
CalcMonth --> Acc["累计概览数据"]
Acc --> NextMonth{"还有月份?"}
NextMonth --> |是| LoopMonths
NextMonth --> |否| StoreDetails["按门店统计明细"]
StoreDetails --> Return["返回报表数据"]
```

**图表来源**
- [getMonthlyReport/index.js:27-231](file://cloudfunctions/report/getMonthlyReport/index.js#L27-L231)

**章节来源**
- [getMonthlyReport/index.js:27-231](file://cloudfunctions/report/getMonthlyReport/index.js#L27-L231)

### 多维度分析 API
- 接口名称：report/getMultiDimensionReport
- 功能概述：支持按门店、品牌、品类、差异率四个维度的聚合分析
- 请求参数：
  - dimension: 维度类型，STORE/BRAND/CATEGORY/DIFFERENCE
  - startDate: 开始日期
  - endDate: 结束日期
  - topN: 返回前N条记录，默认10
- 时间范围：根据startDate与endDate动态构建查询条件
- 统计维度：
  - STORE：按门店统计订单数、提报金额、实际金额、待执行金额、差额与差额率
  - BRAND：按品牌统计订单数、采购数量、实际金额，并计算占比
  - CATEGORY：按品类统计订单数、采购数量、实际金额、待执行金额，并计算占比
  - DIFFERENCE：筛选差额率超过阈值的订单，按差额率降序排列
- 数据聚合逻辑：
  - STORE：直接按store_id分组统计
  - BRAND：先获取订单ID列表，再关联明细表按brand分组统计
  - CATEGORY：先获取订单ID列表，再关联明细表按category_name分组统计
  - DIFFERENCE：对已到货订单计算差额率并筛选
- 权限控制：仅老板与超级管理员可访问
- 数据格式示例：
  - STORE：store_name, order_count, report_amount, actual_amount, pending_amount, difference, difference_rate
  - BRAND：brand, order_count, purchase_quantity, actual_amount, proportion
  - CATEGORY：category_name, order_count, purchase_quantity, actual_amount, pending_amount, proportion
  - DIFFERENCE：order_no, store_name, report_amount, actual_amount, difference, difference_rate

```mermaid
flowchart TD
Start(["请求进入"]) --> BuildTime["构建时间查询条件"]
BuildTime --> CheckDim{"选择维度"}
CheckDim --> |STORE| StoreGroup["按门店分组统计"]
CheckDim --> |BRAND| BrandGroup["按品牌分组统计"]
CheckDim --> |CATEGORY| CatGroup["按品类分组统计"]
CheckDim --> |DIFFERENCE| DiffFilter["筛选高差额率订单"]
StoreGroup --> Sort["按实际金额排序"]
BrandGroup --> Sort
CatGroup --> Sort
DiffFilter --> Sort
Sort --> Limit["截取topN"]
Limit --> Return["返回结果"]
```

**图表来源**
- [getMultiDimensionReport/index.js:18-249](file://cloudfunctions/report/getMultiDimensionReport/index.js#L18-L249)

**章节来源**
- [getMultiDimensionReport/index.js:18-249](file://cloudfunctions/report/getMultiDimensionReport/index.js#L18-L249)

### 门店采购统计 API
- 接口名称：report/getStorePurchaseStats
- 功能概述：按门店维度统计采购执行情况，支持时间范围筛选
- 请求参数：
  - storeId: 门店ID，老板可指定查看其他门店
  - startDate: 开始日期
  - endDate: 结束日期
- 权限控制：
  - 店长：仅能查看自己所在门店数据
  - 老板：可查看指定门店数据（通过storeId参数）
  - 超级管理员：可查看所有数据
- 统计维度：
  - 摘要：订单总数、各状态订单数、提报金额、实际执行金额、差额、差额率
  - 月度趋势：近6个月的提报与实际金额趋势
  - 类别统计：按品类统计订单数与金额，取前10
- 数据聚合逻辑：
  - 摘要：按状态计数，金额累加
  - 趋势：按月统计提报与实际金额
  - 类别：先获取订单ID列表，再关联明细表按category_name分组统计
- 数据格式示例：
  - summary.total_orders: number
  - summary.pending_audit: number
  - summary.approved: number
  - summary.rejected: number
  - summary.purchased: number
  - summary.delivered: number
  - summary.report_amount: number
  - summary.actual_amount: number
  - summary.difference: number
  - summary.difference_rate: string
  - monthly_trend[].month: string
  - monthly_trend[].report_amount: number
  - monthly_trend[].actual_amount: number
  - category_stats[].category_name: string
  - category_stats[].order_count: number
  - category_stats[].report_amount: number
  - category_stats[].actual_amount: number

```mermaid
sequenceDiagram
participant FE as "前端"
participant CF as "云函数"
participant DB as "数据库"
FE->>CF : "storeId, startDate, endDate"
CF->>DB : "查询用户信息(OPENID/USER_ID)"
DB-->>CF : "返回用户角色与门店信息"
CF->>CF : "校验权限(店长/老板/超管)"
CF->>DB : "按门店与时间范围查询订单"
DB-->>CF : "返回订单列表"
CF->>CF : "统计摘要、趋势、类别"
CF-->>FE : "返回报表数据"
```

**图表来源**
- [getStorePurchaseStats/index.js:22-237](file://cloudfunctions/report/getStorePurchaseStats/index.js#L22-L237)

**章节来源**
- [getStorePurchaseStats/index.js:22-237](file://cloudfunctions/report/getStorePurchaseStats/index.js#L22-L237)

### 审核员采购统计 API
- 接口名称：report/getAuditorPurchaseStats
- 功能概述：按审核员视角统计采购执行情况，支持按门店与年月筛选
- 请求参数：
  - storeId: 门店ID（可选）
  - yearMonth: 年-月格式（可选）
- 权限控制：审核员、老板、超级管理员可访问
- 统计维度：
  - 摘要：订单总数、各状态订单数、提报金额、实际执行金额、待执行金额
  - 门店列表：根据筛选条件返回门店名称
- 数据聚合逻辑：
  - 提报金额：除驳回订单外的所有订单提报金额累加
  - 实际执行金额：已到货订单的实际金额累加，若无实际金额则用提报金额代替
  - 待执行金额：待审核、已通过、采购中、待到货等状态的提报金额累加
- 数据格式示例：
  - summary.total_orders: number
  - summary.pending_audit: number
  - summary.approved: number
  - summary.rejected: number
  - summary.purchasing: number
  - summary.pending_delivery: number
  - summary.delivered: number
  - summary.report_amount: number
  - summary.actual_amount: number
  - summary.pending_amount: number
  - stores[].name: string

```mermaid
flowchart TD
Start(["请求进入"]) --> CheckRole["校验审核员/老板/超管权限"]
CheckRole --> BuildQuery["构建查询条件(门店+年月)"]
BuildQuery --> FetchOrders["查询订单列表"]
FetchOrders --> CalcStats["统计各状态与金额"]
CalcStats --> FillActual["填充实际金额(如缺失)"]
FillActual --> Return["返回报表数据"]
```

**图表来源**
- [getAuditorPurchaseStats/index.js:23-189](file://cloudfunctions/report/getAuditorPurchaseStats/index.js#L23-L189)

**章节来源**
- [getAuditorPurchaseStats/index.js:23-189](file://cloudfunctions/report/getAuditorPurchaseStats/index.js#L23-L189)

## 依赖分析
报表统计API依赖于以下数据库集合与字段：

```mermaid
erDiagram
USER {
string phone
string name
enum role
object store_id
enum status
}
STORE {
string store_no
string name
string address
enum status
}
PURCHASE_ORDER {
string order_no
object store_id
string store_name
object applicant_id
string status
number report_amount
number actual_amount
date created_at
}
PURCHASE_ORDER_ITEM {
object order_id
object product_id
string product_no
string product_name
string category_name
string brand
number quantity
number purchase_price
number subtotal_report
number actual_quantity
number actual_price
number subtotal_actual
}
USER ||--o{ PURCHASE_ORDER : "申请"
STORE ||--o{ PURCHASE_ORDER : "拥有"
PURCHASE_ORDER ||--o{ PURCHASE_ORDER_ITEM : "包含"
```

**图表来源**
- [user.js:22-179](file://database/collections/user.js#L22-L179)
- [store.js:19-105](file://database/collections/store.js#L19-L105)
- [purchase_order.js:21-167](file://database/collections/purchase_order.js#L21-L167)
- [purchase_order_item.js:17-147](file://database/collections/purchase_order_item.js#L17-L147)

**章节来源**
- [user.js:22-179](file://database/collections/user.js#L22-L179)
- [store.js:19-105](file://database/collections/store.js#L19-L105)
- [purchase_order.js:21-167](file://database/collections/purchase_order.js#L21-L167)
- [purchase_order_item.js:17-147](file://database/collections/purchase_order_item.js#L17-L147)

## 性能考虑
- 数据库存取优化：
  - 使用字段投影减少网络传输，如仅获取report_amount与actual_amount字段
  - 利用现有索引（store_id+status+created_at、status+created_at、created_at等）提升查询效率
  - 对大结果集采用分批查询与累加计算，避免一次性加载过多数据
- 计算复杂度控制：
  - 年度趋势与多维度分析采用循环累加，时间复杂度O(n)，n为统计项数量
  - 多维统计通过订单ID列表关联明细表，避免嵌套查询
- 前端展示优化：
  - 金额统一以分为单位存储，前端按需格式化显示
  - 门店采购统计对类别统计结果进行截断(topN)，减少渲染压力

[本节为通用性能建议，无需特定文件引用]

## 故障排除指南
- 常见错误与处理：
  - 用户不存在：检查OPENID/USER_ID是否正确传递，确认用户状态为APPROVED
  - 权限不足：确认用户角色是否满足接口权限要求
  - 参数错误：检查时间范围、门店ID等参数格式
- 日志与调试：
  - 云函数内部捕获异常并返回标准错误响应
  - 建议在前端增加错误提示与重试机制
- 数据准确性验证：
  - 差额率计算：当提报金额为0时差额率为0，避免除零错误
  - 实际金额填充：若订单无实际金额且存在已到货状态，使用提报金额代替

**章节来源**
- [getBossDashboard/index.js:212-216](file://cloudfunctions/report/getBossDashboard/index.js#L212-L216)
- [getMonthlyReport/index.js:227-231](file://cloudfunctions/report/getMonthlyReport/index.js#L227-L231)
- [getMultiDimensionReport/index.js:245-249](file://cloudfunctions/report/getMultiDimensionReport/index.js#L245-L249)
- [getStorePurchaseStats/index.js:233-237](file://cloudfunctions/report/getStorePurchaseStats/index.js#L233-L237)
- [getAuditorPurchaseStats/index.js:185-189](file://cloudfunctions/report/getAuditorPurchaseStats/index.js#L185-L189)

## 结论
报表统计API模块通过清晰的角色权限控制与规范的数据聚合逻辑，为老板、审核员、店长等不同角色提供了全面的采购数据分析能力。模块设计注重性能与可维护性，结合数据库索引与字段投影策略，能够在保证数据准确性的同时提供良好的用户体验。

## 附录

### API权限矩阵
- 老板仪表盘：仅老板/超级管理员
- 月度报表：仅老板/超级管理员
- 多维度分析：仅老板/超级管理员
- 门店采购统计：店长/老板/超级管理员
- 审核员采购统计：审核员/老板/超级管理员

### 数据格式规范
- 金额字段：统一以分为单位存储，前端按需转换为元
- 时间字段：日期范围查询，结束时间包含当日23:59:59
- 百分比字段：保留两位小数字符串格式

### 前端调用示例
- 老板仪表盘调用：
  - 云函数名：report/getBossDashboard
  - 响应数据：today、month、year_trend
  - 参考实现：[boss-dashboard.js:7-11](file://backup/ui-20260331114651/pages/report/boss-dashboard.js#L7-L11)

**章节来源**
- [boss-dashboard.js:1-14](file://backup/ui-20260331114651/pages/report/boss-dashboard.js#L1-L14)