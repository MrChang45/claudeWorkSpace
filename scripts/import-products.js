/**
 * @fileOverview 批量导入商品数据到云数据库
 * @module scripts/import-products
 *
 * 功能：
 * 1. 读取本地 Excel 文件
 * 2. 生成商品编号
 * 3. 调用云函数批量插入数据库
 */

const XLSX = require('xlsx');
const path = require('path');

// ============ 配置区 ============
const ENV_ID = 'chj-2026-5gutcp1q678e8fe5';
const EXCEL_PATH = 'D:/Users/004429/桌面/商品数据_带图片.xlsx';
const IMAGE_BASE_URL = `https://cos.${ENV_ID}.cos.ap-shanghai.myqcloud.com/products/`;
// =================================

// 类别映射（从云数据库查询得到）
const categoryMap = {
  '护肤': { _id: '2d12bec269c60ddd01d418355baa28aa', category_no: 'SKIN_CARE' },
  '彩妆': { _id: '69d4baf669c60ddd01c81be90e262575', category_no: 'MAKEUP' },
  '面膜': { _id: '6a0a1fb669c60ddd01ca9ba43f3eb75c', category_no: 'MASK' },
  '洁面': { _id: '69d4baf669c60ddd01c81bed1751a454', category_no: 'CLEANSING' },
  '爽肤水/精华水': { _id: '69d4baf669c60ddd01c81bee221e6ffe', category_no: 'MOISTURE' },
  '精华/精油': { _id: 'b3c6c3d569c60ddd01cc583b66e5d3c1', category_no: 'ESSENCE' },
  '乳液/面霜': { _id: '93abbbd769c60ddd01cb77e611739b40', category_no: 'LOTION_CREAM' },
  '防晒': { _id: '4d75389069c60ddd0026f7780fcc1833', category_no: 'SUN_CARE' },
  '眼唇护理': { _id: 'c25002a969c60ddd01cb6c8320d03d62', category_no: 'EYE_CARE' },
  '身体护理': { _id: 'f6fcfb9c69c60dde01c61ae14fcf9285', category_no: 'BODY_CARE' },
  '男士护理': { _id: 'dde8ef4869c60dde01cc821b1675a7f6', category_no: 'MEN_CARE' },
  '婴幼护肤': { _id: 'c25002a969c60dde01cb6c8735dd4073', category_no: 'BABY_CARE' },
  '头发护理': { _id: '8d2e20b369c60dde01cb414a41744515', category_no: 'HAIR_CARE' },
  '美容工具': { _id: 'f0df711e69c60dde01ceca762a8cf9a0', category_no: 'COSMETIC_TOOLS' },
  '零食': { _id: 'dde8ef4869c60dde01cc821c5b21d152', category_no: 'SNACKS' },
  '购物袋/包装': { _id: '1fa8f55169c60dde01c8ef48093af5c6', category_no: 'SHOPPING_BAGS' },
  '其它': { _id: '33956e3d69c60dde01c940ad37d1631a', category_no: 'OTHER' },
  '修容': { _id: 'c25002a969c3eff0236047461104827', category_no: 'CAT034' },
  '双眼皮': { _id: '3bef321d69ca3f18023685e928f6ab21', category_no: 'CAT037' },
  '发胶/洗发/护发': { _id: 'b3c6c3d569ca3ea4023696043042fa62', category_no: 'CAT024' },
  '发际线粉': { _id: 'd3a457a269ca3ed3023b3df5630bcb4a', category_no: 'CAT028' },
  '口红/唇泥/唇蜜': { _id: 'dde8ef4869ca3f1102367d073d1824ff', category_no: 'CAT036' },
  '喷雾': { _id: '4d75389069ca3ef10092254f45931fda', category_no: 'CAT032' },
  '染眉膏': { _id: 'd3a457a269ca3edd023b3e671a231d30', category_no: 'CAT029' },
  '眼影': { _id: 'd3a457a269ca3f07023b4178296e7269', category_no: 'CAT035' },
  '眼线笔/眉笔': { _id: 'c3459b2a69ca3ef802367815773a3050', category_no: 'CAT033' },
  '睫毛': { _id: '71fe4ab869ca3eb402367c54213711bf', category_no: 'CAT025' },
  '睫毛彩妆': { _id: 'c25002a969ca3ec8023600c3258b7ea1', category_no: 'CAT027' },
  '粉底': { _id: '8d2e20b369ca3f240235ba8a246ad1ac', category_no: 'CAT038' },
  '粉扑': { _id: '9f5d149069ca3ebe023084d74501e1ae', category_no: 'CAT026' },
  '粉饼/散粉': { _id: '93abbbd769ca3eeb023646a44d7008e2', category_no: 'CAT031' },
  '腮红': { _id: '4d75389069ca3e9b00921f3c36312ec2', category_no: 'CAT023' },
  '遮瑕': { _id: '1fa8f55169ca3e9102335156451576b0', category_no: 'CAT022' },
  '隔离': { _id: '9f5d149069ca3f2a0230952c3bc94573', category_no: 'CAT039' },
  '高光/提亮': { _id: '3bef321d69ca3ee50236829d29ffe65b', category_no: 'CAT030' }
};

/**
 * 生成商品编号
 * @param {number} index - 当前商品索引
 * @returns {string}
 */
function generateProductNo(index) {
  const prefix = 'PRD';
  const date = new Date();
  const dateStr = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
  const seq = String(index + 1).padStart(4, '0');
  return `${prefix}${dateStr}_${seq}`;
}

/**
 * 主函数：解析Excel并生成导入数据
 */
function parseExcelAndGenerateImportData() {
  console.log('📖 读取 Excel 文件:', EXCEL_PATH);

  const workbook = XLSX.readFile(EXCEL_PATH);
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

  // data[0] 是表头，data[1] 开始是数据
  console.log(`📊 总行数（含表头）: ${data.length}`);
  console.log(`📊 有效数据行数: ${data.length - 1}`);

  const products = [];
  const errors = [];
  let skipped = 0;

  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    if (!row || row.length === 0) continue;

    // Excel 列：A=商品名称, B=品牌, C=规格, D=类别, E=售价, F=进价
    const productName = String(row[0] || '').trim();
    const brand = String(row[1] || '').trim();
    const spec = String(row[2] || '').trim();
    const categoryName = String(row[3] || '').trim();
    const retailPrice = parseFloat(row[4]) || 0;  // 售价（元）
    const purchasePrice = parseFloat(row[5]) || 0; // 进价（元）

    // 验证必填字段
    if (!productName) {
      errors.push({ row: i + 1, message: '商品名称为空' });
      continue;
    }
    if (!brand) {
      errors.push({ row: i + 1, message: '品牌为空' });
      continue;
    }
    if (!categoryName) {
      errors.push({ row: i + 1, message: '类别为空' });
      continue;
    }

    // 查找类别映射
    const category = categoryMap[categoryName];
    if (!category) {
      errors.push({ row: i + 1, message: `类别[${categoryName}]未找到映射` });
      continue;
    }

    // 价格验证（必须是正数）
    if (purchasePrice <= 0) {
      errors.push({ row: i + 1, message: `进价[${purchasePrice}]无效` });
      continue;
    }

    // 生成商品数据
    const product = {
      product_no: generateProductNo(products.length),
      name: productName,
      brand: brand,
      spec: spec,
      categoryId: category._id,          // 使用数据库 _id
      categoryName: categoryName,           // 冗余字段
      categoryNo: category.category_no,    // 冗余字段
      retailPrice: Math.round(retailPrice * 100),   // 元转分
      purchasePrice: Math.round(purchasePrice * 100), // 元转分
      imageUrl: `${IMAGE_BASE_URL}${i}.jpg`, // 图片URL（序号从1开始）
      version: 1,
      status: 'ENABLED',
      createdAt: new Date(),
      updatedAt: new Date()
    };

    products.push(product);
  }

  console.log(`\n✅ 解析完成`);
  console.log(`   有效产品数: ${products.length}`);
  console.log(`   跳过/错误数: ${errors.length}`);

  if (errors.length > 0) {
    console.log(`\n⚠️ 前10个错误:`);
    errors.slice(0, 10).forEach(e => {
      console.log(`   第${e.row}行: ${e.message}`);
    });
  }

  // 输出 JSON 数据用于后续导入
  console.log(`\n📦 生成 JSON 数据...`);
  const outputPath = path.join(__dirname, 'import-products-data.json');
  require('fs').writeFileSync(outputPath, JSON.stringify(products, null, 2));
  console.log(`   数据已保存到: ${outputPath}`);

  return { products, errors };
}

// 执行
parseExcelAndGenerateImportData();
