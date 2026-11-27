SET @invoice_product_column_exists = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'invoice_lines'
    AND COLUMN_NAME = 'product_id'
);
SET @migration_sql = IF(
  @invoice_product_column_exists = 0,
  'ALTER TABLE invoice_lines ADD COLUMN product_id BIGINT UNSIGNED NULL AFTER invoice_id',
  'SELECT 1'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @invoice_product_fk_exists = (
  SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'invoice_lines'
    AND COLUMN_NAME = 'product_id'
    AND REFERENCED_TABLE_NAME = 'products'
);
SET @migration_sql = IF(
  @invoice_product_fk_exists = 0,
  'ALTER TABLE invoice_lines ADD CONSTRAINT fk_invoice_lines_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE RESTRICT',
  'SELECT 1'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @prescription_product_column_exists = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'prescription_items'
    AND COLUMN_NAME = 'product_id'
);
SET @migration_sql = IF(
  @prescription_product_column_exists = 0,
  'ALTER TABLE prescription_items ADD COLUMN product_id BIGINT UNSIGNED NULL AFTER prescription_id',
  'SELECT 1'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @prescription_product_fk_exists = (
  SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'prescription_items'
    AND COLUMN_NAME = 'product_id'
    AND REFERENCED_TABLE_NAME = 'products'
);
SET @migration_sql = IF(
  @prescription_product_fk_exists = 0,
  'ALTER TABLE prescription_items ADD CONSTRAINT fk_prescription_items_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE RESTRICT',
  'SELECT 1'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;
