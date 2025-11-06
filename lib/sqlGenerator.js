class SqlGenerator {
  constructor(differences, dbType) {
    this.differences = differences;
    this.dbType = dbType;
    this.sqlStatements = [];
  }

  generatePatchScript() {
    this.sqlStatements = [];
    
    // Add header comment
    this.addComment('Database Schema Patch Script');
    this.addComment(`Generated on: ${new Date().toISOString()}`);
    this.addComment(`Database Type: ${this.dbType}`);
    this.addSeparator();

    // Generate statements in order
    this.generateDropConstraints();
    this.generateDropIndexes();
    this.generateDropViews();
    this.generateDropTables();
    this.generateCreateTables();
    this.generateModifyTables();
    this.generateCreateIndexes();
    this.generateCreateConstraints();
    this.generateCreateViews();

    return this.sqlStatements.join('\n');
  }

  generateDropConstraints() {
    if (this.differences.constraints.removed.length > 0) {
      this.addComment('Drop removed constraints');
      this.differences.constraints.removed.forEach(constraint => {
        const sql = this.generateDropConstraintSql(constraint);
        this.addStatement(sql);
      });
      this.addSeparator();
    }
  }

  generateDropIndexes() {
    if (this.differences.indexes.removed.length > 0) {
      this.addComment('Drop removed indexes');
      this.differences.indexes.removed.forEach(index => {
        const sql = this.generateDropIndexSql(index);
        this.addStatement(sql);
      });
      this.addSeparator();
    }
  }

  generateDropViews() {
    if (this.differences.views.removed.length > 0 || this.differences.views.modified.length > 0) {
      this.addComment('Drop views (removed and modified)');
      
      // Drop removed views
      this.differences.views.removed.forEach(view => {
        const sql = `DROP VIEW IF EXISTS ${this.escapeIdentifier(view.view_name)};`;
        this.addStatement(sql);
      });

      // Drop modified views (will be recreated later)
      this.differences.views.modified.forEach(view => {
        const sql = `DROP VIEW IF EXISTS ${this.escapeIdentifier(view.name)};`;
        this.addStatement(sql);
      });
      
      this.addSeparator();
    }
  }

  generateDropTables() {
    if (this.differences.tables.removed.length > 0) {
      this.addComment('Drop removed tables');
      this.differences.tables.removed.forEach(table => {
        const sql = `DROP TABLE IF EXISTS ${this.escapeIdentifier(table.name)};`;
        this.addStatement(sql);
      });
      this.addSeparator();
    }
  }

  generateCreateTables() {
    if (this.differences.tables.added.length > 0) {
      this.addComment('Create new tables');
      this.differences.tables.added.forEach(table => {
        const sql = this.generateCreateTableSql(table);
        this.addStatement(sql);
      });
      this.addSeparator();
    }
  }

  generateModifyTables() {
    if (this.differences.tables.modified.length > 0) {
      this.addComment('Modify existing tables');
      this.differences.tables.modified.forEach(tableChange => {
        this.generateTableModificationSql(tableChange);
      });
      this.addSeparator();
    }
  }

  generateCreateIndexes() {
    if (this.differences.indexes.added.length > 0) {
      this.addComment('Create new indexes');
      this.differences.indexes.added.forEach(index => {
        const sql = this.generateCreateIndexSql(index);
        this.addStatement(sql);
      });
      this.addSeparator();
    }
  }

  generateCreateConstraints() {
    if (this.differences.constraints.added.length > 0) {
      this.addComment('Create new constraints');
      this.differences.constraints.added.forEach(constraint => {
        const sql = this.generateCreateConstraintSql(constraint);
        this.addStatement(sql);
      });
      this.addSeparator();
    }
  }

  generateCreateViews() {
    if (this.differences.views.added.length > 0 || this.differences.views.modified.length > 0) {
      this.addComment('Create views (new and modified)');
      
      // Create new views
      this.differences.views.added.forEach(view => {
        const sql = `CREATE VIEW ${this.escapeIdentifier(view.view_name)} AS ${view.view_definition};`;
        this.addStatement(sql);
      });

      // Recreate modified views
      this.differences.views.modified.forEach(view => {
        const sql = `CREATE VIEW ${this.escapeIdentifier(view.name)} AS ${view.source.view_definition};`;
        this.addStatement(sql);
      });
      
      this.addSeparator();
    }
  }

  generateCreateTableSql(table) {
    const columns = table.columns.map(col => this.generateColumnDefinition(col));
    const primaryKeys = table.columns.filter(col => col.key === 'PRI').map(col => this.escapeIdentifier(col.name));
    
    let sql = `CREATE TABLE ${this.escapeIdentifier(table.name)} (\n`;
    sql += '  ' + columns.join(',\n  ');
    
    if (primaryKeys.length > 0) {
      sql += `,\n  PRIMARY KEY (${primaryKeys.join(', ')})`;
    }
    
    sql += '\n);';
    return sql;
  }

  generateColumnDefinition(column) {
    let definition = `${this.escapeIdentifier(column.name)} ${this.getColumnType(column)}`;
    
    if (!column.nullable) {
      definition += ' NOT NULL';
    }
    
    if (column.default !== null && column.default !== undefined) {
      definition += ` DEFAULT ${this.formatDefaultValue(column.default)}`;
    }
    
    if (column.extra && column.extra.includes('auto_increment')) {
      definition += this.dbType === 'mysql' ? ' AUTO_INCREMENT' : '';
    }
    
    return definition;
  }

  getColumnType(column) {
    // Use the full column type if available (for MariaDB/MySQL compatibility)
    if (column.columnType && (this.dbType === 'mysql' || this.dbType === 'mariadb')) {
      return column.columnType;
    }
    
    let type = column.type.toUpperCase();
    
    if (column.maxLength && ['VARCHAR', 'CHAR'].includes(type)) {
      type += `(${column.maxLength})`;
    } else if (column.precision && column.scale !== null) {
      type += `(${column.precision},${column.scale})`;
    } else if (column.precision) {
      type += `(${column.precision})`;
    }
    
    return type;
  }

  generateTableModificationSql(tableChange) {
    const tableName = this.escapeIdentifier(tableChange.name);
    
    // Drop columns
    tableChange.changes.columns.removed.forEach(column => {
      const sql = `ALTER TABLE ${tableName} DROP COLUMN ${this.escapeIdentifier(column.name)};`;
      this.addStatement(sql);
    });
    
    // Add columns
    tableChange.changes.columns.added.forEach(column => {
      const columnDef = this.generateColumnDefinition(column);
      const sql = `ALTER TABLE ${tableName} ADD COLUMN ${columnDef};`;
      this.addStatement(sql);
    });
    
    // Modify columns
    tableChange.changes.columns.modified.forEach(columnChange => {
      const columnDef = this.generateColumnDefinition(columnChange.source);
      let sql;
      
      if (this.dbType === 'mysql' || this.dbType === 'mariadb') {
        sql = `ALTER TABLE ${tableName} MODIFY COLUMN ${columnDef};`;
      } else if (this.dbType === 'postgres') {
        // PostgreSQL requires separate ALTER statements for different properties
        const colName = this.escapeIdentifier(columnChange.name);
        sql = `ALTER TABLE ${tableName} ALTER COLUMN ${colName} TYPE ${this.getColumnType(columnChange.source)};`;
      }
      
      this.addStatement(sql);
    });
  }

  generateCreateIndexSql(index) {
    const uniqueKeyword = index.unique ? 'UNIQUE ' : '';
    const columns = index.columns.map(col => this.escapeIdentifier(col)).join(', ');
    return `CREATE ${uniqueKeyword}INDEX ${this.escapeIdentifier(index.name)} ON ${this.escapeIdentifier(index.table_name)} (${columns});`;
  }

  generateDropIndexSql(index) {
    if (this.dbType === 'mysql' || this.dbType === 'mariadb') {
      return `DROP INDEX ${this.escapeIdentifier(index.name)} ON ${this.escapeIdentifier(index.table_name)};`;
    } else if (this.dbType === 'postgres') {
      return `DROP INDEX IF EXISTS ${this.escapeIdentifier(index.name)};`;
    }
  }

  generateCreateConstraintSql(constraint) {
    const tableName = this.escapeIdentifier(constraint.table_name);
    const constraintName = this.escapeIdentifier(constraint.constraint_name);
    
    switch (constraint.constraint_type) {
      case 'FOREIGN KEY':
        const refTable = this.escapeIdentifier(constraint.referenced_table_name);
        const column = this.escapeIdentifier(constraint.column_name);
        const refColumn = this.escapeIdentifier(constraint.referenced_column_name);
        return `ALTER TABLE ${tableName} ADD CONSTRAINT ${constraintName} FOREIGN KEY (${column}) REFERENCES ${refTable} (${refColumn});`;
      
      case 'UNIQUE':
        const uniqueColumn = this.escapeIdentifier(constraint.column_name);
        return `ALTER TABLE ${tableName} ADD CONSTRAINT ${constraintName} UNIQUE (${uniqueColumn});`;
      
      default:
        return `-- Unsupported constraint type: ${constraint.constraint_type}`;
    }
  }

  generateDropConstraintSql(constraint) {
    const tableName = this.escapeIdentifier(constraint.table_name);
    const constraintName = this.escapeIdentifier(constraint.constraint_name);
    
    if (this.dbType === 'mysql' || this.dbType === 'mariadb') {
      // MariaDB/MySQL uses different syntax for different constraint types
      if (constraint.constraint_type === 'FOREIGN KEY') {
        return `ALTER TABLE ${tableName} DROP FOREIGN KEY ${constraintName};`;
      } else {
        return `ALTER TABLE ${tableName} DROP CONSTRAINT ${constraintName};`;
      }
    } else if (this.dbType === 'postgres') {
      return `ALTER TABLE ${tableName} DROP CONSTRAINT IF EXISTS ${constraintName};`;
    }
  }

  escapeIdentifier(identifier) {
    if (this.dbType === 'mysql' || this.dbType === 'mariadb') {
      return `\`${identifier}\``;
    } else if (this.dbType === 'postgres') {
      return `"${identifier}"`;
    }
    return identifier;
  }

  formatDefaultValue(value) {
    if (value === null) return 'NULL';
    if (typeof value === 'string') return `'${value.replace(/'/g, "''")}'`;
    return value;
  }

  addStatement(sql) {
    this.sqlStatements.push(sql);
  }

  addComment(comment) {
    this.sqlStatements.push(`-- ${comment}`);
  }

  addSeparator() {
    this.sqlStatements.push('');
  }
}

module.exports = SqlGenerator;
