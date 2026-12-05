-- Trade terms: seed locked payment methods; deactivate legacy WeChat/Alipay-era stubs.
-- Locations: map city-level tradeLocations onto 国内／香港／海外.

-- Deactivate legacy TradeTermDict codes
UPDATE "TradeTermDict"
SET "isActive" = false
WHERE "code" IN ('CASH', 'PREPAID', 'OA', 'MIXED');

-- Upsert locked payment-method set (code = form checkbox value)
INSERT INTO "TradeTermDict" ("id", "code", "labelZh", "labelEn", "isActive", "sortOrder")
VALUES
  (gen_random_uuid()::text, 'LC', '信用证', 'Letter of Credit', true, 0),
  (gen_random_uuid()::text, 'SBLC', '备用信用证', 'Standby Letter of Credit', true, 1),
  (gen_random_uuid()::text, 'TT', '电汇', 'Telegraphic Transfer', true, 2),
  (gen_random_uuid()::text, 'COD', '货到付款', 'Cash on Delivery', true, 3),
  (gen_random_uuid()::text, '预付', '预付', 'Prepaid', true, 4),
  (gen_random_uuid()::text, '共管', '共管', 'Escrow / Joint Control', true, 5),
  (gen_random_uuid()::text, '本票', '本票', 'Promissory Note', true, 6),
  (gen_random_uuid()::text, 'USDT', 'USDT', 'Tether USD', true, 7)
ON CONFLICT ("code") DO UPDATE SET
  "labelZh" = EXCLUDED."labelZh",
  "labelEn" = EXCLUDED."labelEn",
  "isActive" = true,
  "sortOrder" = EXCLUDED."sortOrder";

-- Map SupplyOffer.tradeLocations city list → fixed 3 options
UPDATE "SupplyOffer" s
SET "tradeLocations" = COALESCE(sub.mapped, ARRAY[]::TEXT[])
FROM (
  SELECT s2.id,
    (
      SELECT array_agg(DISTINCT m.loc ORDER BY m.loc)
      FROM (
        SELECT CASE
          WHEN BTRIM(x) IN ('香港', 'HK', 'HKG')
            OR upper(BTRIM(x)) IN ('HONG KONG') THEN '香港'
          WHEN BTRIM(x) IN (
            '海外', '国外', '國外', '新加坡', '马来西亚', '馬來西亞',
            '台湾', '台灣', '日本', '韩国', '韓國', '美国', '美國', '欧洲', '歐洲'
          )
            OR upper(BTRIM(x)) IN ('SINGAPORE') THEN '海外'
          WHEN BTRIM(x) IN (
            '国内', '國內', '中国', '中國', '内地', '內地', '大陆', '大陸',
            '深圳', '上海', '广州', '廣州', '北京', '东莞', '東莞', '杭州',
            '苏州', '蘇州', '南京', '成都', '武汉', '武漢', '厦门', '廈門',
            '福州', '天津', '重庆', '重慶', '青岛', '青島', '西安', '合肥',
            '长沙', '長沙', '郑州', '鄭州', '珠海', '中山', '佛山', '惠州'
          ) THEN '国内'
          WHEN BTRIM(x) IN ('国内', '香港', '海外') THEN BTRIM(x)
          ELSE NULL
        END AS loc
        FROM unnest(s2."tradeLocations") AS x
      ) m
      WHERE m.loc IS NOT NULL
    ) AS mapped
  FROM "SupplyOffer" s2
) sub
WHERE s.id = sub.id
  AND cardinality(s."tradeLocations") > 0;

-- Map CustomerLead.tradeLocations similarly
UPDATE "CustomerLead" c
SET "tradeLocations" = COALESCE(sub.mapped, ARRAY[]::TEXT[])
FROM (
  SELECT c2.id,
    (
      SELECT array_agg(DISTINCT m.loc ORDER BY m.loc)
      FROM (
        SELECT CASE
          WHEN BTRIM(x) IN ('香港', 'HK', 'HKG')
            OR upper(BTRIM(x)) IN ('HONG KONG') THEN '香港'
          WHEN BTRIM(x) IN (
            '海外', '国外', '國外', '新加坡', '马来西亚', '馬來西亞',
            '台湾', '台灣', '日本', '韩国', '韓國', '美国', '美國', '欧洲', '歐洲'
          )
            OR upper(BTRIM(x)) IN ('SINGAPORE') THEN '海外'
          WHEN BTRIM(x) IN (
            '国内', '國內', '中国', '中國', '内地', '內地', '大陆', '大陸',
            '深圳', '上海', '广州', '廣州', '北京', '东莞', '東莞', '杭州',
            '苏州', '蘇州', '南京', '成都', '武汉', '武漢', '厦门', '廈門',
            '福州', '天津', '重庆', '重慶', '青岛', '青島', '西安', '合肥',
            '长沙', '長沙', '郑州', '鄭州', '珠海', '中山', '佛山', '惠州'
          ) THEN '国内'
          WHEN BTRIM(x) IN ('国内', '香港', '海外') THEN BTRIM(x)
          ELSE NULL
        END AS loc
        FROM unnest(c2."tradeLocations") AS x
      ) m
      WHERE m.loc IS NOT NULL
    ) AS mapped
  FROM "CustomerLead" c2
) sub
WHERE c.id = sub.id
  AND cardinality(c."tradeLocations") > 0;

-- Map legacy payment method labels on supplies
UPDATE "SupplyOffer" s
SET "paymentMethods" = COALESCE(sub.mapped, ARRAY[]::TEXT[])
FROM (
  SELECT s2.id,
    (
      SELECT array_agg(DISTINCT m.pm ORDER BY m.pm)
      FROM (
        SELECT CASE
          WHEN BTRIM(x) IN ('现金', '現金', 'CASH', 'Cash') THEN 'COD'
          WHEN BTRIM(x) IN ('PREPAID', 'Prepaid', 'prepaid') THEN '预付'
          WHEN BTRIM(x) IN ('支付宝', '支付寶', '微信', 'WeChat', 'Alipay', 'OA', 'MIXED') THEN 'TT'
          ELSE BTRIM(x)
        END AS pm
        FROM unnest(s2."paymentMethods") AS x
      ) m
      WHERE m.pm IS NOT NULL AND m.pm <> ''
    ) AS mapped
  FROM "SupplyOffer" s2
) sub
WHERE s.id = sub.id
  AND cardinality(s."paymentMethods") > 0;

-- Map legacy payment method labels on customers
UPDATE "CustomerLead" c
SET "paymentMethods" = COALESCE(sub.mapped, ARRAY[]::TEXT[])
FROM (
  SELECT c2.id,
    (
      SELECT array_agg(DISTINCT m.pm ORDER BY m.pm)
      FROM (
        SELECT CASE
          WHEN BTRIM(x) IN ('现金', '現金', 'CASH', 'Cash') THEN 'COD'
          WHEN BTRIM(x) IN ('PREPAID', 'Prepaid', 'prepaid') THEN '预付'
          WHEN BTRIM(x) IN ('支付宝', '支付寶', '微信', 'WeChat', 'Alipay', 'OA', 'MIXED') THEN 'TT'
          ELSE BTRIM(x)
        END AS pm
        FROM unnest(c2."paymentMethods") AS x
      ) m
      WHERE m.pm IS NOT NULL AND m.pm <> ''
    ) AS mapped
  FROM "CustomerLead" c2
) sub
WHERE c.id = sub.id
  AND cardinality(c."paymentMethods") > 0;

-- Sync primary package paymentMethod stubs when legacy
UPDATE "SupplyPricePackage" p
SET "paymentMethod" = CASE
  WHEN BTRIM(p."paymentMethod") IN ('现金', '現金', 'CASH', 'Cash') THEN 'COD'
  WHEN BTRIM(p."paymentMethod") IN ('PREPAID', 'Prepaid', 'prepaid') THEN '预付'
  WHEN BTRIM(p."paymentMethod") IN ('支付宝', '支付寶', '微信', 'WeChat', 'Alipay', 'OA', 'MIXED') THEN 'TT'
  ELSE p."paymentMethod"
END
WHERE p."paymentMethod" IS NOT NULL
  AND BTRIM(p."paymentMethod") <> '';
