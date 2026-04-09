# 商品管理API

<cite>
**本文引用的文件**
- [createProduct/index.js](file://cloudfunctions/product/createProduct/index.js)
- [updateProduct/index.js](file://cloudfunctions/product/updateProduct/index.js)
- [getProductList/index.js](file://cloudfunctions/product/getProductList/index.js)
- [getProductDetail/index.js](file://cloudfunctions/product/getProductDetail/index.js)
- [getAllProducts/index.js](file://cloudfunctions/product/getAllProducts/index.js)
- [batchImport/index.js](file://cloudfunctions/product/batchImport/index.js)
- [importProducts/index.js](file://cloudfunctions/product/importProducts/index.js)
- [getImportTemplate/index.js](file://cloudfunctions/product/getImportTemplate/index.js)
- [batchUpdateImageUrl/index.js](file://cloudfunctions/product/batchUpdateImageUrl/index.js)
- [updateImageUrls/index.js](file://cloudfunctions/product/updateImageUrls/index.js)
- [product.js](file://database/collections/product.js)
- [README.md](file://README.md)
- [门店采购管理小程序_需求规格说明书.md](file://门店采购管理小程序_需求规格说明书.md)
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
本文件为商品管理API模块的完整技术文档，覆盖商品创建、更新、列表查询、详情获取、批量导入、模板下载、图片处理等能力。文档面向前后端开发者与测试人员，提供接口定义、参数说明、响应格式、业务逻辑、数据校验规则、事务与并发控制策略、图片存储与格式转换、以及Excel导入模板规范。

## 项目结构
商品管理相关代码主要位于云开发云函数目录下的 product 子目录，配合数据库集合定义与小程序前端页面协同工作。核心文件组织如下：
- 云函数：cloudfunctions/product/*，包含商品生命周期与导入相关接口
- 数据库集合：database/collections/product.js，定义商品集合字段、索引与默认权限
- 文档与说明：README.md、门店采购管理小程序_需求规格说明书.md

```mermaid
graph TB
subgraph "云函数-商品管理"
CF_create["createProduct<br/>创建商品"]
CF_update["updateProduct<br/>更新商品"]
CF_list["getProductList<br/>列表查询"]
CF_detail["getProductDetail<br/>详情获取"]
CF_all["getAllProducts<br/>全量同步"]
CF_batch_import["batchImport<br/>批量导入(直插)"]
CF_import["importProducts<br/>Excel导入"]
CF_template["getImportTemplate<br/>模板下载"]
CF_img_update["updateImageUrls<br/>图片URL格式化"]
CF_img_batch["batchUpdateImageUrl<br/>图片URL批量替换"]
end
subgraph "数据库"
DB_product["collection: product<br/>商品集合"]
DB_category["collection: product_category<br/>商品类别集合"]
DB_user["collection: user<br/>用户集合"]
DB_dv["collection: data_version<br/>数据版本"]
DB_sys["collection: system_config<br/>系统配置"]
end
CF_create --> DB_product
CF_create --> DB_category
CF_create --> DB_dv
CF_create --> DB_user
CF_update --> DB_product
CF_update --> DB_category
CF_update --> DB_dv
CF_update --> DB_user
CF_list --> DB_product
CF_detail --> DB_product
CF_all --> DB_product
CF_all --> DB_sys
CF_batch_import --> DB_product
CF_import --> DB_product
CF_import --> DB_user
CF_template --> DB_user
CF_img_update --> DB_product
CF_img_batch --> DB_product
```

图表来源
- [createProduct/index.js:1-152](file://cloudfunctions/product/createProduct/index.js#L1-L152)
- [updateProduct/index.js:1-152](file://cloudfunctions/product/updateProduct/index.js#L1-L152)
- [getProductList/index.js:1-97](file://cloudfunctions/product/getProductList/index.js#L1-L97)
- [getProductDetail/index.js:1-50](file://cloudfunctions/product/getProductDetail/index.js#L1-L50)
- [getAllProducts/index.js:1-82](file://cloudfunctions/product/getAllProducts/index.js#L1-L82)
- [batchImport/index.js:1-76](file://cloudfunctions/product/batchImport/index.js#L1-L76)
- [importProducts/index.js:1-376](file://cloudfunctions/product/importProducts/index.js#L1-L376)
- [getImportTemplate/index.js:1-110](file://cloudfunctions/product/getImportTemplate/index.js#L1-L110)
- [updateImageUrls/index.js:1-68](file://cloudfunctions/product/updateImageUrls/index.js#L1-L68)
- [batchUpdateImageUrl/index.js:1-99](file://cloudfunctions/product/batchUpdateImageUrl/index.js#L1-L99)
- [product.js:1-143](file://database/collections/product.js#L1-L143)

章节来源
- [README.md:128-171](file://README.md#L128-L171)

## 核心组件
- 商品集合 Schema：定义字段类型、约束、索引与默认权限，统一价格以“分”存储，避免浮点误差；提供版本号用于缓存控制；状态枚举为启用/禁用。
- 商品管理云函数：提供创建、更新、列表、详情、全量同步、批量导入、Excel导入、模板下载、图片URL格式化与批量替换等能力。
- 数据一致性与并发控制：通过版本号递增与数据版本表更新实现缓存失效；商品变更触发强制退出，确保客户端缓存一致性。
- 图片处理：支持图片URL格式标准化、跨环境ID替换、按行匹配Excel与图片上传结果。

章节来源
- [product.js:1-143](file://database/collections/product.js#L1-L143)
- [createProduct/index.js:1-152](file://cloudfunctions/product/createProduct/index.js#L1-L152)
- [updateProduct/index.js:1-152](file://cloudfunctions/product/updateProduct/index.js#L1-L152)
- [getProductList/index.js:1-97](file://cloudfunctions/product/getProductList/index.js#L1-L97)
- [getProductDetail/index.js:1-50](file://cloudfunctions/product/getProductDetail/index.js#L1-L50)
- [getAllProducts/index.js:1-82](file://cloudfunctions/product/getAllProducts/index.js#L1-L82)
- [batchImport/index.js:1-76](file://cloudfunctions/product/batchImport/index.js#L1-L76)
- [importProducts/index.js:1-376](file://cloudfunctions/product/importProducts/index.js#L1-L376)
- [getImportTemplate/index.js:1-110](file://cloudfunctions/product/getImportTemplate/index.js#L1-L110)
- [updateImageUrls/index.js:1-68](file://cloudfunctions/product/updateImageUrls/index.js#L1-L68)
- [batchUpdateImageUrl/index.js:1-99](file://cloudfunctions/product/batchUpdateImageUrl/index.js#L1-L99)

## 架构总览
商品管理API采用“云函数 + 云数据库 + 云存储”的架构，前端通过云调用访问云函数，云函数对数据库进行读写，并在必要时触发缓存失效与用户强制退出。

```mermaid
sequenceDiagram
participant FE as "前端应用"
participant CF as "云函数"
participant DB as "云数据库"
participant CS as "云存储"
FE->>CF : "调用商品管理接口"
CF->>DB : "读/写商品数据"
alt 需要图片
CF->>CS : "上传/下载图片"
CS-->>CF : "返回fileID或URL"
end
CF-->>FE : "返回标准响应{code,data,message}"
Note over CF,DB : "商品变更时更新数据版本并触发强制退出"
```

图表来源
- [createProduct/index.js:118-136](file://cloudfunctions/product/createProduct/index.js#L118-L136)
- [updateProduct/index.js:122-140](file://cloudfunctions/product/updateProduct/index.js#L122-L140)
- [importProducts/index.js:197-324](file://cloudfunctions/product/importProducts/index.js#L197-L324)

## 详细组件分析

### 接口总览与调用方式
- 云函数调用方式参考项目说明文档中的表格，GET/POST方法与路径对应各云函数名称。

章节来源
- [README.md:135-142](file://README.md#L135-L142)

### 创建商品 createProduct
- 请求方法：POST
- 云函数路径：cloudfunctions/product/createProduct/index.js
- 功能要点
  - 自动生成商品编号（含日期与序号）
  - 校验必填项：名称、类别、规格、价格（非负）
  - 化妆品类别必填品牌
  - 写入价格时转换为“分”
  - 成功后更新数据版本并触发强制退出
- 请求参数
  - name: string（必填，长度<=100）
  - categoryId: ObjectId（必填）
  - brand: string（化妆品类别必填）
  - spec: string（必填，长度<=50）
  - imageUrl: string（选填）
  - retailPrice: number（必填，>=0，单位元）
  - purchasePrice: number（必填，>=0，单位元）
- 响应
  - code: number（0表示成功）
  - data.productId: string（新建商品ID）
  - data.productNo: string（商品编号）

```mermaid
sequenceDiagram
participant FE as "前端"
participant CF as "createProduct"
participant DB as "数据库"
FE->>CF : "提交创建参数"
CF->>DB : "校验类别状态"
CF->>DB : "生成唯一商品编号"
CF->>DB : "写入商品记录价格转分为分"
CF->>DB : "更新数据版本"
CF->>DB : "强制退出所有已登录用户"
CF-->>FE : "返回{code,data,message}"
```

图表来源
- [createProduct/index.js:34-151](file://cloudfunctions/product/createProduct/index.js#L34-L151)

章节来源
- [createProduct/index.js:34-151](file://cloudfunctions/product/createProduct/index.js#L34-L151)

### 更新商品 updateProduct
- 请求方法：POST
- 云函数路径：cloudfunctions/product/updateProduct/index.js
- 功能要点
  - 支持部分字段更新（名称、类别、品牌、规格、图片、价格、状态）
  - 若更新类别为化妆品，品牌必填
  - 版本号+1，用于缓存失效
  - 成功后更新数据版本并触发强制退出
- 请求参数
  - id: string（必填）
  - name, categoryId, brand, spec, imageUrl, retailPrice, purchasePrice, status
- 响应
  - code: number（0表示成功）

```mermaid
sequenceDiagram
participant FE as "前端"
participant CF as "updateProduct"
participant DB as "数据库"
FE->>CF : "提交更新参数"
CF->>DB : "查询商品是否存在"
CF->>DB : "可选校验类别与品牌"
CF->>DB : "构造更新数据价格转分为分"
CF->>DB : "更新商品记录并version+1"
CF->>DB : "更新数据版本"
CF->>DB : "强制退出所有已登录用户"
CF-->>FE : "返回{code,message}"
```

图表来源
- [updateProduct/index.js:23-151](file://cloudfunctions/product/updateProduct/index.js#L23-L151)

章节来源
- [updateProduct/index.js:23-151](file://cloudfunctions/product/updateProduct/index.js#L23-L151)

### 获取商品列表 getProductList
- 请求方法：GET
- 云函数路径：cloudfunctions/product/getProductList/index.js
- 功能要点
  - 支持按类别、品牌、关键词（名称/编号）、状态筛选
  - 默认仅返回启用状态商品
  - 分页查询，按创建时间倒序
  - 价格从“分”还原为“元”返回
- 查询参数
  - page: number（默认1）
  - pageSize: number（默认20）
  - categoryId: string（选填）
  - brand: string（选填，忽略大小写）
  - keyword: string（选填，模糊匹配名称或编号）
  - status: string（选填，当showDisabled=true时生效）
  - showDisabled: boolean（默认false）
- 响应
  - data.list: 商品数组（价格为元）
  - data.total: 总数
  - data.page/pageSize: 分页信息

```mermaid
flowchart TD
Start(["进入列表查询"]) --> BuildQuery["构建查询条件<br/>类别/品牌/关键词/状态"]
BuildQuery --> CountTotal["查询总数"]
CountTotal --> Paginate["计算偏移并分页查询"]
Paginate --> ConvertPrice["价格从分转换为元"]
ConvertPrice --> Return["返回{code,data}"]
```

图表来源
- [getProductList/index.js:23-96](file://cloudfunctions/product/getProductList/index.js#L23-L96)

章节来源
- [getProductList/index.js:23-96](file://cloudfunctions/product/getProductList/index.js#L23-L96)

### 获取商品详情 getProductDetail
- 请求方法：GET
- 云函数路径：cloudfunctions/product/getProductDetail/index.js
- 功能要点
  - 根据ID获取商品详情
  - 价格从“分”还原为“元”返回
- 查询参数
  - id: string（必填）
- 响应
  - data: 商品对象（价格为元）

章节来源
- [getProductDetail/index.js:18-49](file://cloudfunctions/product/getProductDetail/index.js#L18-L49)

### 全量同步商品 getAllProducts
- 请求方法：GET
- 云函数路径：cloudfunctions/product/getAllProducts/index.js
- 功能要点
  - 用于全量同步商品数据
  - 返回系统配置中的商品版本号
  - 支持分页与“是否有更多”标记
- 查询参数
  - page: number（默认1）
  - pageSize: number（默认100）
- 响应
  - data.version: string（商品版本号）
  - data.products: array（商品列表）
  - data.total: number
  - data.hasMore: boolean

章节来源
- [getAllProducts/index.js:48-81](file://cloudfunctions/product/getAllProducts/index.js#L48-L81)

### 批量导入（直插）batchImport
- 请求方法：POST
- 云函数路径：cloudfunctions/product/batchImport/index.js
- 功能要点
  - 直接批量插入商品，不触发强制退出
  - 字段名兼容下划线与驼峰
  - 每批最多50条，失败批次记录错误
- 请求参数
  - products: array（必填，非空）
- 响应
  - data.total/success/failed: 统计信息
  - errors: 错误明细（前若干条）

章节来源
- [batchImport/index.js:19-75](file://cloudfunctions/product/batchImport/index.js#L19-L75)

### Excel导入 importProducts
- 请求方法：POST
- 云函数路径：cloudfunctions/product/importProducts/index.js
- 功能要点
  - 支持预览与导入两种动作
  - 仅超级管理员可操作
  - 自动处理商品编号生成
  - 支持图片按行匹配（基于上传顺序）
- 请求参数
  - action: "preview"|"import"
  - filePath: string（云存储文件ID）
  - images: array（已上传图片fileId数组，按选择顺序）
- 预览流程
  - 解析Excel首表
  - 字段映射（product_name、brand、category、spec、purchase_price、retail_price）
  - 校验必填字段与价格有效性
  - 返回预览数据与错误列表（限制数量）
- 导入流程
  - 解析Excel并逐行构建导入数据
  - 生成唯一商品编号
  - 按行匹配图片fileId
  - 分批插入数据库
  - 返回导入统计与错误列表
- 响应
  - 预览：data.previewData、total、errors
  - 导入：data.success/failed/skipped/images、errors

```mermaid
sequenceDiagram
participant FE as "前端"
participant CF as "importProducts"
participant CS as "云存储"
participant DB as "数据库"
FE->>CF : "action=preview 或 import"
CF->>CS : "downloadFile(filePath)"
CF->>CF : "解析Excel并校验/映射字段"
alt 预览
CF-->>FE : "返回预览数据与错误"
else 导入
CF->>DB : "生成商品编号"
CF->>DB : "批量插入商品"
CF-->>FE : "返回导入统计与错误"
end
```

图表来源
- [importProducts/index.js:25-76](file://cloudfunctions/product/importProducts/index.js#L25-L76)
- [importProducts/index.js:82-190](file://cloudfunctions/product/importProducts/index.js#L82-L190)
- [importProducts/index.js:197-324](file://cloudfunctions/product/importProducts/index.js#L197-L324)

章节来源
- [importProducts/index.js:25-76](file://cloudfunctions/product/importProducts/index.js#L25-L76)
- [importProducts/index.js:82-190](file://cloudfunctions/product/importProducts/index.js#L82-L190)
- [importProducts/index.js:197-324](file://cloudfunctions/product/importProducts/index.js#L197-L324)

### 模板下载 getImportTemplate
- 请求方法：GET
- 云函数路径：cloudfunctions/product/getImportTemplate/index.js
- 功能要点
  - 生成Excel模板并上传至云存储
  - 仅超级管理员可下载
  - 提供字段说明与图片匹配说明
- 响应
  - data.fileID: string（云存储文件ID）
  - data.fileName: string（模板文件名）

章节来源
- [getImportTemplate/index.js:23-109](file://cloudfunctions/product/getImportTemplate/index.js#L23-L109)

### 图片URL格式化 updateImageUrls
- 请求方法：POST
- 云函数路径：cloudfunctions/product/updateImageUrls/index.js
- 功能要点
  - 将https://cos.* 开头的图片URL转换为 cloud://... 格式
  - 分批处理，每次最多100条
- 响应
  - data.total/updated: 统计信息

章节来源
- [updateImageUrls/index.js:14-67](file://cloudfunctions/product/updateImageUrls/index.js#L14-L67)

### 图片URL批量替换 batchUpdateImageUrl
- 请求方法：POST
- 云函数路径：cloudfunctions/product/batchUpdateImageUrl/index.js
- 功能要点
  - 将旧环境ID前缀替换为新环境ID前缀
  - 分批查询与更新，每次最多100条
- 响应
  - data.total/updated: 统计信息

章节来源
- [batchUpdateImageUrl/index.js:18-98](file://cloudfunctions/product/batchUpdateImageUrl/index.js#L18-L98)

## 依赖关系分析
- 云函数依赖
  - wx-server-sdk：初始化运行环境、获取上下文、云存储下载/上传
  - node-xlsx：解析Excel文件（导入相关）
  - 云数据库：product、product_category、user、data_version、system_config
- 数据模型
  - 商品集合字段与索引：唯一索引（商品编号）、复合索引（类别+状态、品牌+状态、名称、状态+版本）
  - 价格统一以“分”存储，返回给前端时转换为“元”
  - 版本号用于缓存控制，每次修改+1
- 并发与一致性
  - 商品变更后更新数据版本并强制退出所有用户，确保客户端缓存一致性
  - 批量导入与图片URL更新采用分批处理，避免单次操作过大

```mermaid
erDiagram
PRODUCT {
string product_no
string name
objectid category_id
string category_name
string category_no
string brand
string spec
string image_url
number retail_price
number purchase_price
number version
enum status
date created_at
date updated_at
}
PRODUCT_CATEGORY {
objectid _id
string name
string category_no
enum status
enum category_type
}
USER {
objectid _id
string _openid
enum role
enum status
string login_token
}
DATA_VERSION {
string version_type
number version
date updated_at
}
SYSTEM_CONFIG {
string configKey
string configValue
}
PRODUCT }o--|| PRODUCT_CATEGORY : "belongs_to"
USER ||--o{ PRODUCT : "triggers_force_logout"
DATA_VERSION ||--o{ PRODUCT : "controls_cache"
SYSTEM_CONFIG ||--o{ PRODUCT : "version_info"
```

图表来源
- [product.js:15-142](file://database/collections/product.js#L15-L142)

章节来源
- [product.js:15-142](file://database/collections/product.js#L15-L142)
- [createProduct/index.js:118-136](file://cloudfunctions/product/createProduct/index.js#L118-L136)
- [updateProduct/index.js:122-140](file://cloudfunctions/product/updateProduct/index.js#L122-L140)

## 性能考虑
- 分页与索引
  - 列表查询默认按创建时间倒序，结合索引提升查询效率
  - 支持按类别、品牌、状态组合筛选，建议在高频查询字段上建立复合索引
- 批量操作
  - 批量导入与图片URL更新采用分批处理（每批上限100），降低单次操作成本
- 价格存储
  - 以“分”存储避免浮点误差，前端展示时再转换为“元”
- 缓存控制
  - 版本号+1与数据版本表更新，确保客户端缓存及时失效

## 故障排查指南
- 常见错误码
  - 400：参数校验失败（如名称过长、价格为负、类别不存在、化妆品未填品牌等）
  - 401：用户不存在
  - 403：权限不足（仅超级管理员可导入/下载模板）
  - 404：商品不存在
  - 500：服务器内部错误
- 排查步骤
  - 检查请求参数是否符合字段约束与长度限制
  - 确认类别状态为启用，化妆品类别必须填写品牌
  - 确认用户角色为超级管理员（导入/模板下载）
  - 查看批量导入的错误列表，定位具体失败批次与原因
  - 核对Excel字段映射与必填项，确认图片按行匹配顺序正确
- 日志与监控
  - 云函数内捕获异常并返回标准错误响应，便于前端提示与日志追踪

章节来源
- [createProduct/index.js:45-65](file://cloudfunctions/product/createProduct/index.js#L45-L65)
- [updateProduct/index.js:37-49](file://cloudfunctions/product/updateProduct/index.js#L37-L49)
- [importProducts/index.js:55-62](file://cloudfunctions/product/importProducts/index.js#L55-L62)
- [getImportTemplate/index.js:51-58](file://cloudfunctions/product/getImportTemplate/index.js#L51-L58)

## 结论
本商品管理API模块提供了完善的基础数据维护能力，涵盖单条与批量操作、Excel导入、模板下载与图片处理。通过“分”级价格存储、版本号与数据版本控制、以及强制退出机制，确保了数据一致性与客户端缓存的实时性。建议在生产环境中结合索引优化与分批处理策略，持续监控批量导入与图片处理的稳定性。

## 附录

### Excel导入模板字段说明
- 支持字段（列名可为以下任一种，不区分大小写）
  - product_name：商品名称（必填）
  - brand：品牌（必填）
  - category：类别名称（必填）
  - spec：规格（选填）
  - purchase_price：采购价（必填，单位为分）
  - retail_price：零售价（选填，单位为分）
  - image：图片文件名（选填，需与上传图片名称一致）
- 字段映射与校验
  - 名称映射：product_name/name/productname
  - 品牌映射：brand
  - 类别映射：category/category_name
  - 规格映射：spec/specification
  - 价格映射：purchase_price/price/cost、retail_price/sale_price
  - 价格有效性：采购价必须为正数
- 图片匹配规则
  - 按行匹配：Excel第2行对应第1张图片，第3行对应第2张图片，依此类推
  - 请先选择图片，再导入Excel，确保顺序一一对应

章节来源
- [importProducts/index.js:109-123](file://cloudfunctions/product/importProducts/index.js#L109-L123)
- [importProducts/index.js:220-231](file://cloudfunctions/product/importProducts/index.js#L220-L231)
- [getImportTemplate/index.js:61-77](file://cloudfunctions/product/getImportTemplate/index.js#L61-L77)

### 数据模型字段定义
- 商品集合字段
  - product_no：字符串，唯一，格式：PROD_YYYYMMDD_XXX
  - name：字符串，必填，最大长度100
  - category_id：ObjectId，关联商品类别，必填
  - category_name/category_no：冗余字段
  - brand：字符串，最大长度100，化妆品类别必填
  - spec：字符串，必填，最大长度50
  - image_url：字符串，商品主图URL
  - retail_price/purchase_price：数字，必填，单位为分，>=0
  - version：数字，默认1，每次修改+1
  - status：枚举，ENABLED/DISABLED，默认ENABLED
  - created_at/updated_at：日期
- 索引
  - 唯一索引：product_no
  - 复合索引：category_id+status、brand+status、name、status+version
- 默认权限
  - 读：需认证
  - 写：超级管理员或采购岗

章节来源
- [product.js:15-142](file://database/collections/product.js#L15-L142)