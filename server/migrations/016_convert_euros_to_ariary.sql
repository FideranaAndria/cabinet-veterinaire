ALTER TABLE products
    MODIFY purchase_price DECIMAL(14,2) NULL,
    MODIFY sale_price DECIMAL(14,2) NULL;

ALTER TABLE inventory_movements
    MODIFY unit_cost DECIMAL(14,2) NULL;

ALTER TABLE invoices
    MODIFY total_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    MODIFY paid_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    MODIFY balance_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00;

ALTER TABLE invoice_lines
    MODIFY unit_price DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    MODIFY line_total DECIMAL(14,2) NOT NULL DEFAULT 0.00;

ALTER TABLE invoice_payments
    MODIFY amount DECIMAL(14,2) NOT NULL;

SET @migration_sql = IF(
    (SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'purchase_order_lines') > 0,
    'ALTER TABLE purchase_order_lines MODIFY unit_cost DECIMAL(14,2) NOT NULL',
    'SELECT 1'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @migration_sql = IF(
    (SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'product_lots') > 0,
    'ALTER TABLE product_lots MODIFY unit_cost DECIMAL(14,2) NOT NULL',
    'SELECT 1'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @migration_sql = IF(
    (SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'payment_requests') > 0,
    'ALTER TABLE payment_requests MODIFY amount DECIMAL(14,2) NOT NULL',
    'SELECT 1'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @migration_sql = IF(
    (SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'insurance_policies') > 0,
    'ALTER TABLE insurance_policies MODIFY coverage_limit DECIMAL(14,2) NULL',
    'SELECT 1'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @migration_sql = IF(
    (SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'insurance_claims') > 0,
    'ALTER TABLE insurance_claims MODIFY amount DECIMAL(14,2) NOT NULL',
    'SELECT 1'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

ALTER TABLE service_prices
    MODIFY price DECIMAL(14,2) NOT NULL DEFAULT 0.00;

UPDATE products
SET purchase_price = ROUND(purchase_price * 4700, 0),
    sale_price = ROUND(sale_price * 4700, 0)
WHERE purchase_price IS NOT NULL OR sale_price IS NOT NULL;

UPDATE inventory_movements
SET unit_cost = ROUND(unit_cost * 4700, 0)
WHERE unit_cost IS NOT NULL;

UPDATE invoices
SET total_amount = ROUND(total_amount * 4700, 0),
    paid_amount = ROUND(paid_amount * 4700, 0),
    balance_amount = ROUND(balance_amount * 4700, 0);

UPDATE invoice_lines
SET unit_price = ROUND(unit_price * 4700, 0),
    line_total = ROUND(line_total * 4700, 0);

UPDATE invoice_payments
SET amount = ROUND(amount * 4700, 0);

SET @migration_sql = IF(
    (SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'purchase_order_lines') > 0,
    'UPDATE purchase_order_lines SET unit_cost = ROUND(unit_cost * 4700, 0)',
    'SELECT 1'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @migration_sql = IF(
    (SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'product_lots') > 0,
    'UPDATE product_lots SET unit_cost = ROUND(unit_cost * 4700, 0)',
    'SELECT 1'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @migration_sql = IF(
    (SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'payment_requests') > 0,
    'UPDATE payment_requests SET amount = ROUND(amount * 4700, 0)',
    'SELECT 1'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @migration_sql = IF(
    (SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'insurance_policies') > 0,
    'UPDATE insurance_policies SET coverage_limit = ROUND(coverage_limit * 4700, 0) WHERE coverage_limit IS NOT NULL',
    'SELECT 1'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @migration_sql = IF(
    (SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'insurance_claims') > 0,
    'UPDATE insurance_claims SET amount = ROUND(amount * 4700, 0)',
    'SELECT 1'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

UPDATE service_prices
SET price = ROUND(price * 4700, 0);