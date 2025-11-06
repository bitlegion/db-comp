class SchemaExtractor {
  constructor(db) {
    this.db = db;
  }

  async extractSchema() {
    const schema = {
      tables: await this.extractTables(),
      views: await this.extractViews(),
      indexes: await this.extractIndexes(),
      constraints: await this.extractConstraints()
    };
    return schema;
  }

  async extractTables() {
    let sql;
    if (this.db.isMySQLCompatible()) {
      sql = `
        SELECT 
          c.TABLE_NAME as table_name,
          c.COLUMN_NAME as column_name,
          c.DATA_TYPE as data_type,
          c.IS_NULLABLE as is_nullable,
          c.COLUMN_DEFAULT as column_default,
          c.CHARACTER_MAXIMUM_LENGTH as character_maximum_length,
          c.NUMERIC_PRECISION as numeric_precision,
          c.NUMERIC_SCALE as numeric_scale,
          c.COLUMN_KEY as column_key,
          c.EXTRA as extra,
          c.ORDINAL_POSITION as ordinal_position,
          c.COLUMN_TYPE as column_type,
          c.COLLATION_NAME as collation_name
        FROM information_schema.COLUMNS c
        WHERE c.TABLE_SCHEMA = ?
        AND c.TABLE_NAME NOT LIKE 'information_schema%'
        AND c.TABLE_NAME NOT IN ('mysql', 'performance_schema', 'sys')
        ORDER BY c.TABLE_NAME, c.ORDINAL_POSITION
      `;
      const rows = await this.db.query(sql, [this.db.config.database]);
      return this.groupTableColumns(rows);
    } else if (this.db.config.type === 'postgres') {
      sql = `
        SELECT 
          c.table_name,
          c.column_name,
          c.data_type,
          c.is_nullable,
          c.column_default,
          c.character_maximum_length,
          c.numeric_precision,
          c.numeric_scale,
          CASE WHEN pk.column_name IS NOT NULL THEN 'PRI' ELSE '' END as column_key,
          '' as extra,
          c.ordinal_position
        FROM information_schema.columns c
        LEFT JOIN (
          SELECT ku.table_name, ku.column_name
          FROM information_schema.table_constraints tc
          JOIN information_schema.key_column_usage ku 
            ON tc.constraint_name = ku.constraint_name
          WHERE tc.constraint_type = 'PRIMARY KEY'
          AND tc.table_schema = $1
        ) pk ON c.table_name = pk.table_name AND c.column_name = pk.column_name
        WHERE c.table_schema = $1
        AND c.table_name NOT LIKE 'information_schema%'
        ORDER BY c.table_name, c.ordinal_position
      `;
      const rows = await this.db.query(sql, [this.db.config.database]);
      return this.groupTableColumns(rows);
    }
  }

  async extractViews() {
    let sql;
    if (this.db.isMySQLCompatible()) {
      sql = `
        SELECT 
          TABLE_NAME as view_name,
          VIEW_DEFINITION as view_definition
        FROM information_schema.VIEWS 
        WHERE TABLE_SCHEMA = ?
        ORDER BY TABLE_NAME
      `;
      return await this.db.query(sql, [this.db.config.database]);
    } else if (this.db.config.type === 'postgres') {
      sql = `
        SELECT 
          table_name as view_name,
          view_definition
        FROM information_schema.views 
        WHERE table_schema = $1
        ORDER BY table_name
      `;
      return await this.db.query(sql, [this.db.config.database]);
    }
  }

  async extractIndexes() {
    let sql;
    if (this.db.isMySQLCompatible()) {
      sql = `
        SELECT 
          TABLE_NAME as table_name,
          INDEX_NAME as index_name,
          COLUMN_NAME as column_name,
          NON_UNIQUE as non_unique,
          SEQ_IN_INDEX as seq_in_index
        FROM information_schema.STATISTICS 
        WHERE TABLE_SCHEMA = ?
        AND INDEX_NAME != 'PRIMARY'
        ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX
      `;
      const rows = await this.db.query(sql, [this.db.config.database]);
      return this.groupIndexes(rows);
    } else if (this.db.config.type === 'postgres') {
      sql = `
        SELECT 
          t.relname as table_name,
          i.relname as index_name,
          a.attname as column_name,
          NOT idx.indisunique as non_unique,
          a.attnum as seq_in_index
        FROM pg_class t
        JOIN pg_index idx ON t.oid = idx.indrelid
        JOIN pg_class i ON i.oid = idx.indexrelid
        JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(idx.indkey)
        JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = $1
        AND NOT idx.indisprimary
        ORDER BY t.relname, i.relname, a.attnum
      `;
      const rows = await this.db.query(sql, [this.db.config.database]);
      return this.groupIndexes(rows);
    }
  }

  async extractConstraints() {
    let sql;
    if (this.db.isMySQLCompatible()) {
      sql = `
        SELECT 
          tc.TABLE_NAME as table_name,
          tc.CONSTRAINT_NAME as constraint_name,
          tc.CONSTRAINT_TYPE as constraint_type,
          kcu.COLUMN_NAME as column_name,
          kcu.REFERENCED_TABLE_NAME as referenced_table_name,
          kcu.REFERENCED_COLUMN_NAME as referenced_column_name
        FROM information_schema.TABLE_CONSTRAINTS tc
        JOIN information_schema.KEY_COLUMN_USAGE kcu 
          ON tc.CONSTRAINT_NAME = kcu.CONSTRAINT_NAME 
          AND tc.TABLE_SCHEMA = kcu.TABLE_SCHEMA
        WHERE tc.TABLE_SCHEMA = ?
        AND tc.CONSTRAINT_TYPE IN ('PRIMARY KEY', 'UNIQUE', 'FOREIGN KEY', 'CHECK')
        ORDER BY tc.TABLE_NAME, tc.CONSTRAINT_NAME
      `;
      return await this.db.query(sql, [this.db.config.database]);
    } else if (this.db.config.type === 'postgres') {
      sql = `
        SELECT 
          tc.table_name,
          tc.constraint_name,
          tc.constraint_type,
          kcu.column_name,
          ccu.table_name as referenced_table_name,
          ccu.column_name as referenced_column_name
        FROM information_schema.table_constraints tc
        LEFT JOIN information_schema.key_column_usage kcu 
          ON tc.constraint_name = kcu.constraint_name
        LEFT JOIN information_schema.constraint_column_usage ccu 
          ON tc.constraint_name = ccu.constraint_name
        WHERE tc.table_schema = $1
        ORDER BY tc.table_name, tc.constraint_name
      `;
      return await this.db.query(sql, [this.db.config.database]);
    }
  }

  groupTableColumns(rows) {
    const tables = {};
    rows.forEach(row => {
      const tableName = row.table_name;
      if (!tables[tableName]) {
        tables[tableName] = {
          name: tableName,
          columns: []
        };
      }
      tables[tableName].columns.push({
        name: row.column_name,
        type: row.data_type,
        nullable: row.is_nullable === 'YES',
        default: row.column_default,
        maxLength: row.character_maximum_length,
        precision: row.numeric_precision,
        scale: row.numeric_scale,
        key: row.column_key,
        extra: row.extra,
        position: row.ordinal_position,
        columnType: row.column_type, // Full column type (e.g., varchar(255))
        collation: row.collation_name // MariaDB/MySQL collation
      });
    });
    return Object.values(tables);
  }

  groupIndexes(rows) {
    const indexes = {};
    rows.forEach(row => {
      const key = `${row.table_name}.${row.index_name}`;
      if (!indexes[key]) {
        indexes[key] = {
          table_name: row.table_name,
          name: row.index_name,
          unique: !row.non_unique,
          columns: []
        };
      }
      indexes[key].columns.push(row.column_name);
    });
    return Object.values(indexes);
  }
}

module.exports = SchemaExtractor;
