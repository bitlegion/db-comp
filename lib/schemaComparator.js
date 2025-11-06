class SchemaComparator {
  constructor(sourceSchema, targetSchema, dbType) {
    this.sourceSchema = sourceSchema;
    this.targetSchema = targetSchema;
    this.dbType = dbType;
    this.differences = {
      tables: {
        added: [],
        removed: [],
        modified: []
      },
      views: {
        added: [],
        removed: [],
        modified: []
      },
      indexes: {
        added: [],
        removed: []
      },
      constraints: {
        added: [],
        removed: []
      }
    };
  }

  compare() {
    this.compareTables();
    this.compareViews();
    this.compareIndexes();
    this.compareConstraints();
    return this.differences;
  }

  compareTables() {
    const sourceTableMap = this.createTableMap(this.sourceSchema.tables);
    const targetTableMap = this.createTableMap(this.targetSchema.tables);

    // Find added tables (in source but not in target)
    for (const [tableName, table] of sourceTableMap) {
      if (!targetTableMap.has(tableName)) {
        this.differences.tables.added.push(table);
      }
    }

    // Find removed tables (in target but not in source)
    for (const [tableName, table] of targetTableMap) {
      if (!sourceTableMap.has(tableName)) {
        this.differences.tables.removed.push(table);
      }
    }

    // Find modified tables
    for (const [tableName, sourceTable] of sourceTableMap) {
      const targetTable = targetTableMap.get(tableName);
      if (targetTable) {
        const tableDiff = this.compareTableStructure(sourceTable, targetTable);
        if (tableDiff.hasChanges) {
          this.differences.tables.modified.push({
            name: tableName,
            changes: tableDiff
          });
        }
      }
    }
  }

  compareTableStructure(sourceTable, targetTable) {
    const changes = {
      hasChanges: false,
      columns: {
        added: [],
        removed: [],
        modified: []
      }
    };

    const sourceColumnMap = new Map(sourceTable.columns.map(col => [col.name, col]));
    const targetColumnMap = new Map(targetTable.columns.map(col => [col.name, col]));

    // Find added columns
    for (const [colName, column] of sourceColumnMap) {
      if (!targetColumnMap.has(colName)) {
        changes.columns.added.push(column);
        changes.hasChanges = true;
      }
    }

    // Find removed columns
    for (const [colName, column] of targetColumnMap) {
      if (!sourceColumnMap.has(colName)) {
        changes.columns.removed.push(column);
        changes.hasChanges = true;
      }
    }

    // Find modified columns
    for (const [colName, sourceColumn] of sourceColumnMap) {
      const targetColumn = targetColumnMap.get(colName);
      if (targetColumn && !this.areColumnsEqual(sourceColumn, targetColumn)) {
        changes.columns.modified.push({
          name: colName,
          source: sourceColumn,
          target: targetColumn
        });
        changes.hasChanges = true;
      }
    }

    return changes;
  }

  areColumnsEqual(col1, col2) {
    return (
      col1.type === col2.type &&
      col1.nullable === col2.nullable &&
      col1.default === col2.default &&
      col1.maxLength === col2.maxLength &&
      col1.precision === col2.precision &&
      col1.scale === col2.scale
    );
  }

  compareViews() {
    const sourceViewMap = new Map(this.sourceSchema.views.map(view => [view.view_name, view]));
    const targetViewMap = new Map(this.targetSchema.views.map(view => [view.view_name, view]));

    // Find added views
    for (const [viewName, view] of sourceViewMap) {
      if (!targetViewMap.has(viewName)) {
        this.differences.views.added.push(view);
      }
    }

    // Find removed views
    for (const [viewName, view] of targetViewMap) {
      if (!sourceViewMap.has(viewName)) {
        this.differences.views.removed.push(view);
      }
    }

    // Find modified views
    for (const [viewName, sourceView] of sourceViewMap) {
      const targetView = targetViewMap.get(viewName);
      if (targetView && this.normalizeViewDefinition(sourceView.view_definition) !== this.normalizeViewDefinition(targetView.view_definition)) {
        this.differences.views.modified.push({
          name: viewName,
          source: sourceView,
          target: targetView
        });
      }
    }
  }

  normalizeViewDefinition(definition) {
    // Remove extra whitespace and normalize for comparison
    return definition.replace(/\s+/g, ' ').trim().toLowerCase();
  }

  compareIndexes() {
    const sourceIndexMap = new Map(this.sourceSchema.indexes.map(idx => [`${idx.table_name}.${idx.name}`, idx]));
    const targetIndexMap = new Map(this.targetSchema.indexes.map(idx => [`${idx.table_name}.${idx.name}`, idx]));

    // Find added indexes
    for (const [indexKey, index] of sourceIndexMap) {
      if (!targetIndexMap.has(indexKey)) {
        this.differences.indexes.added.push(index);
      }
    }

    // Find removed indexes
    for (const [indexKey, index] of targetIndexMap) {
      if (!sourceIndexMap.has(indexKey)) {
        this.differences.indexes.removed.push(index);
      }
    }
  }

  compareConstraints() {
    const sourceConstraintMap = new Map(this.sourceSchema.constraints.map(cons => [`${cons.table_name}.${cons.constraint_name}`, cons]));
    const targetConstraintMap = new Map(this.targetSchema.constraints.map(cons => [`${cons.table_name}.${cons.constraint_name}`, cons]));

    // Find added constraints
    for (const [constraintKey, constraint] of sourceConstraintMap) {
      if (!targetConstraintMap.has(constraintKey)) {
        this.differences.constraints.added.push(constraint);
      }
    }

    // Find removed constraints
    for (const [constraintKey, constraint] of targetConstraintMap) {
      if (!sourceConstraintMap.has(constraintKey)) {
        this.differences.constraints.removed.push(constraint);
      }
    }
  }

  createTableMap(tables) {
    return new Map(tables.map(table => [table.name, table]));
  }

  hasDifferences() {
    return (
      this.differences.tables.added.length > 0 ||
      this.differences.tables.removed.length > 0 ||
      this.differences.tables.modified.length > 0 ||
      this.differences.views.added.length > 0 ||
      this.differences.views.removed.length > 0 ||
      this.differences.views.modified.length > 0 ||
      this.differences.indexes.added.length > 0 ||
      this.differences.indexes.removed.length > 0 ||
      this.differences.constraints.added.length > 0 ||
      this.differences.constraints.removed.length > 0
    );
  }
}

module.exports = SchemaComparator;

